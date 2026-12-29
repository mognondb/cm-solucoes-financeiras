// Níveis de acesso dos dados do relatório (Premium e demais): a CM lê e grava; cliente e "dashboard" só leem o que é deles.
// Rota: /api/relatorio-dados?id=… (mesmo login do portal). Uso: node relatorio_dados_api.mjs
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { SITE, sql } from '../lib/ambiente.mjs';

let falhas = 0, total = 0;
const ok = (c, m, x) => { total++; if (!c) { falhas++; console.log('  FALHOU:', m, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } else console.log('  ok:', m); };

const API_SITE = SITE + 'api/';
const basic = (u, s) => 'Basic ' + Buffer.from(`${u}:${s}`).toString('base64');
async function chamar(auth, metodo, rota, corpo) {
  const cab = { Accept: 'application/json' }; if (auth) cab.Authorization = auth; if (corpo !== undefined) cab['Content-Type'] = 'application/json';
  const r = await fetch(API_SITE + rota, { method: metodo, headers: cab, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  let d = {}; try { d = await r.json(); } catch { /* vazio */ }
  return { s: r.status, d };
}

// cenário: duas empresas clientes, um relatório de cada, e uma pessoa de cada papel
const A = 'cmtest-rel-a', B = 'cmtest-rel-b', RA = 'cmtest-rel-a-fech', RB = 'cmtest-rel-b-fech';
sql(`DELETE FROM usuarios WHERE username IN ('cmtest_rel_admin','cmtest_rel_cliente','cmtest_rel_dash')`);
sql(`DELETE FROM relatorios WHERE id IN ('${RA}','${RB}')`);
sql(`DELETE FROM clientes WHERE id IN ('${A}','${B}')`);
for (const [id, nome] of [[A, 'Empresa A (teste)'], [B, 'Empresa B (teste)']]) sql(`INSERT INTO clientes (id, nome, dados_json, criado_em, atualizado_em) VALUES ('${id}','${nome}',NULL,NOW(),NOW())`);
for (const [id, cli, nome] of [[RA, A, 'Empresa A (teste)'], [RB, B, 'Empresa B (teste)']]) sql(`INSERT INTO relatorios (id, cliente_id, cliente, tipo, modo, periodo, descricao, embed_url, extra_json, dados_token, ativo, atualizado_em) VALUES ('${id}','${cli}','${nome}','fechamento','nativo','Visão geral','teste','relatorios/premium.html',NULL,NULL,1,NOW())`);
function usuario(username, papel, clienteId, relatorioId) {
  const salt = randomBytes(16);
  sql(`INSERT INTO usuarios (username, nome, email, papel, cliente_id, relatorio_id, ativo, salt_hex, hash_hex, criado_em, atualizado_em) VALUES ('${username}','${username}','${username}@teste.local','${papel}',${clienteId ? `'${clienteId}'` : 'NULL'},${relatorioId ? `'${relatorioId}'` : 'NULL'},1,'${salt.toString('hex')}','${pbkdf2Sync('senha-teste', salt, 100000, 32, 'sha256').toString('hex')}',NOW(),NOW())`);
  return basic(username, 'senha-teste');
}
const CM = usuario('cmtest_rel_admin', 'admin', null, null);
const CLIENTE = usuario('cmtest_rel_cliente', 'cliente', A, null);
const DASH = usuario('cmtest_rel_dash', 'dashboard', null, RA);

const rota = (id) => 'relatorio-dados?id=' + encodeURIComponent(id);
const pacote = { settings: { marca: 'v1' }, versions: [{ id: 'v1', label: 'teste' }], activeId: 'v1' };

console.log('== a CM grava e lê ==');
let r = await chamar(CM, 'PUT', rota(RA), pacote);
ok(r.s === 200 && r.d.dados && r.d.dados.activeId === 'v1', 'a CM grava os dados do relatório', r);
r = await chamar(CM, 'GET', rota(RA));
ok(r.s === 200 && r.d.dados && r.d.dados.settings.marca === 'v1', 'a CM lê os dados gravados', r);

console.log('== o cliente lê só o que é dele e nunca grava ==');
r = await chamar(CLIENTE, 'GET', rota(RA));
ok(r.s === 200 && r.d.dados && r.d.dados.activeId === 'v1', 'o cliente lê os dados do próprio relatório', r);
r = await chamar(CLIENTE, 'PUT', rota(RA), { settings: { marca: 'trocado pelo cliente' }, versions: [], activeId: null });
ok(r.s === 403, 'o cliente NÃO consegue gravar nos dados do próprio relatório (importar, configurar, restaurar backup)', r);
r = await chamar(CLIENTE, 'GET', rota(RB));
ok(r.s === 403, 'o cliente NÃO lê os dados do relatório de outra empresa', r);
r = await chamar(CLIENTE, 'PUT', rota(RB), pacote);
ok(r.s === 403, 'o cliente NÃO grava no relatório de outra empresa', r);

console.log('== o acesso "dashboard" (um relatório só) ==');
r = await chamar(DASH, 'GET', rota(RA));
ok(r.s === 200 && r.d.dados, 'o acesso dashboard lê o relatório que lhe foi dado', r);
r = await chamar(DASH, 'GET', rota(RB));
ok(r.s === 403, 'o acesso dashboard NÃO lê outro relatório', r);
r = await chamar(DASH, 'PUT', rota(RA), { settings: { marca: 'trocado pelo dashboard' }, versions: [], activeId: null });
ok(r.s === 403, 'o acesso dashboard NÃO grava', r);

console.log('== sem login ==');
r = await chamar(null, 'GET', rota(RA)); ok(r.s === 401, 'sem login não lê', r.s);
r = await chamar(null, 'PUT', rota(RA), pacote); ok(r.s === 401, 'sem login não grava', r.s);

console.log('== nada mudou depois das tentativas barradas ==');
r = await chamar(CM, 'GET', rota(RA));
ok(r.s === 200 && r.d.dados.settings.marca === 'v1' && r.d.dados.activeId === 'v1', 'os dados continuam exatamente como a CM gravou', r.d);

// limpeza
sql(`DELETE FROM usuarios WHERE username IN ('cmtest_rel_admin','cmtest_rel_cliente','cmtest_rel_dash')`);
sql(`DELETE FROM relatorios WHERE id IN ('${RA}','${RB}')`);
sql(`DELETE FROM clientes WHERE id IN ('${A}','${B}')`);

console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
