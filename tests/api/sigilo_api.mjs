// Teste de API do sigilo das anotações entre profissionais e do histórico de atividades. Uso: node sigilo_api.mjs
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


const hoje = () => new Date().toISOString().slice(0, 10);
const somar = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const TEXTO_DONA = 'Texto reservado da dona: conflito com a mãe, plano de crise combinado.';
const TEXTO_SOCIA = 'Texto reservado da sócia: queixa de insônia e uso de medicação.';

console.log('== equipe: dona, sócia (administradora), secretária ==');
const A = await novaConta('Alice');
{
  const x = await fetch(API + `admin/contas/${A.contaId}/acessos`, { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from('cmtest_admin:senha-admin').toString('base64'), 'Content-Type': 'application/json' }, body: JSON.stringify({ extras: 2 }) });
  ok(x.status === 200, 'a CM libera 2 acessos extras para o teste');
}
const socia = await convidar(A, 'administrador', 'Sofia Sócia'); ok(socia.aceite.s === 200, 'sócia aceita o convite (perfil administrador)');
const secre = await convidar(A, 'secretaria', 'Sônia Secretária'); ok(secre.aceite.s === 200, 'secretária aceita o convite');
const S = socia.p; const SEC = secre.p;
const idSocia = socia.id;

console.log('== profissionais ligados a logins ==');
let r = await A.get('profissionais');
ok(r.s === 200 && r.d.itens.length === 1 && r.d.itens[0].usuarioId !== null, 'a primeira profissional (a dona) já nasce ligada ao próprio login', r.d.itens);
const profDona = r.d.itens[0].id;
ok(r.d.logins.map((l) => l.nome).sort().join() === 'Alice,Sofia Sócia', 'a lista de logins só traz quem pode ter anotações (sem a secretária)', r.d.logins);
r = await A.post('profissionais', { nome: 'Sofia Sócia', crp: '06/99999', usuarioId: idSocia }); ok(r.s === 200, 'cria a profissional da sócia ligada ao login dela', r.d);
const profSocia = r.d.id;
const outra = await novaConta('Bruno'); const outraEq = await outra.get('usuarios');
const idOutro = Number(sql(`SELECT id FROM psi_usuarios WHERE conta_id=${outra.contaId} LIMIT 1`));
r = await A.put(`profissionais/${profSocia}`, { nome: 'Sofia Sócia', crp: '06/99999', usuarioId: idOutro, ativo: true }); ok(r.s === 422, 'não dá para ligar um profissional a alguém de outra conta', r.d);
r = await S.put(`profissionais/${profSocia}`, { nome: 'Sofia', usuarioId: null }); ok(r.s === 200, 'a sócia (administradora) também gerencia profissionais');
r = await S.put(`profissionais/${profSocia}`, { nome: 'Sofia Sócia', crp: '06/99999', usuarioId: idSocia, ativo: true }); ok(r.s === 200, 'e refaz a ligação');
r = await SEC.put(`profissionais/${profSocia}`, { nome: 'X', usuarioId: null }); ok(r.s === 403, 'a secretária não altera profissionais', r.s);

console.log('== pacientes e sessões ==');
const novoPac = async (c, nome, profissionalId) => { const x = await c.post('pacientes', { nome, modalidade: 'sessao', valorSessao: 15000, profissionalId }); if (x.s !== 200) throw new Error('paciente falhou ' + JSON.stringify(x)); return x.d.id; };
const novaSess = async (c, pid, data, profissionalId) => { const x = await c.post('agenda', { tipo: 'sessao', pacienteId: pid, inicio: `${data} 10:00`, profissionalId, ignorarConflitos: true }); if (x.s !== 200) throw new Error('sessao falhou ' + JSON.stringify(x)); return x.d.id; };
const pDona = await novoPac(A, 'Paciente da Dona', profDona);        // responsável: a dona
const pSocia = await novoPac(A, 'Paciente da Sócia', profSocia);     // responsável: a sócia
const dia = somar(hoje(), -2);
const sDona = await novaSess(A, pDona, dia, profDona); const sSocia = await novaSess(A, pSocia, dia, profSocia);

console.log('== a dona escreve sobre a paciente dela ==');
r = await A.put(`agenda/${sDona}/anotacao`, { texto: TEXTO_DONA });
ok(r.s === 200 && r.d.anotacao.minha === true && r.d.anotacao.compartilhada === false && r.d.anotacao.autorNome === 'Alice', 'anotação nasce privada e do autor', r.d.anotacao);
const nDona = r.d.anotacao.id;
r = await S.get(`pacientes/${pDona}/anotacoes`);
ok(r.s === 200 && r.d.itens.length === 0 && r.d.ocultas === 1, 'a sócia NÃO vê a anotação da dona (só sabe que existe 1 oculta)', r.d);
ok(!JSON.stringify(r.d).includes('reservado'), 'o texto não vaza na resposta da sócia');
r = await S.get(`agenda/${sDona}/anotacao`); ok(r.s === 200 && r.d.anotacao === null && r.d.bloqueada === true, 'na sessão, a sócia vê que está bloqueada', r.d);
r = await S.put(`agenda/${sDona}/anotacao`, { texto: 'tentando sobrescrever' }); ok(r.s === 403 && /não foi compartilhada/.test(r.d.message), 'a sócia não consegue escrever na sessão com anotação alheia', r.d);
r = await S.put(`anotacoes/${nDona}`, { texto: 'invadindo' }); ok(r.s === 404, 'nem alterar pelo id da anotação (404, como se não existisse)', r.s);
r = await S.chamar('DELETE', `anotacoes/${nDona}`); ok(r.s === 404, 'nem apagar', r.s);
r = await S.put(`anotacoes/${nDona}/compartilhar`, { compartilhada: true }); ok(r.s === 404, 'nem compartilhar a anotação de outra pessoa', r.s);
r = await SEC.get(`pacientes/${pDona}/anotacoes`); ok(r.s === 403, 'a secretária não acessa anotações (perfil sem essa capacidade)', r.s);
r = await SEC.get(`pacientes/${pDona}`); ok(r.s === 200 && r.d.historico.every((a) => a.temAnotacao === false) && r.d.proximas.every((a) => a.temAnotacao === false), 'e o ícone de anotação não aparece para ela na ficha', r.d.historico);
r = await S.get(`pacientes/${pDona}`); ok(r.d.historico.every((a) => a.temAnotacao === false), 'o ícone de anotação também some para a sócia (anotação não é dela)', r.d.historico.map((a) => a.temAnotacao));
r = await A.get(`pacientes/${pDona}`); ok(r.d.historico.some((a) => a.temAnotacao === true), 'a dona vê o ícone', r.d.historico.map((a) => a.temAnotacao));

console.log('== compartilhar com a equipe ==');
r = await A.put(`anotacoes/${nDona}/compartilhar`, { compartilhada: true }); ok(r.s === 200 && r.d.anotacao.compartilhada === true, 'a dona compartilha', r.d);
r = await S.get(`pacientes/${pDona}/anotacoes`); ok(r.d.itens.length === 1 && r.d.itens[0].texto === TEXTO_DONA && r.d.itens[0].minha === false && r.d.itens[0].autorNome === 'Alice' && r.d.ocultas === 0, 'a sócia passa a ler (marcada como de outra pessoa)', r.d);
r = await S.put(`anotacoes/${nDona}`, { texto: 'mudando' }); ok(r.s === 403 && /só ela\(e\) pode/.test(r.d.message), 'mas não altera (só o autor)', r.d);
r = await S.chamar('DELETE', `anotacoes/${nDona}`); ok(r.s === 403, 'nem apaga', r.s);
r = await S.put(`agenda/${sDona}/anotacao`, { texto: 'mudando pela sessão' }); ok(r.s === 403, 'nem pela sessão da agenda', r.s);
r = await S.put(`anotacoes/${nDona}/compartilhar`, { compartilhada: false }); ok(r.s === 403, 'nem descompartilha', r.s);
r = await A.put(`anotacoes/${nDona}/compartilhar`, { compartilhada: false }); ok(r.s === 200 && r.d.anotacao.compartilhada === false, 'a dona volta a deixar privada');
r = await S.get(`pacientes/${pDona}/anotacoes`); ok(r.d.itens.length === 0 && r.d.ocultas === 1, 'e a sócia deixa de ver');

console.log('== profissional responsável ==');
r = await S.post(`pacientes/${pSocia}/anotacoes`, { texto: TEXTO_SOCIA, data: dia }); ok(r.s === 200 && r.d.anotacao.minha === true, 'a sócia escreve sobre a paciente dela (avulsa)', r.d);
const nSocia = r.d.anotacao.id;
r = await A.get(`pacientes/${pSocia}/anotacoes`); ok(r.d.itens.length === 0 && r.d.ocultas === 1, 'a dona NÃO vê (dona/administradora não dá acesso automático às anotações dos outros)', r.d);
// a dona escreve sobre a paciente da sócia: a sócia (responsável) passa a ver
r = await A.post(`pacientes/${pSocia}/anotacoes`, { texto: 'Dona cobrindo o horário da sócia: paciente chegou bem.', data: dia }); ok(r.s === 200, 'a dona escreve sobre a paciente da sócia (cobertura)');
r = await S.get(`pacientes/${pSocia}/anotacoes`); ok(r.d.itens.length === 2 && r.d.itens.some((n) => !n.minha && n.autorNome === 'Alice'), 'a sócia, sendo a profissional responsável, lê o que a dona escreveu, mesmo sem compartilhar', r.d.itens.map((n) => [n.minha, n.autorNome]));
r = await A.get(`pacientes/${pSocia}/anotacoes`); ok(r.d.itens.length === 1 && r.d.itens[0].minha === true, 'a dona vê só a própria', r.d.itens.length);
// sessão da paciente da sócia: a dona não pode escrever se a sócia já escreveu
r = await S.put(`agenda/${sSocia}/anotacao`, { texto: TEXTO_SOCIA + ' (sessão)', compartilhada: false }); ok(r.s === 200, 'a sócia anota a sessão dela');
r = await A.put(`agenda/${sSocia}/anotacao`, { texto: 'não deveria' }); ok(r.s === 403, 'a dona não escreve por cima da sessão da sócia', r.d);

console.log('== anotação antiga, sem autor ==');
r = await A.post(`pacientes/${pDona}/anotacoes`, { texto: 'Nota antiga', data: dia }); const nAntiga = r.d.anotacao.id;
sql(`UPDATE psi_notas SET autor_id=NULL, compartilhada=0 WHERE id=${nAntiga}`);
r = await S.get(`pacientes/${pDona}/anotacoes`); ok(r.d.itens.some((n) => n.id === nAntiga && n.minha === true), 'sem autor, quem tem acesso às anotações lê e altera (compatibilidade)', r.d.itens.map((n) => n.id));
r = await S.put(`anotacoes/${nAntiga}`, { texto: 'Nota antiga editada pela sócia' }); ok(r.s === 200, 'e pode editar');

console.log('== exportação respeita o sigilo ==');
r = await A.get('conta/exportar');
const textos = (r.d.anotacoes_das_sessoes || []).map((n) => n.texto).join('|');
ok(r.s === 200 && textos.includes('reservado da dona') && !textos.includes('reservado da sócia'), 'a exportação da dona traz as dela e não a da sócia', textos.slice(0, 200));
ok(r.d.anotacoes_de_outros_profissionais_nao_incluidas >= 1, 'e informa quantas anotações de outros profissionais ficaram de fora', r.d.anotacoes_de_outros_profissionais_nao_incluidas);

console.log('== histórico de atividades ==');
r = await SEC.get('atividades'); ok(r.s === 403, 'a secretária não vê o histórico', r.s);
r = await outra.get('atividades'); ok(r.s === 200 && r.d.itens.every((i) => i.quem !== 'Alice'), 'o histórico de outra conta não mistura com o desta');
{ const login = new Cliente(); const e = await login.post('auth/entrar', { email: A.email, senha: 'Senha-Forte-123' }); ok(e.s === 200, 'a dona entra de novo (gera evento de entrada)'); }
r = await A.get('atividades');
ok(r.s === 200 && r.d.itens.length > 10 && typeof r.d.itens[0].quando === 'string' && /Z$/.test(r.d.itens[0].quando), 'a dona vê o histórico com horários em formato ISO', r.d.itens.slice(0, 2));
const txt = JSON.stringify(r.d);
ok(!txt.includes('reservado') && !txt.includes('insônia') && !txt.includes('Nota antiga'), 'o conteúdo das anotações NUNCA aparece no histórico');
ok(r.d.itens.some((i) => i.texto === 'escreveu uma anotação sobre' && i.alvo === 'Paciente da Dona' && i.sensivel === true), 'eventos de anotação trazem o nome do paciente e são sensíveis', r.d.itens.filter((i) => i.entidade === 'anotacao').slice(0, 2));
ok(r.d.itens.some((i) => i.texto === 'convidou' && /Sofia/.test(i.alvo) && /perfil: Administrador/i.test(i.alvo)), 'convites aparecem com a pessoa e o perfil', r.d.itens.filter((i) => i.entidade === 'usuario').slice(0, 3));
ok(r.d.itens.some((i) => i.texto === 'entrou no sistema'), 'entradas no sistema são registradas');
r = await A.get('atividades?sensiveis=1'); ok(r.s === 200 && r.d.itens.length > 0 && r.d.itens.every((i) => i.sensivel), 'o filtro de sensíveis só traz sensíveis', r.d.itens.length);
r = await A.get(`atividades?pessoa=${idSocia}`); ok(r.d.itens.length > 0 && r.d.itens.every((i) => i.usuarioId === idSocia), 'filtro por pessoa', r.d.itens.length);
r = await A.get('atividades'); const pag1 = r.d;
sql(`INSERT INTO psi_auditoria (conta_id, usuario_id, acao, entidade, entidade_id, criado_em) SELECT ${A.contaId}, NULL, 'entrar', 'sessao', NULL, UTC_TIMESTAMP() FROM information_schema.COLUMNS LIMIT 50`);
r = await A.get('atividades'); ok(r.d.mais === true && r.d.itens.length === 40 && r.d.proximo, 'paginação: 40 por vez e indica que há mais', [r.d.mais, r.d.itens.length]);
const r2 = await A.get(`atividades?antes=${r.d.proximo}`); ok(r2.s === 200 && r2.d.itens.length > 0 && r2.d.itens[0].id < r.d.proximo, 'a próxima página continua de onde parou', r2.d.itens.slice(0, 1));
r = await S.get('atividades'); ok(r.s === 200, 'a sócia (administradora) também vê o histórico');
r = await A.get('atividades?antes=abc'); ok(r.s === 422 || r.s === 400, 'parâmetro inválido é recusado', r.s);
r = await new Cliente().get('atividades'); ok(r.s === 401, 'sem login não abre', r.s);

console.log('== apagar paciente: o histórico preserva o fato, não o nome ==');
const pVazio = await novoPac(A, 'Cadastro por engano', profDona);
r = await A.chamar('DELETE', `pacientes/${pVazio}`); ok(r.s === 200, 'apaga um cadastro sem histórico', [r.s, r.d.message]);
r = await A.get('atividades'); ok(r.d.itens.some((i) => i.texto === 'apagou o paciente' && i.sensivel && /apagado/.test(i.alvo)), 'o histórico mostra que foi apagado (o nome já não existe)', r.d.itens.filter((i) => i.acao === 'apagar').slice(0, 2));

console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
