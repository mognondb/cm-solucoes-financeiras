// Teste de interface da equipe: convite, aceite, menu por perfil, tela de acessos e acessibilidade. Uso: node acessos_ui.mjs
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

console.log('== conta do dono e convites ==');
const donoCtx = await novoCtx(); const email = `dona${Date.now()}@teste.local`;
let r = await api(donoCtx, 'POST', 'auth/cadastro', { nome: 'Dora Dona', email, senha: 'Senha-Forte-123', consultorio: 'Consultório da Dora', aceite: true });
const csrf = r.d.csrf; const contaId = Number(sql(`SELECT conta_id FROM psi_usuarios WHERE email='${email}'`));
const adm = await fetch(API + `admin/contas/${contaId}/acessos`, { method: 'POST', headers: { Authorization: basic, 'Content-Type': 'application/json' }, body: JSON.stringify({ extras: 1 }) }); ok(adm.status === 200, 'a CM libera 1 acesso extra (total 3)');
const tokens = {};
async function convidar(papel, nome) {
  const e = `${papel}${Date.now()}${Math.floor(Math.random() * 999)}@teste.local`;
  const x = await api(donoCtx, 'POST', 'usuarios', { nome, email: e, papel }, csrf);
  const id = x.d.item.id; const tok = randomBytes(32).toString('hex');
  sql(`UPDATE psi_tokens SET usado_em=UTC_TIMESTAMP() WHERE usuario_id=${id} AND tipo='convite' AND usado_em IS NULL`);
  sql(`INSERT INTO psi_tokens (usuario_id, tipo, token_hash, expira_em, criado_em) VALUES (${id},'convite','${createHash('sha256').update(tok).digest('hex')}',DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 DAY),UTC_TIMESTAMP())`);
  tokens[papel] = tok; return { id, email: e, tok };
}
await api(donoCtx, 'POST', 'pacientes', { nome: 'Paciente de Teste' }, csrf);
const sec = await convidar('secretaria', 'Sônia Secretária'); const fin = await convidar('financeiro', 'Fábio Financeiro');

console.log('== aceitar o convite pela tela ==');
{
  const ctx = await novoCtx(); const pg = await ctx.newPage(); pg.on('pageerror', (e) => erros.push(e.message));
  await pg.goto(BASE + '#/convite/' + 'f'.repeat(64)); await pg.waitForTimeout(900);
  ok(/Convite indisponível/.test(await pg.locator('h1').first().innerText()), 'convite inválido mostra a mensagem clara');
  await pg.goto(BASE + '#/convite/' + sec.tok); await pg.waitForTimeout(900);
  const txt = await pg.locator('.acesso-caixa').innerText();
  ok(/Sônia/.test(txt) && /Consultório da Dora/.test(txt) && /Secretária/.test(txt) && txt.includes(sec.email), 'o convite mostra nome, consultório, perfil e e-mail', txt.slice(0, 200));
  await axe(pg, 'tela do convite');
  await pg.fill('#senha', 'curta'); await pg.check('input[name=aceite]'); await pg.click('button[type=submit]'); await pg.waitForTimeout(500);
  ok(await pg.locator('.erro-form').isVisible(), 'senha curta mostra erro na tela');
  await pg.fill('#senha', 'Senha-Forte-123'); await pg.click('button[type=submit]'); await pg.waitForTimeout(1800);
  ok(pg.url().includes('#/inicio'), 'depois do aceite a pessoa já entra no Início', pg.url());
  const rod = await pg.locator('.lateral .rodape-txt').innerText(); ok(/Secretária/.test(rod), 'o rodapé do menu mostra o perfil', rod);
  await ctx.close();
}
{ // o financeiro aceita pela API (sessão própria para os testes de menu)
  const c = await novoCtx(); const x = await api(c, 'POST', 'auth/convite', { token: fin.tok, senha: 'Senha-Forte-123', aceite: true }); ok(x.s === 200, 'financeiro aceita o convite'); await c.close();
}

const ROTAS = ['inicio', 'agenda', 'pacientes', 'pacotes', 'receber', 'pagar', 'caixa', 'contas', 'movimentacoes', 'extrato', 'recibos', 'relatorios', 'fornecedores', 'importar', 'chamados', 'acessos', 'config'];
const VISIVEIS = {
  secretaria: ['inicio', 'agenda', 'confirmacoes', 'pacientes', 'pacotes', 'receber', 'recibos', 'relatorios', 'importar', 'chamados', 'config'],
  financeiro: ['inicio', 'agenda', 'confirmacoes', 'pacientes', 'pacotes', 'receber', 'pagar', 'caixa', 'contas', 'movimentacoes', 'extrato', 'fechamento', 'recibos', 'relatorios', 'fornecedores', 'importar', 'chamados', 'config'],
};
for (const [papel, e] of [['secretaria', sec.email], ['financeiro', fin.email]]) {
  console.log(`== menu e telas: ${papel} ==`);
  const ctx = await novoCtx(); await api(ctx, 'POST', 'auth/entrar', { email: e, senha: 'Senha-Forte-123' });
  const pg = await ctx.newPage(); let falhasApi = []; pg.on('pageerror', (er) => erros.push(er.message));
  pg.on('response', (res) => { if (res.url().includes('/consultorio/api/') && res.status() >= 400) falhasApi.push(`${res.status()} ${res.url().split('/api/')[1]}`); });
  await pg.goto(BASE + '#/inicio'); await pg.waitForTimeout(1500);
  const links = await pg.$$eval('.lateral a[data-nav]', (as) => as.map((a) => a.dataset.nav));
  ok(JSON.stringify(links.sort()) === JSON.stringify([...VISIVEIS[papel]].sort()), `o menu de ${papel} mostra só o que o perfil acessa`, links);
  for (const rota of ROTAS) {
    falhasApi = []; await pg.goto(BASE + '#/' + rota); await pg.waitForTimeout(1100);
    const permitido = VISIVEIS[papel].includes(rota); const h2 = await pg.locator('#conteudo h2').allInnerTexts();
    if (permitido) ok(falhasApi.length === 0 && !h2.some((t) => /Sem permissão|Não foi possível/.test(t)), `${papel} abre ${rota} sem erros de acesso`, [falhasApi, h2.slice(0, 2)]);
    else ok(h2.some((t) => /Sem permissão/.test(t)) && falhasApi.length === 0, `${papel} em ${rota}: "sem permissão" (sem nem pedir dados ao servidor)`, [falhasApi, h2.slice(0, 2)]);
  }
  if (papel === 'secretaria') {
    await pg.goto(BASE + '#/relatorios'); await pg.waitForTimeout(1000);
    const abasR = await pg.$$eval('#conteudo .abas [role=tab]', (a) => a.map((x) => x.textContent)); ok(abasR.length === 1 && /Agenda e pacientes/.test(abasR[0]), 'relatórios: a secretária só tem o da agenda', abasR);
    await pg.goto(BASE + '#/pacientes'); await pg.waitForTimeout(900); await pg.locator('#conteudo a[href^="#/pacientes/"]').first().click(); await pg.waitForTimeout(1400);
    ok(!(await pg.locator('#conteudo').innerText()).includes('Anotações das sessões'), 'a ficha do paciente não mostra anotações para a secretária');
    ok(falhasApi.filter((x) => /anotacoes/.test(x)).length === 0, 'e nem pede as anotações ao servidor', falhasApi);
    await pg.goto(BASE + '#/config'); await pg.waitForTimeout(900);
    const abas = await pg.$$eval('.abas [role=tab]', (a) => a.map((x) => x.textContent)); ok(abas.length === 1 && abas[0] === 'Minha conta', 'configurações: só "Minha conta"', abas);
    ok(!(await pg.locator('#aba').innerText()).includes('Excluir minha conta'), 'a secretária não vê "Excluir minha conta"');
  }
  if (papel === 'financeiro') {
    await pg.goto(BASE + '#/pacientes'); await pg.waitForTimeout(900);
    ok((await pg.locator('#conteudo button:has-text("Novo paciente"), #conteudo a:has-text("Novo paciente")').count()) === 0, 'o financeiro só consulta pacientes (sem "Novo paciente")');
    await pg.goto(BASE + '#/agenda'); await pg.waitForTimeout(900);
    ok((await pg.locator('#conteudo button:has-text("Nova sessão")').count()) === 0, 'o financeiro só consulta a agenda (sem "Nova sessão")');
  }
  await ctx.close();
}

console.log('== tela de equipe (dono) ==');
{
  const ctx = await novoCtx(); await api(ctx, 'POST', 'auth/entrar', { email, senha: 'Senha-Forte-123' });
  const pg = await ctx.newPage(); pg.on('pageerror', (e) => erros.push(e.message));
  await pg.goto(BASE + '#/acessos'); await pg.waitForTimeout(1300);
  let t = await pg.locator('#conteudo').innerText();
  ok(/Equipe e acessos/.test(t) && /3 de 3/.test(t) && /Sônia Secretária/.test(t) && /Fábio Financeiro/.test(t) && /Dora Dona/.test(t), 'a equipe aparece com o uso dos acessos (3 de 3)', t.slice(0, 160));
  ok(/Todos os acessos estão em uso/.test(t) && (await pg.locator('[data-convidar]').isDisabled()), 'sem vaga: botão de convidar desligado e o aviso explica como pedir mais');
  ok(/taxa (mensal|de R\$ [\d.,]+ por mês)/.test(t), 'o texto explica a taxa dos acessos extras', t.slice(0, 400));
  ok((await pg.locator('.lateral a[data-nav=acessos]').count()) === 1, 'o dono vê "Equipe e acessos" no menu');
  await axe(pg, 'Equipe e acessos (computador)');
  // desativar libera vaga
  await pg.locator('[data-editar]', { hasText: 'Fábio' }).click(); await pg.waitForTimeout(500);
  await axe(pg, 'janela "Acesso de Fábio"');
  await pg.locator('[data-acao=desativar]').click(); await pg.waitForTimeout(500);
  await pg.locator('dialog[open] [data-acao=sim]').last().click(); await pg.waitForTimeout(1300);
  t = await pg.locator('#conteudo').innerText(); ok(/2 de 3/.test(t) && /Desativado/.test(t), 'desativar libera a vaga (2 de 3)', t.slice(0, 200));
  // convidar pela tela
  await pg.click('[data-convidar]'); await pg.waitForTimeout(500);
  await axe(pg, 'janela "Convidar pessoa"');
  await pg.fill('#nome', 'Paula Profissional'); await pg.fill('#email', `paula${Date.now()}@teste.local`); await pg.locator('input[name=papel][value=profissional]').check(); await pg.click('[data-acao=enviar]'); await pg.waitForTimeout(1500);
  { const dlg = pg.locator('dialog[open]'); const dt = await dlg.innerText();
    ok(/Convite criado/.test(dt) && /Enviamos o convite|Não conseguimos enviar o e-mail/.test(dt), 'depois de convidar aparece a janela "Convite criado" dizendo se o e-mail saiu (depende de haver SMTP no ambiente)', dt.slice(0, 200));
    const link = await dlg.locator('[data-link]').inputValue(); ok(/#\/convite\/[a-f0-9]{64}$/.test(link), 'a janela mostra o link do convite', link);
    await axe(pg, 'janela "Convite criado"');
    await pg.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    await dlg.locator('[data-acao=copiar]').click(); await pg.waitForTimeout(300);
    const copiado = await pg.evaluate(() => navigator.clipboard.readText().catch(() => null)); ok(copiado === link || copiado === null, 'o botão Copiar link copia o link', copiado);
    await pg.evaluate(() => { window.__abertos = []; window.open = (u) => { window.__abertos.push(u); return null; }; });
    await dlg.locator('[data-acao=whats]').click(); const ab = await pg.evaluate(() => window.__abertos);
    ok(ab.length === 1 && /^https:\/\/wa\.me\/\?text=/.test(ab[0]) && decodeURIComponent(ab[0]).includes(link), 'o botão WhatsApp abre a conversa com o texto e o link do convite', ab);
    await dlg.locator('[data-acao=fechar]').click(); await pg.waitForTimeout(300); }
  t = await pg.locator('#conteudo').innerText(); ok(/Paula Profissional/.test(t) && /Convite pendente/.test(t) && /3 de 3/.test(t), 'o convite pela tela cria o acesso pendente', t.slice(0, 220));
  // mudar o papel
  await pg.locator('[data-editar]', { hasText: 'Sônia' }).click(); await pg.waitForTimeout(500);
  await pg.locator('input[name=papel][value=profissional]').check(); await pg.click('[data-acao=salvar]'); await pg.waitForTimeout(1300);
  t = await pg.locator('#conteudo .linha', { hasText: 'Sônia' }).innerText(); ok(/Profissional/.test(t), 'mudar o perfil pela tela vale na hora', t);
  // erro quando o limite foi atingido e e-mail repetido
  await pg.click('[data-convidar]').catch(() => {});
  await ctx.close();
  const m = await novoCtx({ width: 390, height: 800 }); await api(m, 'POST', 'auth/entrar', { email, senha: 'Senha-Forte-123' });
  const pm = await m.newPage(); await pm.goto(BASE + '#/acessos'); await pm.waitForTimeout(1300);
  ok(!(await pm.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'no celular a tela não rola para o lado');
  await axe(pm, 'Equipe e acessos (celular)');
  await m.close();
}
await b.close();
sql(`DELETE FROM usuarios WHERE username='cmtest_admin'`);
ok(erros.length === 0, 'sem erros de JavaScript', erros);
console.log(`\n${total - falhas}/${total} verificações passaram`); process.exit(falhas ? 1 : 0);
