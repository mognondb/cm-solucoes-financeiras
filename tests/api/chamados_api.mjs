// Teste de API dos chamados do Portal CLINCM (profissional e equipe da CM). Uso: node chamados_api.mjs
import { execFileSync } from 'node:child_process';
import { createHash, pbkdf2Sync, randomBytes } from 'node:crypto';
import { API, sql } from '../lib/ambiente.mjs';
sql('DELETE FROM psi_chamado_msgs'); sql('DELETE FROM psi_chamados');   // a contagem de chamados da CM precisa começar do zero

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
  get(r) { return this.chamar('GET', r); } post(r, c = {}) { return this.chamar('POST', r, c); }
}
async function novaConta(nome) {
  const c = new Cliente(); const email = `${nome.toLowerCase()}${Date.now()}${Math.floor(Math.random() * 1000)}@teste.local`;
  const r = await c.post('auth/cadastro', { nome, email, senha: 'Senha-Forte-123', consultorio: 'Consultório ' + nome, aceite: true });
  if (r.s !== 200) throw new Error('cadastro falhou ' + JSON.stringify(r));
  c.contaId = Number(sql(`SELECT conta_id FROM psi_usuarios WHERE email='${email}'`)); c.email = email; return c;
}
// administrador do site (tabela "usuarios"): senha PBKDF2-SHA256, 100.000 voltas
const salt = randomBytes(16);
sql(`DELETE FROM usuarios WHERE username='cmtest_admin'`);
sql(`INSERT INTO usuarios (username, nome, email, papel, ativo, salt_hex, hash_hex, criado_em, atualizado_em) VALUES ('cmtest_admin','Admin de teste','a@teste.local','admin',1,'${salt.toString('hex')}','${pbkdf2Sync('senha-admin', salt, 100000, 32, 'sha256').toString('hex')}','x','x')`);
sql('DELETE FROM psi_tentativas');
const CM = new Cliente('cmtest_admin:senha-admin');

console.log('== contas ==');
const A = await novaConta('Alice'); const B = await novaConta('Bruno');

console.log('== abrir chamado ==');
let r = await A.get('chamados'); ok(r.s === 200 && r.d.itens.length === 0 && r.d.novasRespostas === 0, 'lista começa vazia', r);
r = await A.post('chamados', { tipo: 'ferramenta', titulo: 'Falta emitir recibo em lote', descricao: 'Preciso emitir os recibos do mês de várias pessoas de uma vez.', prioridade: 'normal', tela: 'recibos' });
ok(r.s === 200 && r.d.item.id > 0 && r.d.item.status === 'aberto' && r.d.item.tipo === 'ferramenta' && r.d.item.tela === 'recibos' && r.d.item.novaResposta === false, 'chamado criado', r);
const id1 = r.d.item.id;
const linha = sql(`SELECT tela, LEFT(navegador, 30), ultima_de, cliente_ciente, usuario_id IS NOT NULL FROM psi_chamados WHERE id=${id1}`).split('\t');
ok(linha[0] === 'recibos' && linha[2] === 'cliente' && linha[3] === '1' && linha[4] === '1', 'guarda a tela, de quem foi a última palavra e o usuário', linha);
r = await A.post('chamados', { tipo: 'funcionamento', titulo: 'ok', descricao: 'curto demais?' }); ok(r.s === 422, 'resumo curto demais é recusado', r.d);
r = await A.post('chamados', { tipo: 'funcionamento', titulo: 'Título válido aqui', descricao: 'curto' }); ok(r.s === 422, 'descrição curta demais é recusada', r.d);
r = await A.post('chamados', { tipo: 'invalido', titulo: 'Título válido aqui', descricao: 'Descrição suficientemente longa.' }); ok(r.s === 422, 'tipo inválido é recusado', r.d);
r = await A.post('chamados', { tipo: 'funcionamento', titulo: 'x'.repeat(141), descricao: 'Descrição suficientemente longa.' }); ok(r.s === 422, 'título acima de 140 é recusado', r.s);
r = await A.post('chamados', { tipo: 'funcionamento', titulo: 'Título válido aqui', descricao: 'd'.repeat(5001) }); ok(r.s === 422, 'descrição acima de 5.000 é recusada', r.s);
r = await A.post('chamados', { tipo: 'estrutura', titulo: 'Tela da agenda confusa', descricao: 'Os horários ficam apertados no celular e não consigo ver o nome.', prioridade: 'qualquer', tela: '../../etc/passwd' });
ok(r.s === 200 && r.d.item.prioridade === 'normal' && r.d.item.tela === null, 'prioridade desconhecida vira "normal" e tela suspeita é descartada', r.d.item);
const id2 = r.d.item.id;
r = await A.post('chamados', { tipo: 'funcionamento', titulo: 'Erro ao salvar paciente', descricao: '<script>alert(1)</script> aparece um erro ao salvar o cadastro.', prioridade: 'alta' });
ok(r.s === 200 && r.d.item.descricao.includes('<script>'), 'texto é guardado como veio (o escape é feito na tela)', r.s);
const id3 = r.d.item.id;

console.log('== listar / filtrar ==');
r = await A.get('chamados'); ok(r.d.itens.length === 3 && r.d.contagem.abertos === 3 && r.d.contagem.encerrados === 0, 'lista com os três abertos', r.d.contagem);
r = await B.get('chamados'); ok(r.d.itens.length === 0, 'Bruno não vê os chamados da Alice');

console.log('== isolamento ==');
r = await B.get(`chamados/${id1}`); ok(r.s === 404, 'Bruno não abre o chamado da Alice', r.s);
r = await B.post(`chamados/${id1}/mensagens`, { texto: 'invasão' }); ok(r.s === 404, 'Bruno não responde no chamado da Alice', r.s);
r = await B.post(`chamados/${id1}/encerrar`); ok(r.s === 404, 'Bruno não encerra o chamado da Alice', r.s);
r = await B.post(`chamados/${id1}/reabrir`); ok(r.s === 404, 'Bruno não reabre o chamado da Alice', r.s);
r = await A.chamar('POST', 'chamados', { tipo: 'outro', titulo: 'sem csrf aqui', descricao: 'Tentativa sem token CSRF.' }, { semCsrf: true }); ok(r.s === 403, 'sem CSRF é recusado', r.s);
const anon = new Cliente(); r = await anon.get('chamados'); ok(r.s === 401, 'sem login: 401', r.s);
r = await anon.get('admin/chamados'); ok(r.s === 403, 'a lista da CM não abre sem o login de administrador', r.s);
r = await A.get('admin/chamados'); ok(r.s === 403, 'o profissional (cookie de sessão) também não acessa as rotas da CM', r.s);
const errado = new Cliente('cmtest_admin:senha-errada'); r = await errado.get('admin/chamados'); ok(r.s === 403, 'senha de administrador errada é recusada', r.s);

console.log('== lado da CM ==');
r = await CM.get('admin/chamados'); ok(r.s === 200 && r.d.itens.length === 3 && r.d.contagem.aguardando === 3, 'CM vê os 3 chamados aguardando resposta', r.d.contagem);
ok(r.d.itens[0].prioridade === 'alta' && r.d.itens[0].conta.nome === 'Consultório Alice' && r.d.itens[0].usuario.email === A.email && r.d.itens[0].aguardandoCm === true, 'prioridade alta vem primeiro, com conta e usuário', r.d.itens[0]);
r = await CM.get('admin/chamados?filtro=todos&busca=' + encodeURIComponent('recibo')); ok(r.d.itens.length === 1 && r.d.itens[0].id === id1, 'busca por título', r.d.itens.length);
r = await CM.get('admin/chamados?busca=' + encodeURIComponent('Consultório Alice') + '&filtro=todos'); ok(r.d.itens.length === 3, 'busca pelo nome do consultório', r.d.itens.length);
r = await CM.get(`admin/chamados/${id1}`); ok(r.s === 200 && r.d.item.navegador !== undefined && r.d.item.mensagens.length === 0, 'detalhe traz o navegador', r.d.item);
r = await CM.post(`admin/chamados/${id1}/mensagens`, { texto: 'Obrigado! Vamos incluir a emissão de recibos em lote. Previsão: janeiro.' });
ok(r.s === 200 && r.d.item.status === 'em_analise' && r.d.item.ultimaDe === 'cm' && r.d.item.mensagens.length === 1 && r.d.item.mensagens[0].autorNome === 'Equipe CM', 'resposta da CM: vira "em análise" e vai para o histórico', r.d.item);
r = await CM.get('admin/chamados'); ok(r.d.contagem.aguardando === 2, 'a CM já respondeu: sai de "aguardando"', r.d.contagem);
r = await CM.post(`admin/chamados/${id1}/mensagens`, {}); ok(r.s === 422, 'resposta vazia sem nova situação é recusada', r.s);
r = await CM.post(`admin/chamados/${id1}/mensagens`, { status: 'inexistente' }); ok(r.s === 422, 'situação inválida é recusada', r.s);
r = await CM.post(`admin/chamados/${id1}/status`, { status: 'em_andamento' }); ok(r.s === 200 && r.d.item.status === 'em_andamento', 'mudar a situação', r.d.item.status);
r = await CM.get('admin/chamados/9999999'); ok(r.s === 404, 'chamado inexistente: 404', r.s);

console.log('== resposta nova aparece para o profissional ==');
r = await A.get('chamados'); ok(r.d.novasRespostas === 1, 'selo: 1 chamado com resposta nova', r.d.novasRespostas);
ok(r.d.itens.find((x) => x.id === id1).novaResposta === true, 'o chamado está marcado com resposta nova');
r = await A.get('auth/eu'); ok(r.d.chamadosNovos === 1, 'auth/eu traz o contador para o menu', r.d.chamadosNovos);
r = await A.get(`chamados/${id1}`);
ok(r.s === 200 && r.d.item.mensagens.length === 1 && r.d.item.mensagens[0].autor === 'cm' && r.d.novasRespostas === 0 && r.d.item.novaResposta === false, 'abrir o chamado mostra a conversa e zera o selo', r.d);

console.log('== profissional responde e encerra ==');
r = await A.post(`chamados/${id1}/mensagens`, { texto: 'Perfeito, obrigada! Aguardo.' });
ok(r.s === 200 && r.d.item.mensagens.length === 2 && r.d.item.mensagens[1].autor === 'cliente' && r.d.item.ultimaDe === 'cliente', 'resposta do profissional', r.d.item.mensagens);
r = await A.post(`chamados/${id1}/mensagens`, { texto: '   ' }); ok(r.s === 422, 'mensagem vazia é recusada', r.s);
r = await CM.get('admin/chamados'); ok(r.d.contagem.aguardando === 3, 'volta a aparecer em "aguardando a CM"', r.d.contagem);
r = await CM.post(`admin/chamados/${id1}/mensagens`, { texto: 'Pronto: a emissão em lote já está no ar.', status: 'resolvido' });
ok(r.s === 200 && r.d.item.status === 'resolvido' && r.d.item.encerrado === true && r.d.item.resolvidoEm, 'CM responde e marca como resolvido', r.d.item);
r = await A.get('chamados'); ok(r.d.itens.length === 2 && r.d.contagem.abertos === 2 && r.d.contagem.encerrados === 1 && r.d.novasRespostas === 1, 'resolvido sai da lista de abertos e gera selo', r.d.contagem);
r = await A.get('chamados?filtro=encerrados'); ok(r.d.itens.length === 1 && r.d.itens[0].id === id1, 'filtro "encerrados"');
r = await A.get('chamados?filtro=todos'); ok(r.d.itens.length === 3, 'filtro "todos"');
r = await A.post(`chamados/${id1}/mensagens`, { texto: 'Na verdade ainda falta a opção de escolher o mês.' });
ok(r.s === 200 && r.d.item.status === 'aberto' && r.d.item.resolvidoEm === null && r.d.item.encerrado === false, 'responder num chamado resolvido o reabre', r.d.item);
r = await A.post(`chamados/${id2}/encerrar`); ok(r.s === 200 && r.d.item.status === 'fechado' && r.d.item.encerrado, 'o profissional encerra o chamado', r.d.item.status);
r = await A.post(`chamados/${id2}/encerrar`); ok(r.s === 200 && r.d.item.status === 'fechado', 'encerrar de novo não dá erro');
r = await A.post(`chamados/${id2}/reabrir`); ok(r.s === 200 && r.d.item.status === 'aberto' && r.d.item.ultimaDe === 'cliente', 'reabrir', r.d.item);
r = await A.post(`chamados/${id2}/reabrir`); ok(r.s === 200 && r.d.item.status === 'aberto', 'reabrir um aberto não faz nada nem dá erro');

console.log('== teste grátis encerrado: ainda dá para pedir ajuda ==');
sql(`UPDATE psi_contas SET plano='expirado' WHERE id=${A.contaId}`);
r = await A.post('chamados', { tipo: 'outro', titulo: 'Meu teste terminou', descricao: 'Quero saber como contratar um plano.' }); ok(r.s === 200, 'conta com teste encerrado ainda abre chamado', r.s);
r = await A.post(`chamados/${id3}/mensagens`, { texto: 'Mais uma informação.' }); ok(r.s === 200, 'e ainda responde');
r = await A.post('pacientes', { nome: 'Fulano', modalidade: 'sessao' }); ok(r.s === 402, 'mas o resto continua somente leitura (402)', r.s);
sql(`UPDATE psi_contas SET plano='teste' WHERE id=${A.contaId}`);

console.log('== limites ==');
sql('DELETE FROM psi_tentativas');
let negado = 0; for (let i = 0; i < 10; i++) { const x = await B.post('chamados', { tipo: 'outro', titulo: `Chamado número ${i + 1}`, descricao: 'Descrição para testar o limite por hora.' }); if (x.s === 429) negado++; }
ok(negado >= 2, 'mais de 8 chamados na mesma hora são barrados (429)', negado);

console.log('== auditoria, exportação e exclusão ==');
const aud = sql(`SELECT GROUP_CONCAT(acao SEPARATOR ',') FROM psi_auditoria WHERE conta_id=${A.contaId} AND entidade='chamado'`);
ok(/criar/.test(aud) && /responder/.test(aud) && /encerrar/.test(aud) && /reabrir/.test(aud), 'auditoria registra criar, responder, encerrar e reabrir', aud);
r = await A.get('conta/exportar');
ok(r.s === 200 && Array.isArray(r.d.chamados) && r.d.chamados.length >= 4 && Array.isArray(r.d.mensagens_dos_chamados) && r.d.mensagens_dos_chamados.length >= 3 && !('conta_id' in r.d.chamados[0]), 'exportação inclui chamados e mensagens (sem conta_id)', r.d.chamados && r.d.chamados.length);
ok(Number(sql(`SELECT COUNT(*) FROM psi_chamados WHERE conta_id=${A.contaId}`)) > 0 && Number(sql(`SELECT COUNT(*) FROM psi_chamado_msgs WHERE conta_id=${A.contaId}`)) > 0, 'há chamados e mensagens antes de excluir');
r = await A.post('conta/excluir', { confirmacao: 'EXCLUIR', senha: 'Senha-Forte-123' });
ok(r.s === 200 && sql(`SELECT COUNT(*) FROM psi_chamados WHERE conta_id=${A.contaId}`) === '0' && sql(`SELECT COUNT(*) FROM psi_chamado_msgs WHERE conta_id=${A.contaId}`) === '0', 'excluir a conta apaga chamados e mensagens');
ok(Number(sql(`SELECT COUNT(*) FROM psi_chamados WHERE conta_id=${B.contaId}`)) >= 8, 'os chamados do Bruno continuam');
await B.post('conta/excluir', { confirmacao: 'EXCLUIR', senha: 'Senha-Forte-123' });
sql(`DELETE FROM usuarios WHERE username='cmtest_admin'`);

console.log(`\n${total - falhas}/${total} verificações passaram` + (falhas ? ` — ${falhas} FALHARAM` : ''));
process.exit(falhas ? 1 : 0);
