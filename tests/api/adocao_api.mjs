// Teste de API do painel de adoção da CM (uso por conta). Uso: node adocao_api.mjs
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
const contas = async () => (await CM.get('admin/contas')).d.itens;
const achar = (itens, id) => itens.find((c) => Number(c.id) === id);

console.log('== contas em situações diferentes ==');
const novas = await novaConta('Nova'); const parada = await novaConta('Parada'); const sumiu = await novaConta('Sumiu'); const fim1 = await novaConta('FimComUso'); const fim2 = await novaConta('FimSemUso');
for (const c of [parada, fim1]) { const r = await c.post('pacientes', { nome: 'Paciente ' + c.contaId, modalidade: 'sessao', valorSessao: 10000 }); c.pac = r.d.id; }
// "Sumiu": cadastrou, não pôs paciente e não volta há 5 dias; "Parada": tem paciente e não entra há 20 dias
sql(`UPDATE psi_usuarios SET ultimo_acesso = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 5 DAY) WHERE conta_id=${sumiu.contaId}`);
sql(`UPDATE psi_usuarios SET ultimo_acesso = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 20 DAY) WHERE conta_id=${parada.contaId}`);
// fim do teste em 3 dias: uma usando (sessão realizada recente), outra sem uso
sql(`UPDATE psi_contas SET trial_ate = '${somar(hojeISO(), 3)}' WHERE id IN (${fim1.contaId}, ${fim2.contaId})`);
const s = await fim1.post('agenda', { tipo: 'sessao', pacienteId: fim1.pac, inicio: `${somar(hojeISO(), -2)} 09:00`, ignorarConflitos: true }); ok(s.s === 200, 'sessão recente na conta "FimComUso"');
const st = await fim1.post(`agenda/${s.d.id}/status`, { status: 'realizada' }); ok(st.s === 200, 'registrada como realizada');

console.log('== o painel da CM ==');
let it = await contas();
const sit = (c) => achar(it, c.contaId);
ok(sit(novas).situacao === 'ativa' && sit(novas).dias_sem_acesso === 0, 'conta que acabou de entrar: tudo certo (acessou hoje)', sit(novas));
ok(sit(sumiu).situacao === 'nao_comecou' && sit(sumiu).dias_sem_acesso === 5, '5 dias sem voltar e sem paciente: "não começou"', sit(sumiu));
ok(sit(parada).situacao === 'parada' && sit(parada).dias_sem_acesso === 20, 'tem paciente mas 20 dias sem acesso: "parada"', sit(parada));
ok(sit(fim1).situacao === 'trial_acabando_usando' && sit(fim1).dias_trial === 3 && sit(fim1).sessoes_30d === 1, 'teste acabando e usando: boa hora para propor a assinatura', sit(fim1));
ok(sit(fim2).situacao === 'trial_acabando_parada' && sit(fim2).dias_trial === 3 && sit(fim2).sessoes_30d === 0, 'teste acabando sem uso: entrar em contato', sit(fim2));
ok(Object.keys(sit(fim1)).every((k) => !/cpf|nota|texto|senha/i.test(k)), 'o painel só recebe números de uso (nenhum campo de conteúdo)', Object.keys(sit(fim1)));
const chamado = await fim2.post('chamados', { tipo: 'funcionamento', titulo: 'Teste de adoção', descricao: 'Chamado de teste' }); ok(chamado.s === 200, 'a conta abre um chamado');
it = await contas(); ok(sit(fim2).chamados_abertos === 1, 'o painel mostra o chamado aberto', sit(fim2).chamados_abertos);
{ const r = await new Cliente().get('admin/contas'); ok(r.s === 403, 'sem o login da CM a lista não abre', r.s); }

console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
