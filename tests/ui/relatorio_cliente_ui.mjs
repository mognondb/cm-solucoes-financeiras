// Relatório da Premium (e o demonstrativo, gerado do mesmo arquivo): telas do cliente x área da CM. Uso: node relatorio_cliente_ui.mjs
// Confere o que cada tipo de acesso enxerga, que o cliente não alcança nenhuma tela técnica, que o botão "Ver como cliente" da CM funciona
// e que as telas novas abrem com dados, sem rolagem lateral no celular. (A gravação no servidor é testada em api/relatorio_dados_api.mjs.)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { SITE } from '../lib/ambiente.mjs';

let falhas = 0, total = 0;
const ok = (c, m, x) => { total++; if (!c) { falhas++; console.log('  FALHOU:', m, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } else console.log('  ok:', m); };

const URL_REL = SITE + 'portal/relatorios/demo.html';
const CLIENTE = ['Resumo', 'Fechamento mensal', 'Caixa previsto', 'Contas a receber e a pagar', 'Obras'];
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
  ok(JSON.stringify(m) === JSON.stringify(CLIENTE), `${papel}: o menu tem exatamente as 5 telas do cliente`, m);
  ok(await oculto(pg, '#ver-cliente'), `${papel}: não vê o botão "Ver como cliente"`);
  ok(await oculto(pg, '#base-ctl'), `${papel}: não vê a data-base nem o botão "Hoje" (controles técnicos)`);
  ok(!(await pg.$('.banner.previa')), `${papel}: sem faixa de prévia`);
  let nao = [];
  for (const h of TECNICAS) { await irPara(pg, h); if ((await titulo(pg)) !== 'Resumo') nao.push(h); }
  ok(nao.length === 0, `${papel}: nenhuma tela técnica abre, mesmo digitando o endereço (${TECNICAS.length} testadas)`, nao);
  ok(!/Importação|Configurações|Backup|Lançamentos|Painel técnico/.test(await pg.$eval('#nav', (e) => e.textContent)), `${papel}: o menu não cita importação, configurações, backup nem lançamentos`);
  await pg.context().close();
}

console.log('== telas do cliente com dados ==');
{
  const pg = await abrir('cliente');
  ok((await pg.$eval('#main', (e) => e.textContent)).includes('Dinheiro em caixa hoje') && !!(await pg.$('.banner.big')), 'Resumo: mostra o caixa de hoje e a frase de situação do caixa');
  ok(/Atualizado em/.test(await pg.$eval('#ver-info', (e) => e.textContent)), 'o topo diz "Atualizado em" (sem jargão de base importada)');
  await pg.evaluate(() => { S.settings.openingBalances = {}; S.cache = null; render(); });
  ok(/sem conferência com o extrato do banco/.test(await pg.$eval('#main', (e) => e.textContent)), 'Resumo avisa quando o saldo ainda não foi conferido com o extrato do banco');
  await pg.evaluate(() => { S.settings.riskMin = 100000000; S.cache = null; render(); });
  ok(!!(await pg.$('.banner.big.bad')) && /Atenção ao caixa/.test(await pg.$eval('.banner.big', (e) => e.textContent)), 'Resumo mostra o alerta vermelho quando o caixa previsto fica abaixo do mínimo');
  await pg.evaluate(() => { S.settings.riskMin = 0; S.settings.openingBalances = {}; S.ui.base = U.addDays(U.today(), 25); S.cache = null; render(); });
  ok((await pg.$$eval('ul.atencao li', (e) => e.length)) >= 1, 'Resumo lista o que pede atenção quando há contas ou clientes em atraso');
  await irPara(pg, '#caixa');
  ok((await titulo(pg)) === 'Caixa previsto' && !!(await pg.$('#main .chart svg')), 'Caixa previsto: abre com o gráfico');
  await pg.click('[data-cxn="90"]'); await pg.waitForTimeout(300);
  ok((await pg.$$eval('#main table.t tbody tr', (r) => r.length)) >= 10, 'Caixa previsto: com 90 dias, o quadro semana a semana tem várias semanas');
  await irPara(pg, '#contas');
  ok((await titulo(pg)) === 'Contas a receber e a pagar' && (await pg.$eval('[data-ctab="receita"]', (e) => e.classList.contains('on'))), 'Contas: abre em "A receber"');
  await pg.click('[data-ctab="despesa"]'); await pg.waitForTimeout(300);
  ok(await pg.$eval('[data-ctab="despesa"]', (e) => e.classList.contains('on')), 'Contas: troca para "A pagar"');
  await pg.click('#main tr[data-rec]'); await pg.waitForTimeout(300);
  const mod = await pg.$eval('#modal', (e) => e.textContent);
  ok(/Cliente \/ fornecedor/.test(mod) && !/Ajuste manual|Chave no sistema|Todos os campos do relatório/.test(mod), 'clicar num lançamento abre o detalhe simples (sem ajuste manual nem campos técnicos)');
  await pg.keyboard.press('Escape');
  await irPara(pg, '#obrasres');
  ok((await titulo(pg)) === 'Obras', 'Obras: abre');
  await pg.click('tr[data-obracli]'); await pg.waitForTimeout(300);
  ok(/Resultado/.test(await pg.$eval('#modal', (e) => e.textContent)) && !(await pg.$('#modal input')), 'clicar numa obra abre o resumo dela, somente leitura (sem campos para editar contrato ou orçamento)');
  await pg.keyboard.press('Escape');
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
for (const v of ['resumo', 'caixa', 'contas', 'obrasres', 'fechamento']) {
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
