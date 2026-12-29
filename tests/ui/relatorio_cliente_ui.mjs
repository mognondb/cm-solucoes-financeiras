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
const CLIENTE = ['Resumo', 'Fechamento mensal', 'Caixa previsto', 'Calendário', 'Contas a receber e a pagar', 'Obras'];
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
  ok(JSON.stringify(m) === JSON.stringify(CLIENTE), `${papel}: o menu tem exatamente as 6 telas do cliente`, m);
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

  await irPara(pg, '#caixa');
  ok((await titulo(pg)) === 'Caixa previsto' && !!(await pg.$('#main .chart svg')) && !(await pg.$('.banner.big')), 'Caixa previsto: abre com o gráfico, sem faixa de alerta');
  await pg.click('[data-cxn="90"]'); await pg.waitForTimeout(300);
  ok((await pg.$$eval('#main table.t tbody tr', (r) => r.length)) >= 10, 'Caixa previsto: com 90 dias, o quadro semana a semana tem várias semanas');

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
  await pg.click('[data-ctab="despesa"]'); await pg.waitForTimeout(300);
  ok(await pg.$eval('[data-ctab="despesa"]', (e) => e.classList.contains('on')), 'Contas: troca para "A pagar"');
  const maisContas = await pg.$('#main .ct-toggle');
  if (maisContas) { await maisContas.click(); await pg.waitForTimeout(200); ok(await pg.$eval('#main .ctwrap', (e) => e.classList.contains('open')), 'Contas: "Ver todos" expande a lista na própria página (sem abrir janela)'); }
  await pg.click('#main ul.itens li[data-rec] >> visible=true >> nth=0'); await pg.waitForTimeout(300);
  const mod = await pg.$eval('#modal', (e) => e.textContent);
  ok(/Cliente \/ fornecedor/.test(mod) && !/Ajuste manual|Chave no sistema|Todos os campos do relatório/.test(mod), 'clicar num lançamento abre o detalhe simples (sem ajuste manual nem campos técnicos)');
  await pg.keyboard.press('Escape');

  await irPara(pg, '#obrasres');
  ok((await titulo(pg)) === 'Obras', 'Obras: abre');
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

console.log('== celular: sem rolagem lateral ==');
for (const v of ['resumo', 'caixa', 'calendario', 'contas', 'obrasres', 'fechamento']) {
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
