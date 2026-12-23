// Teste de interface da anonimização de paciente (LGPD) e do aviso de edição simultânea. Uso: node anonimizar_ui.mjs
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

const SENHA = 'Senha-Forte-123';
console.log('== preparar: dona e sócia ==');
const donoCtx = await novoCtx(); const emailDona = `dona${Date.now()}@teste.local`;
let r = await api(donoCtx, 'POST', 'auth/cadastro', { nome: 'Dora Dona', email: emailDona, senha: SENHA, consultorio: 'Consultório da Dora', aceite: true });
const csrf = r.d.csrf; const contaId = Number(sql(`SELECT conta_id FROM psi_usuarios WHERE email='${emailDona}'`));
await fetch(API + `admin/contas/${contaId}/acessos`, { method: 'POST', headers: { Authorization: basic, 'Content-Type': 'application/json' }, body: JSON.stringify({ extras: 2 }) });
async function convidar(papel, nome) {
  const email = `${papel}${Date.now()}${Math.floor(Math.random() * 999)}@teste.local`;
  const x = await api(donoCtx, 'POST', 'usuarios', { nome, email, papel }, csrf); const id = x.d.item.id; const tok = randomBytes(32).toString('hex');
  sql(`UPDATE psi_tokens SET usado_em=UTC_TIMESTAMP() WHERE usuario_id=${id} AND tipo='convite' AND usado_em IS NULL`);
  sql(`INSERT INTO psi_tokens (usuario_id, tipo, token_hash, expira_em, criado_em) VALUES (${id},'convite','${createHash('sha256').update(tok).digest('hex')}',DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 DAY),UTC_TIMESTAMP())`);
  const c = await novoCtx(); const a = await api(c, 'POST', 'auth/convite', { token: tok, senha: SENHA, aceite: true }); ok(a.s === 200, `${nome} aceita o convite`); return { c, email };
}
const socia = await convidar('administrador', 'Sofia Sócia'); const secre = await convidar('secretaria', 'Sônia Secretária');
const pac = (await api(donoCtx, 'POST', 'pacientes', { nome: 'Fulana Para Anonimizar', cpf: '529.982.247-25', telefone: '(48) 99999-1111', modalidade: 'sessao', valorSessao: 10000 }, csrf)).d.id;
const pac2 = (await api(donoCtx, 'POST', 'pacientes', { nome: 'Paciente Disputado', modalidade: 'sessao', valorSessao: 10000 }, csrf)).d.id;

console.log('== quem não pode não vê o botão ==');
const ps = await secre.c.newPage(); ps.on('pageerror', (e) => erros.push(e.message));
await api(secre.c, 'POST', 'auth/entrar', { email: secre.email, senha: SENHA });
await ps.goto(BASE + `#/pacientes/${pac}`); await ps.waitForTimeout(1800);
ok((await ps.locator('[data-editar]').count()) === 1 && (await ps.locator('[data-anonimizar]').count()) === 0, 'a secretária edita o cadastro mas não vê "Anonimizar (LGPD)"');

console.log('== anonimizar pela tela ==');
const pg = await donoCtx.newPage(); pg.on('pageerror', (e) => erros.push(e.message));
await pg.goto(BASE + `#/pacientes/${pac}`); await pg.waitForTimeout(1800);
ok(await pg.locator('[data-anonimizar]').isVisible(), 'a dona vê "Anonimizar (LGPD)" na ficha');
await pg.locator('[data-anonimizar]').click(); await pg.waitForTimeout(500);
const dlg = pg.locator('dialog[open]'); const tx = await dlg.innerText();
ok(/Não tem volta/.test(tx) && /recibos já emitidos não mudam/.test(tx) && /todas as anotações das sessões/.test(tx), 'a janela explica o que apaga, o que fica e que não tem volta', tx.slice(0, 240));
await axe(pg, 'janela de anonimização');
await dlg.locator('#confirmacao').fill('anonimizar'); await dlg.locator('[data-acao=ok]').click(); await pg.waitForTimeout(900);
ok(/Digite ANONIMIZAR/.test(await dlg.innerText()), 'a palavra errada não passa');
await dlg.locator('#confirmacao').fill('ANONIMIZAR'); await dlg.locator('[data-acao=ok]').click(); await pg.waitForTimeout(1800);
ok(/#\/pacientes$/.test(pg.url()), 'depois de anonimizar volta para a lista de pacientes', pg.url());
await pg.goto(BASE + `#/pacientes/${pac}`); await pg.waitForTimeout(1800);
let t = await pg.locator('#conteudo').innerText();
ok(/Paciente anonimizado #/.test(t) && /Cadastro anonimizado/.test(t) && !/Fulana Para Anonimizar/.test(t), 'a ficha mostra o cadastro anonimizado, sem o nome', t.slice(0, 260));
ok((await pg.locator('[data-editar]').count()) === 0 && (await pg.locator('[data-anonimizar]').count()) === 0, 'e sem os botões de editar nem de anonimizar');
await axe(pg, 'ficha de paciente anonimizado');

console.log('== edição simultânea pela tela ==');
const sp = await socia.c.newPage(); sp.on('pageerror', (e) => erros.push(e.message));
await api(socia.c, 'POST', 'auth/entrar', { email: socia.email, senha: SENHA });
await sp.goto(BASE + `#/pacientes/${pac2}`); await sp.waitForTimeout(1800);   // a sócia abre a ficha (versão antiga)
await new Promise((res) => setTimeout(res, 1300));
await pg.goto(BASE + `#/pacientes/${pac2}`); await pg.waitForTimeout(1800);
await pg.locator('[data-editar]').click(); await pg.waitForTimeout(500);
await pg.fill('dialog[open] #obs', 'Observação da Dora'); await pg.locator('dialog[open] [data-acao=salvar]').click(); await pg.waitForTimeout(1500);
await new Promise((res) => setTimeout(res, 1300));
await sp.locator('[data-editar]').click(); await sp.waitForTimeout(500);
await sp.fill('dialog[open] #obs', 'Observação da Sofia'); await sp.locator('dialog[open] [data-acao=salvar]').click(); await sp.waitForTimeout(1500);
const aviso2 = await sp.locator('dialog[open]').last().innerText();
ok(/Cadastro alterado por outra pessoa/.test(aviso2) && /Recarregar a ficha/.test(aviso2), 'a sócia, com a ficha desatualizada, recebe o aviso de que outra pessoa alterou', aviso2.slice(0, 200));
await axe(sp, 'aviso de edição simultânea');
await sp.locator('dialog[open] [data-acao=sim]').last().click(); await sp.waitForTimeout(1800);
ok(!(await sp.locator('dialog[open]').count()), 'ao recarregar, as janelas fecham');
t = await sp.locator('#conteudo').innerText(); ok(/Observação da Dora/.test(t) && !/Observação da Sofia/.test(t), 'a ficha mostra a alteração da Dora (que não foi sobrescrita)', t.slice(0, 300));

ok(erros.length === 0, 'nenhum erro de JavaScript na tela', erros);
await b.close();
console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
