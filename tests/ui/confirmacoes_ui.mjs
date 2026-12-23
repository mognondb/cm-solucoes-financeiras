// Teste de interface das confirmações de sessão (fila de amanhã) e da chave Pix na cobrança. Uso: node confirmacoes_ui.mjs
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { randomBytes, createHash, pbkdf2Sync } from 'node:crypto';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
import { API, BASE, axeFonte, sql } from '../lib/ambiente.mjs';
const AXE = axeFonte();
let falhas = 0, total = 0;
const ok = (c, m, x) => { total++; if (!c) { falhas++; console.log('  FALHOU:', m, x !== undefined ? JSON.stringify(x).slice(0, 300) : ''); } else console.log('  ok:', m); };

// admin da CM para liberar acessos extras
const salt = randomBytes(16); sql(`DELETE FROM usuarios WHERE username='cmtest_admin'`);
sql(`INSERT INTO usuarios (username, nome, email, papel, ativo, salt_hex, hash_hex, criado_em, atualizado_em) VALUES ('cmtest_admin','Admin de teste','a@teste.local','admin',1,'${salt.toString('hex')}','${pbkdf2Sync('senha-admin', salt, 100000, 32, 'sha256').toString('hex')}',NOW(),NOW())`);
sql('DELETE FROM psi_tentativas');
const basic = 'Basic ' + Buffer.from('cmtest_admin:senha-admin').toString('base64');

const b = await chromium.launch();
const erros = [];
async function novoCtx(viewport = { width: 1280, height: 860 }) { const c = await b.newContext({ viewport, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }); return c; }
async function api(ctx, metodo, rota, dados, csrf) {
  const r = await ctx.request.fetch(API + rota, { method: metodo, headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-Token': csrf } : {}) }, data: dados === undefined ? undefined : JSON.stringify(dados) });
  return { s: r.status(), d: await r.json().catch(() => ({})) };
}
async function axe(pg, rotulo) {
  await pg.evaluate(AXE);
  const v = await pg.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((x) => x.id + ': ' + x.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')));
  ok(v.length === 0, `acessibilidade (axe): ${rotulo}`, v);
}

const somar = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

console.log('== preparar: conta, pacientes e sessões de amanhã ==');
const donoCtx = await novoCtx(); const emailDona = `dona${Date.now()}@teste.local`;
let r = await api(donoCtx, 'POST', 'auth/cadastro', { nome: 'Dora Dona', email: emailDona, senha: 'Senha-Forte-123', consultorio: 'Consultório da Dora', aceite: true });
const csrf = r.d.csrf;
r = await api(donoCtx, 'GET', 'confirmacoes'); const amanha = r.d.amanha;
const pac = async (nome, telefone) => (await api(donoCtx, 'POST', 'pacientes', { nome, telefone, modalidade: 'sessao', valorSessao: 15000 }, csrf)).d.id;
const pAna = await pac('Ana Lima', '(48) 99999-1111'); const pBia = await pac('Bia Souza', '(48) 98888-2222'); const pCaio = await pac('Caio Sem Telefone', null);
const sess = async (p, hora) => (await api(donoCtx, 'POST', 'agenda', { tipo: 'sessao', pacienteId: p, inicio: `${amanha} ${hora}`, ignorarConflitos: true }, csrf)).d.id;
await sess(pAna, '09:00'); await sess(pBia, '10:00'); await sess(pCaio, '11:00');
// uma cobrança em aberto da Ana, para testar a chave Pix na mensagem
r = await api(donoCtx, 'POST', 'lancamentos', { tipo: 'receber', descricao: 'Sessão de novembro', valor: 15000, vencimento: somar(amanha, -20), pacienteId: pAna }, csrf); ok(r.s === 200, 'cobrança em aberto criada para a Ana', r.d);

const pg = await donoCtx.newPage(); pg.on('pageerror', (e) => erros.push(e.message));
await pg.addInitScript(() => { window.__abertos = []; window.open = (u) => { window.__abertos.push(u); return null; }; });

console.log('== início mostra o resumo de amanhã ==');
await pg.goto(BASE + '#/inicio'); await pg.waitForTimeout(1800);
let t = await pg.locator('#conteudo').innerText();
ok(/Confirmações de amanhã/.test(t) && /3\s+sessões amanhã/.test(t) && /3\s+sem aviso/.test(t), 'o Início traz o cartão "Confirmações de amanhã"', t.slice(0, 600));

console.log('== fila de confirmações ==');
ok((await pg.locator('.lateral a[data-nav=confirmacoes], .nav-inf a[data-nav=confirmacoes]').count()) >= 1, 'o menu tem "Confirmações"');
await pg.goto(BASE + '#/confirmacoes'); await pg.waitForTimeout(1500);
t = await pg.locator('#conteudo').innerText();
ok(/Confirmações/.test(t) && /Amanhã/.test(t) && /Ana Lima/.test(t) && /Bia Souza/.test(t) && /Caio Sem Telefone/.test(t), 'lista as 3 sessões de amanhã', t.slice(0, 500));
ok(/Sem telefone/.test(t) && /cadastrar o telefone/.test(t), 'quem não tem telefone aparece com o aviso e o atalho para cadastrar');
ok(/3\s+sessões/.test(t) && /3\s+sem aviso/.test(t), 'o resumo mostra 3 sem aviso');
await axe(pg, 'Confirmações (desktop)');

await pg.locator('[data-avisar]').first().click(); await pg.waitForTimeout(1200);
let abertos = await pg.evaluate(() => window.__abertos);
ok(abertos.length === 1 && /^https:\/\/wa\.me\/5548999991111\?text=/.test(abertos[0]), 'avisar abre o WhatsApp da Ana com o número certo', abertos);
const msg = decodeURIComponent((abertos[0] || '').split('text=')[1] || '');
ok(/Olá, Ana!/.test(msg) && /Confirmando nossa sessão/.test(msg) && /às 09:00/.test(msg), 'e a mensagem pronta traz nome, dia e hora', msg);
t = await pg.locator('#conteudo').innerText();
ok(/Avisado às \d{2}:\d{2}/.test(t) && /2\s+sem aviso/.test(t) && /1\s+avisada/.test(t), 'a Ana fica marcada como avisada e o resumo muda', t.slice(0, 400));
await pg.locator('[data-proximo]').click(); await pg.waitForTimeout(1200);
abertos = await pg.evaluate(() => window.__abertos);
ok(abertos.length === 2 && /wa\.me\/5548988882222/.test(abertos[1]), '"Avisar o próximo" abre a Bia (pula quem não tem telefone)', abertos.slice(1));
t = await pg.locator('#conteudo').innerText(); ok(!(await pg.locator('[data-proximo]').count()), 'sem próximo com telefone, o botão some', t.slice(0, 200));
await pg.locator('.linha', { hasText: 'Ana Lima' }).locator('[data-confirmou]').click(); await pg.waitForTimeout(1200);
t = await pg.locator('#conteudo').innerText(); ok(/Confirmada/.test(t) && /1\s+confirmada/.test(t), 'marcar "Confirmou" muda a situação e o resumo', t.slice(0, 400));
await pg.locator('.linha', { hasText: 'Bia Souza' }).locator('[data-desfazer-aviso]').click(); await pg.waitForTimeout(1000);
t = await pg.locator('#conteudo').innerText(); ok(/2\s+sem aviso/.test(t), 'desfazer o aviso devolve a Bia para "sem aviso"');
await axe(pg, 'Confirmações com avisos e confirmação');

console.log('== navegar entre os dias ==');
await pg.locator('[data-dia]', { hasText: 'Dia seguinte' }).click(); await pg.waitForTimeout(1200);
ok(pg.url().endsWith('/confirmacoes/' + somar(amanha, 1)), 'o endereço guarda o dia escolhido', pg.url());
t = await pg.locator('#conteudo').innerText(); ok(/Nenhuma sessão para confirmar/.test(t) && /Ir para amanhã/.test(t), 'dia sem sessões mostra mensagem e o atalho para amanhã');
await pg.locator('[data-dia]', { hasText: 'Ir para amanhã' }).click(); await pg.waitForTimeout(1000);
t = await pg.locator('#conteudo').innerText(); ok(/Ana Lima/.test(t), 'volta para amanhã');

console.log('== chave Pix na mensagem de cobrança ==');
await pg.goto(BASE + '#/config/agenda'); await pg.waitForTimeout(1500);
ok(await pg.locator('#pix_chave').isVisible(), 'Configurações → Agenda e cobrança tem o campo da chave Pix');
await pg.fill('#pix_chave', 'dora@consultorio.com.br'); await pg.locator('form button[type=submit]').click(); await pg.waitForTimeout(1200);
await pg.goto(BASE + `#/pacientes/${pAna}`); await pg.waitForTimeout(1500);
await pg.evaluate(() => { window.__abertos = []; });
await pg.locator('[data-cobrar]').click(); await pg.waitForTimeout(1500);
const aberto2 = (await pg.evaluate(() => window.__abertos));
const msg2 = decodeURIComponent((aberto2[0] || '').split('text=')[1] || '');
ok(/Chave Pix: dora@consultorio\.com\.br\./.test(msg2), 'a mensagem de cobrança leva "Chave Pix: ..." quando a chave está cadastrada', msg2);
await pg.goto(BASE + '#/config/agenda'); await pg.waitForTimeout(1200);
await pg.fill('#pix_chave', ''); await pg.locator('form button[type=submit]').click(); await pg.waitForTimeout(1200);
await pg.goto(BASE + `#/pacientes/${pAna}`); await pg.waitForTimeout(1500);
await pg.evaluate(() => { window.__abertos = []; }); await pg.locator('[data-cobrar]').click(); await pg.waitForTimeout(1500);
const msg3 = decodeURIComponent(((await pg.evaluate(() => window.__abertos))[0] || '').split('text=')[1] || '');
ok(!/Pix/.test(msg3) && /Se já pagou, desconsidere\. Qualquer dúvida/.test(msg3), 'sem chave, a mensagem fica como antes (sem o marcador solto)', msg3);

console.log('== celular ==');
const mob = await novoCtx({ width: 390, height: 800 }); await api(mob, 'POST', 'auth/entrar', { email: emailDona, senha: 'Senha-Forte-123' });
const pm = await mob.newPage(); await pm.goto(BASE + '#/confirmacoes'); await pm.waitForTimeout(1600);
ok(!(await pm.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'no celular a fila não rola para o lado');
await axe(pm, 'Confirmações (celular)');
await pm.goto(BASE + '#/inicio'); await pm.waitForTimeout(1500); await axe(pm, 'Início com o cartão de confirmações (celular)');
await mob.close();

ok(erros.length === 0, 'nenhum erro de JavaScript na tela', erros);
await b.close();
console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
