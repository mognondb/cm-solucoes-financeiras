// Teste de API das anotações das sessões (Portal CLINCM). Uso: node notas_api.mjs
import { execFileSync } from 'node:child_process';
import { writeFileSync, readFileSync } from 'node:fs';
import { API, CONFIG, sql } from '../lib/ambiente.mjs';

const BASE = API;
const CONFIG_BASE = readFileSync(CONFIG, 'utf8');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const gravarConfig = async (txt) => { writeFileSync(CONFIG, txt); await espera(3200); };

let falhas = 0, total = 0;
const ok = (cond, msg, extra) => { total++; if (!cond) { falhas++; console.log('  FALHOU:', msg, extra !== undefined ? JSON.stringify(extra) : ''); } else console.log('  ok:', msg); };

class Cliente {
  constructor() { this.cookies = {}; this.csrf = ''; }
  async chamar(metodo, rota, corpo, { semCsrf = false } = {}) {
    const cab = { Accept: 'application/json', Cookie: Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join('; ') };
    if (corpo !== undefined) cab['Content-Type'] = 'application/json';
    if (metodo !== 'GET' && this.csrf && !semCsrf) cab['X-CSRF-Token'] = this.csrf;
    const r = await fetch(BASE + rota, { method: metodo, headers: cab, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    for (const c of r.headers.getSetCookie()) { const [par] = c.split(';'); const i = par.indexOf('='); const k = par.slice(0, i), v = par.slice(i + 1); if (c.includes('expires=') && /1970|Thu, 01 Jan/.test(c)) delete this.cookies[k]; else this.cookies[k] = v; }
    let d = {}; try { d = await r.json(); } catch { /* vazio */ }
    if (typeof d.csrf === 'string') this.csrf = d.csrf;
    return { s: r.status, d };
  }
  get(r) { return this.chamar('GET', r); } post(r, c = {}) { return this.chamar('POST', r, c); } put(r, c = {}) { return this.chamar('PUT', r, c); } del(r) { return this.chamar('DELETE', r); }
}
const hoje = () => new Date().toISOString().slice(0, 10);
const somar = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

async function novaConta(nome) {
  const c = new Cliente(); const email = `${nome.toLowerCase()}${Date.now()}${Math.floor(Math.random() * 1000)}@teste.local`;
  const r = await c.post('auth/cadastro', { nome, email, senha: 'Senha-Forte-123', consultorio: 'Consultório ' + nome, aceite: true });
  if (r.s !== 200) throw new Error('cadastro falhou ' + JSON.stringify(r));
  c.contaId = Number(sql(`SELECT conta_id FROM psi_usuarios WHERE email='${email}'`));
  return c;
}
async function novoPaciente(c, nome) { const r = await c.post('pacientes', { nome, modalidade: 'sessao', valorSessao: 15000 }); if (r.s !== 200) throw new Error('paciente falhou ' + JSON.stringify(r)); return r.d.id; }
async function novaSessao(c, pid, data, hora = '14:00') { const r = await c.post('agenda', { tipo: 'sessao', pacienteId: pid, inicio: `${data} ${hora}`, ignorarConflitos: true }); if (r.s !== 200) throw new Error('sessao falhou ' + JSON.stringify(r)); return r.d.id; }

const TEXTO = 'Chegou ansioso após a mudança de emprego.\nTrabalhamos respiração e a conversa com o gestor.\nCombinado: registrar os gatilhos da semana. Ação "ç" & <b>teste</b>';

console.log('== contas ==');
const A = await novaConta('Alice'); const B = await novaConta('Bruno');
const pA = await novoPaciente(A, 'João da Silva'); const pA2 = await novoPaciente(A, 'Maria Souza'); const pB = await novoPaciente(B, 'Paciente do Bruno');
const h = hoje(); const dia9 = somar(h, -3);
const sA = await novaSessao(A, pA, dia9); const sB = await novaSessao(B, pB, dia9);

console.log('== sessão sem anotação ==');
let r = await A.get(`agenda/${sA}/anotacao`);
ok(r.s === 200 && r.d.anotacao === null && r.d.cifraDisponivel === true, 'GET sem anotação devolve null', r);

console.log('== criar / ler / criptografia ==');
r = await A.put(`agenda/${sA}/anotacao`, { texto: TEXTO });
ok(r.s === 200 && r.d.anotacao && r.d.anotacao.texto === TEXTO && !r.d.anotacao.avulsa && r.d.anotacao.agendamentoId === sA, 'PUT cria a anotação da sessão', r);
const nid = r.d.anotacao.id;
ok(r.d.anotacao.data === dia9 && r.d.anotacao.hora === '14:00', 'data e hora vêm da sessão', r.d.anotacao);
const bruto = sql(`SELECT texto FROM psi_notas WHERE id=${nid}`);
ok(/^v1:/.test(bruto) && !bruto.includes('ansioso') && !bruto.includes('respiração'), 'no banco o texto está cifrado (v1), sem trechos legíveis', bruto.slice(0, 60));
r = await A.put(`agenda/${sA}/anotacao`, { texto: TEXTO + '\nSegunda versão.' });
ok(r.s === 200 && r.d.anotacao.id === nid && r.d.anotacao.texto.endsWith('Segunda versão.'), 'PUT de novo altera a mesma anotação (uma por sessão)', r.d);
ok(sql(`SELECT COUNT(*) FROM psi_notas WHERE agendamento_id=${sA}`) === '1', 'continua uma só linha para a sessão');
ok(sql(`SELECT texto FROM psi_notas WHERE id=${nid}`) !== bruto, 'cada gravação gera novo texto cifrado (IV novo)');

console.log('== ficha do paciente ==');
r = await A.get(`pacientes/${pA}/anotacoes`);
ok(r.s === 200 && r.d.itens.length === 1 && r.d.itens[0].texto.startsWith('Chegou ansioso'), 'ficha lista a anotação', r.d);
r = await A.get(`pacientes/${pA}`);
ok(r.d.historico.some((x) => x.id === sA && x.temAnotacao === true), 'histórico marca temAnotacao na sessão', r.d.historico);
r = await A.get(`pacientes/${pA2}/anotacoes`);
ok(r.s === 200 && r.d.itens.length === 0, 'outro paciente da mesma conta não vê');

console.log('== remarcar leva a anotação junto ==');
const novoDia = somar(h, -2);
r = await A.put(`agenda/${sA}`, { inicio: `${novoDia} 16:30`, ignorarConflitos: true });
ok(r.s === 200, 'remarcar a sessão', r);
r = await A.get(`pacientes/${pA}/anotacoes`);
ok(r.d.itens[0].data === novoDia && r.d.itens[0].hora === '16:30', 'ficha mostra a nova data e hora', r.d.itens[0]);

console.log('== anotação avulsa ==');
r = await A.post(`pacientes/${pA}/anotacoes`, { texto: 'Contato por telefone: pediu para adiar.', data: somar(h, -10) });
ok(r.s === 200 && r.d.anotacao.avulsa === true && r.d.anotacao.hora === null && r.d.anotacao.data === somar(h, -10), 'POST cria anotação avulsa', r);
const avulsa = r.d.anotacao.id;
r = await A.post(`pacientes/${pA}/anotacoes`, { texto: 'x', data: somar(h, 3) });
ok(r.s === 422, 'avulsa com data futura é recusada', r);
r = await A.post(`pacientes/${pA}/anotacoes`, { texto: '   ', data: h });
ok(r.s === 422, 'avulsa vazia é recusada', r);
r = await A.put(`anotacoes/${avulsa}`, { texto: 'Contato por telefone (atualizado).', data: somar(h, -9) });
ok(r.s === 200 && r.d.anotacao.data === somar(h, -9) && r.d.anotacao.texto.includes('atualizado'), 'PUT altera texto e data da avulsa', r);
r = await A.get(`pacientes/${pA}/anotacoes`);
ok(r.d.itens.length === 2 && r.d.itens[0].avulsa === false && r.d.itens[1].avulsa === true, 'lista ordenada da mais recente para a mais antiga', r.d.itens.map((x) => x.data));

console.log('== limites e validações ==');
r = await A.put(`agenda/${sA}/anotacao`, { texto: 'a'.repeat(10001) });
ok(r.s === 422, 'texto acima de 10.000 caracteres é recusado', r.s);
r = await A.put(`agenda/${sA}/anotacao`, { texto: 'é'.repeat(10000) });
ok(r.s === 200 && r.d.anotacao.texto.length === 10000, '10.000 caracteres acentuados cabem', r.s);
r = await A.put(`agenda/${sA}/anotacao`, { texto: { a: 1 } });
ok(r.s === 422, 'texto que não é texto é recusado', r.s);
const sBlq = (await A.post('agenda', { tipo: 'bloqueio', titulo: 'Almoço', inicio: `${somar(h, 1)} 12:00` })).d.id;
r = await A.put(`agenda/${sBlq}/anotacao`, { texto: 'x' });
ok(r.s === 422, 'bloqueio de horário não tem anotação', r);
r = await A.get(`agenda/${sBlq}/anotacao`);
ok(r.s === 422, 'GET de bloqueio também é recusado', r.s);

console.log('== sessão futura (para se preparar) ==');
const sFut = await novaSessao(A, pA, somar(h, 5), '10:00');
r = await A.put(`agenda/${sFut}/anotacao`, { texto: 'Retomar o combinado dos gatilhos.' });
ok(r.s === 200, 'sessão futura aceita anotação', r);

console.log('== apagar a sessão da agenda: a anotação fica na ficha ==');
r = await A.del(`agenda/${sFut}`);
ok(r.s === 200, 'apagar a sessão futura', r);
r = await A.get(`pacientes/${pA}/anotacoes`);
const solta = r.d.itens.find((x) => x.texto === 'Retomar o combinado dos gatilhos.');
ok(solta && solta.avulsa === true && solta.data === somar(h, 5), 'anotação continua na ficha como avulsa, com o dia da sessão', solta);
ok(sql(`SELECT COUNT(*) FROM psi_notas WHERE agendamento_id=${sFut}`) === '0', 'sem vínculo com a sessão apagada');

console.log('== série: apagar "esta e as seguintes" ==');
const base = somar(h, 7);
const ser = await A.post('agenda', { tipo: 'sessao', pacienteId: pA2, inicio: `${base} 09:00`, recorrencia: { frequencia: 'semanal', ate: somar(base, 28) } });
ok(ser.s === 200 && ser.d.criados >= 4, 'série semanal criada', ser);
const ocs = (await A.get(`agenda?de=${base}&ate=${somar(base, 30)}&paciente=${pA2}`)).d.itens.sort((a, b) => a.inicio.localeCompare(b.inicio));
await A.put(`agenda/${ocs[0].id}/anotacao`, { texto: 'primeira' }); await A.put(`agenda/${ocs[2].id}/anotacao`, { texto: 'terceira' });
r = await A.del(`agenda/${ocs[1].id}?escopo=seguintes`);
ok(r.s === 200 && r.d.removidas >= 3, 'apagou a segunda e as seguintes', r.d);
r = await A.get(`pacientes/${pA2}/anotacoes`);
const tx = Object.fromEntries(r.d.itens.map((x) => [x.texto, x]));
ok(tx.primeira && tx.primeira.agendamentoId === ocs[0].id, 'anotação da primeira (não apagada) segue ligada à sessão', tx.primeira);
ok(tx.terceira && tx.terceira.avulsa === true && tx.terceira.data === ocs[2].inicio.slice(0, 10), 'anotação da terceira (apagada) ficou na ficha', tx.terceira);

console.log('== cancelar "esta e as seguintes" ==');
const base2 = somar(h, 40);
const ser2 = await A.post('agenda', { tipo: 'sessao', pacienteId: pA2, inicio: `${base2} 09:00`, recorrencia: { frequencia: 'semanal', ate: somar(base2, 28) } });
const oc2 = (await A.get(`agenda?de=${base2}&ate=${somar(base2, 30)}&paciente=${pA2}`)).d.itens.sort((a, b) => a.inicio.localeCompare(b.inicio));
await A.put(`agenda/${oc2[2].id}/anotacao`, { texto: 'futura da série cancelada' });
r = await A.post(`agenda/${oc2[0].id}/status`, { status: 'cancelada', escopo: 'seguintes' });
ok(r.s === 200 && r.d.removidas >= 3, 'cancelou a primeira e as seguintes', r.d);
r = await A.get(`pacientes/${pA2}/anotacoes`);
ok(r.d.itens.some((x) => x.texto === 'futura da série cancelada' && x.avulsa), 'anotação da sessão removida pela série cancelada fica na ficha');

console.log('== isolamento entre contas ==');
r = await B.get(`agenda/${sA}/anotacao`); ok(r.s === 422 || r.s === 404, 'Bruno não lê anotação de sessão da Alice', r.s);
r = await B.put(`agenda/${sA}/anotacao`, { texto: 'invasão' }); ok(r.s === 422 || r.s === 404, 'Bruno não grava na sessão da Alice', r.s);
r = await B.get(`pacientes/${pA}/anotacoes`); ok(r.s === 422 || r.s === 404, 'Bruno não lista anotações do paciente da Alice', r.s);
r = await B.put(`anotacoes/${avulsa}`, { texto: 'invasão' }); ok(r.s === 404, 'Bruno não altera anotação avulsa da Alice', r.s);
r = await B.del(`anotacoes/${avulsa}`); ok(r.s === 404, 'Bruno não apaga anotação da Alice', r.s);
r = await B.post(`pacientes/${pA}/anotacoes`, { texto: 'invasão', data: h }); ok(r.s === 422 || r.s === 404, 'Bruno não cria anotação em paciente da Alice', r.s);
ok(sql(`SELECT COUNT(*) FROM psi_notas WHERE conta_id=${B.contaId}`) === '0', 'nenhuma linha foi criada para a conta do Bruno');
r = await B.get(`agenda/${sB}/anotacao`); ok(r.s === 200 && r.d.anotacao === null, 'Bruno vê as próprias sessões sem anotação');

console.log('== CSRF e login ==');
r = await A.chamar('PUT', `agenda/${sA}/anotacao`, { texto: 'sem csrf' }, { semCsrf: true }); ok(r.s === 403, 'gravar sem token CSRF é recusado', r.s);
const anon = new Cliente(); r = await anon.get(`pacientes/${pA}/anotacoes`); ok(r.s === 401, 'sem login: 401', r.s);

console.log('== texto adulterado no banco ==');
const bruta = sql(`SELECT texto FROM psi_notas WHERE id=${avulsa}`);
sql(`UPDATE psi_notas SET paciente_id=${pA2} WHERE id=${avulsa}`);
r = await A.get(`pacientes/${pA2}/anotacoes`); const mov = r.d.itens.find((x) => x.id === avulsa);
ok(mov && mov.ilegivel === true && mov.texto === null, 'texto cifrado copiado para outro paciente não abre (dado autenticado)', mov);
sql(`UPDATE psi_notas SET paciente_id=${pA} WHERE id=${avulsa}`);
r = await A.get(`pacientes/${pA}/anotacoes`); ok(r.d.itens.find((x) => x.id === avulsa).ilegivel === false, 'de volta ao dono, abre normalmente');
sql(`UPDATE psi_notas SET texto=CONCAT('v1:', 'AAAA', SUBSTRING(texto, 8)) WHERE id=${avulsa}`);
r = await A.get(`pacientes/${pA}/anotacoes`); ok(r.s === 200 && r.d.itens.find((x) => x.id === avulsa).ilegivel === true, 'texto cifrado alterado: ilegível, sem erro 500', r.s);
sql(`UPDATE psi_notas SET texto='${bruta}' WHERE id=${avulsa}`);

console.log('== chave configurada (v2) ==');
await gravarConfig(CONFIG_BASE.replace('];', ", 'consultorio_chave' => 'frase-de-teste-bem-longa-e-aleatoria-123456'];"));
const sV2 = await novaSessao(A, pA, somar(h, -1), '08:00');
r = await A.put(`agenda/${sV2}/anotacao`, { texto: 'gravada com a chave v2' });
ok(r.s === 200 && /^v2:/.test(sql(`SELECT texto FROM psi_notas WHERE agendamento_id=${sV2}`)), 'com consultorio_chave nova gravação é v2', r.s);
r = await A.get(`pacientes/${pA}/anotacoes`);
ok(r.d.itens.find((x) => x.agendamentoId === sA).ilegivel === false && r.d.itens.find((x) => x.agendamentoId === sV2).texto === 'gravada com a chave v2', 'anotações v1 antigas e v2 novas abrem juntas');
await gravarConfig(CONFIG_BASE);
r = await A.get(`pacientes/${pA}/anotacoes`);
ok(r.s === 200 && r.d.itens.find((x) => x.agendamentoId === sV2).ilegivel === true && r.d.itens.find((x) => x.agendamentoId === sA).ilegivel === false, 'sem a chave v2 só a v2 fica ilegível (sem erro 500)', r.s);
await gravarConfig(CONFIG_BASE.replace('];', ", 'consultorio_chave' => 'frase-de-teste-bem-longa-e-aleatoria-123456'];"));
r = await A.get(`pacientes/${pA}/anotacoes`);
ok(r.d.itens.find((x) => x.agendamentoId === sV2).ilegivel === false, 'com a chave de volta, abre de novo');
await gravarConfig(CONFIG_BASE);

console.log('== paciente com anotações não é apagado ==');
const pNovo = await novoPaciente(A, 'Só Anotação');
await A.post(`pacientes/${pNovo}/anotacoes`, { texto: 'nota', data: h });
r = await A.del(`pacientes/${pNovo}`); ok(r.s === 409, 'apagar paciente com anotação é recusado (arquive)', r);
const pVazio = await novoPaciente(A, 'Sem Nada'); r = await A.del(`pacientes/${pVazio}`); ok(r.s === 200, 'paciente sem nada continua podendo ser apagado', r.s);

console.log('== apagar anotação ==');
r = await A.put(`agenda/${sV2}/anotacao`, { texto: '   ' });
ok(r.s === 200 && r.d.anotacao === null && sql(`SELECT COUNT(*) FROM psi_notas WHERE agendamento_id=${sV2}`) === '0', 'texto vazio apaga a anotação da sessão', r);
r = await A.del(`anotacoes/${avulsa}`); ok(r.s === 200, 'DELETE apaga a avulsa', r.s);

console.log('== auditoria sem conteúdo ==');
const aud = sql(`SELECT GROUP_CONCAT(CONCAT(acao,':',entidade,':',COALESCE(detalhe_json,'')) SEPARATOR ' | ') FROM psi_auditoria WHERE conta_id=${A.contaId} AND entidade='anotacao'`);
ok(/criar:anotacao/.test(aud) && /alterar:anotacao/.test(aud) && /apagar:anotacao/.test(aud), 'auditoria registra criar, alterar e apagar');
ok(!/ansioso|respiração|gatilhos|Combinado/i.test(aud), 'auditoria não contém o texto das anotações');

console.log('== exportação ==');
r = await A.get('conta/exportar');
ok(r.s === 200 && Array.isArray(r.d.anotacoes_das_sessoes) && r.d.anotacoes_das_sessoes.length >= 3, 'exportação traz anotacoes_das_sessoes', r.d.anotacoes_das_sessoes && r.d.anotacoes_das_sessoes.length);
ok(r.d.anotacoes_das_sessoes.some((x) => x.texto.startsWith('Chegou') || x.texto.startsWith('é')) && !JSON.stringify(r.d).includes('"v1:'), 'exportação traz o texto aberto, não o cifrado');

console.log('== teste expirado: lê mas não escreve ==');
sql(`UPDATE psi_contas SET plano='expirado' WHERE id=${A.contaId}`);
r = await A.get(`pacientes/${pA}/anotacoes`); ok(r.s === 200 && r.d.itens.length > 0, 'conta expirada ainda lê as anotações', r.s);
r = await A.put(`agenda/${sA}/anotacao`, { texto: 'não deve gravar' }); ok(r.s === 402, 'conta expirada não grava (402)', r.s);
r = await A.get('conta/exportar'); ok(r.s === 200 && r.d.anotacoes_das_sessoes.length > 0, 'conta expirada ainda exporta as anotações', r.s);
sql(`UPDATE psi_contas SET plano='teste' WHERE id=${A.contaId}`);

console.log('== excluir a conta apaga as anotações ==');
ok(Number(sql(`SELECT COUNT(*) FROM psi_notas WHERE conta_id=${A.contaId}`)) > 0, 'há anotações antes de excluir');
r = await A.post('conta/excluir', { confirmacao: 'EXCLUIR', senha: 'Senha-Forte-123' });
ok(r.s === 200 && sql(`SELECT COUNT(*) FROM psi_notas WHERE conta_id=${A.contaId}`) === '0', 'excluir a conta apaga psi_notas', r);
ok(Number(sql(`SELECT COUNT(*) FROM psi_notas WHERE conta_id=${B.contaId}`)) === 0, 'a conta do Bruno não foi afetada (não tinha anotações)');
await B.post('conta/excluir', { confirmacao: 'EXCLUIR', senha: 'Senha-Forte-123' });

console.log(`\n${total - falhas}/${total} verificações passaram` + (falhas ? ` — ${falhas} FALHARAM` : ''));
process.exit(falhas ? 1 : 0);
