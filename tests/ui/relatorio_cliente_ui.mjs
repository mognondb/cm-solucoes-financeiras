// Relatório da Premium (e o demonstrativo, gerado do mesmo arquivo): telas do cliente x área da CM. Uso: node relatorio_cliente_ui.mjs
// Confere o que cada tipo de acesso enxerga, que o cliente não alcança nenhuma tela técnica, que o botão "Ver como cliente" da CM funciona
// e que as telas novas abrem com dados, sem rolagem lateral no celular. (A gravação no servidor é testada em api/relatorio_dados_api.mjs.)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { SITE } from '../lib/ambiente.mjs';
import fs from 'node:fs';

let falhas = 0, total = 0;
const ok = (c, m, x) => { total++; if (!c) { falhas++; console.log('  FALHOU:', m, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } else console.log('  ok:', m); };

const URL_REL = SITE + 'portal/relatorios/demo.html';
const CLIENTE = ['Resumo', 'Receitas e gastos', 'Fechamento mensal', 'Caixa previsto', 'Calendário', 'Contas a receber e a pagar', 'Obras', 'Equipes de empreita'];
const TECNICAS = ['#painel', '#fluxo', '#receber', '#pagar', '#obras', '#despesas', '#folha', '#empreitas', '#relatorio', '#lancamentos', '#importacao', '#config', '#backup'];
const b = await chromium.launch();
const erros = [];

async function abrir(papel, largura = 1366, hash = '#resumo') {
  const ctx = await b.newContext({ viewport: { width: largura, height: 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => erros.push(papel + ': ' + e.message));
  await pg.route(/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net/, (r) => r.abort());   // exportações (Excel/PPT) não são parte deste teste
  if (papel !== 'publico') {                                                          // visitante = sem login
    await pg.addInitScript(() => { localStorage.setItem('cm_admin_auth', 'Basic dGVzdGU6dGVzdGU='); });
    await pg.route('**/api/login', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, papel }) }));
  }
  await pg.goto(URL_REL + hash, { waitUntil: 'load' });
  await pg.waitForSelector('#main h1', { timeout: 15000 });
  return pg;
}
const menu = (pg) => pg.$$eval('#nav a', (as) => as.map((a) => a.textContent.trim().replace(/\d+$/, '').replace(/\s+/g, ' ').trim()));
const titulo = (pg) => pg.$eval('#main h1', (e) => e.textContent.trim());
const oculto = (pg, sel) => pg.$eval(sel, (e) => getComputedStyle(e).display === 'none');
const irPara = async (pg, h) => { await pg.evaluate((x) => { location.hash = x; }, h); await pg.waitForTimeout(350); };

console.log('== visitante, cliente e acesso "dashboard": só as telas do cliente ==');
for (const papel of ['publico', 'cliente', 'dashboard']) {
  const pg = await abrir(papel);
  const m = await menu(pg);
  ok(JSON.stringify(m) === JSON.stringify(CLIENTE), `${papel}: o menu tem exatamente as 8 telas do cliente`, m);
  ok(await oculto(pg, '#ver-cliente'), `${papel}: não vê o botão "Ver como cliente"`);
  ok(await oculto(pg, '#base-ctl'), `${papel}: não vê a data-base nem o botão "Hoje" (controles técnicos)`);
  ok(!(await pg.$('.banner.previa')), `${papel}: sem faixa de prévia`);
  let nao = [];
  for (const h of TECNICAS) { await irPara(pg, h); if ((await titulo(pg)) !== 'Resumo') nao.push(h); }
  ok(nao.length === 0, `${papel}: nenhuma tela técnica abre, mesmo digitando o endereço (${TECNICAS.length} testadas)`, nao);
  ok(!/Importação|Configurações|Backup|Lançamentos|Painel técnico/.test(await pg.$eval('#nav', (e) => e.textContent)), `${papel}: o menu não cita importação, configurações, backup nem lançamentos`);
  await pg.context().close();
}

console.log('== sem alertas e sem conferência com extrato (código-fonte do relatório) ==');
{
  const fonte = fs.readFileSync(new URL('../../portal/relatorios/premium.html', import.meta.url), 'utf8');
  ok(!/computeAlerts|alertList|nav-alerts|card-alertas/.test(fonte), 'o relatório não tem mais o motor de alertas, o selo no menu nem o cartão "Alertas"');
  ok(!/openingBalances|diffOpening|calcFromOpening|conciliadoAte|notaSaldo|statusCaixa/.test(fonte), 'o relatório não tem mais o mecanismo de saldo do extrato conferido');
  ok(!/#8c2323|#6e1d1d|#2a1515|#3b1716/i.test(fonte), 'o menu e as cores do relatório não usam mais o vinho');
}

console.log('== telas do cliente com dados ==');
{
  const pg = await abrir('cliente');
  const txt = () => pg.$eval('#main', (e) => e.textContent);
  ok((await txt()).includes('Dinheiro em caixa hoje') && !(await pg.$('.banner.big')), 'Resumo: mostra o caixa de hoje, sem faixa de situação nem alertas');
  ok(/Atualizado em/.test(await pg.$eval('#ver-info', (e) => e.textContent)), 'o topo diz "Atualizado em" (sem jargão de base importada)');
  await pg.evaluate(() => { S.settings.riskMin = 100000000; S.ui.base = U.addDays(U.today(), 25); S.cache = null; render(); });
  ok(!(await pg.$('.banner.big, ul.atencao')) && !/Atenção ao caixa|pede atenção|sem conferência/.test(await txt()), 'mesmo com caixa abaixo do mínimo e contas atrasadas, o Resumo não mostra alertas nem avisos de conferência');
  await pg.evaluate(() => { S.settings.riskMin = 0; S.ui.base = U.today(); S.cache = null; render(); });

  // contas a receber e a pagar no Resumo: próximos 7 dias ou mês escolhido
  ok((await pg.$$eval('.bloco-contas', (e) => e.length)) === 2, 'Resumo: tem os dois blocos (a receber e a pagar)');
  const esperado = await pg.evaluate(() => {
    const base = S.ui.base, ate = U.addDays(base, 7), R = recs();
    const f = (k) => ({ sem: U.reais(U.sum(R.filter((r) => r.k === k && r.open && r.dueDate && r.dueDate <= ate), (r) => r.openAmt)) });
    return { receita: f('receita'), despesa: f('despesa') };
  });
  for (const k of ['receita', 'despesa']) {
    const bloco = `.bloco-contas:has([data-bcm="${k}:sem"])`;
    ok((await pg.$eval(bloco + ' .bc-fig .v', (e) => e.textContent)) === esperado[k].sem, `Resumo (${k === 'receita' ? 'a receber' : 'a pagar'}): o total dos próximos 7 dias bate com os lançamentos em aberto`, esperado[k]);
  }
  await pg.click('[data-bcm="despesa:mes"]'); await pg.waitForTimeout(250);
  ok(await pg.$eval('[data-bcm="despesa:mes"]', (e) => e.classList.contains('on')) && !!(await pg.$('.bloco-contas:has([data-bcm="despesa:mes"]) .bc3')), 'Resumo: "Mês" mostra total do mês, já pago e o que falta pagar');
  ok(await pg.$eval('[data-bcm="receita:sem"]', (e) => e.classList.contains('on')), 'Resumo: o outro bloco continua nos próximos 7 dias (cada um tem a própria escolha)');
  const mes = await pg.evaluate(() => {
    const ym = S.ui.resMes || U.month(S.ui.base), first = ym + '-01', last = U.endOfMonth(first), R = recs().filter((r) => r.k === 'despesa' && r.st !== 'cancelado');
    const aberto = U.sum(R.filter((r) => r.open && r.dueDate && r.dueDate >= first && r.dueDate <= last), (r) => r.openAmt);
    const feito = U.sum(R.filter((r) => r.st === 'realizado' && !r.futReal && r.effDate && r.effDate >= first && r.effDate <= last), (r) => r.valor);
    return { total: U.reais(aberto + feito), feito: U.reais(feito), falta: U.reais(aberto) };
  });
  const vals = await pg.$$eval('.bloco-contas:has([data-bcm="despesa:mes"]) .bc3 .v', (e) => e.map((x) => x.textContent));
  ok(JSON.stringify(vals) === JSON.stringify([mes.total, mes.feito, mes.falta]), 'Resumo: no mês, total = já pago + falta pagar, conforme os lançamentos', { vals, mes });
  const rotulo0 = await pg.$eval('.bloco-contas:has([data-bcm="despesa:mes"]) .mesnav b', (e) => e.textContent);
  await pg.click('.bloco-contas:has([data-bcm="despesa:mes"]) [data-resmes="1"]'); await pg.waitForTimeout(250);
  ok((await pg.$eval('.bloco-contas:has([data-bcm="despesa:mes"]) .mesnav b', (e) => e.textContent)) !== rotulo0, 'Resumo: as setas trocam o mês');
  await pg.click('[data-bcm="despesa:sem"]'); await pg.waitForTimeout(200);
  ok(!!(await pg.$('.bloco-contas:has([data-bcm="despesa:sem"]) .bc-fig')), 'Resumo: voltar para "Próximos 7 dias" funciona');
  const ver = await pg.$('.bloco-contas .ct-toggle');
  if (ver) { await ver.click(); await pg.waitForTimeout(200); ok(await pg.$eval('.bloco-contas .ctwrap', (e) => e.classList.contains('open')) && (await ver.getAttribute('aria-expanded')) === 'true', 'Resumo: "Ver todos" abre a lista inteira na própria página, com a seta virada'); }

  // próxima folha
  const folha = await pg.evaluate(() => { const g = proximasFolhas()[0]; if (!g) return null; const dia = projFor(S.ui.cnpj).days.find((d) => d.d === (g.data < S.ui.base ? S.ui.base : g.data)); return { data: U.brShort(g.data), valor: U.reais(g.valor), caixa: dia ? U.reais(dia.fim) : '—', estimada: g.estimada }; });
  ok(!!folha && !!(await pg.$('.folha-card .folha-lin')), 'Resumo: mostra a próxima folha', folha);
  if (folha) {
    const l1 = await pg.$eval('.folha-lin', (e) => ({ q: e.querySelector('.fl-q b').textContent, v: e.querySelector('.fl-v').textContent, c: e.querySelector('.fl-c b').textContent, o: e.querySelector('.fl-o').textContent }));
    ok(l1.q === folha.data && l1.v === folha.valor && l1.c === folha.caixa, 'Resumo: data, valor e caixa previsto da folha batem com os lançamentos e com a projeção', { l1, folha });
    ok(folha.estimada === /estimativa/.test(l1.o), 'Resumo: a folha ainda não lançada aparece como estimativa, a lançada não');
  }

  await irPara(pg, '#caixa');
  ok((await titulo(pg)) === 'Caixa previsto' && !!(await pg.$('#main .chart svg')) && !(await pg.$('.banner.big')), 'Caixa previsto: abre com o gráfico, sem faixa de alerta');
  await pg.click('[data-cxn="90"]'); await pg.waitForTimeout(300);
  ok((await pg.$$eval('#main table.t tbody tr', (r) => r.length)) >= 10, 'Caixa previsto: com 90 dias, o quadro semana a semana tem várias semanas');

  // receitas e gastos por categoria, comparados com o período anterior
  await irPara(pg, '#categorias');
  ok((await titulo(pg)) === 'Receitas e gastos' && (await pg.$$eval('.cat-lin', (e) => e.length)) > 0 && (await pg.$$eval('.card h3 .periodo', (e) => e.length)) >= 2, 'Receitas e gastos: abre com as categorias de receitas e de gastos, cada cartão com o período');
  const confere = async (rotulo) => {
    const x = await pg.evaluate(() => { const P = catPeriodos(), R = recs(); const v = (k, de, ate) => catRealizados(R, k, de, ate); const t = (l) => U.reais(U.sum(l, (r) => r.valor));
      const soma = (k, de, ate, de2, ate2) => { const L = catLinhas(v(k, de, ate), v(k, de2, ate2)); return [U.reais(U.sum(L, (l) => l.a)), U.reais(U.sum(L, (l) => l.p))]; };
      return { modo: P.modo, rec: t(v('receita', P.de, P.ate)), recP: t(v('receita', P.pDe, P.pAte)), desp: t(v('despesa', P.de, P.ate)), despP: t(v('despesa', P.pDe, P.pAte)),
        somaRec: soma('receita', P.de, P.ate, P.pDe, P.pAte), somaDesp: soma('despesa', P.de, P.ate, P.pDe, P.pAte),
        mesmoTamanho: P.modo === 'mes' ? U.month(U.addDays(P.de, -1)) === U.month(P.pDe) : U.diff(P.ate, P.de) === U.diff(P.pAte, P.pDe), colado: P.modo === 'mes' || U.addDays(P.pAte, 1) === P.de, andamento: !!P.andamento }; });
    const st = await pg.$$eval('#main .strip .it', (e) => e.map((i) => ({ v: i.querySelector('.v').textContent, s: i.querySelector('.s').textContent })));
    ok(st[0].v === x.rec && st[0].s.includes(x.recP) && st[1].v === x.desp && st[1].s.includes(x.despP), `Receitas e gastos (${rotulo}): recebido e pago do período e do período anterior batem com os lançamentos`, { st, x });
    ok(x.somaRec[0] === x.rec && x.somaRec[1] === x.recP && x.somaDesp[0] === x.desp && x.somaDesp[1] === x.despP, `Receitas e gastos (${rotulo}): a soma das categorias fecha com o total, no período e no anterior`, x);
    ok(x.mesmoTamanho && x.colado, `Receitas e gastos (${rotulo}): o período anterior tem o mesmo tamanho e vem logo antes`, x);
    return x;
  };
  await confere('últimos 7 dias');
  await pg.click('[data-catm="mes"]'); await pg.waitForTimeout(300);
  const mesx = await confere('mês');
  ok(mesx.andamento === /mesmos dias/.test(await txt()), 'Receitas e gastos: mês em andamento avisa que compara com os mesmos dias do mês anterior');
  const ml = await pg.$eval('.cat-mes .mesnav b', (e) => e.textContent);
  await pg.click('.cat-mes [data-catmes="-1"]'); await pg.waitForTimeout(300);
  ok((await pg.$eval('.cat-mes .mesnav b', (e) => e.textContent)) !== ml, 'Receitas e gastos: as setas trocam o mês');
  await confere('mês anterior');
  const catEl = await pg.$('.cat-lin[data-drill]');
  if (catEl) { const nome = await catEl.$eval('.cat-nome', (e) => e.textContent); await catEl.click(); await pg.waitForTimeout(300); ok((await pg.$eval('#modal', (e) => e.textContent)).includes(nome), 'Receitas e gastos: clicar em uma categoria mostra os lançamentos dela no período'); await pg.keyboard.press('Escape'); }
  await pg.click('[data-catm="7"]'); await pg.waitForTimeout(250);

  await irPara(pg, '#calendario');
  ok((await titulo(pg)) === 'Calendário' && (await pg.$$eval('#main .cal .cd:not(.off)', (e) => e.length)) >= 28, 'Calendário: o cliente abre a tela e vê o mês inteiro');
  ok(/Entra em/.test(await txt()) && /Sai em/.test(await txt()), 'Calendário: mostra o total que entra e que sai no mês');
  const rotCal = await pg.$eval('#main .mesnav b', (e) => e.textContent);
  await pg.click('#main .mesnav button:last-child'); await pg.waitForTimeout(250);
  ok((await pg.$eval('#main .mesnav b', (e) => e.textContent)) !== rotCal, 'Calendário: a seta troca o mês');
  await pg.click('#main .mesnav button:first-child'); await pg.waitForTimeout(250);
  const dia = await pg.$('#main .cd.click'); ok(!!dia, 'Calendário: o mês tem dias com lançamentos');
  if (dia) { await dia.click(); await pg.waitForTimeout(300); ok(/Lançamentos de/.test(await pg.$eval('#modal', (e) => e.textContent)), 'Calendário: clicar em um dia abre os lançamentos dele'); await pg.keyboard.press('Escape'); }
  ok(!/Ver no calendário|Fluxo/.test(await txt()), 'Calendário (cliente): sem o atalho técnico para o fluxo em lista');

  await irPara(pg, '#contas');
  ok((await titulo(pg)) === 'Contas a receber e a pagar' && (await pg.$eval('[data-ctab="receita"]', (e) => e.classList.contains('on'))), 'Contas: abre em "A receber"');
  const prazo = await pg.evaluate(() => { const P = prazoClientes(); return { geral: P.geral, n: P.nPagos, clientes: P.rows.length }; });
  ok(prazo.n > 0 && !!(await pg.$('.prazo-txt')), 'Contas (a receber): mostra "Quem paga em dia e quem atrasa"', prazo);
  const txtPrazo = await pg.$eval('.prazo-txt', (e) => e.textContent);
  ok(prazo.geral <= 1 ? /no prazo/.test(txtPrazo) : txtPrazo.includes(prazo.geral + ' dias depois'), 'Contas: a média geral de atraso do texto bate com o cálculo', { txtPrazo, prazo });
  const linhaPrazo = await pg.$('.prazo-txt ~ div tr[data-drill], .prazo-txt ~ .ctwrap tr[data-drill]');
  ok(!!linhaPrazo, 'Contas: cada cliente com histórico abre os pagamentos dele');
  if (linhaPrazo) { await linhaPrazo.click(); await pg.waitForTimeout(300); ok(/Pagamentos de/.test(await pg.$eval('#modal', (e) => e.textContent)), 'Contas: clicar no cliente mostra os pagamentos com dias de atraso'); await pg.keyboard.press('Escape'); }
  await pg.click('[data-ctab="despesa"]'); await pg.waitForTimeout(300);
  ok(await pg.$eval('[data-ctab="despesa"]', (e) => e.classList.contains('on')) && !(await pg.$('.prazo-txt')), 'Contas: troca para "A pagar" (sem o quadro de prazo dos clientes)');
  const maisContas = await pg.$('#main .ct-toggle');
  if (maisContas) { await maisContas.click(); await pg.waitForTimeout(200); ok(await pg.$eval('#main .ctwrap', (e) => e.classList.contains('open')), 'Contas: "Ver todos" expande a lista na própria página (sem abrir janela)'); }
  await pg.click('#main ul.itens li[data-rec] >> visible=true >> nth=0'); await pg.waitForTimeout(300);
  const mod = await pg.$eval('#modal', (e) => e.textContent);
  ok(/Cliente \/ fornecedor/.test(mod) && !/Ajuste manual|Chave no sistema|Todos os campos do relatório/.test(mod), 'clicar num lançamento abre o detalhe simples (sem ajuste manual nem campos técnicos)');
  await pg.keyboard.press('Escape');

  await irPara(pg, '#obrasres');
  ok((await titulo(pg)) === 'Obras', 'Obras: abre');
  const cart = await pg.evaluate(() => { const L = obraStats(recs(), S.settings).obras.filter((o) => o.contratado > 0); return { total: U.reais(U.sum(L, (o) => Math.max(0, o.contratado - o.recebido) > 0.5 ? Math.max(0, o.contratado - o.recebido) : 0)), n: L.length }; });
  ok(/Quanto trabalho você tem garantido/.test(await txt()), 'Obras: mostra a carteira de contratos');
  if (cart.n) ok((await pg.$eval('.bc-fig .v', (e) => e.textContent)) === cart.total, 'Obras: o total a receber dos contratos bate com contrato menos o já recebido', cart);
  const emp = await pg.evaluate(() => { const ym = empMes(), st = monthStats(data().all, S.settings, ym, S.ui.cnpj); const obra = (r) => ehObra(r); const rec = st.real.filter((r) => r.k === 'receita'), dsp = st.real.filter((r) => r.k === 'despesa'); const o = U.sum(rec.filter(obra), (r) => r.valor) - U.sum(dsp.filter(obra), (r) => r.valor); const e = U.sum(dsp.filter((r) => !obra(r)), (r) => r.valor); return { res: U.reais(Math.abs(st.res)), obras: U.reais(Math.abs(o)), empresa: U.reais(e), soma: Math.abs(o - e + U.sum(rec.filter((r) => !obra(r)), (r) => r.valor) - st.res) < 0.01, ym }; });
  const fraseEmp = await pg.$eval('.frase-emp', (e) => e.textContent);
  ok(!!(await pg.$('.card:has(.frase-emp) svg')) && fraseEmp.includes(emp.obras) && fraseEmp.includes(emp.empresa) && fraseEmp.includes(emp.res), 'Obras: "As obras pagam a empresa?" mostra resultado das obras, custos da empresa e resultado do mês, conforme os lançamentos', { fraseEmp, emp });
  ok(emp.soma, 'Obras: resultado das obras − custos da empresa + outras receitas = resultado do mês (as contas fecham)');
  const mesAntes = await pg.$eval('.card:has(.frase-emp) .mesnav b', (e) => e.textContent);
  await pg.click('.card:has(.frase-emp) [data-empmes="-1"]'); await pg.waitForTimeout(300);
  ok((await pg.$eval('.card:has(.frase-emp) .mesnav b', (e) => e.textContent)) !== mesAntes, 'Obras: as setas trocam o mês da cascata');
  const nObras = await pg.$$eval('details.acc', (e) => e.length);
  ok(nObras >= 1 && (await pg.$$eval('details.acc[open]', (e) => e.length)) === 0, 'Obras: cada obra é uma linha que abre, todas fechadas no início', nObras);
  await pg.click('details.acc >> nth=0 >> summary'); await pg.waitForTimeout(250);
  const corpo = await pg.$eval('details.acc[open] .acc-body', (e) => e.textContent);
  ok(/Recebimentos/.test(corpo) && /Custos/.test(corpo) && /recebido/.test(corpo) && /Próximos pagamentos/.test(corpo), 'Obras: a linha aberta mostra progresso, recebimentos, custos e próximos pagamentos');
  ok(!(await pg.$('details.acc[open] input, details.acc[open] textarea')) && !(await pg.$('#modal.on')), 'Obras: o detalhe é só leitura (sem campos de edição) e abre na própria linha, sem janela');
  await pg.click('#obras-abrir'); await pg.waitForTimeout(250);
  ok((await pg.$$eval('details.acc[open]', (e) => e.length)) === nObras, 'Obras: "Abrir todas" abre todas');
  await pg.click('#obras-fechar'); await pg.waitForTimeout(250);
  ok((await pg.$$eval('details.acc[open]', (e) => e.length)) === 0, 'Obras: "Fechar todas" fecha todas');
  await pg.click('[data-obord="nome"]'); await pg.waitForTimeout(250);
  const nomes = await pg.$$eval('details.acc .acc-t b', (e) => e.map((x) => x.textContent));
  ok(JSON.stringify(nomes) === JSON.stringify([...nomes].sort((a, b) => a.localeCompare(b, 'pt-BR'))), 'Obras: ordenar A–Z funciona', nomes);

  await irPara(pg, '#equipes');
  ok((await titulo(pg)) === 'Equipes de empreita', 'Equipes de empreita: o cliente abre a tela');
  const nEq = await pg.evaluate(() => (Array.isArray(S.settings.empreitas) ? S.settings.empreitas : defaultEmpreitas()).length);
  ok((await pg.$$eval('details.acc', (e) => e.length)) === nEq && nEq >= 1, 'Equipes de empreita: uma linha para cada empreita', nEq);
  const eq0 = await pg.evaluate(() => { const e = (Array.isArray(S.settings.empreitas) ? S.settings.empreitas : defaultEmpreitas())[0]; const x = empStats(e, data().all); return { pago: U.reais(x.pago), falta: e.contratado == null ? '—' : U.reais(Math.max(0, x.saldo)) }; });
  const linhaEq = await pg.$$eval('details.acc:first-of-type summary .c', (e) => e.map((x) => x.textContent));
  ok(linhaEq.includes(eq0.pago) && linhaEq.includes(eq0.falta), 'Equipes de empreita: já pago e falta pagar batem com os pagamentos e o valor combinado', { linhaEq, eq0 });
  await pg.click('details.acc >> nth=0 >> summary'); await pg.waitForTimeout(250);
  const corpoEq = await pg.$eval('details.acc[open] .acc-body', (e) => e.textContent);
  ok(/Últimos pagamentos/.test(corpoEq) && /Próximos pagamentos/.test(corpoEq) && !(await pg.$('details.acc[open] input, details.acc[open] textarea, details.acc[open] select')), 'Equipes de empreita: o detalhe mostra pagamentos e é só leitura (sem campos de edição)');
  ok(!/Aguardando|Conferido|Alisson/.test(corpoEq), 'Equipes de empreita: o cliente não vê a situação interna de conferência nem notas da CM');

  // todo valor ligado a um período: "Todo o período" quando é do período inteiro, datas ou mês nos demais
  const itensDe = async (h) => { await irPara(pg, h); return pg.$$eval('#main .strip .it', (e) => e.map((x) => ({ l: x.querySelector('.l').textContent, s: (x.querySelector('.s') || {}).textContent || '' }))); };
  const semPeriodo = (L) => L.filter((i) => !/Todo o período|de \d\d\/\d\d a \d\d\/\d\d|posição em|até \d\d\/\d\d|em \d\d\/\d\d|\d{4}/.test(i.s + ' ' + i.l));
  for (const h of ['#categorias', '#caixa', '#contas', '#obrasres']) { const L = await itensDe(h); ok(L.length > 0 && semPeriodo(L).length === 0, `${h.slice(1)}: todos os números do topo dizem a que período se referem`, semPeriodo(L)); }
  const eqL = await itensDe('#equipes'); ok(eqL.filter((i) => /Combinado|Já pago|Falta pagar/.test(i.l)).every((i) => /Todo o período/.test(i.s)), 'equipes: combinado, já pago e falta pagar dizem "Todo o período"', eqL);
  await irPara(pg, '#contas'); await pg.click('[data-ctab="receita"]'); await pg.waitForTimeout(250);
  ok(/Falta receber/.test(await pg.$eval('#main .strip .it', (e) => e.querySelector('.l').textContent)) && /Todo o período/.test(await pg.$eval('#main .strip .it', (e) => e.textContent)), 'contas: "Falta receber" diz "Todo o período"');
  await pg.click('[data-ctab="despesa"]'); await pg.waitForTimeout(250);
  ok(/Falta pagar/.test(await pg.$eval('#main .strip .it', (e) => e.querySelector('.l').textContent)) && /Todo o período/.test(await pg.$eval('#main .strip .it', (e) => e.textContent)), 'contas: "Falta pagar" diz "Todo o período"');
  await irPara(pg, '#obrasres'); await pg.click('details.acc >> nth=0 >> summary'); await pg.waitForTimeout(250);
  ok((await pg.$$eval('details.acc[open] .acc-body .periodo', (e) => e.length)) >= 3, 'obras: os blocos da obra aberta (contrato, recebimentos, custos) dizem "Todo o período"');

  await irPara(pg, '#fechamento');
  const cartoes = await pg.$$eval('#main .kpi .kl', (e) => e.map((x) => x.textContent));
  ok(!cartoes.some((c) => /Pendências de validação|Saldos bancários conferidos/.test(c)) && cartoes.some((c) => /Fôlego de caixa/.test(c)), 'Fechamento mensal continua, sem os cartões de conferência de dados', cartoes);
  await pg.context().close();
}

console.log('== a CM: tudo, com a área técnica separada ==');
{
  const pg = await abrir('admin');
  const m = await menu(pg);
  ok(CLIENTE.every((x) => m.includes(x)) && ['Painel técnico', 'Fluxo detalhado', 'Lançamentos', 'Importação e pendências', 'Configurações', 'Backup', 'Empreitas'].every((x) => m.includes(x)), 'a CM vê as telas do cliente e as técnicas', m);
  ok(m.indexOf('Obras') < m.indexOf('Painel técnico'), 'as telas do cliente vêm primeiro; as técnicas ficam em seção própria');
  await irPara(pg, '#painel');
  ok(!(await pg.$('#card-alertas, #nav-alerts')) && !/Alertas|Saldo bancário conferido/.test(await pg.$eval('#main', (e) => e.textContent)), 'Painel técnico: sem o cartão de alertas nem o saldo bancário conferido');
  await irPara(pg, '#config');
  ok(!/Saldo do banco|Conciliado até/.test(await pg.$eval('#main', (e) => e.textContent)), 'Configurações: sem o saldo do extrato nem "Conciliado até"');
  await irPara(pg, '#fluxo');
  ok(!!(await pg.$('a[href="#calendario"]')), 'Fluxo detalhado (CM): tem o atalho para o calendário');
  await irPara(pg, '#calendario');
  ok((await titulo(pg)) === 'Calendário' && !!(await pg.$('a[href="#fluxo"]')), 'Calendário (CM): abre e tem o atalho para o fluxo em lista');
  ok(/só a CM vê/.test(await pg.$eval('#nav', (e) => e.textContent)), 'a seção técnica diz que só a CM vê');
  ok(!(await oculto(pg, '#ver-cliente')) && !(await oculto(pg, '#base-ctl')), 'a CM vê o botão "Ver como cliente" e a data-base');
  await irPara(pg, '#lancamentos');
  await pg.waitForSelector('#main tr[data-rec]'); await pg.click('#main tr[data-rec]'); await pg.waitForTimeout(300);
  ok(/Ajuste manual/.test(await pg.$eval('#modal', (e) => e.textContent)), 'a CM abre o lançamento técnico, com ajuste manual');
  await pg.keyboard.press('Escape');
  await irPara(pg, '#importacao');
  ok((await titulo(pg)) !== 'Resumo', 'a CM abre a Importação');
  await pg.click('#ver-cliente'); await pg.waitForTimeout(500);
  ok(JSON.stringify(await menu(pg)) === JSON.stringify(CLIENTE), 'em "Ver como cliente" o menu fica igual ao do cliente');
  ok((await titulo(pg)) === 'Resumo' && !!(await pg.$('.banner.previa')), 'ao entrar na prévia sai da tela técnica e mostra a faixa "Prévia do cliente"');
  await irPara(pg, '#config');
  ok((await titulo(pg)) === 'Resumo', 'na prévia a CM também não alcança telas técnicas (vê o que o cliente vê)');
  await pg.click('#sair-previa'); await pg.waitForTimeout(400);
  ok((await menu(pg)).includes('Configurações') && !(await pg.$('.banner.previa')), 'sair da prévia devolve o menu completo da CM');
  await pg.context().close();
}

console.log('== celular: cabeçalho enxuto e barra de abas ==');
{
  const pg = await abrir('cliente', 390, '#resumo');
  const topo = await pg.$eval('.top', (e) => Math.round(e.getBoundingClientRect().height));
  ok(topo <= 64, 'celular: o cabeçalho cabe em uma linha (altura do topo)', topo);
  ok(await pg.$eval('.top-brand', (e) => getComputedStyle(e).display !== 'none') && (await pg.$eval('#top-nome', (e) => e.textContent.trim())).length > 0, 'celular: o topo mostra a marca e o nome da empresa');
  ok(await oculto(pg, '#ver-info') && /Atualizado em/.test(await pg.$eval('#ver-info-m', (e) => e.textContent)), 'celular: "Atualizado em" sai do topo e aparece logo abaixo dele');
  const abas = await pg.$$eval('#tabbar a, #tabbar button', (e) => e.map((x) => x.textContent.trim()));
  ok(JSON.stringify(abas) === JSON.stringify(['Resumo', 'Fechamento', 'Contas', 'Obras', 'Mais']), 'celular: a barra de baixo tem Resumo, Fechamento, Contas, Obras e Mais', abas);
  const pos = await pg.$eval('#tabbar', (e) => { const r = e.getBoundingClientRect(); return { fundo: Math.round(r.bottom), alt: window.innerHeight, fixo: getComputedStyle(e).position }; });
  ok(pos.fixo === 'fixed' && Math.abs(pos.fundo - pos.alt) <= 1, 'celular: a barra de abas fica fixa no pé da tela', pos);
  ok(await pg.$eval('#toast', (e) => { const c = getComputedStyle(e); return c.visibility === 'hidden' || +c.opacity === 0; }), 'celular: o aviso temporário fica invisível quando não há mensagem (nada de barra preta sobre o menu)');
  await pg.evaluate(() => toast('Teste de aviso')); await pg.waitForTimeout(500);
  const av = await pg.$eval('#toast', (e) => { const r = e.getBoundingClientRect(), a = document.querySelector('#tabbar').getBoundingClientRect(); return { visivel: getComputedStyle(e).visibility === 'visible' && +getComputedStyle(e).opacity > 0.9, acimaDaBarra: r.bottom <= a.top + 1 }; });
  ok(av.visivel && av.acimaDaBarra, 'celular: com uma mensagem, o aviso aparece acima da barra de abas', av);
  await pg.waitForTimeout(3500);
  await pg.click('#tabbar a[href="#contas"]'); await pg.waitForTimeout(350);
  ok((await titulo(pg)) === 'Contas a receber e a pagar' && (await pg.$eval('#tabbar a[href="#contas"]', (e) => e.classList.contains('on'))), 'celular: tocar numa aba troca de tela e marca a aba');
  await pg.click('#tab-mais'); await pg.waitForTimeout(350);
  ok(await pg.evaluate(() => document.body.classList.contains('navopen')) && (await pg.$$eval('#nav a', (e) => e.length)) === CLIENTE.length, 'celular: "Mais" abre o menu completo com todas as telas do cliente');
  await pg.mouse.click(370, 400); await pg.waitForTimeout(350);
  ok(!(await pg.evaluate(() => document.body.classList.contains('navopen'))), 'celular: tocar fora do menu fecha o menu');
  await pg.context().close();
  const pc = await abrir('cliente', 1366, '#resumo');
  ok(await oculto(pc, '#tabbar') && await oculto(pc, '.top-brand') && await oculto(pc, '#ver-info-m'), 'computador: sem barra de abas, sem marca no topo e sem a linha extra de "atualizado em"');
  await pc.context().close();
}

console.log('== celular: sem rolagem lateral ==');
for (const v of ['resumo', 'categorias', 'caixa', 'calendario', 'contas', 'obrasres', 'equipes', 'fechamento']) {
  const pg = await abrir('cliente', 390, '#' + v);
  await pg.waitForTimeout(500);
  const sw = await pg.evaluate(() => ({ larg: document.documentElement.scrollWidth, vis: window.innerWidth }));
  ok(sw.larg <= sw.vis + 1, `celular: ${v} cabe na largura da tela`, sw);
  await pg.context().close();
}

ok(erros.length === 0, 'nenhum erro de JavaScript', erros);
await b.close();
console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
