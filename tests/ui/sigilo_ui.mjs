// Teste de interface do sigilo das anotações, do vínculo profissional-login e do histórico de atividades. Uso: node sigilo_ui.mjs
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { randomBytes, createHash, pbkdf2Sync } from 'node:crypto';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
import { API, BASE, axeFonte, sql, hojeBR } from '../lib/ambiente.mjs';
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

const hojeISO = hojeBR;
const somar = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

console.log('== preparar: dona, sócia, dois pacientes ==');
const donoCtx = await novoCtx(); const emailDona = `dona${Date.now()}@teste.local`;
let r = await api(donoCtx, 'POST', 'auth/cadastro', { nome: 'Dora Dona', email: emailDona, senha: 'Senha-Forte-123', consultorio: 'Consultório da Dora', aceite: true });
const csrf = r.d.csrf; const contaId = Number(sql(`SELECT conta_id FROM psi_usuarios WHERE email='${emailDona}'`));
await fetch(API + `admin/contas/${contaId}/acessos`, { method: 'POST', headers: { Authorization: basic, 'Content-Type': 'application/json' }, body: JSON.stringify({ extras: 1 }) });
const emailSocia = `socia${Date.now()}@teste.local`;
r = await api(donoCtx, 'POST', 'usuarios', { nome: 'Sofia Sócia', email: emailSocia, papel: 'administrador' }, csrf); const idSocia = r.d.item.id;
const tok = randomBytes(32).toString('hex');
sql(`UPDATE psi_tokens SET usado_em=UTC_TIMESTAMP() WHERE usuario_id=${idSocia} AND tipo='convite' AND usado_em IS NULL`);
sql(`INSERT INTO psi_tokens (usuario_id, tipo, token_hash, expira_em, criado_em) VALUES (${idSocia},'convite','${createHash('sha256').update(tok).digest('hex')}',DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 DAY),UTC_TIMESTAMP())`);
{ const c = await novoCtx(); r = await api(c, 'POST', 'auth/convite', { token: tok, senha: 'Senha-Forte-123', aceite: true }); ok(r.s === 200, 'a sócia aceita o convite'); await c.close(); }
r = await api(donoCtx, 'GET', 'profissionais'); const profDona = r.d.itens[0].id;
r = await api(donoCtx, 'POST', 'profissionais', { nome: 'Sofia Sócia', crp: '06/1', usuarioId: idSocia }, csrf); const profSocia = r.d.id;
r = await api(donoCtx, 'POST', 'pacientes', { nome: 'Paciente da Dona', profissionalId: profDona }, csrf); const pDona = r.d.id;
r = await api(donoCtx, 'POST', 'pacientes', { nome: 'Paciente da Sócia', profissionalId: profSocia }, csrf); const pSocia = r.d.id;
const dia = somar(hojeISO(), -1);
r = await api(donoCtx, 'POST', 'agenda', { tipo: 'sessao', pacienteId: pDona, inicio: `${dia} 10:00`, profissionalId: profDona, ignorarConflitos: true }, csrf); const sDona = r.d.id;
ok(!!sDona, 'sessão criada para a paciente da dona');

console.log('== dona escreve pela tela e decide compartilhar ==');
const pg = await donoCtx.newPage(); pg.on('pageerror', (e) => erros.push(e.message));
await pg.goto(BASE + `#/pacientes/${pDona}`); await pg.waitForTimeout(1500);
await pg.locator('[data-nova-nota]').click(); await pg.waitForTimeout(500);
const dlg = pg.locator('dialog[open]');
ok(await dlg.locator('#nota-comp').isVisible() && !(await dlg.locator('#nota-comp').isChecked()), 'a janela da anotação oferece "Compartilhar com a equipe clínica", desmarcado por padrão');
ok(/Por padrão, só você vê/.test(await dlg.innerText()), 'o texto explica que, por padrão, só o autor vê');
await axe(pg, 'janela de anotação com opção de compartilhar');
await dlg.locator('#nota-texto').fill('Reservado: conversa sobre o luto; combinado revisar o plano na próxima sessão.');
await dlg.locator('[data-acao=salvar]').click(); await pg.waitForTimeout(1500);
let t = await pg.locator('#conteudo').innerText();
ok(/Reservado: conversa sobre o luto/.test(t) && !/Compartilhada com a equipe/.test(t), 'a anotação aparece para a autora, sem selo de compartilhada', t.slice(0, 150));

console.log('== sócia: a anotação da dona não aparece ==');
const sCtx = await novoCtx(); await api(sCtx, 'POST', 'auth/entrar', { email: emailSocia, senha: 'Senha-Forte-123' });
const ps = await sCtx.newPage(); ps.on('pageerror', (e) => erros.push(e.message));
await ps.goto(BASE + `#/pacientes/${pDona}`); await ps.waitForTimeout(1500);
t = await ps.locator('#conteudo').innerText();
ok(!/luto/.test(t) && /Há 1 anotação de outros profissionais da equipe/.test(t), 'a sócia não lê o texto e vê o aviso de 1 anotação de outros profissionais', t.slice(0, 400));
await axe(ps, 'ficha do paciente com anotação oculta');

console.log('== dona compartilha: a sócia lê, mas só em leitura ==');
r = await api(donoCtx, 'GET', `pacientes/${pDona}/anotacoes`); const nid = r.d.itens[0].id;
r = await api(donoCtx, 'PUT', `anotacoes/${nid}/compartilhar`, { compartilhada: true }, csrf); ok(r.s === 200, 'compartilha pela API');
await ps.reload(); await ps.waitForTimeout(1500);
t = await ps.locator('#conteudo').innerText();
ok(/luto/.test(t) && /Escrita por Dora Dona · compartilhada com a equipe/.test(t), 'a sócia passa a ver o texto, marcado como escrito pela dona', t.slice(0, 400));
await ps.locator('[data-nota]').first().click(); await ps.waitForTimeout(600);
const dlgS = ps.locator('dialog[open]'); const textoS = await dlgS.innerText();
ok(/Escrita por Dora Dona/.test(textoS) && /Só ela\(e\) pode alterar/.test(textoS), 'a janela da sócia diz de quem é e que só o autor altera');
ok(await dlgS.locator('#nota-texto').getAttribute('readonly') !== null && (await dlgS.locator('[data-acao=salvar]').count()) === 0 && (await dlgS.locator('[data-acao=apagar]').count()) === 0, 'em leitura: sem salvar e sem apagar');
await axe(ps, 'janela da anotação em leitura (autor: outra pessoa)');
await dlgS.locator('[data-acao=cancelar]').click(); await ps.waitForTimeout(300);

console.log('== configurações: login vinculado ao profissional ==');
await pg.goto(BASE + '#/config/profissionais'); await pg.waitForTimeout(1500);
await pg.locator('[data-edit]').nth(1).click(); await pg.waitForTimeout(500);
const sel = pg.locator('dialog[open] #usuarioId');
ok(await sel.isVisible() && (await sel.inputValue()) === String(idSocia), 'a edição do profissional mostra o login vinculado (a sócia)', await sel.inputValue().catch(() => null));
ok(/vê as anotações dos pacientes deste profissional/.test(await pg.locator('dialog[open]').innerText()), 'e explica o efeito do vínculo');
await axe(pg, 'janela de profissional com login vinculado');
await pg.locator('dialog[open] [data-acao=cancelar]').click();

console.log('== histórico de atividades ==');
const menu = await pg.locator('.lateral a[data-nav=atividades], .nav-inf a[data-nav=atividades]').count();
ok(menu >= 1, 'o menu mostra "Histórico de atividades" para quem administra');
await pg.goto(BASE + '#/atividades'); await pg.waitForTimeout(1800);
t = await pg.locator('#conteudo').innerText();
ok(/Histórico de atividades/.test(t) && /Dora Dona/.test(t) && /escreveu uma anotação sobre\s*Paciente da Dona/.test(t.replace(/\n/g, ' ')), 'a tela lista as atividades com nome de quem fez e do paciente', t.slice(0, 500));
ok(!/luto/.test(t), 'e não mostra o conteúdo da anotação');
ok(/Sensível/.test(t), 'eventos sensíveis ganham selo');
await axe(pg, 'Histórico de atividades');
await pg.selectOption('#ativ-pessoa', String(idSocia)); await pg.waitForTimeout(900);
t = await pg.locator('#conteudo').innerText(); ok(!/Dora Dona escreveu/.test(t.replace(/\n/g, ' ')), 'o filtro por pessoa esconde o que a dona fez');
await pg.selectOption('#ativ-pessoa', ''); await pg.locator('#ativ-sens').check(); await pg.waitForTimeout(900);
const itens = await pg.locator('.ativs .linha').count(); const selos = await pg.locator('.ativs .linha', { hasText: 'Sensível' }).count(); ok(itens > 0 && itens === selos, 'o filtro "só sensíveis" mostra apenas eventos sensíveis', [itens, selos]);

console.log('== celular ==');
const mob = await novoCtx({ width: 390, height: 800 }); await api(mob, 'POST', 'auth/entrar', { email: emailDona, senha: 'Senha-Forte-123' });
const pm = await mob.newPage(); await pm.goto(BASE + '#/atividades'); await pm.waitForTimeout(1500);
ok(!(await pm.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'no celular o histórico não rola para o lado');
await axe(pm, 'Histórico de atividades (celular)');
await mob.close();

ok(erros.length === 0, 'nenhum erro de JavaScript na tela', erros);
await b.close();
console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
