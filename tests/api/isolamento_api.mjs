// Teste sistemático de isolamento entre contas (IDOR): a conta B tenta usar, em TODAS as rotas com {id}, os identificadores de uma conta A. Uso: node isolamento_api.mjs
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

console.log('== preparar a conta A (a vítima) com um exemplo de cada coisa ==');
const A = await novaConta('Alice'); const B = await novaConta('Bruno');
{ const x = await fetch(API + `admin/contas/${A.contaId}/acessos`, { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from('cmtest_admin:senha-admin').toString('base64'), 'Content-Type': 'application/json' }, body: JSON.stringify({ extras: 2 }) }); ok(x.status === 200, 'acessos extras para o teste'); }
const MARCA = 'SEGREDO-DA-ALICE';
const criar = async (rotulo, p) => { const r = await p; if (r.s !== 200) { console.log(`  (aviso) não consegui criar ${rotulo}: ${r.s} ${JSON.stringify(r.d).slice(0, 120)}`); return null; } return r.d; };
const pac = (await criar('paciente', A.post('pacientes', { nome: MARCA + ' Paciente', cpf: '52998224725', telefone: '(48) 99999-1111', modalidade: 'sessao', valorSessao: 10000 }))).id;
const sess = (await criar('sessão', A.post('agenda', { tipo: 'sessao', pacienteId: pac, inicio: `${somar(hojeISO(), -3)} 09:00`, ignorarConflitos: true }))).id;
const sessFutura = (await criar('sessão futura', A.post('agenda', { tipo: 'sessao', pacienteId: pac, inicio: `${somar(hojeISO(), 5)} 09:00`, ignorarConflitos: true }))).id;
await A.post(`agenda/${sess}/status`, { status: 'realizada' });
const nota = (await criar('anotação', A.put(`agenda/${sess}/anotacao`, { texto: MARCA + ' texto clínico' }))).anotacao.id;
const lanc = (await A.get('lancamentos?tipo=receber&situacao=aberto')).d.itens.find((l) => l.pacienteId === pac).id;
const baixa = (await criar('pagamento', A.post(`lancamentos/${lanc}/baixas`, { data: hojeISO(), valor: 4000 }))).id ?? Number(sql(`SELECT id FROM psi_baixas WHERE conta_id=${A.contaId} LIMIT 1`));
const lancAberto = (await criar('lançamento', A.post('lancamentos', { tipo: 'receber', descricao: MARCA + ' cobrança', valor: 5000, vencimento: hojeISO(), pacienteId: pac }))).id;
const lancPagar = (await criar('conta a pagar', A.post('lancamentos', { tipo: 'pagar', descricao: MARCA + ' conta', valor: 3000, vencimento: hojeISO() }))).id;
const pend = (await A.get(`recibos/pendentes?paciente=${pac}`)).d.itens;
const recibo = (await criar('recibo', A.post('recibos', { pacienteId: pac, baixaIds: pend.map((x) => x.baixaId), data: hojeISO() }))).id;
const pacote = (await criar('pacote', A.post('pacientes', { nome: MARCA + ' Pacote', modalidade: 'sessao' }).then(async (p) => A.post('pacotes', { pacienteId: p.d.id, qtdSessoes: 4, valorTotal: 40000 }))))?.id;
const fornecedor = (await criar('fornecedor', A.post('fornecedores', { nome: MARCA + ' Fornecedor' }))).id;
const contaFin = (await criar('conta bancária', A.post('contas-fin', { nome: MARCA + ' Banco', tipo: 'banco' }))).id;
const contaFin2 = (await criar('segunda conta', A.post('contas-fin', { nome: MARCA + ' Banco 2', tipo: 'banco' }))).id;
const transf = (await criar('transferência', A.post('transferencias', { origemId: contaFin, destinoId: contaFin2, valor: 1000, data: hojeISO() })))?.id;
const recorr = (await criar('despesa fixa', A.post('recorrentes', { descricao: MARCA + ' fixa', valor: 2000, dia: 10 })))?.id;
const ext = await criar('extrato', A.post('extratos', { contaFinId: contaFin, itens: [{ data: somar(hojeISO(), -1), valor: -1500, descricao: MARCA + ' TARIFA' }, { data: somar(hojeISO(), -1), valor: 2500, descricao: MARCA + ' PIX' }] }));
const extId = ext && (ext.id ?? ext.extratoId);
const itens = sql(`SELECT id FROM psi_extrato_itens WHERE conta_id=${A.contaId} ORDER BY id`).split('\n').filter(Boolean).map(Number);
const chamadoR = await criar('chamado', A.post('chamados', { tipo: 'funcionamento', titulo: MARCA + ' chamado', descricao: MARCA + ' descrição do chamado' })); const chamado = chamadoR.id ?? chamadoR.item?.id;
const secre = await convidar(A, 'secretaria', 'Sônia Secretária');
const profissional = (await A.get('profissionais')).d.itens[0].id; const servico = (await A.get('servicos')).d.itens[0].id; const categoria = (await A.get('categorias')).d.itens[0].id;
const ids = { pac, sess, nota, lanc, baixa, recibo, pacote, fornecedor, contaFin, transf, recorr, extId, chamado, profissional, servico, categoria, usuario: secre.id };
ok(Object.values(ids).every((v) => v), 'todos os exemplos da conta A foram criados', ids);

console.log('== a conta B tenta usar os ids da A ==');
let vazou = 0;
const tenta = async (rotulo, metodo, rota, corpo, aceita = [403, 404, 422, 409]) => {
  const r = await B.chamar(metodo, rota, corpo);
  const txt = JSON.stringify(r.d);
  const mexeu = !aceita.includes(r.s) || txt.includes(MARCA) || txt.includes('52998224725');
  if (mexeu) vazou++;
  ok(!mexeu, `${metodo} ${rota.replace(/\d+/g, '#')} → ${r.s} (${rotulo})`, [r.s, txt.slice(0, 160)]);
};
// leituras
await tenta('paciente', 'GET', `pacientes/${pac}`); await tenta('anotações do paciente', 'GET', `pacientes/${pac}/anotacoes`); await tenta('cobranças feitas', 'GET', `pacientes/${pac}/cobrancas`);
await tenta('sessão', 'GET', `agenda/${sess}`); await tenta('anotação da sessão', 'GET', `agenda/${sess}/anotacao`); await tenta('declaração', 'GET', `agenda/${sess}/declaracao`);
await tenta('lançamento', 'GET', `lancamentos/${lanc}`); await tenta('recibo', 'GET', `recibos/${recibo}`); await tenta('pacote', 'GET', `pacotes/${pacote}`);
await tenta('fornecedor', 'GET', `fornecedores/${fornecedor}`); await tenta('movimentos da conta', 'GET', `contas-fin/${contaFin}/movimentos`); await tenta('chamado', 'GET', `chamados/${chamado}`);
// alterações
const pacB = (await B.post('pacientes', { nome: 'Paciente do Bruno' })).d.id; const sessB = (await B.post('agenda', { tipo: 'sessao', pacienteId: pacB, inicio: `${somar(hojeISO(), 2)} 09:00`, ignorarConflitos: true })).d.id;
await tenta('alterar paciente', 'PUT', `pacientes/${pac}`, { nome: 'INVADIDO', modalidade: 'sessao' }); await tenta('status do paciente', 'POST', `pacientes/${pac}/status`, { status: 'arquivado' });
await tenta('anotar no paciente', 'POST', `pacientes/${pac}/anotacoes`, { texto: 'invasão' }); await tenta('registrar cobrança', 'POST', `pacientes/${pac}/cobrancas`, { canal: 'whatsapp' });
await tenta('alterar sessão', 'PUT', `agenda/${sess}`, { obs: 'INVADIDO' }); await tenta('situação da sessão', 'POST', `agenda/${sessFutura}/status`, { status: 'cancelada' }); await tenta('apagar sessão', 'DELETE', `agenda/${sessFutura}`);
await tenta('anotar na sessão', 'PUT', `agenda/${sess}/anotacao`, { texto: 'invasão' }); await tenta('marcar aviso', 'POST', `confirmacoes/${sessFutura}/avisado`, {});
await tenta('alterar anotação', 'PUT', `anotacoes/${nota}`, { texto: 'invasão' }); await tenta('compartilhar anotação', 'PUT', `anotacoes/${nota}/compartilhar`, { compartilhada: true }); await tenta('apagar anotação', 'DELETE', `anotacoes/${nota}`);
await tenta('alterar lançamento', 'PUT', `lancamentos/${lancAberto}`, { descricao: 'INVADIDO' }); await tenta('pagar lançamento', 'POST', `lancamentos/${lancAberto}/baixas`, { valor: 5000 }); await tenta('cancelar lançamento', 'POST', `lancamentos/${lancAberto}/cancelar`, {}); await tenta('reabrir lançamento', 'POST', `lancamentos/${lancPagar}/reabrir`, {});
await tenta('apagar pagamento', 'DELETE', `baixas/${baixa}`); await tenta('cancelar recibo', 'POST', `recibos/${recibo}/cancelar`, { motivo: 'invasão' });
await tenta('alterar pacote', 'PUT', `pacotes/${pacote}`, { valorTotal: 1 }); await tenta('encerrar pacote', 'POST', `pacotes/${pacote}/encerrar`, {}); await tenta('reabrir pacote', 'POST', `pacotes/${pacote}/reabrir`, {}); await tenta('apagar pacote', 'DELETE', `pacotes/${pacote}`);
await tenta('alterar fornecedor', 'PUT', `fornecedores/${fornecedor}`, { nome: 'INVADIDO' }); await tenta('apagar fornecedor', 'DELETE', `fornecedores/${fornecedor}`);
await tenta('alterar conta bancária', 'PUT', `contas-fin/${contaFin}`, { nome: 'INVADIDO' }); await tenta('apagar transferência', 'DELETE', `transferencias/${transf}`);
await tenta('alterar despesa fixa', 'PUT', `recorrentes/${recorr}`, { descricao: 'INVADIDO' }); await tenta('apagar despesa fixa', 'DELETE', `recorrentes/${recorr}`);
await tenta('apagar extrato', 'DELETE', `extratos/${extId}`);
for (const [i, acao] of [[0, 'conciliar'], [0, 'ignorar'], [0, 'desfazer'], [0, 'lancar'], [1, 'transferencia']]) await tenta(`item do extrato: ${acao}`, 'POST', `extrato-itens/${itens[i]}/${acao}`, { lancamentoId: lancAberto, contaFinId: contaFin });
await tenta('alterar categoria', 'PUT', `categorias/${categoria}`, { nome: 'INVADIDO' }); await tenta('alterar serviço', 'PUT', `servicos/${servico}`, { nome: 'INVADIDO' }); await tenta('alterar profissional', 'PUT', `profissionais/${profissional}`, { nome: 'INVADIDO' });
await tenta('mensagem no chamado', 'POST', `chamados/${chamado}/mensagens`, { texto: 'invasão invasão' }); await tenta('encerrar chamado', 'POST', `chamados/${chamado}/encerrar`, {}); await tenta('reabrir chamado', 'POST', `chamados/${chamado}/reabrir`, {});
await tenta('alterar pessoa da equipe', 'PUT', `usuarios/${secre.id}`, { nome: 'INVADIDO', papel: 'administrador' }); await tenta('reenviar convite', 'POST', `usuarios/${secre.id}/convite`, {}); await tenta('link de nova senha', 'POST', `usuarios/${secre.id}/senha`, {}); await tenta('zerar 2FA', 'POST', `usuarios/${secre.id}/2fa/resetar`, {});
// referências cruzadas: B cria algo apontando para ids da A
await tenta('sessão de B com paciente da A', 'POST', 'agenda', { tipo: 'sessao', pacienteId: pac, inicio: `${somar(hojeISO(), 3)} 10:00`, ignorarConflitos: true });
await tenta('cobrança de B para paciente da A', 'POST', 'lancamentos', { tipo: 'receber', descricao: 'x', valor: 100, vencimento: hojeISO(), pacienteId: pac });
await tenta('recibo de B com pagamento da A', 'POST', 'recibos', { pacienteId: pacB, baixaIds: [baixa], data: hojeISO() });
await tenta('pacote de B para paciente da A', 'POST', 'pacotes', { pacienteId: pac, qtdSessoes: 2, valorTotal: 1000 });
await tenta('profissional da A na sessão de B', 'PUT', `agenda/${sessB}`, { profissionalId: profissional });
await tenta('transferência de B entre contas da A', 'POST', 'transferencias', { origemId: contaFin, destinoId: contaFin2, valor: 100 });
await tenta('extrato de B em conta da A', 'POST', 'extratos', { contaFinId: contaFin, itens: [{ data: hojeISO(), valor: 100, descricao: 'x' }] });
await tenta('pagar com conta da A', 'POST', `lancamentos/${(await B.post('lancamentos', { tipo: 'receber', descricao: 'cobrança do B', valor: 100, vencimento: hojeISO() })).d.id}/baixas`, { valor: 100, contaFinId: contaFin });

console.log('== listas da B não trazem nada da A ==');
for (const rota of ['pacientes', 'agenda?de=2020-01-01&ate=2030-01-01', 'lancamentos?tipo=receber', 'lancamentos?tipo=pagar', 'recibos', 'pacotes', 'fornecedores', 'contas-fin', 'recorrentes', 'extratos', 'chamados', 'usuarios', 'atividades', 'profissionais', 'servicos', 'categorias', 'receber/resumo', 'caixa', 'confirmacoes', 'conta/exportar', 'relatorios/carne-leao', 'inicio']) {
  const r = await B.get(rota); const txt = JSON.stringify(r.d);
  ok(r.s !== 500 && !txt.includes(MARCA) && !txt.includes('52998224725'), `GET ${rota} (B) não mostra nada da A`, [r.s, txt.slice(0, 120)]);
}
{ const exp = (await B.get('conta/exportar')).d; ok(!JSON.stringify(exp).includes(MARCA), 'a exportação da B não leva dado da A'); }

console.log('== a conta A continua exatamente como estava ==');
let r = await A.get(`pacientes/${pac}`); ok(r.d.paciente.nome === MARCA + ' Paciente' && r.d.paciente.status === 'ativo' && r.d.paciente.cpf === '52998224725', 'paciente intacto');
r = await A.get(`agenda/${sess}`); ok(JSON.stringify(r.d).includes('realizada') && !JSON.stringify(r.d).includes('INVADIDO'), 'sessão intacta');
r = await A.get(`agenda/${sessFutura}`); ok(!JSON.stringify(r.d).includes('cancelada'), 'sessão futura não foi cancelada');
r = await A.get(`agenda/${sess}/anotacao`); ok(r.d.anotacao && r.d.anotacao.texto === MARCA + ' texto clínico' && r.d.anotacao.compartilhada === false, 'anotação intacta e privada');
r = await A.get(`lancamentos/${lancAberto}`); ok(r.d.item.descricao === MARCA + ' cobrança' && r.d.item.situacao === 'aberto', 'cobrança intacta e em aberto');
r = await A.get(`lancamentos/${lanc}`); ok(r.d.baixas.length === 1, 'o pagamento da A continua lá (1 baixa)', r.d.baixas);
r = await A.get(`recibos/${recibo}`); ok(!r.d.item.cancelado, 'recibo não foi cancelado');
r = await A.get(`pacotes/${pacote}`); ok(JSON.stringify(r.d).includes('40000') && !JSON.stringify(r.d).includes('"encerrado":true'), 'pacote intacto');
r = await A.get('fornecedores'); ok(r.d.itens.some((f) => f.id === fornecedor && f.nome === MARCA + ' Fornecedor'), 'fornecedor intacto');
r = await A.get('contas-fin'); ok(r.d.itens.some((c) => c.id === contaFin && c.nome === MARCA + ' Banco'), 'conta bancária intacta');
r = await A.get('recorrentes'); ok(r.d.itens.some((x) => x.id === recorr && x.descricao === MARCA + ' fixa'), 'despesa fixa intacta');
ok(Number(sql(`SELECT COUNT(*) FROM psi_transferencias WHERE conta_id=${A.contaId}`)) === 1 && Number(sql(`SELECT COUNT(*) FROM psi_extratos WHERE conta_id=${A.contaId}`)) === 1, 'transferência e extrato continuam lá');
ok(Number(sql(`SELECT COUNT(*) FROM psi_extrato_itens WHERE conta_id=${A.contaId} AND situacao='pendente'`)) === 2, 'as linhas do extrato continuam pendentes');
r = await A.get(`chamados/${chamado}`); ok(r.d.item.status === 'aberto' && r.d.item.mensagens.length === 0, 'chamado intacto, sem mensagens de fora');
r = await A.get('usuarios'); ok(r.d.itens.find((u) => u.id === secre.id).papel === 'secretaria', 'a pessoa da equipe continua com o perfil de antes');
r = await A.get('profissionais'); ok(r.d.itens[0].nome !== 'INVADIDO', 'profissional intacto');
ok(Number(sql(`SELECT COUNT(*) FROM psi_agendamentos WHERE conta_id=${B.contaId} AND paciente_id=${pac}`)) === 0, 'nenhuma sessão da B aponta para paciente da A');
ok(Number(sql(`SELECT COUNT(*) FROM psi_lancamentos WHERE conta_id=${B.contaId} AND paciente_id=${pac}`)) === 0, 'nenhuma cobrança da B aponta para paciente da A');
ok(Number(sql(`SELECT COUNT(*) FROM psi_recibo_baixas rb JOIN psi_recibos r ON r.id=rb.recibo_id WHERE r.conta_id=${B.contaId}`)) === 0, 'nenhum recibo da B usa pagamento da A');
ok(Number(sql(`SELECT COUNT(*) FROM psi_baixas WHERE conta_id=${B.contaId} AND conta_fin_id IN (${contaFin}, ${contaFin2})`)) === 0, 'nenhum pagamento da B usa conta bancária da A');
ok(vazou === 0, 'nenhuma tentativa da B funcionou', vazou);

console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
