// Teste de API das confirmações de sessão (fila do dia seguinte) e da chave Pix nas mensagens. Uso: node confirmacoes_api.mjs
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


const somar = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

console.log('== preparar: dona, secretária, financeiro, pacientes ==');
const A = await novaConta('Alice'); const B = await novaConta('Bruno');
{ const x = await fetch(API + `admin/contas/${A.contaId}/acessos`, { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from('cmtest_admin:senha-admin').toString('base64'), 'Content-Type': 'application/json' }, body: JSON.stringify({ extras: 2 }) }); ok(x.status === 200, 'a CM libera acessos extras para o teste'); }
const secre = await convidar(A, 'secretaria', 'Sônia Secretária'); const fin = await convidar(A, 'financeiro', 'Fábio Financeiro');
const SEC = secre.p; const FIN = fin.p;
let r = await A.get('confirmacoes');
const amanha = r.d.amanha; const depois = somar(amanha, 1);
ok(r.s === 200 && r.d.data === amanha && r.d.itens.length === 0 && r.d.resumo.total === 0, 'sem sessões: fila vazia e a data padrão é amanhã', r.d);
const novoPac = async (c, nome, telefone) => { const x = await c.post('pacientes', { nome, telefone, modalidade: 'sessao', valorSessao: 15000 }); if (x.s !== 200) throw new Error('paciente falhou ' + JSON.stringify(x)); return x.d.id; };
const novaSess = async (c, pid, data, hora) => { const x = await c.post('agenda', { tipo: 'sessao', pacienteId: pid, inicio: `${data} ${hora}`, ignorarConflitos: true }); if (x.s !== 200) throw new Error('sessao falhou ' + JSON.stringify(x)); return x.d.id; };
const p1 = await novoPac(A, 'Ana Lima', '(48) 99999-1111'); const p2 = await novoPac(A, 'Bia Souza', '(48) 98888-2222'); const p3 = await novoPac(A, 'Caio Sem Telefone', null); const p4 = await novoPac(A, 'Davi Cancelado', '(48) 97777-3333');
const s1 = await novaSess(A, p1, amanha, '09:00'); const s2 = await novaSess(A, p2, amanha, '10:00'); const s3 = await novaSess(A, p3, amanha, '11:00'); const s4 = await novaSess(A, p4, amanha, '12:00'); const sDepois = await novaSess(A, p1, depois, '09:00');
r = await A.post(`agenda/${s4}/status`, { status: 'cancelada' }); ok(r.s === 200, 'uma sessão de amanhã é cancelada');
r = await A.post('agenda', { tipo: 'bloqueio', titulo: 'Almoço', inicio: `${amanha} 13:00` }); ok(r.s === 200, 'e há um bloqueio de horário amanhã');

console.log('== a fila de amanhã ==');
r = await A.get('confirmacoes');
ok(r.d.itens.map((a) => a.id).join() === [s1, s2, s3].join(), 'traz as 3 sessões ativas, em ordem de horário (sem a cancelada, sem o bloqueio, sem outro dia)', r.d.itens.map((a) => a.id));
ok(r.d.resumo.total === 3 && r.d.resumo.semAviso === 3 && r.d.resumo.avisadas === 0 && r.d.resumo.confirmadas === 0, 'resumo: 3 sem aviso', r.d.resumo);
ok(r.d.itens[0].pac.telefone === '48999991111' && r.d.itens[0].avisadoEm === null, 'cada item traz o paciente e o telefone (para montar o link do WhatsApp)', r.d.itens[0].pac);
r = await A.get(`confirmacoes?data=${depois}`); ok(r.d.data === depois && r.d.itens.length === 1 && r.d.itens[0].id === sDepois, 'dá para ver outro dia', r.d);
r = await A.get('confirmacoes?data=2026-02-31'); ok(r.s === 422, 'data inválida é recusada', r.s);
r = await B.get('confirmacoes'); ok(r.s === 200 && r.d.itens.length === 0, 'outra conta não vê as sessões desta');

console.log('== marcar aviso ==');
r = await SEC.post(`confirmacoes/${s1}/avisado`, {}); ok(r.s === 200 && r.d.item.avisadoEm && /Z$/.test(r.d.item.avisadoEm), 'a secretária marca o aviso (horário em ISO)', r.d);
r = await A.get('confirmacoes'); ok(r.d.resumo.semAviso === 2 && r.d.resumo.avisadas === 1, 'resumo: 1 avisada', r.d.resumo);
r = await FIN.get('confirmacoes'); ok(r.s === 200, 'o financeiro consulta a fila (só leitura)');
r = await FIN.post(`confirmacoes/${s2}/avisado`, {}); ok(r.s === 403, 'mas não marca aviso', r.s);
r = await B.post(`confirmacoes/${s2}/avisado`, {}); ok(r.s === 404 || r.s === 422, 'outra conta não marca aviso em sessão alheia', r.s);
r = await A.chamar('POST', `confirmacoes/${s2}/avisado`, {}, { semCsrf: true }); ok(r.s === 403, 'CSRF continua exigido', r.s);
r = await A.post(`agenda/${s1}/status`, { status: 'confirmada' }); ok(r.s === 200, 'a paciente confirma (muda a situação)');
r = await A.get('confirmacoes'); ok(r.d.resumo.confirmadas === 1 && r.d.resumo.avisadas === 0 && r.d.resumo.semAviso === 2, 'resumo: 1 confirmada, aviso contado só até confirmar', r.d.resumo);
r = await A.post(`confirmacoes/${s2}/avisado`, {}); ok(r.s === 200, 'avisa a segunda');
r = await A.post(`confirmacoes/${s2}/avisado`, { desfazer: true }); ok(r.s === 200 && r.d.item.avisadoEm === null, 'desfaz o aviso');
r = await A.post(`confirmacoes/${s2}/avisado`, {});

console.log('== remarcar zera o aviso ==');
r = await A.put(`agenda/${s2}`, { obs: 'só uma observação' }); ok(r.s === 200, 'editar sem mudar o horário');
r = await A.get('confirmacoes'); ok(r.d.itens.find((a) => a.id === s2).avisadoEm !== null, 'o aviso continua marcado quando o horário não muda');
r = await A.put(`agenda/${s2}`, { inicio: `${amanha} 10:30`, ignorarConflitos: true }); ok(r.s === 200, 'remarcar para 10:30 (mesmo dia)');
r = await A.get('confirmacoes'); ok(r.d.itens.find((a) => a.id === s2).avisadoEm === null, 'mudou o horário: o aviso antigo deixa de valer', r.d.itens.find((a) => a.id === s2));

console.log('== chave Pix nas mensagens ==');
r = await A.get('auth/eu'); ok(r.d.config.pix_chave === '' && /\{pix\}/.test(r.d.config.msg_cobranca), 'a mensagem de cobrança padrão já traz o marcador {pix} e a chave começa vazia', [r.d.config.pix_chave, r.d.config.msg_cobranca.slice(0, 40)]);
r = await A.put('conta/config', { pix_chave: '  financeiro@consultorio.com.br  ' }); ok(r.s === 200 && r.d.config.pix_chave === 'financeiro@consultorio.com.br', 'salva a chave Pix (sem espaços nas pontas)', r.d.config && r.d.config.pix_chave);
r = await A.put('conta/config', { pix_chave: 'x'.repeat(141) }); ok(r.s === 422, 'chave longa demais é recusada', r.s);
r = await SEC.put('conta/config', { pix_chave: 'invasor' }); ok(r.s === 403, 'a secretária não altera a configuração', r.s);
r = await A.put('conta/config', { duracao_padrao: 50 }); ok(r.s === 200 && r.d.config.pix_chave === 'financeiro@consultorio.com.br', 'salvar outros ajustes não apaga a chave');
r = await A.put('conta/config', { pix_chave: '' }); ok(r.s === 200 && r.d.config.pix_chave === '', 'a chave pode ser removida');

console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
