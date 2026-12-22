// Teste de API do fechamento do mês: lista de conferência e números do mês. Uso: node fechamento_api.mjs
import { execFileSync } from 'node:child_process';
import { pbkdf2Sync, randomBytes, createHash } from 'node:crypto';
import { API, sql } from '../lib/ambiente.mjs';

const BASE = API;
let falhas = 0, total = 0;
const ok = (c, m, x) => { total++; if (!c) { falhas++; console.log('  FALHOU:', m, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } else console.log('  ok:', m); };

class Cliente {
  constructor(admin) { this.cookies = {}; this.csrf = ''; this.admin = admin || null; }
  async chamar(metodo, rota, corpo, { semCsrf = false } = {}) {
    const cab = { Accept: 'application/json', Cookie: Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join('; ') };
    if (corpo !== undefined) cab['Content-Type'] = 'application/json';
    if (metodo !== 'GET' && this.csrf && !semCsrf && !this.admin) cab['X-CSRF-Token'] = this.csrf;
    if (this.admin) cab.Authorization = 'Basic ' + Buffer.from(this.admin).toString('base64');
    const r = await fetch(BASE + rota, { method: metodo, headers: cab, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    for (const c of r.headers.getSetCookie()) { const [par] = c.split(';'); const i = par.indexOf('='); this.cookies[par.slice(0, i)] = par.slice(i + 1); }
    let d = {}; try { d = await r.json(); } catch { /* vazio */ }
    if (typeof d.csrf === 'string') this.csrf = d.csrf;
    return { s: r.status, d };
  }
  get(r) { return this.chamar('GET', r); } post(r, c = {}) { return this.chamar('POST', r, c); } put(r, c = {}) { return this.chamar('PUT', r, c); }
}
async function novaConta(nome) {
  const c = new Cliente(); const email = `${nome.toLowerCase()}${Date.now()}${Math.floor(Math.random() * 1000)}@teste.local`;
  const r = await c.post('auth/cadastro', { nome, email, senha: 'Senha-Forte-123', consultorio: 'Consultório ' + nome, aceite: true });
  if (r.s !== 200) throw new Error('cadastro falhou ' + JSON.stringify(r));
  c.contaId = Number(sql(`SELECT conta_id FROM psi_usuarios WHERE email='${email}'`)); c.email = email; return c;
}
// administrador do site (tabela "usuarios")
const salt = randomBytes(16);
sql(`DELETE FROM usuarios WHERE username='cmtest_admin'`);
sql(`INSERT INTO usuarios (username, nome, email, papel, ativo, salt_hex, hash_hex, criado_em, atualizado_em) VALUES ('cmtest_admin','Admin de teste','a@teste.local','admin',1,'${salt.toString('hex')}','${pbkdf2Sync('senha-admin', salt, 100000, 32, 'sha256').toString('hex')}',NOW(),NOW())`);
sql('DELETE FROM psi_tentativas');
const CM = new Cliente('cmtest_admin:senha-admin');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** convida uma pessoa e aceita o convite (o link do e-mail é simulado: grava um token conhecido) */
async function convidar(dono, papel, nome) {
  const email = `${papel}${Date.now()}${Math.floor(Math.random() * 1000)}@teste.local`;
  const r = await dono.post('usuarios', { nome, email, papel });
  if (r.s !== 200) return { r, email };
  const id = r.d.item.id; const tok = randomBytes(32).toString('hex');
  sql(`UPDATE psi_tokens SET usado_em=UTC_TIMESTAMP() WHERE usuario_id=${id} AND tipo='convite' AND usado_em IS NULL`);
  sql(`INSERT INTO psi_tokens (usuario_id, tipo, token_hash, expira_em, criado_em) VALUES (${id},'convite','${createHash('sha256').update(tok).digest('hex')}',DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 DAY),UTC_TIMESTAMP())`);
  const p = new Cliente(); const a = await p.post('auth/convite', { token: tok, senha: 'Senha-Forte-123', aceite: true });
  return { r, id, email, tok, p, aceite: a };
}


const hojeISO = () => new Date().toISOString().slice(0, 10);
const somar = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const get = (itens, id) => itens.find((i) => i.id === id);

console.log('== conta vazia ==');
const A = await novaConta('Alice'); const B = await novaConta('Bruno');
{ const x = await fetch(API + `admin/contas/${A.contaId}/acessos`, { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from('cmtest_admin:senha-admin').toString('base64'), 'Content-Type': 'application/json' }, body: JSON.stringify({ extras: 2 }) }); ok(x.status === 200, 'a CM libera acessos extras para o teste'); }
const secre = await convidar(A, 'secretaria', 'Sônia Secretária'); const fin = await convidar(A, 'financeiro', 'Fábio Financeiro');
let r = await A.get('fechamento');
const padrao = r.d.mes; ok(r.s === 200 && /^\d{4}-\d{2}$/.test(padrao) && r.d.itens.length === 6 && r.d.pendentes === 0 && r.d.itens.every((i) => i.ok), 'sem movimento: 6 itens, todos em dia', r.d);
const mes = hojeISO().slice(0, 7); const dia1 = mes + '-01'; const dia2 = mes + '-02';
r = await A.get('fechamento?mes=' + mes); ok(r.d.mesAtual === true && r.d.resumo.receitas === 0 && r.d.resumo.resultado === 0, 'o mês atual é marcado como "ainda não terminou"');
r = await A.get('fechamento?mes=2020-13'); ok(r.s === 422, 'mês inválido é recusado', r.s);
r = await A.get('fechamento?mes=2020-01'); ok(r.s === 200 && r.d.mesAtual === false && r.d.pendentes === 0, 'um mês antigo vazio está em dia');

console.log('== permissões ==');
r = await secre.p.get('fechamento'); ok(r.s === 403, 'a secretária não abre o fechamento (é do financeiro)', r.s);
r = await fin.p.get('fechamento'); ok(r.s === 200, 'o financeiro abre', r.s);
r = await new Cliente().get('fechamento'); ok(r.s === 401, 'sem login não abre', r.s);

console.log('== movimento do mês ==');
const pac = (await A.post('pacientes', { nome: 'Paciente Sem CPF', modalidade: 'sessao', valorSessao: 15000 })).d.id;
const sess = (await A.post('agenda', { tipo: 'sessao', pacienteId: pac, inicio: `${dia1} 09:00`, ignorarConflitos: true })).d.id;
r = await A.get('fechamento?mes=' + mes); let it = r.d.itens;
ok(get(it, 'sessoes').qtd === 1 && !get(it, 'sessoes').ok && /ainda está como "agendada"/.test(get(it, 'sessoes').texto) && get(it, 'sessoes').link === '#/inicio', 'sessão do mês sem registro aparece como pendente', get(it, 'sessoes'));
r = await A.post(`agenda/${sess}/status`, { status: 'realizada' }); ok(r.s === 200, 'registra a sessão como realizada (nasce a cobrança)');
r = await A.get('fechamento?mes=' + mes); it = r.d.itens;
ok(get(it, 'sessoes').ok && r.d.resumo.sessoesRealizadas === 1, 'sessão registrada: item em dia e 1 sessão realizada');
ok(get(it, 'receber').qtd === 1 && get(it, 'receber').valor === 15000 && !get(it, 'receber').ok, 'a cobrança vencida em aberto aparece com o valor', get(it, 'receber'));
const lanc = (await A.get('lancamentos?tipo=receber&situacao=aberto')).d.itens.find((l) => l.pacienteId === pac);
r = await A.post(`lancamentos/${lanc.id}/baixas`, { data: dia1 > hojeISO() ? hojeISO() : dia1, valor: 15000 }); ok(r.s === 200, 'registra o pagamento');
r = await A.get('fechamento?mes=' + mes); it = r.d.itens;
ok(get(it, 'receber').ok && r.d.resumo.receitas === 15000, 'pago: cobrança em dia e R$ 150,00 recebidos', [get(it, 'receber').ok, r.d.resumo.receitas]);
ok(get(it, 'recibos').qtd === 1 && get(it, 'recibos').valor === 15000, 'pagamento sem recibo aparece', get(it, 'recibos'));
ok(get(it, 'cpf').qtd === 1 && get(it, 'cpf').valor === 15000 && /sem CPF/.test(get(it, 'cpf').texto), 'paciente que pagou sem CPF aparece (o CPF é cifrado, e mesmo assim a conferência funciona)', get(it, 'cpf'));
const pend = (await A.get(`recibos/pendentes?paciente=${pac}`)).d.itens; ok(pend.length === 1, 'a ficha lista 1 pagamento sem recibo', pend);
r = await A.post('recibos', { pacienteId: pac, baixaIds: pend.map((x) => x.baixaId), data: hojeISO() }); ok(r.s === 200, 'emite o recibo desse pagamento', r.d);
r = await A.put(`pacientes/${pac}`, { nome: 'Paciente Sem CPF', cpf: '52998224725', modalidade: 'sessao', valorSessao: 15000 }); ok(r.s === 200, 'completa o CPF do paciente');
r = await A.get('fechamento?mes=' + mes); it = r.d.itens; ok(get(it, 'recibos').ok && get(it, 'cpf').ok, 'recibo emitido e CPF preenchido: os dois itens ficam em dia', [get(it, 'recibos'), get(it, 'cpf')]);
r = await A.put(`pacientes/${pac}`, { nome: 'Paciente Sem CPF', cpf: '', respNome: 'Mãe', respCpf: '39053344705', modalidade: 'sessao', valorSessao: 15000 });
r = await A.get('fechamento?mes=' + mes); ok(get(r.d.itens, 'cpf').ok, 'sem CPF do paciente mas com responsável que tem CPF: vale');

const forn = await A.post('lancamentos', { tipo: 'pagar', descricao: 'Aluguel da sala', valor: 5000, vencimento: dia2 }); ok(forn.s === 200, 'cria uma conta a pagar do mês');
r = await A.get('fechamento?mes=' + mes); ok(get(r.d.itens, 'pagar').qtd === 1 && get(r.d.itens, 'pagar').valor === 5000, 'a conta vencida em aberto aparece', get(r.d.itens, 'pagar'));
r = await A.post(`lancamentos/${forn.d.id}/baixas`, { data: dia2 > hojeISO() ? hojeISO() : dia2, valor: 5000 }); ok(r.s === 200, 'paga a conta');
r = await A.get('fechamento?mes=' + mes); ok(get(r.d.itens, 'pagar').ok && r.d.resumo.despesas === 5000 && r.d.resumo.resultado === 10000, 'paga: item em dia, despesas R$ 50,00 e resultado R$ 100,00', r.d.resumo);

console.log('== extrato e isolamento ==');
sql(`INSERT INTO psi_extrato_itens (conta_id, extrato_id, conta_fin_id, data, valor, descricao, hash, situacao, criado_em) VALUES (${A.contaId}, 1, 1, '${dia1}', -1200, 'TARIFA TESTE', '${'a'.repeat(40)}', 'pendente', UTC_TIMESTAMP())`);
r = await A.get('fechamento?mes=' + mes); ok(get(r.d.itens, 'extrato').qtd === 1 && !get(r.d.itens, 'extrato').ok && r.d.pendentes === 1, 'linha de extrato pendente aparece (1 pendência no total)', [get(r.d.itens, 'extrato'), r.d.pendentes]);
sql(`UPDATE psi_extrato_itens SET situacao='ignorado' WHERE conta_id=${A.contaId}`);
r = await A.get('fechamento?mes=' + mes); ok(get(r.d.itens, 'extrato').ok && r.d.pendentes === 0, 'ignorada/conciliada deixa de ser pendência');
r = await B.get('fechamento?mes=' + mes); ok(r.d.resumo.receitas === 0 && r.d.pendentes === 0, 'outra conta não vê nada disto');
r = await A.get(`pacientes/${pac}`); ok(r.d.paciente.respCpf === '39053344705', 'e o CPF do responsável continua sendo lido aberto');

console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
