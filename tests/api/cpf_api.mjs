// Teste de API do CPF protegido (cifrado no banco): pacientes, busca, recibos, declaração, carnê-leão, importação, exportação, dados antigos e troca de chave. Uso: node cpf_api.mjs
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
const D1 = '52998224725', D2 = '39053344705', D3 = '11144477735', D4 = '86288366757';   // CPFs válidos de teste
const novaConta = async (nome) => { const c = new Cliente(); const email = `${nome.toLowerCase()}${Date.now()}${Math.floor(Math.random() * 1000)}@teste.local`; const r = await c.post('auth/cadastro', { nome, email, senha: 'Senha-Forte-123', consultorio: 'Consultório ' + nome, aceite: true }); if (r.s !== 200) throw new Error('cadastro falhou'); c.contaId = Number(sql(`SELECT conta_id FROM psi_usuarios WHERE email='${email}'`)); return c; };
const lin = (id) => sql(`SELECT CONCAT_WS('|', cpf, resp_cpf, cpf_idx, resp_cpf_idx) FROM psi_pacientes WHERE id=${id}`);

console.log('== gravar e ler ==');
const A = await novaConta('Alice'); const B = await novaConta('Bruno');
let r = await A.post('pacientes', { nome: 'Ana com CPF', cpf: '529.982.247-25', respNome: 'Pai da Ana', respCpf: '390.533.447-05', telefone: '(48) 99999-1111', modalidade: 'sessao', valorSessao: 15000 });
ok(r.s === 200, 'cadastra paciente com CPF e CPF do responsável', r.d); const pA = r.d.id;
r = await A.get(`pacientes/${pA}`); ok(r.d.paciente.cpf === D1 && r.d.paciente.respCpf === D2, 'a API devolve os CPFs abertos (só dígitos)', [r.d.paciente.cpf, r.d.paciente.respCpf]);
let bruto = lin(pA); const [c1, c2, i1, i2] = bruto.split('|');
ok(/^e1:/.test(c1) && /^e1:/.test(c2) && !bruto.includes(D1) && !bruto.includes(D2), 'no banco os dois CPFs estão cifrados (e1), sem dígitos legíveis', bruto.slice(0, 50));
ok(/^1:[a-f0-9]{40}$/.test(i1) && /^1:[a-f0-9]{40}$/.test(i2) && i1 !== i2, 'e há um índice cego para cada um (não revela o CPF)', [i1, i2]);
r = await A.get('pacientes'); ok(r.d.itens.find((p) => p.id === pA).cpf === D1, 'a lista também traz o CPF aberto');
r = await A.post('pacientes', { nome: 'CPF inválido', cpf: '111.111.111-11' }); ok(r.s === 422, 'CPF inválido continua sendo recusado', r.s);
r = await A.post('pacientes', { nome: 'Sem CPF' }); const pSem = r.d.id; ok(/^\|\|\|$|^$/.test(lin(pSem).replace(/\s/g, '')) || lin(pSem) === '', 'paciente sem CPF fica sem cifra e sem índice', lin(pSem));

console.log('== busca pelo CPF ==');
r = await A.get('pacientes?busca=' + D1); ok(r.d.itens.map((p) => p.id).join() === String(pA), 'achar pelo CPF completo funciona (índice cego)', r.d.itens.map((p) => p.nome));
r = await A.get('pacientes?busca=529.982.247-25'); ok(r.d.itens.length === 1, 'com pontos e traço também');
r = await A.get('pacientes?busca=' + D2); ok(r.d.itens.length === 1 && r.d.itens[0].id === pA, 'e pelo CPF do responsável');
r = await A.get('pacientes?busca=5299'); ok(r.d.itens.length === 0, 'pedaço do CPF não acha mais (CPF cifrado só tem busca exata)', r.d.itens.length);
r = await A.get('pacientes?busca=Ana'); ok(r.d.itens.length === 1, 'a busca por nome continua igual');
r = await B.get('pacientes?busca=' + D1); ok(r.d.itens.length === 0, 'outra conta não encontra o CPF desta (o índice depende da conta)');

console.log('== alterar e apagar o CPF ==');
r = await A.put(`pacientes/${pA}`, { nome: 'Ana com CPF', cpf: D3, respNome: 'Pai da Ana', respCpf: '', telefone: '(48) 99999-1111', modalidade: 'sessao', valorSessao: 15000 });
ok(r.s === 200, 'troca o CPF e remove o do responsável', r.d);
r = await A.get(`pacientes/${pA}`); ok(r.d.paciente.cpf === D3 && r.d.paciente.respCpf === null, 'lê o novo CPF e o responsável sem CPF', [r.d.paciente.cpf, r.d.paciente.respCpf]);
const [n1, n2, ni1, ni2] = lin(pA).split('|'); ok(n1 !== c1 && /^e1:/.test(n1) && ni1 !== i1, 'o texto cifrado e o índice mudaram', [n1 === c1, ni1 === i1]);
r = await A.get('pacientes?busca=' + D1); ok(r.d.itens.length === 0, 'o CPF antigo deixa de achar');
r = await A.get('pacientes?busca=' + D3); ok(r.d.itens.length === 1, 'o novo acha');
r = await A.put(`pacientes/${pA}`, { nome: 'Ana com CPF', cpf: '', modalidade: 'sessao', valorSessao: 15000 }); ok(r.s === 200, 'apagar o CPF');
ok(sql(`SELECT cpf IS NULL AND cpf_idx IS NULL FROM psi_pacientes WHERE id=${pA}`) === '1', 'sem CPF: coluna e índice voltam a NULL');
r = await A.put(`pacientes/${pA}`, { nome: 'Ana com CPF', cpf: D1, respNome: 'Pai da Ana', respCpf: D2, modalidade: 'sessao', valorSessao: 15000, telefone: '(48) 99999-1111' }); ok(r.s === 200, 'volta o CPF original para os próximos testes');

console.log('== recibo, declaração e carnê-leão ==');
r = await A.post('recibos', { pacienteId: pA, valor: 15000, referencia: 'Sessão de teste', data: hoje() }); ok(r.s === 200, 'emite um recibo avulso', r.d); const idRec = r.d.id;
ok(/^e1:/.test(sql(`SELECT pagador_cpf FROM psi_recibos WHERE id=${idRec}`)), 'o CPF do pagador no recibo também é guardado cifrado');
r = await A.get(`recibos/${idRec}`); ok(r.d.item.pagadorCpf === D2 && r.d.item.pagadorNome === 'Pai da Ana', 'o recibo sai com o CPF do responsável (que paga), aberto', r.d.item);
r = await A.get('recibos'); ok(r.d.itens[0].pagadorCpf === D2, 'a lista de recibos traz o CPF aberto');
r = await A.post('recibos', { pacienteId: pA, valor: 5000, referencia: 'Outro pagador', data: hoje(), pagadorNome: 'Empresa Convidada', pagadorCpf: '12.345.678/0001-95' });
ok(r.s === 200 || r.s === 422, 'pagador informado à mão (CNPJ) é aceito ou recusado pela regra de CPF/CNPJ', [r.s, r.d.message]);
const dia = hoje().slice(0, 8) + '01';
r = await A.post('agenda', { tipo: 'sessao', pacienteId: pA, inicio: `${dia} 09:00`, ignorarConflitos: true }); const sess = r.d.id;
r = await A.post(`agenda/${sess}/status`, { status: 'realizada' }); ok(r.s === 200, 'registra uma sessão realizada (gera a cobrança)', r.d);
r = await A.get(`agenda/${sess}/declaracao`); ok(r.s === 200 && r.d.pacienteCpf === D1, 'a declaração de comparecimento traz o CPF do paciente aberto', [r.s, r.d.pacienteCpf]);
r = await A.get('lancamentos?tipo=receber&situacao=aberto'); const lanc = r.d.itens.find((l) => l.pacienteId === pA);
r = await A.post(`lancamentos/${lanc.id}/baixas`, { data: hoje(), valor: 15000 }); ok(r.s === 200, 'registra o pagamento da sessão', r.d);
r = await A.get('relatorios/carne-leao?mes=' + hoje().slice(0, 7)); ok(r.s === 200 && JSON.stringify(r.d).includes(D2), 'o carnê-leão lista o CPF de quem pagou, aberto', JSON.stringify(r.d).slice(0, 200));
ok(!JSON.stringify(r.d).includes('"e1:'), 'sem texto cifrado vazando');

console.log('== importar planilha ==');
const imp = (linhas, extra = {}) => A.post('importar/pacientes', { linhas, aplicar: true, duplicados: 'ignorar', ...extra });
r = await imp([{ nome: 'Importada Um', cpf: '862.883.667-57' }, { nome: 'Importada Sem CPF' }]); ok(r.s === 200 && r.d.resumo.novos === 2, 'importa 2 pacientes (um com CPF)', r.d.resumo);
const idImp = Number(sql(`SELECT id FROM psi_pacientes WHERE conta_id=${A.contaId} AND nome='Importada Um'`));
ok(/^e1:/.test(sql(`SELECT cpf FROM psi_pacientes WHERE id=${idImp}`)) && /^1:/.test(sql(`SELECT cpf_idx FROM psi_pacientes WHERE id=${idImp}`)), 'o CPF importado já entra cifrado e com índice');
r = await imp([{ nome: 'Outra Pessoa Qualquer', cpf: D4 }]); ok(r.d.resumo.erros === 1 && /já está cadastrado para «Importada Um»/.test(r.d.itens[0].mensagem), 'CPF repetido de outra pessoa é detectado mesmo cifrado', r.d.itens);
r = await imp([{ nome: 'Importada Um', cpf: D4 }]); ok(r.d.resumo.ignorados === 1, 'mesma pessoa, mesmo CPF: ignorada como duplicada', r.d.resumo);
r = await imp([{ nome: 'Importada Um', cpf: D4, telefone: '(48) 98888-7777', respCpf: D2, respNome: 'Responsável' }], { duplicados: 'atualizar' }); ok(r.d.resumo.atualizados === 1, 'atualizar acrescenta telefone e CPF do responsável', r.d.resumo);
r = await A.get(`pacientes/${idImp}`); ok(r.d.paciente.cpf === D4 && r.d.paciente.respCpf === D2 && r.d.paciente.telefone === '48988887777', 'os dados atualizados leem certo (CPF intacto)', r.d.paciente);
ok(/^1:/.test(sql(`SELECT resp_cpf_idx FROM psi_pacientes WHERE id=${idImp}`)), 'e o índice do responsável foi gravado na atualização');
r = await A.get('pacientes?busca=' + D2); ok(r.d.itens.map((p) => p.id).sort().join() === [pA, idImp].sort().join(), 'a busca acha os dois pacientes com esse responsável', r.d.itens.map((p) => p.nome));

console.log('== exportação ==');
r = await A.get('conta/exportar'); const pa = r.d.pacientes.find((p) => p.id === pA);
ok(r.s === 200 && pa.cpf === D1 && pa.resp_cpf === D2 && !('cpf_idx' in pa) && !('resp_cpf_idx' in pa), 'o arquivo de exportação traz os CPFs abertos, sem os índices internos', pa);
ok(r.d.recibos[0].pagador_cpf !== null && !String(r.d.recibos[0].pagador_cpf).startsWith('e1:'), 'e os recibos com o CPF aberto');
ok(!JSON.stringify(r.d).includes('"e1:') && !JSON.stringify(r.d).includes('"e2:'), 'nenhum texto cifrado no arquivo');

console.log('== dados antigos em texto aberto ==');
sql(`UPDATE psi_pacientes SET cpf='${D3}', cpf_idx=NULL WHERE id=${pSem}`);
r = await A.get(`pacientes/${pSem}`); ok(r.d.paciente.cpf === D3, 'CPF antigo em texto aberto ainda é lido');
sql(`UPDATE psi_recibos SET pagador_cpf='${D3}' WHERE id=${idRec}`);
r = await A.get(`recibos/${idRec}`); ok(r.d.item.pagadorCpf === D3, 'e o do recibo também');
sql(`UPDATE psi_ajustes SET valor='14' WHERE chave='schema_versao'`);
r = await A.get('pacientes'); ok(r.s === 200, 'a migração v15 roda de novo sem quebrar');
ok(/^e1:/.test(sql(`SELECT cpf FROM psi_pacientes WHERE id=${pSem}`)) && /^1:/.test(sql(`SELECT cpf_idx FROM psi_pacientes WHERE id=${pSem}`)), 'e cifra o CPF antigo e cria o índice');
ok(/^e1:/.test(sql(`SELECT pagador_cpf FROM psi_recibos WHERE id=${idRec}`)), 'inclusive o do recibo');
r = await A.get('pacientes?busca=' + D3); ok(r.d.itens.some((p) => p.id === pSem), 'e o paciente migrado é achado pela busca');
ok(sql(`SELECT valor FROM psi_ajustes WHERE chave='schema_versao'`) >= '15', 'a versão do esquema voltou a 15');

console.log('== isolamento entre contas ==');
const pB = (await B.post('pacientes', { nome: 'Paciente do Bruno', cpf: D4 })).d.id;
sql(`UPDATE psi_pacientes SET cpf=(SELECT cpf FROM (SELECT cpf FROM psi_pacientes WHERE id=${pA}) t) WHERE id=${pB}`);   // copia o texto cifrado de uma conta para outra
r = await B.get(`pacientes/${pB}`); ok(r.s === 200 && r.d.paciente.cpf === null, 'texto cifrado copiado para outra conta não abre (a conta faz parte da proteção)', r.d.paciente.cpf);

console.log('== chave nova (consultorio_chave) ==');
await gravarConfig(CONFIG_BASE.replace(/\];\s*$/, ", 'consultorio_chave'=>'chave-de-teste-" + 'x'.repeat(40) + "'];\n"));
try {
  r = await A.post('pacientes', { nome: 'Paciente Chave Nova', cpf: D4.replace(D4, '16899535009') }); ok(r.s === 200, 'com a chave nova, cadastra paciente', r.d); const pN = r.d.id;
  ok(/^e2:/.test(sql(`SELECT cpf FROM psi_pacientes WHERE id=${pN}`)) && /^2:/.test(sql(`SELECT cpf_idx FROM psi_pacientes WHERE id=${pN}`)), 'o CPF novo usa a versão 2 da chave (e2) e o índice 2');
  r = await A.get(`pacientes/${pN}`); ok(r.d.paciente.cpf === '16899535009', 'lê o CPF novo');
  r = await A.get(`pacientes/${pA}`); ok(r.d.paciente.cpf === D1, 'e continua lendo o CPF antigo (versão 1)');
  r = await A.get('pacientes?busca=' + D1); ok(r.d.itens.some((p) => p.id === pA), 'a busca acha o antigo (índice v1)');
  r = await A.get('pacientes?busca=16899535009'); ok(r.d.itens.some((p) => p.id === pN), 'e o novo (índice v2)');
  r = await A.put(`pacientes/${pA}`, { nome: 'Ana com CPF', cpf: D1, modalidade: 'sessao', valorSessao: 15000 }); ok(r.s === 200, 'regravar o antigo passa a usar a chave nova');
  ok(/^e2:/.test(sql(`SELECT cpf FROM psi_pacientes WHERE id=${pA}`)), 'e ele migra para e2');
} finally { await gravarConfig(CONFIG_BASE); }
r = await A.get(`pacientes/${pA}`); ok(r.s === 200 && r.d.paciente.cpf === null && r.d.paciente.nome === 'Ana com CPF', 'sem a chave v2, o CPF cifrado com ela não abre, mas o cadastro continua funcionando (sem quebrar)', [r.s, r.d.paciente && r.d.paciente.cpf]);
r = await A.get('pacientes'); ok(r.s === 200 && r.d.itens.length >= 4, 'e a lista continua carregando');

console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
