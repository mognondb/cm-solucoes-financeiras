// Teste de API da equipe do consultório: papéis, permissões, convites, limite de acessos. Uso: node acessos_api.mjs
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

console.log('== conta e limite de acessos ==');
const A = await novaConta('Alice'); const B = await novaConta('Bruno');
let r = await A.get('usuarios');
ok(r.s === 200 && r.d.itens.length === 1 && r.d.itens[0].dono && r.d.itens[0].eu, 'o dono vê só ele mesmo na equipe', r.d.itens);
ok(r.d.acessos.incluidos === 2 && r.d.acessos.limite === 2 && r.d.acessos.usados === 1 && r.d.acessos.livres === 1, 'plano inclui 2 acessos; 1 em uso', r.d.acessos);
ok(r.d.papeis.map((p) => p.chave).join() === 'administrador,profissional,secretaria,financeiro', 'o dono pode atribuir 4 papéis (não "dono")', r.d.papeis);
r = await A.get('auth/eu'); ok(r.d.permissoes.includes('conta') && r.d.permissoes.includes('acessos') && r.d.usuario.papel === 'dono', 'o dono tem todas as capacidades');

console.log('== convite ==');
r = await A.chamar('POST', 'usuarios', { nome: 'Sem Csrf', email: 'x@teste.local', papel: 'secretaria' }, { semCsrf: true });
ok(r.s === 403, 'convidar exige CSRF', r.s);
r = await A.post('usuarios', { nome: 'X', email: 'nao-e-email', papel: 'secretaria' }); ok(r.s === 422, 'e-mail inválido é recusado', r.d);
r = await A.post('usuarios', { nome: 'X', email: 'x@teste.local', papel: 'dono' }); ok(r.s === 422, 'ninguém é convidado como dono', r.d);
r = await A.post('usuarios', { nome: 'X', email: 'x@teste.local', papel: 'inventado' }); ok(r.s === 422, 'papel desconhecido é recusado', r.d);
r = await A.post('usuarios', { nome: 'Ana Secretária', email: A.email, papel: 'secretaria' }); ok(r.s === 409, 'não convida o e-mail que já tem acesso', r.d);
r = await A.post('usuarios', { nome: 'Fora', email: B.email, papel: 'secretaria' }); ok(r.s === 409, 'não convida e-mail que já é de outra conta', r.d);
const sec = await convidar(A, 'secretaria', 'Ana Secretária');
ok(sec.r.s === 200 && sec.r.d.item.pendente === true && sec.r.d.item.papel === 'secretaria', 'convite cria acesso pendente', sec.r.d);
ok(sec.r.d.acessos.usados === 2 && sec.r.d.acessos.livres === 0, 'convite pendente ocupa uma vaga', sec.r.d.acessos);
r = await A.post('usuarios', { nome: 'Terceira', email: `t${Date.now()}@teste.local`, papel: 'financeiro' });
ok(r.s === 409 && r.d.limiteAcessos === true && /limite de acessos/.test(r.d.message), 'acima do limite (2) o convite é recusado com explicação', r.d);
const semConvite = new Cliente(); r = await semConvite.post('auth/entrar', { email: sec.email, senha: 'Senha-Forte-123' });
ok(sec.aceite.s === 200, 'aceitar o convite cria a senha e já entra', sec.aceite.d);

console.log('== liberação de acessos extras pela CM ==');
r = await A.post(`admin/contas/${A.contaId}/acessos`, { extras: 1 }); ok(r.s === 403, 'o cliente não libera acessos extras', r.s);
r = await CM.post(`admin/contas/${A.contaId}/acessos`, { extras: 99 }); ok(r.s === 422, 'extras: máximo 50', r.d);
r = await CM.post(`admin/contas/${A.contaId}/acessos`, { extras: 3 }); ok(r.s === 200 && r.d.acessos.limite === 5, 'a CM libera 3 extras (limite 5)', r.d);
r = await CM.post('admin/acessos', { incluidos: 2, precoExtraCentavos: 2900 }); ok(r.s === 200, 'a CM define o valor do acesso extra');
r = await CM.get('admin/resumo'); ok(r.d.acessos.incluidos === 2 && r.d.acessos.precoExtraCentavos === 2900, 'o resumo da CM mostra incluídos e valor', r.d.acessos);
r = await CM.get('admin/contas'); const linhaA = r.d.itens.find((x) => x.id === A.contaId); ok(linhaA && Number(linhaA.acessos_extras) === 3 && Number(linhaA.usuarios_ativos) === 2, 'a lista da CM mostra extras e usuários ativos', linhaA);
const fin = await convidar(A, 'financeiro', 'Fábio Financeiro'); ok(fin.r.s === 200 && fin.aceite.s === 200, 'com vaga liberada, convida o financeiro');
const prof = await convidar(A, 'profissional', 'Paula Profissional'); ok(prof.r.s === 200 && prof.aceite.s === 200, 'convida a profissional');
const adm = await convidar(A, 'administrador', 'Sônia Sócia'); ok(adm.r.s === 200 && adm.aceite.s === 200, 'o dono convida um administrador');
r = await A.get('usuarios'); ok(r.d.acessos.usados === 5 && r.d.acessos.livres === 0, '5 de 5 acessos usados', r.d.acessos); ok(r.d.acessos.precoExtraCentavos === 2900, 'o cliente vê o valor do acesso extra');

console.log('== link do convite ==');
r = await semConvite.post('auth/convite', { token: sec.tok, senha: 'Outra-Senha-123', aceite: true }); ok(r.s === 400, 'o link do convite só vale uma vez', r.d);
r = await semConvite.post('auth/convite-info', { token: 'a'.repeat(64) }); ok(r.s === 400, 'convite inexistente: erro claro', r.d);
{ const e2 = await convidar(A, 'secretaria', 'Excedente'); ok(e2.r.s === 409, 'sem vaga, outro convite é recusado'); }
// convite novo para testar info + senha fraca + sem aceite (precisa de vaga: desativa a financeiro e reativa depois)
r = await A.put(`usuarios/${fin.id}`, { ativo: false }); ok(r.s === 200 && r.d.item.ativo === false, 'desativa o acesso do financeiro');
{
  const email = `conv${Date.now()}@teste.local`; r = await A.post('usuarios', { nome: 'Carla Convidada', email, papel: 'secretaria' }); ok(r.s === 200, 'com a vaga liberada convida de novo');
  const id = r.d.item.id; const tok = randomBytes(32).toString('hex');
  sql(`INSERT INTO psi_tokens (usuario_id, tipo, token_hash, expira_em, criado_em) VALUES (${id},'convite','${createHash('sha256').update(tok).digest('hex')}',DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 DAY),UTC_TIMESTAMP())`);
  const c = new Cliente();
  r = await c.post('auth/convite-info', { token: tok }); ok(r.s === 200 && r.d.email === email && r.d.papel === 'Secretária' && /Alice/.test(r.d.consultorio), 'info do convite mostra e-mail, perfil e consultório', r.d);
  r = await c.post('auth/convite', { token: tok, senha: 'curta', aceite: true }); ok(r.s === 422, 'senha curta é recusada', r.d);
  r = await c.post('auth/convite', { token: tok, senha: 'Senha-Forte-123' }); ok(r.s === 422, 'sem aceitar os termos não entra', r.d);
  r = await c.post('auth/esqueci', { email }); ok(r.s === 200, 'esqueci a senha responde igual para convite pendente');
  ok(Number(sql(`SELECT COUNT(*) FROM psi_tokens WHERE usuario_id=${id} AND tipo='redefinir'`)) === 0, 'convite pendente não recebe link de "esqueci a senha"');
  r = await A.post(`usuarios/${id}/convite`); ok(r.s === 200, 'reenviar o convite pendente funciona');
  r = await A.put(`usuarios/${id}`, { ativo: false }); ok(r.s === 200, 'desativa a convidada pendente');
}
r = await A.put(`usuarios/${fin.id}`, { ativo: true }); ok(r.s === 200 && r.d.item.ativo === true, 'reativa o financeiro (cabe no limite)');

console.log('== permissões: secretária ==');
const S = sec.p; r = await S.get('auth/eu'); ok(r.d.usuario.papel === 'secretaria' && !r.d.permissoes.includes('anotacoes') && r.d.permissoes.includes('receber'), 'a secretária tem agenda, pacientes e cobranças, sem anotações', r.d.permissoes);
for (const rota of ['agenda?de=2026-01-01&ate=2026-01-31', 'pacientes', 'inicio', 'receber/resumo', 'recibos', 'pacotes', 'servicos', 'profissionais', 'categorias', 'contas-fin', 'conta', 'chamados', 'lancamentos?tipo=receber']) { r = await S.get(rota); ok(r.s === 200, `secretária lê ${rota.split('?')[0]}`, [r.s, r.d.message]); }
for (const rota of ['caixa', 'fornecedores', 'pagar/resumo', 'relatorios/resultado?mes=2026-01', 'lancamentos?tipo=pagar', 'recorrentes', 'extratos', 'movimentacoes', 'usuarios', 'conta/exportar', 'pacientes/1/anotacoes', 'agenda/1/anotacao', 'importar/campos/fornecedores']) { r = await S.get(rota); ok(r.s === 403, `secretária NÃO lê ${rota.split('?')[0]}`, [r.s, r.d.message]); }
r = await S.post('lancamentos', { tipo: 'pagar', descricao: 'x', valor: 100, vencimento: '2026-12-30' }); ok(r.s === 403, 'secretária não cria despesa');
r = await S.post('usuarios', { nome: 'Y', email: 'y@teste.local', papel: 'secretaria' }); ok(r.s === 403, 'secretária não convida ninguém');
r = await S.put('conta', { nome: 'Trocado' }); ok(r.s === 403, 'secretária não altera os dados do consultório');
r = await S.post('servicos', { nome: 'Novo', valor: 100 }); ok(r.s === 403, 'secretária não cria serviço');
r = await S.post('conta/excluir', { confirmacao: 'EXCLUIR', senha: 'Senha-Forte-123' }); ok(r.s === 403, 'secretária não exclui a conta', r.d);
r = await S.post('pacientes', { nome: 'Paciente da Secretária' }); ok(r.s === 200 || r.s === 201, 'secretária cadastra paciente', [r.s, r.d.message]);
r = await S.post('auth/senha', { atual: 'Senha-Forte-123', nova: 'Nova-Senha-123' }); ok(r.s === 200, 'secretária troca a própria senha');
r = await S.chamar('POST', 'pacientes', { nome: 'Sem Csrf' }, { semCsrf: true }); ok(r.s === 403, 'CSRF continua exigido para a secretária');

console.log('== permissões: financeiro ==');
const F = new Cliente(); await F.post('auth/entrar', { email: fin.email, senha: 'Senha-Forte-123' }); r = await F.get('auth/eu'); ok(r.d.usuario.papel === 'financeiro' && r.d.permissoes.includes('financeiro') && !r.d.permissoes.includes('anotacoes'), 'financeiro entrou (a sessão antiga caiu ao desativar)', r.d.permissoes);
for (const rota of ['caixa', 'fornecedores', 'pagar/resumo', 'lancamentos?tipo=pagar', 'lancamentos?tipo=receber', 'recorrentes', 'extratos', 'movimentacoes', 'contas-fin', 'agenda?de=2026-01-01&ate=2026-01-31', 'pacientes', 'recibos', 'relatorios/resultado?mes=2026-01']) { r = await F.get(rota); ok(r.s === 200, `financeiro lê ${rota.split('?')[0]}`, [r.s, r.d.message]); }
for (const rota of ['pacientes/1/anotacoes', 'agenda/1/anotacao', 'usuarios', 'conta/exportar']) { r = await F.get(rota); ok(r.s === 403, `financeiro NÃO lê ${rota}`, r.s); }
r = await F.post('pacientes', { nome: 'X' }); ok(r.s === 403, 'financeiro só consulta pacientes (não cadastra)');
r = await F.post('agenda', { pacienteId: 1, inicio: '2026-12-30 10:00' }); ok(r.s === 403, 'financeiro só consulta a agenda (não marca)');
r = await F.post('contas-fin', { nome: 'Conta X' }); ok(r.s !== 403, 'financeiro mexe nas contas financeiras', r.s);

console.log('== permissões: profissional ==');
const P = prof.p;
for (const rota of ['pacientes', 'agenda?de=2026-01-01&ate=2026-01-31', 'receber/resumo', 'pacientes/1/anotacoes']) { r = await P.get(rota); ok(r.s !== 403, `profissional acessa ${rota.split('?')[0]}`, [r.s, r.d.message]); }
for (const rota of ['caixa', 'fornecedores', 'pagar/resumo', 'usuarios', 'conta/exportar']) { r = await P.get(rota); ok(r.s === 403, `profissional NÃO acessa ${rota}`, r.s); }

console.log('== administrador ==');
const AD = adm.p;
r = await AD.get('usuarios'); ok(r.s === 200 && !r.d.papeis.some((p) => p.chave === 'administrador'), 'administrador gerencia a equipe, mas não atribui "administrador"', r.d.papeis);
for (const rota of ['caixa', 'pacientes/1/anotacoes', 'conta', 'fornecedores']) { r = await AD.get(rota); ok(r.s !== 403, `administrador acessa ${rota}`, r.s); }
r = await AD.get('conta/exportar'); ok(r.s === 403, 'administrador não exporta a conta');
r = await AD.post('conta/excluir', { confirmacao: 'EXCLUIR', senha: 'Senha-Forte-123' }); ok(r.s === 403, 'administrador não exclui a conta');
const donoId = Number(sql(`SELECT id FROM psi_usuarios WHERE conta_id=${A.contaId} AND papel='dono'`));
r = await AD.put(`usuarios/${donoId}`, { ativo: false }); ok(r.s === 403, 'ninguém desativa o dono');
r = await AD.put(`usuarios/${adm.id}`, { papel: 'secretaria' }); ok(r.s === 403, 'ninguém altera o próprio papel');
r = await A.put(`usuarios/${donoId}`, { papel: 'secretaria' }); ok(r.s === 403, 'o dono não altera o próprio papel');
{ const adm2 = await convidar(A, 'secretaria', 'Colega'); // usa a vaga da desativada? limite 5: ativos=5 → sem vaga
  ok(adm2.r.s === 409, 'limite continua valendo para o administrador convidando'); }
r = await A.put(`usuarios/${fin.id}`, { papel: 'administrador' }); ok(r.s === 200 && r.d.item.papel === 'administrador', 'o dono promove o financeiro a administrador');
r = await AD.put(`usuarios/${fin.id}`, { papel: 'secretaria' }); ok(r.s === 403, 'administrador não altera outro administrador', r.d);
r = await A.put(`usuarios/${fin.id}`, { papel: 'financeiro' }); ok(r.s === 200, 'o dono volta o papel para financeiro');

console.log('== mudança de papel e desativação valem na hora ==');
r = await S.get('pacientes/1/anotacoes'); ok(r.s === 403, 'antes: secretária sem acesso às anotações');
r = await A.put(`usuarios/${sec.id}`, { papel: 'profissional' }); ok(r.s === 200, 'o dono muda a secretária para profissional');
r = await S.get('pacientes/1/anotacoes'); ok(r.s !== 403, 'depois: a mesma sessão já tem acesso às anotações (papel lido do banco)', r.s);
r = await S.get('caixa'); ok(r.s === 403, 'e continua sem acesso ao caixa');
r = await A.put(`usuarios/${sec.id}`, { ativo: false }); ok(r.s === 200, 'o dono desativa a pessoa');
r = await S.get('pacientes'); ok(r.s === 401, 'a sessão dela cai na hora', r.s);
const novo = new Cliente(); r = await novo.post('auth/entrar', { email: sec.email, senha: 'Nova-Senha-123' }); ok(r.s === 401, 'e ela não consegue entrar de novo', r.s);
r = await A.get('usuarios'); ok(r.d.acessos.usados === 4, 'a vaga é liberada (4 de 5)', r.d.acessos);
r = await A.put(`usuarios/${sec.id}`, { ativo: true }); ok(r.s === 200, 'reativar cabe no limite');
r = await novo.post('auth/entrar', { email: sec.email, senha: 'Nova-Senha-123' }); ok(r.s === 200 && r.d.usuario.papel === 'profissional', 'reativada, ela entra com a mesma senha e o papel atual', r.d.usuario);

console.log('== isolamento entre contas ==');
r = await B.get('usuarios'); ok(r.s === 200 && r.d.itens.length === 1, 'outra conta vê só a própria equipe', r.d.itens);
r = await B.put(`usuarios/${sec.id}`, { ativo: false }); ok(r.s === 404, 'outra conta não mexe em pessoas que não são dela', r.d);
r = await B.post(`usuarios/${sec.id}/convite`); ok(r.s === 404, 'nem reenvia convite de outra conta');
const pB = await convidar(B, 'secretaria', 'Beto'); ok(pB.r.s === 200, 'Bruno convida a própria equipe');
r = await pB.p.get('usuarios'); ok(r.s === 403, 'a secretária de Bruno não vê a equipe');

console.log('== link de nova senha, exportação, auditoria ==');
r = await A.post(`usuarios/${prof.id}/senha`); ok(r.s === 200, 'o dono manda link de nova senha');
r = await A.post(`usuarios/${donoId}/senha`); ok(r.s === 403, 'não gera link de senha para o dono por aqui');
r = await A.get('conta/exportar'); ok(r.s === 200 && Array.isArray(r.d.equipe) && r.d.equipe.length === 6 && !JSON.stringify(r.d.equipe).includes('senha_hash'), 'a exportação traz a equipe, sem senhas', r.d.equipe && r.d.equipe.length);
ok(Number(sql(`SELECT COUNT(*) FROM psi_auditoria WHERE conta_id=${A.contaId} AND acao='convidar'`)) >= 5, 'convites ficam na trilha de auditoria');
ok(Number(sql(`SELECT COUNT(*) FROM psi_auditoria WHERE conta_id=${A.contaId} AND acao='desativar'`)) >= 1, 'desativações ficam na trilha de auditoria');
ok(Number(sql(`SELECT COUNT(*) FROM psi_auditoria WHERE conta_id=${A.contaId} AND acao='convite_aceito'`)) >= 4, 'convites aceitos ficam na trilha de auditoria');
r = await A.post('conta/excluir', { confirmacao: 'EXCLUIR', senha: 'Senha-Forte-123' }); ok(r.s === 200, 'o dono exclui a conta (apaga a equipe junto)', r.d);
ok(Number(sql(`SELECT COUNT(*) FROM psi_usuarios WHERE conta_id=${A.contaId}`)) === 0, 'nenhum usuário da conta excluída sobra');
sql(`DELETE FROM usuarios WHERE username='cmtest_admin'`);
console.log(`\n${total - falhas}/${total} verificações passaram`); process.exit(falhas ? 1 : 0);
