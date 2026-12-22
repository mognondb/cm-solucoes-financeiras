// Teste de tela dos chamados no Portal CLINCM (computador e celular), com a API real local e a equipe da CM respondendo por HTTP.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
const { chromium } = createRequire(import.meta.url)('playwright');
import { API, BASE, SAIDA, sql } from '../lib/ambiente.mjs';
sql('DELETE FROM psi_chamado_msgs'); sql('DELETE FROM psi_chamados');   // a contagem de chamados da CM precisa começar do zero
import { mkdirSync } from 'node:fs'; mkdirSync(SAIDA, { recursive: true });
const OUT = SAIDA;
let falhas = 0, total = 0;
const ok = (c, m, x) => { total++; if (!c) { falhas++; console.log('  FALHOU:', m, x ?? ''); } else console.log('  ok:', m); };

const salt = randomBytes(16);
sql(`DELETE FROM usuarios WHERE username='cmtest_admin'`);
sql(`INSERT INTO usuarios (username, nome, email, papel, ativo, salt_hex, hash_hex, criado_em, atualizado_em) VALUES ('cmtest_admin','Admin de teste','a@teste.local','admin',1,'${salt.toString('hex')}','${pbkdf2Sync('senha-admin', salt, 100000, 32, 'sha256').toString('hex')}','x','x')`);
sql('DELETE FROM psi_tentativas');
const cm = async (metodo, rota, corpo) => { const r = await fetch(BASE + 'api/' + rota, { method: metodo, headers: { Authorization: 'Basic ' + Buffer.from('cmtest_admin:senha-admin').toString('base64'), 'Content-Type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined }); return { s: r.status, d: await r.json().catch(() => ({})) }; };

const browser = await chromium.launch(); const erros = [];
async function sessao(viewport, mobile) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: mobile ? 2 : 1, isMobile: !!mobile, hasTouch: !!mobile, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  const page = await ctx.newPage(); page.on('pageerror', (e) => erros.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|40[0-9]|42[0-9]/.test(m.text())) erros.push(m.text()); });
  let csrf = '';
  const api = async (metodo, rota, corpo) => { const r = await ctx.request.fetch(BASE + 'api/' + rota, { method: metodo, headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-Token': csrf } : {}) }, data: corpo === undefined ? undefined : JSON.stringify(corpo) }); const d = await r.json().catch(() => ({})); if (d.csrf) csrf = d.csrf; return { s: r.status(), d }; };
  const email = `uica${Date.now()}${Math.floor(Math.random() * 1000)}@teste.local`;
  const r = await api('POST', 'auth/cadastro', { nome: 'Dra. Helena Prado', email, senha: 'Senha-Forte-123', consultorio: 'Consultório Helena', aceite: true });
  if (r.s !== 200) throw new Error('cadastro ' + JSON.stringify(r));
  return { ctx, page, api, email };
}
const semRolagem = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

/* ============================================================== COMPUTADOR */
console.log('===== COMPUTADOR 1280x850 =====');
{
  const { ctx, page, api } = await sessao({ width: 1280, height: 850 });
  await page.goto(BASE + '#/agenda'); await page.waitForSelector('.lateral');
  ok(await page.locator('.lateral a[data-nav="chamados"]').isVisible(), 'menu lateral tem "Ajuda e chamados"');
  ok(await page.locator('.lateral [data-reportar]').isVisible(), 'e o atalho "Relatar um problema"');
  ok(!(await page.locator('.lateral [data-selo-chamados]').isVisible()), 'sem selo quando não há resposta nova');

  console.log('-- abrir pelo atalho, na tela da Agenda');
  await page.click('.lateral [data-reportar]'); await page.waitForSelector('dialog .ch-tipos');
  ok((await page.textContent('dialog')).includes('Você estava em: Agenda'), 'o formulário já sabe de qual tela veio (Agenda)');
  ok(page.url().endsWith('#/chamados'), 'o endereço volta a ser #/chamados (atualizar a página não reabre o formulário)', page.url());
  ok((await page.locator('dialog input[name="tipo"]').count()) === 4, 'quatro tipos: funcionamento, estrutura, ferramenta e outro');
  ok((await page.textContent('dialog')).includes('não escreva dados de pacientes'), 'aviso para não escrever dados de pacientes');
  await page.waitForTimeout(300); await page.screenshot({ path: OUT + 'c_form_desktop.png' });
  // vazio: erro amigável
  await page.click('dialog [data-acao="enviar"]'); ok((await page.textContent('dialog .erro-form')).includes('resumo'), 'enviar vazio mostra o que falta');
  await page.check('dialog input[value="ferramenta"]');
  await page.fill('dialog #titulo', '<img src=x onerror=alert(1)> Falta emitir recibo em lote');
  await page.fill('dialog #descricao', 'Preciso emitir, de uma vez, os recibos de todos os pagamentos do mês.');
  await page.selectOption('dialog #prioridade', 'baixa');
  // proteção contra perder texto
  await page.keyboard.press('Escape'); await page.waitForTimeout(250);
  ok(await page.locator('dialog:has-text("Descartar alterações?")').count() === 1, 'ESC com texto digitado pergunta antes de descartar');
  await page.click('dialog:has-text("Descartar alterações?") [data-acao="nao"]'); await page.waitForTimeout(200);
  await page.click('dialog [data-acao="enviar"]'); await page.waitForURL(/#\/chamados\/\d+/);
  await page.waitForSelector('.ch-conversa');
  const idChamado = Number(page.url().match(/chamados\/(\d+)/)[1]);
  ok((await page.textContent('h1')).includes('Falta emitir recibo em lote'), 'abre a conversa do chamado criado');
  ok((await page.locator('h1 img').count()) === 0 && (await page.textContent('h1')).includes('<img'), 'o texto digitado é mostrado como texto (HTML não é interpretado)');
  ok((await page.textContent('.ch-metas')).includes('Aberto') && (await page.textContent('.ch-metas')).includes('Falta de ferramenta') && (await page.textContent('.ch-metas')).includes('Pode esperar'), 'selos de situação, tipo e prioridade');
  ok((await page.textContent('.ch-resumo')).includes('tela: Agenda'), 'a tela de origem aparece no chamado');
  await page.screenshot({ path: OUT + 'c_detalhe_desktop.png', fullPage: true });

  console.log('-- a CM responde');
  const lista = await cm('GET', 'admin/chamados'); ok(lista.d.itens.some((c) => c.id === idChamado && c.aguardandoCm), 'a CM vê o chamado aguardando resposta');
  await cm('POST', `admin/chamados/${idChamado}/mensagens`, { texto: 'Boa ideia! Já anotamos. Previsão: janeiro.', status: 'em_andamento' });
  await page.goto(BASE + '#/agenda'); await page.reload(); await page.waitForSelector('.lateral');   // volta a outra tela: abrir o chamado já conta como ter lido
  ok((await page.locator('.lateral [data-selo-chamados]').textContent()) === '1', 'selo "1" no menu depois de uma resposta da CM (ao recarregar)');
  await page.click('.lateral a[data-nav="chamados"]'); await page.waitForSelector('li[data-id]');
  ok(await page.locator('li[data-id] .selo:has-text("Resposta nova")').count() === 1, 'a lista marca "Resposta nova"', await page.locator('.cartao ul.lista').first().innerText().catch(() => 'sem lista'));
  await page.screenshot({ path: OUT + 'c_lista_desktop.png', fullPage: true });
  await page.click(`li[data-id="${idChamado}"]`); await page.waitForSelector('.ch-conversa');
  ok((await page.locator('.ch-msg-cm').count()) === 1 && (await page.textContent('.ch-msg-cm')).includes('Equipe CM') && (await page.textContent('.ch-msg-cm')).includes('Previsão: janeiro'), 'a resposta da CM aparece na conversa, assinada "Equipe CM"');
  ok(!(await page.locator('.lateral [data-selo-chamados]').isVisible()), 'abrir o chamado apaga o selo do menu');
  ok((await page.textContent('.ch-metas')).includes('Em andamento'), 'situação atualizada pela CM');

  console.log('-- responder, encerrar e reabrir');
  await page.fill('#ch-resp', 'Combinado, obrigada!'); await page.click('[data-acao="enviar-resposta"]'); await page.waitForTimeout(500);
  ok((await page.locator('.ch-msg-eu').count()) === 2 && (await page.textContent('.ch-conversa')).includes('Combinado, obrigada!'), 'a resposta do profissional entra na conversa');
  await page.click('[data-acao="encerrar"]'); await page.waitForSelector('dialog [data-acao="sim"]'); await page.click('dialog [data-acao="sim"]'); await page.waitForTimeout(500);
  ok((await page.textContent('.ch-metas')).includes('Encerrado') && await page.locator('[data-acao="reabrir"]').count() === 1, 'encerrar pede confirmação e troca o botão por "Reabrir chamado"');
  await page.click('[data-acao="reabrir"]'); await page.waitForTimeout(500);
  ok((await page.textContent('.ch-metas')).includes('Aberto'), 'reabrir');
  await cm('POST', `admin/chamados/${idChamado}/mensagens`, { texto: 'Pronto: já está no ar.', status: 'resolvido' });
  await page.click('.lateral a[data-nav="chamados"]'); await page.waitForSelector('.cabeca h1');
  ok((await page.locator('li[data-id]').count()) === 0, 'resolvido sai de "Em aberto"');
  await page.click('[data-filtro="encerrados"]'); await page.waitForSelector('li[data-id]');
  await page.click(`li[data-id="${idChamado}"]`); await page.waitForSelector('.ch-conversa');
  ok((await page.textContent('.aviso-clinico')).includes('resolvido'), 'chamado resolvido mostra a explicação "encerrar ou responder para reabrir"');

  console.log('-- conta com teste encerrado ainda abre chamado');
  const contaId = sql(`SELECT conta_id FROM psi_sessoes ORDER BY criado_em DESC LIMIT 1`);
  sql(`UPDATE psi_contas SET plano='expirado' WHERE id=${contaId}`);
  await page.goto(BASE + '#/chamados?novo=1'); await page.waitForSelector('dialog .ch-tipos');
  await page.fill('dialog #titulo', 'Meu teste terminou'); await page.fill('dialog #descricao', 'Gostaria de saber como contratar o plano.');
  await page.click('dialog [data-acao="enviar"]'); await page.waitForURL(/#\/chamados\/\d+/);
  ok(true, 'conta com teste encerrado consegue abrir chamado');
  sql(`UPDATE psi_contas SET plano='teste' WHERE id=${contaId}`);
  ok(await semRolagem(page), 'sem rolagem horizontal');
  await ctx.close();
}

/* ============================================================== CELULAR */
console.log('===== CELULAR 390x844 =====');
{
  const { ctx, page, api } = await sessao({ width: 390, height: 844 }, true);
  await page.goto(BASE + '#/chamados'); await page.waitForSelector('.cabeca h1');
  ok(await semRolagem(page), 'lista vazia sem rolagem horizontal');
  ok((await page.textContent('.vazio')).includes('Você não tem chamados abertos'), 'estado vazio explica e oferece abrir um chamado');
  await page.screenshot({ path: OUT + 'c_lista_mobile.png', fullPage: true });
  await page.tap('.nav-inf [data-mais]'); await page.waitForSelector('dialog .mais-folha');
  ok((await page.textContent('dialog .mais-folha')).includes('Ajuda e chamados') && (await page.textContent('dialog .mais-folha')).includes('Relatar um problema'), 'folha "Mais" tem "Ajuda e chamados" e "Relatar um problema"');
  await page.waitForTimeout(250); await page.screenshot({ path: OUT + 'c_mais_mobile.png' });
  await page.tap('dialog .mais-folha a:has-text("Relatar um problema")'); await page.waitForSelector('dialog .ch-tipos');
  await page.waitForTimeout(350);
  const box = await page.evaluate(() => { const d = document.querySelector('dialog.modal').getBoundingClientRect(); return { w: Math.round(d.width), W: window.innerWidth, sw: document.documentElement.scrollWidth }; });
  ok(box.w <= box.W && box.sw <= box.W + 1, 'formulário cabe na tela do celular', box);
  await page.screenshot({ path: OUT + 'c_form_mobile.png' });
  await page.fill('dialog #titulo', 'Agenda aperta no celular'); await page.fill('dialog #descricao', 'Os horários ficam espremidos e não dá para ler o nome.');
  await page.check('dialog input[value="estrutura"]');
  await page.tap('dialog [data-acao="enviar"]'); await page.waitForURL(/#\/chamados\/\d+/); await page.waitForSelector('.ch-conversa');
  ok(await semRolagem(page), 'conversa sem rolagem horizontal');
  const idm = Number(page.url().match(/chamados\/(\d+)/)[1]);
  await cm('POST', `admin/chamados/${idm}/mensagens`, { texto: 'Obrigado pelo aviso! Vamos ajustar.' });
  await page.goto(BASE + '#/agenda'); await page.reload(); await page.waitForSelector('.nav-inf');
  ok(await page.locator('.nav-inf [data-mais-ponto]').isVisible(), 'pontinho no botão "Mais" quando há resposta nova');
  await page.screenshot({ path: OUT + 'c_detalhe_mobile.png', fullPage: true });
  await ctx.close();
}

await browser.close();
sql(`DELETE FROM usuarios WHERE username='cmtest_admin'`);
console.log('erros JS:', erros.length ? erros : 'nenhum'); ok(erros.length === 0, 'sem erros de JavaScript');
console.log(`\n${total - falhas}/${total} verificações passaram` + (falhas ? ` — ${falhas} FALHARAM` : ''));
process.exit(falhas ? 1 : 0);
