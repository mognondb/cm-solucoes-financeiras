// Teste de interface do fechamento do mês: lista de conferência, marcas manuais e pacote .zip do contador. Uso: node fechamento_ui.mjs
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { randomBytes, createHash, pbkdf2Sync } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
import { API, BASE, axeFonte, sql, SAIDA, hojeBR } from '../lib/ambiente.mjs';
import { mkdirSync } from 'node:fs'; mkdirSync(SAIDA, { recursive: true });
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
const mes = hojeISO().slice(0, 7); const dia1 = mes + '-01';

console.log('== preparar: conta com movimento no mês ==');
const donoCtx = await novoCtx(); const emailDona = `dona${Date.now()}@teste.local`;
let r = await api(donoCtx, 'POST', 'auth/cadastro', { nome: 'Dora Dona', email: emailDona, senha: 'Senha-Forte-123', consultorio: 'Consultório da Dora', aceite: true });
const csrf = r.d.csrf;
const pac = (await api(donoCtx, 'POST', 'pacientes', { nome: 'Paciente Sem CPF', modalidade: 'sessao', valorSessao: 15000 }, csrf)).d.id;
const sess = (await api(donoCtx, 'POST', 'agenda', { tipo: 'sessao', pacienteId: pac, inicio: `${dia1} 09:00`, ignorarConflitos: true }, csrf)).d.id;
await api(donoCtx, 'POST', `agenda/${sess}/status`, { status: 'realizada' }, csrf);   // realizada e sem pagamento: cobrança vencida em aberto
const pac3 = (await api(donoCtx, 'POST', 'pacientes', { nome: 'Paciente Sessão Esquecida', modalidade: 'sessao', valorSessao: 9000 }, csrf)).d.id;
await api(donoCtx, 'POST', 'agenda', { tipo: 'sessao', pacienteId: pac3, inicio: `${dia1} 11:00`, ignorarConflitos: true }, csrf);   // fica "agendada": sessão sem registro
const pac2 = (await api(donoCtx, 'POST', 'pacientes', { nome: 'Paciente Que Pagou', cpf: '529.982.247-25', modalidade: 'sessao', valorSessao: 8000 }, csrf)).d.id;
const sess2 = (await api(donoCtx, 'POST', 'agenda', { tipo: 'sessao', pacienteId: pac2, inicio: `${dia1} 10:00`, ignorarConflitos: true }, csrf)).d.id;
await api(donoCtx, 'POST', `agenda/${sess2}/status`, { status: 'realizada' }, csrf);
const lanc = (await api(donoCtx, 'GET', 'lancamentos?tipo=receber&situacao=aberto')).d.itens.find((l) => l.pacienteId === pac2);
await api(donoCtx, 'POST', `lancamentos/${lanc.id}/baixas`, { data: hojeISO() > dia1 ? dia1 : hojeISO(), valor: 8000 }, csrf);
const pend = (await api(donoCtx, 'GET', `recibos/pendentes?paciente=${pac2}`)).d.itens;
await api(donoCtx, 'POST', 'recibos', { pacienteId: pac2, baixaIds: pend.map((x) => x.baixaId), data: hojeISO() }, csrf);

const pg = await donoCtx.newPage(); pg.on('pageerror', (e) => erros.push(e.message));

console.log('== a tela ==');
await pg.goto(BASE + '#/fechamento/' + mes); await pg.waitForTimeout(1800);
let t = await pg.locator('#conteudo').innerText();
ok(/Fechamento do mês/.test(t) && /Este mês ainda não terminou/.test(t), 'abre o fechamento do mês e avisa que o mês atual ainda não terminou', t.slice(0, 200));
ok(/Recebido\s*\n?R\$\s*80,00/.test(t) && /Sessões realizadas\s*\n?2/.test(t), 'mostra os números do mês (R$ 80,00 recebidos, 2 sessões realizadas)', t.slice(0, 400));
ok(/1 sessão do mês ainda está como "agendada"/.test(t), 'a conferência acusa a sessão sem registro');
ok(/1 cobrança vencida em aberto/.test(t) && /Valor: R\$ 150,00/.test(t), 'e a cobrança vencida (R$ 150,00)', t);
ok(/1 paciente que pagou no mês está sem CPF|Todos os pacientes que pagaram no mês têm CPF/.test(t), 'e a situação do CPF de quem pagou');
ok(await pg.locator('.fecha-item.pendente').count() >= 2 && await pg.locator('.fecha-item.feito').count() >= 2, 'itens pendentes e em dia se distinguem (✓ e !)');
await axe(pg, 'Fechamento do mês (desktop)');
ok((await pg.locator('.lateral a[data-nav=fechamento], .nav-inf a[data-nav=fechamento]').count()) >= 1, 'o menu Financeiro tem "Fechamento do mês"');

console.log('== marcas manuais ==');
await pg.locator('[data-manual=banco]').check(); await pg.waitForTimeout(400);
ok(/de 8/.test(await pg.locator('#conteudo').innerText()), 'a lista conta os itens manuais (X de 8)');
await pg.reload(); await pg.waitForTimeout(1800);
ok(await pg.locator('[data-manual=banco]').isChecked() && !(await pg.locator('[data-manual=contador]').isChecked()), 'a marca fica guardada neste navegador (some só se limpar os dados do navegador)');

console.log('== navegar entre meses ==');
await pg.locator('[data-mes="-1"]').click(); await pg.waitForTimeout(1500);
ok(pg.url().endsWith('/fechamento/' + (() => { const d = new Date(mes + '-15T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })()), 'o mês anterior vai para o endereço certo', pg.url());
t = await pg.locator('#conteudo').innerText(); ok(/Todas as sessões do mês já foram registradas/.test(t) && !/Este mês ainda não terminou/.test(t), 'e um mês vazio está em dia, sem o aviso de mês em andamento');
await pg.goto(BASE + '#/fechamento/' + mes); await pg.waitForTimeout(1500);

console.log('== pacote do contador (.zip) ==');
const [dl] = await Promise.all([pg.waitForEvent('download'), pg.locator('[data-pacote]').click()]);
ok(dl.suggestedFilename() === `fechamento-${mes}.zip`, 'baixa fechamento-AAAA-MM.zip', dl.suggestedFilename());
const destino = path.join(SAIDA, `fechamento-${mes}.zip`); await dl.saveAs(destino);
const lista = execFileSync('python3', ['-c', 'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); bad=z.testzip(); print("CRC:", bad); [print(i.filename, i.file_size) for i in z.infolist()]', destino], { encoding: 'utf8' });
ok(/CRC: None/.test(lista), 'o .zip é válido (todos os CRC conferem)', lista);
for (const nome of [`resumo-${mes}.txt`, `resultado-${mes}.csv`, `carne-leao-${mes}.csv`, `recibos-${mes}.csv`]) ok(lista.includes(nome), `o pacote tem ${nome}`);
const ler = (nome) => execFileSync('python3', ['-c', 'import sys,zipfile; print(zipfile.ZipFile(sys.argv[1]).read(sys.argv[2]).decode("utf-8"))', destino, nome], { encoding: 'utf8' });
const resumo = ler(`resumo-${mes}.txt`); ok(/Fechamento de .* — Consultório da Dora/.test(resumo) && /Recebido no mês: R\$ 80,00/.test(resumo) && /\[ \] Sessões registradas/.test(resumo) && /\[x\] Recibos emitidos/.test(resumo), 'o resumo traz o mês, os números e a conferência (com as pendências)', resumo.slice(0, 500));
const recibos = ler(`recibos-${mes}.csv`); ok(/^﻿?Número;Data;Pagador;CPF\/CNPJ;Valor \(R\$\);Referência;Forma;Situação/.test(recibos) && /Paciente Que Pagou;529\.982\.247-25;80,00/.test(recibos), 'os recibos saem em CSV com o CPF aberto e formatado', recibos);
const carne = ler(`carne-leao-${mes}.csv`); ok(/Rendimento PF;Paciente Que Pagou;529\.982\.247-25;1;80,00/.test(carne), 'o carnê-leão traz o rendimento do pagador com CPF', carne);
const resultado = ler(`resultado-${mes}.csv`); ok(/Receita;.*;;80,00/.test(resultado) && /Resultado;;;80,00/.test(resultado), 'o resultado traz receita e resultado do mês', resultado);

console.log('== celular ==');
const mob = await novoCtx({ width: 390, height: 800 }); await api(mob, 'POST', 'auth/entrar', { email: emailDona, senha: 'Senha-Forte-123' });
const pm = await mob.newPage(); await pm.goto(BASE + '#/fechamento/' + mes); await pm.waitForTimeout(1800);
ok(!(await pm.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'no celular o fechamento não rola para o lado');
await axe(pm, 'Fechamento do mês (celular)');
await mob.close();

ok(erros.length === 0, 'nenhum erro de JavaScript na tela', erros);
await b.close();
console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
