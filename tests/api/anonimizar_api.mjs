// Teste de API da anonimização de paciente (LGPD), da edição simultânea e do aviso do limite da lista. Uso: node anonimizar_api.mjs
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
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const NOME = 'Fulana Memória de Tal';

console.log('== preparar ==');
const A = await novaConta('Alice'); const B = await novaConta('Bruno');
{ const x = await fetch(API + `admin/contas/${A.contaId}/acessos`, { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from('cmtest_admin:senha-admin').toString('base64'), 'Content-Type': 'application/json' }, body: JSON.stringify({ extras: 3 }) }); ok(x.status === 200, 'acessos extras para o teste'); }
const socia = await convidar(A, 'administrador', 'Sofia Sócia'); const secre = await convidar(A, 'secretaria', 'Sônia Secretária'); const prof = await convidar(A, 'profissional', 'Paula Profissional');
const pac = (await A.post('pacientes', { nome: NOME, apelido: 'Fulaninha', cpf: '52998224725', telefone: '(48) 99999-1111', email: 'fulana@teste.local', nascimento: '1990-05-10', respNome: 'Mãe da Fulana', respCpf: '39053344705', respTelefone: '(48) 98888-2222', obs: 'prefere manhã', modalidade: 'sessao', valorSessao: 12000 })).d.id;
const dia = somar(hojeISO(), -2);
const sess = (await A.post('agenda', { tipo: 'sessao', pacienteId: pac, inicio: `${dia} 09:00`, obs: 'chegou chorando', ignorarConflitos: true })).d.id;
await A.post(`agenda/${sess}/status`, { status: 'realizada' });
await A.put(`agenda/${sess}/anotacao`, { texto: 'Anotação clínica sobre a Fulana' }); await A.post(`pacientes/${pac}/anotacoes`, { texto: 'Outra anotação avulsa', data: dia });
const manual = (await A.post('lancamentos', { tipo: 'receber', descricao: `Mensalidade da ${NOME}`, valor: 30000, vencimento: hojeISO(), pacienteId: pac })).d.id;
await A.post(`pacientes/${pac}/cobrancas`, { canal: 'whatsapp', obs: `Falei com a ${NOME} e prometeu pagar` });
const lancs = (await A.get('lancamentos?tipo=receber&situacao=aberto')).d.itens.filter((l) => l.pacienteId === pac);
const sess1 = lancs.find((l) => l.id !== manual);
await A.post(`lancamentos/${sess1.id}/baixas`, { data: hojeISO(), valor: sess1.valor });
const pend = (await A.get(`recibos/pendentes?paciente=${pac}`)).d.itens; const recibo = (await A.post('recibos', { pacienteId: pac, baixaIds: pend.map((x) => x.baixaId), data: hojeISO() })).d.id;
const antes = { sessoes: Number(sql(`SELECT COUNT(*) FROM psi_agendamentos WHERE paciente_id=${pac}`)), lancs: Number(sql(`SELECT COUNT(*) FROM psi_lancamentos WHERE paciente_id=${pac}`)), valor: Number(sql(`SELECT SUM(valor) FROM psi_lancamentos WHERE paciente_id=${pac}`)) };
ok(antes.sessoes === 1 && antes.lancs === 2 && Number(sql(`SELECT COUNT(*) FROM psi_notas WHERE paciente_id=${pac}`)) === 2, 'paciente com sessão, 2 anotações, 2 cobranças, recibo e dados pessoais', antes);

console.log('== quem pode anonimizar ==');
let r = await secre.p.post(`pacientes/${pac}/anonimizar`, { confirmacao: 'ANONIMIZAR' }); ok(r.s === 403, 'a secretária não pode', r.s);
r = await prof.p.post(`pacientes/${pac}/anonimizar`, { confirmacao: 'ANONIMIZAR' }); ok(r.s === 403, 'a profissional não pode', r.s);
r = await B.post(`pacientes/${pac}/anonimizar`, { confirmacao: 'ANONIMIZAR' }); ok(r.s === 422 || r.s === 404, 'outra conta não pode (paciente inexistente para ela)', r.s);
r = await A.post(`pacientes/${pac}/anonimizar`, {}); ok(r.s === 422 && /ANONIMIZAR/.test(r.d.message), 'sem a palavra de confirmação é recusado', r.d);
r = await A.post(`pacientes/${pac}/anonimizar`, { confirmacao: 'anonimizar' }); ok(r.s === 422, 'a palavra tem de ser exatamente ANONIMIZAR (maiúsculas)', r.s);
r = await A.get(`pacientes/${pac}`); ok(r.d.paciente.nome === NOME, 'nada mudou até aqui');

console.log('== anonimizar ==');
r = await socia.p.post(`pacientes/${pac}/anonimizar`, { confirmacao: 'ANONIMIZAR' }); ok(r.s === 200, 'a sócia (administradora) anonimiza', r.d);
r = await A.get(`pacientes/${pac}`); const p = r.d.paciente;
ok(p.nome === `Paciente anonimizado #${pac}` && p.apelido === null && p.cpf === null && p.telefone === null && p.email === null && p.nascimento === null && p.respNome === null && p.respCpf === null && p.respTelefone === null && p.obs === null, 'os dados pessoais foram apagados', p);
ok(p.anonimizado === true && p.status === 'arquivado', 'o cadastro fica marcado como anonimizado e arquivado');
const bruto = sql(`SELECT CONCAT_WS('|', cpf, resp_cpf, cpf_idx, resp_cpf_idx, telefone, email) FROM psi_pacientes WHERE id=${pac}`); ok(bruto === '', 'no banco não sobra CPF, índice, telefone nem e-mail', bruto);
ok(Number(sql(`SELECT COUNT(*) FROM psi_notas WHERE paciente_id=${pac}`)) === 0, 'as anotações clínicas foram apagadas');
ok(Number(sql(`SELECT COUNT(*) FROM psi_agendamentos WHERE paciente_id=${pac}`)) === antes.sessoes && sql(`SELECT obs IS NULL FROM psi_agendamentos WHERE paciente_id=${pac}`) === '1', 'a sessão continua na agenda, sem a observação');
ok(Number(sql(`SELECT COUNT(*) FROM psi_lancamentos WHERE paciente_id=${pac}`)) === antes.lancs && Number(sql(`SELECT SUM(valor) FROM psi_lancamentos WHERE paciente_id=${pac}`)) === antes.valor, 'o financeiro continua igual (mesmas cobranças e valores)');
const desc = sql(`SELECT descricao FROM psi_lancamentos WHERE id=${manual}`); ok(desc === `Mensalidade da Paciente anonimizado #${pac}`, 'o nome digitado na descrição da cobrança foi trocado', desc);
ok(!sql(`SELECT obs FROM psi_cobrancas WHERE paciente_id=${pac}`).includes('Memória'), 'e o do registro de contato também');
r = await A.get(`recibos/${recibo}`); ok(r.d.item.pagadorNome === 'Mãe da Fulana' || r.d.item.pagadorNome === NOME, 'o recibo já emitido NÃO muda (documento fiscal)', r.d.item.pagadorNome);
r = await A.get('pacientes?status=todos'); ok(!JSON.stringify(r.d).includes('Memória') && r.d.itens.some((x) => x.id === pac && x.anonimizado), 'a lista não mostra mais o nome');
r = await A.get('conta/exportar'); const exp = r.d; const semRecibos = JSON.stringify({ ...exp, recibos: [] });
ok(!semRecibos.includes('Memória') && !semRecibos.includes('52998224725') && !semRecibos.includes('fulana@teste.local'), 'a exportação (fora os recibos) não leva mais nome, CPF nem e-mail');
r = await A.get('atividades'); const ev = r.d.itens.find((i) => i.texto === 'anonimizou o paciente'); ok(ev && ev.sensivel && /Paciente anonimizado #/.test(ev.alvo) && ev.quem === 'Sofia Sócia' && !JSON.stringify(r.d).includes('Memória'), 'o histórico registra quem anonimizou, sem o nome antigo', ev);

console.log('== depois de anonimizado ==');
r = await A.put(`pacientes/${pac}`, { nome: 'Voltou', modalidade: 'sessao' }); ok(r.s === 422 && /anonimizado/.test(r.d.message), 'não dá para editar', r.d);
r = await A.post(`pacientes/${pac}/status`, { status: 'ativo' }); ok(r.s === 422, 'nem reativar', r.s);
r = await A.post(`pacientes/${pac}/anonimizar`, { confirmacao: 'ANONIMIZAR' }); ok(r.s === 422, 'nem anonimizar de novo', r.s);

console.log('== edição simultânea ==');
const p2 = (await A.post('pacientes', { nome: 'Paciente Disputado', modalidade: 'sessao', valorSessao: 10000 })).d.id;
await dormir(1200);
let ficha = (await A.get(`pacientes/${p2}`)).d.paciente; const v1 = ficha.versao; ok(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(v1), 'a ficha traz a versão (hora da última alteração)', v1);
r = await A.put(`pacientes/${p2}`, { nome: 'Paciente Disputado', obs: 'editado pela Alice', modalidade: 'sessao', valorSessao: 10000, versao: v1 }); ok(r.s === 200, 'quem salva com a versão atual consegue');
await dormir(1200);
r = await socia.p.put(`pacientes/${p2}`, { nome: 'Paciente Disputado', obs: 'editado pela Sofia (abriu antes)', modalidade: 'sessao', valorSessao: 10000, versao: v1 }); ok(r.s === 409 && r.d.conflito === true && /outra pessoa/.test(r.d.message), 'quem abriu antes e salva depois recebe o aviso de conflito (409)', r.d);
ficha = (await A.get(`pacientes/${p2}`)).d.paciente; ok(ficha.obs === 'editado pela Alice', 'e a alteração da primeira pessoa NÃO foi sobrescrita', ficha.obs);
r = await socia.p.put(`pacientes/${p2}`, { nome: 'Paciente Disputado', obs: 'Sofia depois de recarregar', modalidade: 'sessao', valorSessao: 10000, versao: ficha.versao }); ok(r.s === 200, 'depois de recarregar (versão nova) ela salva normalmente');
r = await A.put(`pacientes/${p2}`, { nome: 'Paciente Disputado', obs: 'sem versão (importação, rotina)', modalidade: 'sessao', valorSessao: 10000 }); ok(r.s === 200, 'pedido sem versão continua valendo (compatibilidade)');
const s2 = (await A.post('agenda', { tipo: 'sessao', pacienteId: p2, inicio: `${somar(hojeISO(), 4)} 15:00`, ignorarConflitos: true })).d.id;
await dormir(1200);
const sv = (await A.get(`agenda/${s2}`)).d; const sessV = (sv.item || sv.agendamento || sv).versao; ok(!!sessV, 'a sessão também traz a versão', Object.keys(sv));
r = await A.put(`agenda/${s2}`, { obs: 'Alice mexeu', versao: sessV }); ok(r.s === 200, 'sessão: salvar com a versão atual funciona');
await dormir(1200);
r = await socia.p.put(`agenda/${s2}`, { obs: 'Sofia atrasada', versao: sessV }); ok(r.s === 409 && r.d.conflito === true, 'sessão: versão antiga dá conflito (409)', [r.s, r.d.message]);
r = await A.get(`agenda/${s2}`); ok(JSON.stringify(r.d).includes('Alice mexeu') && !JSON.stringify(r.d).includes('Sofia atrasada'), 'e a alteração da Alice continua');

console.log('== lista de pacientes acima de 1000 ==');
sql(`INSERT INTO psi_pacientes (conta_id, nome, criado_em, atualizado_em) SELECT ${B.contaId}, CONCAT('Gerado ', LPAD(ROW_NUMBER() OVER (), 5, '0')), UTC_TIMESTAMP(), UTC_TIMESTAMP() FROM information_schema.COLUMNS a, information_schema.COLUMNS b LIMIT 1005`);
r = await B.get('pacientes?status=todos'); ok(r.s === 200 && r.d.itens.length === 1000 && r.d.limitado === true, 'com mais de 1000 pacientes a API devolve 1000 e avisa (limitado: true)', [r.d.itens.length, r.d.limitado]);
r = await B.get('pacientes?status=todos&busca=Gerado 00007'); ok(r.d.itens.length === 1 && r.d.limitado === false, 'e a busca encontra quem ficou de fora, sem aviso', [r.d.itens.length, r.d.limitado]);
r = await A.get('pacientes?status=todos'); ok(r.d.limitado === false, 'conta pequena: sem aviso');

console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
