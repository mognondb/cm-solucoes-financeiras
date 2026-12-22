// Teste de e-mail e saúde do sistema: SMTP do site usado pelo portal, link do convite, rota de saúde e aviso de erro 500. Uso: node email_api.mjs
import { writeFileSync, readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import os from 'node:os';
import path from 'node:path';
import { API, RAIZ, CONFIG } from '../lib/ambiente.mjs';
import { iniciarSmtpFalso, lerMensagem, SMTP } from '../lib/smtp-falso.mjs';

let falhas = 0, total = 0;
const ok = (c, m, x) => { total++; if (!c) { falhas++; console.log('  FALHOU:', m, x !== undefined ? JSON.stringify(x).slice(0, 300) : ''); } else console.log('  ok:', m); };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const CONFIG_BASE = readFileSync(CONFIG, 'utf8');
const gravarConfig = async (txt) => { writeFileSync(CONFIG, txt); await espera(3200); };
const comSmtp = CONFIG_BASE.replace(/\];\s*$/, ", 'smtp_host'=>'127.0.0.1','smtp_port'=>2525,'smtp_secure'=>'none','smtp_user'=>'" + SMTP.usuario + "','smtp_pass'=>'" + SMTP.senha + "','smtp_from'=>'" + SMTP.usuario + "','aviso_para'=>'cm@teste.local'];\n");

class Cliente {
  constructor() { this.cookies = {}; this.csrf = ''; }
  async chamar(metodo, rota, corpo) {
    const cab = { Accept: 'application/json', Cookie: Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join('; ') };
    if (corpo !== undefined) cab['Content-Type'] = 'application/json';
    if (metodo !== 'GET' && this.csrf) cab['X-CSRF-Token'] = this.csrf;
    const r = await fetch(API + rota, { method: metodo, headers: cab, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    for (const c of r.headers.getSetCookie()) { const [par] = c.split(';'); const i = par.indexOf('='); this.cookies[par.slice(0, i)] = par.slice(i + 1); }
    let d = {}; try { d = await r.json(); } catch { /* vazio */ }
    if (typeof d.csrf === 'string') this.csrf = d.csrf;
    return { s: r.status, d };
  }
  get(r) { return this.chamar('GET', r); } post(r, c = {}) { return this.chamar('POST', r, c); }
}

const smtp = await iniciarSmtpFalso();
try {
  console.log('== saúde do sistema ==');
  const anon = new Cliente();
  let r = await anon.get('saude');
  ok(r.s === 200 && r.d.ok === true && r.d.banco === true && r.d.esquema >= 11, 'GET saude responde ok sem login e informa a versão do esquema', r.d);
  ok(Object.keys(r.d).sort().join() === 'banco,esquema,ok', 'a rota de saúde não revela mais nada além de ok, banco e esquema', Object.keys(r.d));

  console.log('== convite sem SMTP configurado ==');
  const A = new Cliente(); const emailDono = `dona${Date.now()}@teste.local`;
  r = await A.post('auth/cadastro', { nome: 'Dora Dona', email: emailDono, senha: 'Senha-Forte-123', consultorio: 'Consultório da Dora', aceite: true });
  ok(r.s === 200 || r.s === 201, 'cadastro do dono', r.d);
  const convidado = `sec${Date.now()}@teste.local`;
  r = await A.post('usuarios', { nome: 'Sônia Secretária', email: convidado, papel: 'secretaria' });
  ok(r.s === 200 && /\/consultorio\/#\/convite\/[a-f0-9]{64}$/.test(r.d.conviteLink || ''), 'o convite devolve o link para quem convidou copiar (mesmo sem e-mail)', r.d.conviteLink);
  ok(r.d.emailEnviado === false || r.d.emailEnviado === true, 'informa se o e-mail saiu', r.d.emailEnviado);
  const link1 = r.d.conviteLink; const idSonia = r.d.item.id;
  const semLogin = await new Cliente().post('usuarios', { nome: 'X', email: 'x@teste.local', papel: 'secretaria' });
  ok(semLogin.s === 401 && !semLogin.d.conviteLink, 'sem login ninguém cria convite nem vê link', semLogin.s);

  console.log('== SMTP do site usado pelo portal ==');
  await gravarConfig(comSmtp);
  smtp.mensagens.length = 0;
  r = await A.post(`usuarios/${idSonia}/convite`);
  ok(r.s === 200 && r.d.emailEnviado === true, 'reenviar o convite sai pelo SMTP configurado', r.d);
  ok(smtp.mensagens.length === 1 && smtp.mensagens[0].para[0] === convidado && smtp.mensagens[0].de === SMTP.usuario, 'o servidor SMTP recebeu a mensagem para a pessoa convidada', smtp.mensagens.map((m) => [m.de, m.para]));
  const msg = smtp.mensagens[0] ? lerMensagem(smtp.mensagens[0]) : { assunto: '', de: '', texto: '' };
  ok(/Áxis/.test(msg.assunto) && /^Áxis /.test(msg.de), 'assunto e nome do remetente aparecem corretos (acentos preservados)', [msg.assunto, msg.de]);
  ok(msg.texto.includes(r.d.conviteLink), 'o link do e-mail é o mesmo devolvido a quem convidou', msg.texto.slice(-300));
  ok(r.d.conviteLink !== link1, 'cada reenvio gera um link novo (o anterior deixa de valer)');
  const velho = await new Cliente().post('auth/convite-info', { token: link1.split('/').pop() });
  ok(velho.s === 400, 'o link antigo do convite deixou de valer', velho.s);
  const novo = await new Cliente().post('auth/convite-info', { token: r.d.conviteLink.split('/').pop() });
  ok(novo.s === 200 && novo.d.email === convidado, 'o link novo vale e mostra para quem é', novo.d);

  console.log('== SMTP com senha errada: cai no mail() e não derruba ==');
  await gravarConfig(comSmtp.replace("'smtp_pass'=>'" + SMTP.senha + "'", "'smtp_pass'=>'errada'"));
  r = await A.post(`usuarios/${idSonia}/convite`);
  ok(r.s === 200 && typeof r.d.emailEnviado === 'boolean' && /convite\/[a-f0-9]{64}$/.test(r.d.conviteLink), 'falha do SMTP não quebra o convite: o link continua disponível', r.d);

  console.log('== aviso de erro 500 à equipe da CM ==');
  await gravarConfig(comSmtp);
  for (const f of readdirSync(os.tmpdir()).filter((x) => x.startsWith('axis_alerta_'))) unlinkSync(path.join(os.tmpdir(), f));
  smtp.mensagens.length = 0;
  await promisify(execFile)('php', [path.join(RAIZ, 'tests', 'servidor', 'alerta.php')], { encoding: 'utf8' });   // assíncrono: o SMTP falso vive neste mesmo processo
  ok(smtp.mensagens.length === 1, 'dois erros iguais seguidos geram um só aviso por hora', smtp.mensagens.length);
  const al = smtp.mensagens[0] ? lerMensagem(smtp.mensagens[0]) : { assunto: '', texto: '' };
  ok(smtp.mensagens[0] && smtp.mensagens[0].para[0] === 'cm@teste.local', 'o aviso vai para o e-mail de avisos da CM', smtp.mensagens[0] && smtp.mensagens[0].para);
  ok(/erro 500/.test(al.assunto) && /pacientes\/\{id\}\/cobrar/.test(al.texto), 'o aviso diz qual rota quebrou (sem o número do paciente)', al.texto.slice(0, 200));
  ok(/Mensagem: Falha com \[e-mail\] e CPF \[número\]/.test(al.texto) && !/maria@exemplo\.com|123\.456\.789/.test(al.texto), 'o aviso não leva e-mail nem CPF que estavam na mensagem do erro', al.texto);
} finally {
  writeFileSync(CONFIG, CONFIG_BASE);
  await smtp.parar();
}
console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
