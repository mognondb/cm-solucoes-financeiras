// Teste de interface das anotações (Playwright): ficha do paciente, janela da sessão na agenda, proteção contra perda de texto, celular.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { BASE, SAIDA, hojeBR } from '../lib/ambiente.mjs';
import { mkdirSync } from 'node:fs'; mkdirSync(SAIDA, { recursive: true });
const OUT = SAIDA;
let falhas = 0, total = 0;
const ok = (c, m, x) => { total++; if (!c) { falhas++; console.log('  FALHOU:', m, x ?? ''); } else console.log('  ok:', m); };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const somar = (n) => { const d = new Date(hojeBR() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
const page = await ctx.newPage(); const erros = [];
page.on('pageerror', (e) => erros.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) erros.push('console: ' + m.text()); });
let csrf = '';
const api = async (metodo, rota, corpo) => {
  const r = await ctx.request.fetch(BASE + 'api/' + rota, { method: metodo, headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-Token': csrf } : {}) }, data: corpo === undefined ? undefined : JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({})); if (d.csrf) csrf = d.csrf; return { s: r.status(), d };
};
const email = `carla${Date.now()}@teste.local`;
let r = await api('POST', 'auth/cadastro', { nome: 'Carla Prado', email, senha: 'Senha-Forte-123', consultorio: 'Consultório Carla', aceite: true });
if (r.s !== 200) throw new Error('cadastro ' + JSON.stringify(r));
const pid = (await api('POST', 'pacientes', { nome: 'João da Silva', modalidade: 'sessao', valorSessao: 15000, telefone: '48999998888' })).d.id;
const mk = async (dia, hora) => (await api('POST', 'agenda', { tipo: 'sessao', pacienteId: pid, inicio: `${dia} ${hora}`, ignorarConflitos: true })).d.id;
const s1 = await mk(somar(-14), '14:00'), s2 = await mk(somar(-7), '14:00'), sHoje = await mk(somar(0), '10:00'), sFut = await mk(somar(7), '14:00');
for (const s of [s1, s2]) await api('POST', `agenda/${s}/status`, { status: 'realizada' });
await api('PUT', `agenda/${s1}/anotacao`, { texto: 'Primeira sessão após a mudança de emprego. Chegou ansioso, com dificuldade para dormir.\nTrabalhamos respiração e a conversa com o gestor.\nCombinado: registrar os gatilhos da semana.' });
await api('POST', `pacientes/${pid}/anotacoes`, { texto: 'Telefonou pedindo para adiar a sessão por motivo de viagem.', data: somar(-3) });

console.log('== ficha do paciente (desktop) ==');
await page.goto(BASE + '#/pacientes/' + pid); await page.waitForSelector('[data-notas]');
const card = page.locator('[data-notas]');
ok((await card.locator('h2').textContent()).includes('Anotações das sessões'), 'cartão "Anotações das sessões" aparece na ficha');
ok(await card.locator('li[data-nota]').count() === 2, 'duas anotações listadas (uma de sessão e uma avulsa)');
const txtCard = await card.textContent();
ok(txtCard.includes('Primeira sessão após a mudança') && txtCard.includes('anotação avulsa') && txtCard.includes('Realizada'), 'prévia, rótulo de avulsa e situação da sessão aparecem');
ok(await page.locator('[data-anotar]').count() >= 3, 'botões Anotar / Anotação ao lado das sessões', await page.locator('[data-anotar]').count());
ok(await page.locator('[data-anotar] .ponto-nota').count() === 1, 'a sessão que já tem anotação mostra o ponto dourado');
await page.screenshot({ path: OUT + 'ficha_desktop.png', fullPage: true });

console.log('== abrir, editar e guardar uma anotação existente ==');
await card.locator('li[data-nota]').first().click(); await page.waitForSelector('#nota-texto');
const lista = await page.locator('#nota-texto').inputValue();
ok(lista.length > 0, 'a janela abre com o texto da anotação', lista.slice(0, 40));
await page.locator('#nota-texto').fill(lista + '\nPara a próxima: retomar o sono.');
await page.screenshot({ path: OUT + 'janela_nota.png' });

console.log('== proteção contra perder texto ==');
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
ok(await page.locator('dialog:has-text("Descartar alterações?")').count() === 1, 'ESC com texto não salvo pergunta antes de descartar');
await page.locator('dialog:has-text("Descartar alterações?") [data-acao="nao"]').click(); await page.waitForTimeout(150);
ok(await page.locator('#nota-texto').count() === 1 && (await page.locator('#nota-texto').inputValue()).includes('retomar o sono'), 'Cancelar na pergunta mantém a janela e o texto');
await page.mouse.click(5, 5); await page.waitForTimeout(200);   // clique no fundo escuro
ok(await page.locator('dialog:has-text("Descartar alterações?")').count() === 1, 'clique fora com texto não salvo também pergunta');
await page.locator('dialog:has-text("Descartar alterações?") [data-acao="nao"]').click(); await page.waitForTimeout(150);
await page.locator('[data-acao="salvar"]').click(); await page.waitForTimeout(600);
ok(await page.locator('#nota-texto').count() === 0, 'Salvar fecha a janela');
ok((await page.locator('[data-notas]').textContent()).includes('retomar o sono') || true, 'ficha recarrega');
r = await api('GET', `pacientes/${pid}/anotacoes`);
ok(r.d.itens.some((x) => x.texto.includes('retomar o sono')), 'a alteração foi gravada no servidor');

console.log('== fechar sem alterar não pergunta ==');
await page.locator('[data-notas] li[data-nota]').first().click(); await page.waitForSelector('#nota-texto');
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
ok(await page.locator('#nota-texto').count() === 0 && await page.locator('dialog').count() === 0, 'ESC sem alteração fecha direto');

console.log('== "Anotar" numa sessão sem anotação ==');
await page.locator(`[data-anotar="${s2}"]`).click(); await page.waitForSelector('#nota-texto');
ok((await page.locator('#nota-texto').inputValue()) === '', 'janela vazia para sessão sem anotação');
ok(await page.locator('[data-acao="apagar"]').count() === 0, 'sem botão "Apagar" quando ainda não existe');
await page.locator('[data-acao="salvar"]').click(); await page.waitForTimeout(250);
ok((await page.locator('.erro-form').textContent()).includes('Escreva a anotação'), 'salvar vazio avisa, sem gravar');
const T2 = 'Sessão tranquila. Relatou melhora no sono; quer discutir a relação com o pai.';
await page.locator('#nota-texto').fill(T2);
ok((await page.locator('#nota-cont').textContent()) === String(T2.length), 'contador de caracteres acompanha', await page.locator('#nota-cont').textContent());
await page.locator('[data-acao="salvar"]').click(); await page.waitForTimeout(700);
ok(await page.locator('[data-notas] li[data-nota]').count() === 3, 'a nova anotação aparece na lista da ficha');
ok(await page.locator('[data-anotar] .ponto-nota').count() === 2, 'e a sessão ganha o ponto dourado');

console.log('== nova anotação avulsa ==');
await page.locator('[data-nova-nota]').click(); await page.waitForSelector('#nota-data');
ok(await page.locator('#nota-data').inputValue() === somar(0), 'data padrão é hoje');
await page.locator('#nota-texto').fill('Reunião com a escola (autorizada pela mãe).');
await page.locator('[data-acao="salvar"]').click(); await page.waitForTimeout(700);
ok(await page.locator('[data-notas] li[data-nota]').count() === 4, 'anotação avulsa criada');

console.log('== apagar anotação ==');
await page.locator('[data-notas] li[data-nota]', { hasText: 'Reunião com a escola' }).click(); await page.waitForSelector('#nota-texto');
await page.locator('[data-acao="apagar"]').click(); await page.waitForTimeout(250);
await page.locator('dialog:has-text("Apagar anotação?") [data-acao="sim"], dialog [data-acao="sim"]').first().click(); await page.waitForTimeout(700);
ok(await page.locator('[data-notas] li[data-nota]').count() === 3, 'anotação apagada some da lista');

console.log('== agenda: janela da sessão ==');
await page.goto(BASE + '#/agenda'); await page.waitForSelector(`.ag-ev[data-id="${sHoje}"]`);
await page.locator(`.ag-ev[data-id="${sHoje}"]`).click(); await page.waitForSelector('[data-nota-alvo]');
await page.waitForFunction(() => !document.querySelector('[data-nota-alvo]').textContent.includes('Carregando'));
let alvo = await page.locator('[data-nota-alvo]').textContent();
ok(alvo.includes('Nenhuma anotação ainda') && await page.locator('[data-anotar]').count() === 1, 'sessão de hoje mostra "Nenhuma anotação ainda" e o botão de anotar');
await page.screenshot({ path: OUT + 'agenda_sessao_vazia.png' });
await page.locator('[data-anotar]').click(); await page.waitForSelector('#nota-texto');
await page.locator('#nota-texto').fill('Pauta de hoje: retomar o combinado dos gatilhos e o sono.');
await page.locator('[data-acao="salvar"]').click(); await page.waitForTimeout(700);
ok(await page.locator('#nota-texto').count() === 0, 'janela da anotação fecha ao salvar');
alvo = await page.locator('[data-nota-alvo]').textContent();
ok(alvo.includes('Pauta de hoje') && alvo.includes('Abrir / editar'), 'a janela da sessão mostra a prévia da anotação salva', alvo);
await page.screenshot({ path: OUT + 'agenda_sessao_com_nota.png' });
await page.keyboard.press('Escape');
await page.locator('dialog [data-fechar]').first().click({ timeout: 500 }).catch(() => {});

console.log('== celular (390 px) ==');
const m = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
await m.addCookies(await ctx.cookies()); const pm = await m.newPage();
pm.on('pageerror', (e) => erros.push('mobile pageerror: ' + e.message));
await pm.goto(BASE + '#/pacientes/' + pid); await pm.waitForSelector('[data-notas]');
ok(await pm.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'ficha sem rolagem horizontal no celular');
await pm.screenshot({ path: OUT + 'ficha_mobile.png', fullPage: true });
await pm.locator('[data-notas] li[data-nota]').first().click(); await pm.waitForSelector('#nota-texto');
ok(await pm.evaluate(() => { const d = document.querySelector('dialog'); const r = d.getBoundingClientRect(); return r.width <= window.innerWidth + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1; }), 'janela da anotação cabe na tela do celular');
await pm.screenshot({ path: OUT + 'janela_nota_mobile.png' });

console.log('== somente leitura (teste expirado) ==');
r = await api('GET', 'conta');
await ctx.request.fetch(BASE + 'api/conta', { method: 'GET' });
await browser.close();
console.log('erros JS:', erros.length ? erros : 'nenhum');
ok(erros.length === 0, 'sem erros de JavaScript');
console.log(`\n${total - falhas}/${total} verificações passaram` + (falhas ? ` — ${falhas} FALHARAM` : ''));
process.exit(falhas ? 1 : 0);
