// Teste de API da segurança do acesso: dispositivos conectados, verificação em duas etapas (TOTP), códigos de recuperação e exigência pela conta. Uso: node seguranca_api.mjs
import { execFileSync } from 'node:child_process';
import { pbkdf2Sync, randomBytes, createHash } from 'node:crypto';
import { API, sql } from '../lib/ambiente.mjs';

const BASE = API;
let falhas = 0, total = 0;
const ok = (c, m, x) => { total++; if (!c) { falhas++; console.log('  FALHOU:', m, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } else console.log('  ok:', m); };

class Cliente {
  constructor(admin) { this.cookies = {}; this.csrf = ''; this.admin = admin || null; }
  async chamar(metodo, rota, corpo, { semCsrf = false } = {}) {
    const cab = { ...(this.ua ? { 'User-Agent': this.ua } : {}), Accept: 'application/json', Cookie: Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join('; ') };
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


import { createHmac } from 'node:crypto';
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32dec = (s) => { let bits = ''; for (const c of s.replace(/[^A-Z2-7]/gi, '').toUpperCase()) bits += B32.indexOf(c).toString(2).padStart(5, '0'); const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); };
const totp = (seg, passo) => { const buf = Buffer.alloc(8); buf.writeBigUInt64BE(BigInt(passo)); const h = createHmac('sha1', b32dec(seg)).update(buf).digest(); const o = h[19] & 15; const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]; return String(n % 1000000).padStart(6, '0'); };
const passoAgora = () => Math.floor(Date.now() / 1000 / 30);
const SENHA = 'Senha-Forte-123';
const entrar = async (email, ua) => { const c = new Cliente(); if (ua) c.ua = ua; const r = await c.post('auth/entrar', { email, senha: SENHA }); return { c, r }; };

console.log('== dispositivos conectados ==');
const A = await novaConta('Alice'); const B = await novaConta('Bruno');
const UA_WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
let r = await A.get('auth/sessoes');
ok(r.s === 200 && r.d.itens.length === 1 && r.d.itens[0].atual === true, 'logo depois do cadastro há 1 dispositivo, o atual', r.d);
const { c: AW } = await entrar(A.email, UA_WIN);
r = await AW.get('auth/sessoes');
const itemWin = r.d.itens.find((x) => x.atual);
ok(itemWin.dispositivo === 'Chrome em Windows' && /^127\.0\.0\.x$/.test(itemWin.ip || '') && /^[a-f0-9]{16}$/.test(itemWin.id), 'mostra o navegador, o sistema e o IP sem os últimos números', itemWin);
const { c: A2, r: rA2 } = await entrar(A.email, 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
ok(rA2.s === 200 && rA2.d.logado === true, 'a mesma pessoa entra em um terceiro aparelho', rA2.d);
r = await A.get('auth/sessoes'); ok(r.d.itens.length === 3 && r.d.itens.filter((x) => x.atual).length === 1 && r.d.itens.some((x) => x.dispositivo === 'Safari em iPhone'), 'agora são 3 e um é reconhecido como iPhone', r.d.itens.map((x) => x.dispositivo));
const idCelular = r.d.itens.find((x) => x.dispositivo === 'Safari em iPhone').id; const idAtual = r.d.itens.find((x) => x.atual).id;
r = await B.get('auth/sessoes'); ok(r.d.itens.length === 1 && !JSON.stringify(r.d).includes(idCelular), 'outra conta não vê as sessões desta');
r = await B.chamar('DELETE', `auth/sessoes/${idCelular}`); ok(r.s === 404, 'e não consegue encerrar sessão alheia', r.s);
r = await A.chamar('DELETE', `auth/sessoes/${idAtual}`); ok(r.s === 404, 'a sessão atual não se encerra por aqui (é o "Sair")', r.s);
r = await A.chamar('DELETE', 'auth/sessoes/xyz'); ok(r.s === 404, 'id inválido: 404', r.s);
r = await A.chamar('DELETE', `auth/sessoes/${idCelular}`, undefined, { semCsrf: true }); ok(r.s === 403, 'CSRF exigido para encerrar', r.s);
r = await A.chamar('DELETE', `auth/sessoes/${idCelular}`); ok(r.s === 200, 'encerra o iPhone');
r = await A2.get('auth/eu'); ok(r.d.logado === false, 'o iPhone perdeu o acesso na hora');
const { c: A3 } = await entrar(A.email); const { c: A4 } = await entrar(A.email);
r = await A.post('auth/sessoes/encerrar-outras'); ok(r.s === 200 && r.d.encerradas === 3, 'sair de todos os outros dispositivos encerra 3 (Windows e os dois novos)', r.d);
r = await A3.get('auth/eu'); ok(r.d.logado === false, 'os outros dois caíram'); r = await A.get('auth/eu'); ok(r.d.logado === true, 'e este continua');
{ const { c: A5 } = await entrar(A.email);
  r = await A.post('auth/senha', { atual: SENHA, nova: 'Outra-Senha-456' }); ok(r.s === 200, 'trocar a senha...');
  r = await A5.get('auth/eu'); ok(r.d.logado === false, '...desconecta os outros aparelhos (que estavam com a senha antiga)');
  r = await A.get('auth/eu'); ok(r.d.logado === true, 'e mantém este');
  r = await A.post('auth/senha', { atual: 'Outra-Senha-456', nova: SENHA }); ok(r.s === 200, 'volta a senha de teste'); }

console.log('== ativar a verificação em duas etapas ==');
r = await A.get('auth/2fa'); ok(r.d.ativo === false && r.d.exigido === false && r.d.pendente === false && r.d.codigosRestantes === 0, 'começa desativada', r.d);
r = await A.post('auth/2fa/iniciar', { senha: 'errada-errada' }); ok(r.s === 422, 'pedir o QR exige a senha', r.s);
r = await A.post('auth/2fa/ativar', { codigo: '123456' }); ok(r.s === 409, 'ativar sem ter pedido o QR é recusado', r.s);
r = await A.post('auth/2fa/iniciar', { senha: SENHA });
ok(r.s === 200 && /^[A-Z2-7]{32}$/.test(r.d.segredo) && /^otpauth:\/\/totp\/.+secret=/.test(r.d.uri) && r.d.segredoAgrupado.split(' ').length === 8, 'devolve o segredo, a versão agrupada e o endereço para o QR', r.d);
const seg = r.d.segredo;
const bruto = sql(`SELECT totp_pendente FROM psi_usuarios WHERE email='${A.email}'`);
ok(/^e1:/.test(bruto) && !bruto.includes(seg), 'no banco o segredo está cifrado (e1), não em texto aberto', bruto.slice(0, 30));
r = await A.post('auth/2fa/ativar', { codigo: '000000' }); ok(r.s === 422, 'código errado não ativa', r.s);
r = await A.post('auth/2fa/ativar', { codigo: totp(seg, passoAgora()) });
ok(r.s === 200 && r.d.codigos.length === 8 && r.d.codigos.every((c) => /^[A-Z2-9]{5}-[A-Z2-9]{5}$/.test(c)) && r.d.estado.ativo && r.d.estado.codigosRestantes === 8, 'código certo ativa e entrega 8 códigos de recuperação', r.d);
const recup = r.d.codigos;
const rec = sql(`SELECT totp_recuperacao FROM psi_usuarios WHERE email='${A.email}'`);
ok(!recup.some((c) => rec.includes(c.replace('-', ''))) && /^\["[a-f0-9]{64}"/.test(rec), 'os códigos de recuperação ficam só como hash', rec.slice(0, 40));
r = await A.post('auth/2fa/iniciar', { senha: SENHA }); ok(r.s === 409, 'não dá para gerar outro QR com a verificação ativa', r.s);
r = await A.get('auth/eu'); ok(r.d.doisFatores.ativo === true && r.d.conta.exigir2fa === false, 'auth/eu informa o estado');

console.log('== entrar com a verificação ativa ==');
let l = new Cliente(); r = await l.post('auth/entrar', { email: A.email, senha: SENHA });
ok(r.s === 200 && r.d.doisFatores === true && /^[a-f0-9]{64}$/.test(r.d.desafio) && !r.d.csrf && !r.d.usuario, 'só com a senha NÃO entra: recebe um desafio', r.d);
r = await l.get('auth/eu'); ok(r.d.logado === false, 'e continua sem sessão');
const des1 = (await (async () => { const x = new Cliente(); const y = await x.post('auth/entrar', { email: A.email, senha: SENHA }); return y.d.desafio; })());
r = await new Cliente().post('auth/entrar/2fa', { desafio: 'a'.repeat(64), codigo: '123456' }); ok(r.s === 400, 'desafio inventado é recusado', r.s);
r = await new Cliente().post('auth/entrar/2fa', { desafio: des1, codigo: '000000' }); ok(r.s === 401, 'código errado não entra', r.s);
l = new Cliente(); r = await l.post('auth/entrar/2fa', { desafio: des1, codigo: totp(seg, passoAgora() + 1) });
ok(r.s === 200 && r.d.logado === true && r.d.usuario.email === A.email, 'código certo conclui o login', r.d.usuario);
r = await l.get('auth/sessoes'); ok(r.s === 200 && r.d.itens.length >= 2, 'a sessão nasce normalmente (aparece nos dispositivos)');
r = await new Cliente().post('auth/entrar/2fa', { desafio: des1, codigo: totp(seg, passoAgora() + 1) }); ok(r.s === 400, 'o desafio só vale uma vez', r.s);
const des2 = (await new Cliente().post('auth/entrar', { email: A.email, senha: SENHA })).d.desafio;
r = await new Cliente().post('auth/entrar/2fa', { desafio: des2, codigo: totp(seg, passoAgora() + 1) }); ok(r.s === 401, 'o mesmo código não serve duas vezes (anti-reuso)', r.s);
r = await new Cliente().post('auth/entrar/2fa', { desafio: des2, codigo: totp(seg, passoAgora() - 1) }); ok(r.s === 401, 'nem um código de um período anterior ao já usado', r.s);
l = new Cliente(); r = await l.post('auth/entrar/2fa', { desafio: des2, codigo: recup[0].toLowerCase() });
ok(r.s === 200 && r.d.logado === true && r.d.doisFatores.codigosRestantes === 7, 'um código de recuperação (mesmo em minúsculas) entra e é gasto', r.d.doisFatores);
const des3 = (await new Cliente().post('auth/entrar', { email: A.email, senha: SENHA })).d.desafio;
r = await new Cliente().post('auth/entrar/2fa', { desafio: des3, codigo: recup[0] }); ok(r.s === 401, 'o código de recuperação usado não vale de novo', r.s);
sql(`UPDATE psi_tokens SET expira_em = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 MINUTE) WHERE usuario_id=(SELECT id FROM psi_usuarios WHERE email='${A.email}') AND tipo='login2fa'`);
r = await new Cliente().post('auth/entrar/2fa', { desafio: des3, codigo: recup[1] }); ok(r.s === 400, 'desafio vencido (5 minutos) é recusado', r.s);
sql('DELETE FROM psi_tentativas');
const des4 = (await new Cliente().post('auth/entrar', { email: A.email, senha: SENHA })).d.desafio;
let status = []; for (let i = 0; i < 8; i++) status.push((await new Cliente().post('auth/entrar/2fa', { desafio: des4, codigo: String(100000 + i) })).s);
ok(status.slice(0, 6).every((s) => s === 401) && status.slice(6).every((s) => s === 429), 'depois de 6 códigos errados bloqueia por um tempo (429)', status);
sql('DELETE FROM psi_tentativas');
r = await new Cliente().post('auth/entrar', { email: A.email, senha: 'senha-errada-1' }); ok(r.s === 401, 'senha errada continua sendo recusada antes de qualquer desafio', r.s);

console.log('== novos códigos e desativar ==');
r = await A.post('auth/2fa/codigos', { senha: SENHA, codigo: '000000' }); ok(r.s === 422, 'gerar novos códigos exige um código válido', r.s);
r = await A.post('auth/2fa/codigos', { senha: SENHA, codigo: recup[2] });
ok(r.s === 200 && r.d.codigos.length === 8 && r.d.codigos[0] !== recup[0] && r.d.estado.codigosRestantes === 8, 'gera 8 novos (usando um código de recuperação)', r.d.estado);
const novos = r.d.codigos;
const des5 = (await new Cliente().post('auth/entrar', { email: A.email, senha: SENHA })).d.desafio;
r = await new Cliente().post('auth/entrar/2fa', { desafio: des5, codigo: recup[3] }); ok(r.s === 401, 'os códigos antigos deixaram de valer', r.s);
r = await A.post('auth/2fa/desativar', { senha: 'errada-errada', codigo: novos[0] }); ok(r.s === 422, 'desativar exige a senha', r.s);
r = await A.post('auth/2fa/desativar', { senha: SENHA, codigo: '111111' }); ok(r.s === 422, 'e um código válido', r.s);

console.log('== a conta exige a verificação de quem lê anotações ==');
{ const x = await fetch(API + `admin/contas/${A.contaId}/acessos`, { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from('cmtest_admin:senha-admin').toString('base64'), 'Content-Type': 'application/json' }, body: JSON.stringify({ extras: 2 }) }); ok(x.status === 200, 'a CM libera acessos extras para o teste'); }
const socia = await convidar(A, 'administrador', 'Sofia Sócia'); const secre = await convidar(A, 'secretaria', 'Sônia Secretária');
const S = socia.p; const SEC = secre.p;
r = await S.put('conta/seguranca', { exigir2fa: true }); ok(r.s === 403, 'só o dono mexe nessa exigência', r.s);
r = await B.put('conta/seguranca', { exigir2fa: true }); ok(r.s === 422, 'o dono precisa ter ativado a própria verificação antes de exigi-la', r.s);
r = await A.put('conta/seguranca', { exigir2fa: true }); ok(r.s === 200 && r.d.exigir2fa === true, 'o dono (com 2FA) passa a exigir');
r = await S.get('auth/eu'); ok(r.d.doisFatores.exigido === true && r.d.doisFatores.pendente === true, 'a sócia (administradora, lê anotações) fica com a ativação pendente', r.d.doisFatores);
r = await S.get('pacientes'); ok(r.s === 403 && r.d.doisFatores === true, 'e é barrada nas telas de dados até ativar', [r.s, r.d.message]);
r = await S.get('agenda?de=2026-01-01&ate=2026-01-31'); ok(r.s === 403 && r.d.doisFatores === true, 'inclusive na agenda');
r = await S.get('auth/eu'); ok(r.s === 200 && r.d.logado, 'mas as rotas de acesso funcionam (auth/eu)');
r = await SEC.get('pacientes'); ok(r.s === 200, 'a secretária (sem anotações) não é afetada', r.s);
r = await S.post('auth/2fa/iniciar', { senha: SENHA }); ok(r.s === 200, 'a sócia consegue iniciar a ativação mesmo barrada');
const segS = r.d.segredo;
r = await S.post('auth/2fa/ativar', { codigo: totp(segS, passoAgora()) }); ok(r.s === 200, 'e ativar');
r = await S.get('pacientes'); ok(r.s === 200, 'depois de ativar, volta a usar o sistema na mesma sessão', r.s);
r = await S.post('auth/2fa/desativar', { senha: SENHA, codigo: totp(segS, passoAgora() + 1) }); ok(r.s === 403, 'enquanto a conta exige, ela não pode desativar', r.s);
r = await A.get('atividades'); ok(r.d.itens.some((i) => i.texto === 'ativou a verificação em duas etapas' && i.sensivel) && r.d.itens.some((i) => i.texto === 'passou a exigir a verificação em duas etapas'), 'o histórico registra a ativação e a exigência', r.d.itens.slice(0, 5).map((i) => i.texto));
ok(!JSON.stringify(r.d).includes(seg) && !JSON.stringify(r.d).includes(recup[4]), 'o histórico não mostra segredo nem códigos');

console.log('== zerar o 2FA de alguém (perdeu o celular) ==');
r = await SEC.post(`usuarios/${socia.id}/2fa/resetar`); ok(r.s === 403, 'a secretária não pode', r.s);
r = await S.post(`usuarios/${socia.id}/2fa/resetar`); ok(r.s === 403, 'ninguém altera o próprio acesso', r.s);
r = await A.post(`usuarios/${secre.id}/2fa/resetar`); ok(r.s === 409, 'quem não usa 2FA não tem o que zerar', r.s);
r = await A.get('usuarios'); ok(r.d.itens.find((x) => x.id === socia.id).doisFatores === true, 'a lista da equipe mostra quem usa 2FA');
r = await A.post(`usuarios/${socia.id}/2fa/resetar`); ok(r.s === 200 && r.d.item.doisFatores === false, 'o dono zera o 2FA da sócia', r.d);
r = await S.get('auth/eu'); ok(r.d.logado === false, 'as sessões da sócia caem');
{ const x = await entrar(socia.email); ok(x.r.d.logado === true && x.r.d.doisFatores.pendente === true, 'ela entra só com a senha e volta ao estado "ativação pendente"', x.r.d.doisFatores); }
r = await A.put('conta/seguranca', { exigir2fa: false }); ok(r.s === 200 && r.d.exigir2fa === false, 'o dono deixa de exigir');

console.log('== ativar e desativar sem exigência ==');
r = await A.post('auth/2fa/desativar', { senha: SENHA, codigo: novos[0] }); ok(r.s === 200 && r.d.estado.ativo === false, 'desativa com senha e código de recuperação', r.d);
r = await new Cliente().post('auth/entrar', { email: A.email, senha: SENHA }); ok(r.s === 200 && r.d.logado === true, 'e volta a entrar só com a senha', r.d.logado);
ok(sql(`SELECT CONCAT(COALESCE(totp_segredo,''), COALESCE(totp_recuperacao,'')) FROM psi_usuarios WHERE email='${A.email}'`) === '', 'segredo e códigos foram apagados do banco');

console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
