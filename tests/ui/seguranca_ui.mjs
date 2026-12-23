// Teste de interface da segurança do acesso: verificação em duas etapas (ativar, entrar com código, exigência pela conta) e dispositivos conectados. Uso: node seguranca_ui.mjs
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

import { createHmac } from 'node:crypto';
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32dec = (s) => { let bits = ''; for (const c of s.replace(/[^A-Z2-7]/gi, '').toUpperCase()) bits += B32.indexOf(c).toString(2).padStart(5, '0'); const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); };
const totp = (seg, passo) => { const buf = Buffer.alloc(8); buf.writeBigUInt64BE(BigInt(passo)); const h = createHmac('sha1', b32dec(seg)).update(buf).digest(); const o = h[19] & 15; const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]; return String(n % 1000000).padStart(6, '0'); };
const passoAgora = () => Math.floor(Date.now() / 1000 / 30);
const SENHA = 'Senha-Forte-123';

console.log('== preparar: dona e sócia ==');
const donoCtx = await novoCtx(); const emailDona = `dona${Date.now()}@teste.local`;
let r = await api(donoCtx, 'POST', 'auth/cadastro', { nome: 'Dora Dona', email: emailDona, senha: SENHA, consultorio: 'Consultório da Dora', aceite: true });
const csrf = r.d.csrf; const contaId = Number(sql(`SELECT conta_id FROM psi_usuarios WHERE email='${emailDona}'`));
await fetch(API + `admin/contas/${contaId}/acessos`, { method: 'POST', headers: { Authorization: basic, 'Content-Type': 'application/json' }, body: JSON.stringify({ extras: 1 }) });
const emailSocia = `socia${Date.now()}@teste.local`;
r = await api(donoCtx, 'POST', 'usuarios', { nome: 'Sofia Sócia', email: emailSocia, papel: 'administrador' }, csrf); const idSocia = r.d.item.id;
{ const tok = randomBytes(32).toString('hex');
  sql(`UPDATE psi_tokens SET usado_em=UTC_TIMESTAMP() WHERE usuario_id=${idSocia} AND tipo='convite' AND usado_em IS NULL`);
  sql(`INSERT INTO psi_tokens (usuario_id, tipo, token_hash, expira_em, criado_em) VALUES (${idSocia},'convite','${createHash('sha256').update(tok).digest('hex')}',DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 DAY),UTC_TIMESTAMP())`);
  const c = await novoCtx(); r = await api(c, 'POST', 'auth/convite', { token: tok, senha: SENHA, aceite: true }); ok(r.s === 200, 'a sócia aceita o convite'); await c.close(); }

console.log('== ativar pela tela ==');
const pg = await donoCtx.newPage(); pg.on('pageerror', (e) => erros.push(e.message));
await pg.goto(BASE + '#/config/conta'); await pg.waitForTimeout(1800);
let t = await pg.locator('#conteudo').innerText();
ok(/Verificação em duas etapas/.test(t) && /Desativada/.test(t) && /Dispositivos conectados/.test(t) && /Este dispositivo/.test(t), 'Minha conta mostra a verificação (desativada) e os dispositivos conectados', t.slice(0, 200));
await axe(pg, 'Minha conta com segurança (desktop)');
await pg.locator('[data-ativar]').click(); await pg.waitForTimeout(500);
await axe(pg, 'janela: confirmar a senha');
await pg.fill('dialog[open] #senha', 'senha-errada-1'); await pg.locator('dialog[open] [data-acao=ok]').click(); await pg.waitForTimeout(900);
ok(/A senha está incorreta/.test(await pg.locator('dialog[open]').innerText()), 'senha errada mostra o erro e não avança');
await pg.fill('dialog[open] #senha', SENHA); await pg.locator('dialog[open] [data-acao=ok]').click(); await pg.waitForTimeout(1200);
const svgOk = await pg.locator('dialog[open] #qr svg').count(); const caixa = await pg.locator('dialog[open] #qr svg').boundingBox();
ok(svgOk === 1 && caixa && caixa.width > 120, 'o QR é desenhado na própria tela', caixa);
const segredo = (await pg.locator('#chave-2fa').innerText()).replace(/\s/g, ''); ok(/^[A-Z2-7]{32}$/.test(segredo), 'e a chave de configuração aparece para digitar à mão', segredo);
await axe(pg, 'janela: QR e código');
await pg.fill('dialog[open] #codigo', '000000'); await pg.locator('dialog[open] [data-acao=ok]').click(); await pg.waitForTimeout(900);
ok(/não confere/.test(await pg.locator('dialog[open]').innerText()), 'código errado não ativa');
const passoAtivacao = passoAgora();
await pg.fill('dialog[open] #codigo', totp(segredo, passoAtivacao)); await pg.locator('dialog[open] [data-acao=ok]').click(); await pg.waitForTimeout(1500);
const dlg = pg.locator('dialog[open]'); const textoCod = await dlg.innerText();
ok(/Guarde seus códigos de recuperação/.test(textoCod) && (await dlg.locator('.codigos-2fa li').count()) === 8, 'mostra 8 códigos de recuperação', textoCod.slice(0, 120));
ok(await dlg.locator('[data-acao=fechar]').isDisabled(), '"Concluir" só libera depois de marcar que guardou os códigos');
await axe(pg, 'janela: códigos de recuperação');
const codigos = await dlg.locator('.codigos-2fa li').allInnerTexts();
await dlg.locator('#guardei').check(); await dlg.locator('[data-acao=fechar]').click(); await pg.waitForTimeout(1200);
t = await pg.locator('#conteudo').innerText(); ok(/Ativa/.test(t) && /Códigos de recuperação restantes: 8 de 8/.test(t), 'o cartão passa a "Ativa" com 8 códigos restantes', t.slice(0, 400));

console.log('== entrar pela tela com o código ==');
const ctx2 = await novoCtx(); const p2 = await ctx2.newPage(); p2.on('pageerror', (e) => erros.push(e.message));
await p2.goto(BASE + '#/entrar'); await p2.waitForTimeout(1200);
await p2.fill('#email', emailDona); await p2.fill('#senha', SENHA); await p2.click('button[type=submit]'); await p2.waitForTimeout(1500);
ok(/Verificação em duas etapas/.test(await p2.locator('h1').first().innerText()), 'só com a senha, a tela pede o código');
ok(await p2.locator('#codigo').getAttribute('autocomplete') === 'one-time-code', 'o campo aceita o código sugerido pelo celular (one-time-code)');
await axe(p2, 'tela do código (login)');
await p2.fill('#codigo', '123456'); await p2.click('button[type=submit]'); await p2.waitForTimeout(1000);
ok(/não confere/.test(await p2.locator('.erro-form').innerText()), 'código errado mostra o erro');
await p2.fill('#codigo', totp(segredo, passoAtivacao + 1)); await p2.click('button[type=submit]'); await p2.waitForTimeout(2000);
ok(/#\/inicio/.test(p2.url()) && /Olá, Dora/.test(await p2.locator('#conteudo').innerText()), 'código certo entra no sistema', p2.url());

console.log('== dispositivos conectados ==');
await pg.reload(); await pg.waitForTimeout(1800);
t = await pg.locator('#conteudo').innerText(); ok((await pg.locator('[data-encerrar-um]').count()) >= 1, 'a dona vê o segundo aparelho (o login recém-feito) com o botão "Sair deste"');
await pg.locator('[data-encerrar-um]').first().click(); await pg.waitForTimeout(1200);
ok(!(await pg.locator('[data-encerrar-um]').count()), 'depois de sair dele, só resta este dispositivo');
await p2.reload(); await p2.waitForTimeout(1500); { const quem = await api(ctx2, 'GET', 'auth/eu'); ok(quem.d.logado === false, 'e o outro aparelho deixou de ter sessão no servidor', [quem.d.logado, p2.url(), (await api(donoCtx, 'GET', 'auth/sessoes')).d.itens]); }
ok(/#\/entrar/.test(p2.url()) || /Entrar/.test(await p2.locator('h1').first().innerText()), 'e a tela dele voltou para a entrada', [p2.url(), await p2.locator('h1').first().innerText()]);

console.log('== a conta exige a verificação ==');
await pg.goto(BASE + '#/acessos'); await pg.waitForTimeout(1500);
ok(await pg.locator('#exigir-2fa').isVisible(), 'a tela Equipe mostra "Exigir verificação em duas etapas" para o dono');
await axe(pg, 'Equipe e acessos com a segurança da equipe');
await pg.locator('#exigir-2fa').check(); await pg.waitForTimeout(1500);
ok(await pg.locator('#exigir-2fa').isChecked(), 'o dono liga a exigência');
const sCtx = await novoCtx(); const ps = await sCtx.newPage(); ps.on('pageerror', (e) => erros.push(e.message));
await ps.goto(BASE + '#/entrar'); await ps.waitForTimeout(1000);
await ps.fill('#email', emailSocia); await ps.fill('#senha', SENHA); await ps.click('button[type=submit]'); await ps.waitForTimeout(2200);
ok(/#\/config\/conta/.test(ps.url()), 'a sócia, sem 2FA, é levada direto para Minha conta', [ps.url(), await ps.locator('.erro-form').innerText().catch(() => null), await ps.locator('body').innerText().then((x) => x.slice(0, 200))]);
t = await ps.locator('#conteudo').innerText(); ok(/O titular da conta exige a verificação em duas etapas/.test(t), 'com o aviso do motivo', t.slice(0, 300));
await ps.goto(BASE + '#/pacientes'); await ps.waitForTimeout(1200); ok(/#\/config\/conta/.test(ps.url()), 'e não consegue abrir outras telas até ativar', ps.url());
await axe(ps, 'Minha conta com ativação exigida');
// ela ativa pela tela
await ps.locator('[data-ativar]').click(); await ps.waitForTimeout(500);
await ps.fill('dialog[open] #senha', SENHA); await ps.locator('dialog[open] [data-acao=ok]').click(); await ps.waitForTimeout(1200);
const segS = (await ps.locator('#chave-2fa').innerText()).replace(/\s/g, '');
await ps.fill('dialog[open] #codigo', totp(segS, passoAgora())); await ps.locator('dialog[open] [data-acao=ok]').click(); await ps.waitForTimeout(1500);
await ps.locator('dialog[open] #guardei').check(); await ps.locator('dialog[open] [data-acao=fechar]').click(); await ps.waitForTimeout(2000);
ok(/#\/inicio/.test(ps.url()), 'depois de ativar, a sócia segue para o Início e volta a usar o sistema', ps.url());
await ps.goto(BASE + '#/pacientes'); await ps.waitForTimeout(1200); ok(/#\/pacientes/.test(ps.url()), 'as telas voltam a abrir');
await pg.reload(); await pg.waitForTimeout(1800);   // a lista foi carregada antes de a sócia ativar
ok((await pg.locator('.linha', { hasText: 'Sofia' }).innerText()).includes('2FA ativo'), 'a lista da equipe mostra que a sócia tem 2FA ativo');
await pg.locator('[data-editar]', { hasText: 'Sofia' }).click(); await pg.waitForTimeout(500);
ok(await pg.locator('dialog[open] [data-acao=zerar2fa]').isVisible(), 'o dono vê a ação "Zerar verificação em 2 etapas" na janela da sócia', [await pg.locator('dialog').count(), await pg.locator('dialog[open]').innerText().catch(() => 'sem janela'), pg.url()]);
await pg.locator('dialog[open] [data-acao=fechar]').click(); await pg.waitForTimeout(300);
await pg.locator('#exigir-2fa').uncheck(); await pg.waitForTimeout(1200);

console.log('== celular ==');
const mob = await novoCtx({ width: 390, height: 800 });
const sessM = await api(mob, 'POST', 'auth/entrar', { email: emailSocia, senha: SENHA });   // a sócia tem 2FA: recebe o desafio
ok(sessM.d.doisFatores === true, 'pela API, quem tem 2FA recebe o desafio em vez da sessão');
{ const x = await api(mob, 'POST', 'auth/entrar/2fa', { desafio: sessM.d.desafio, codigo: totp(segS, passoAgora() + 1) }); ok(x.s === 200, 'e o código abre a sessão'); }
const pm = await mob.newPage(); await pm.goto(BASE + '#/config/conta'); await pm.waitForTimeout(1800);
ok(!(await pm.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'no celular Minha conta não rola para o lado');
await axe(pm, 'Minha conta com segurança (celular)');
await pm.locator('[data-novos]').click(); await pm.waitForTimeout(500); await axe(pm, 'janela: novos códigos (celular)');
await mob.close();

ok(erros.length === 0, 'nenhum erro de JavaScript na tela', erros);
await b.close();
console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
