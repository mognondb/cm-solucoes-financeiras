// Servidor SMTP de mentira para os testes: aceita AUTH LOGIN (usuário conta@teste.local, senha "segredo") e guarda as mensagens recebidas.
import net from 'node:net';

export const SMTP = { usuario: 'conta@teste.local', senha: 'segredo' };

export function iniciarSmtpFalso(porta = 2525) {
  const mensagens = [];
  const servidor = net.createServer((sock) => {
    let buf = ''; let dados = false; let corpo = []; let etapa = ''; let remetente = ''; const destinos = [];
    const w = (s) => sock.write(s + '\r\n');
    w('220 smtp-falso ESMTP');
    sock.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const linha = buf.slice(0, i); buf = buf.slice(i + 2);
        if (dados) { if (linha === '.') { dados = false; mensagens.push({ de: remetente, para: [...destinos], texto: corpo.join('\r\n') }); corpo = []; w('250 queued'); } else corpo.push(linha); continue; }
        if (etapa === 'usuario') { etapa = 'senha'; w('334 UGFzc3dvcmQ6'); continue; }
        if (etapa === 'senha') { etapa = ''; w(Buffer.from(linha, 'base64').toString() === SMTP.senha ? '235 ok' : '535 senha errada'); continue; }
        const u = linha.toUpperCase();
        if (u.startsWith('EHLO')) { sock.write('250-smtp-falso\r\n250 AUTH LOGIN\r\n'); }
        else if (u.startsWith('AUTH LOGIN')) { etapa = 'usuario'; w('334 VXNlcm5hbWU6'); }
        else if (u.startsWith('MAIL FROM')) { remetente = linha.slice(10).replace(/[<>]/g, '').trim(); destinos.length = 0; w('250 ok'); }
        else if (u.startsWith('RCPT TO')) { destinos.push(linha.slice(8).replace(/[<>]/g, '').trim()); w('250 ok'); }
        else if (u === 'DATA') { dados = true; w('354 go'); }
        else if (u === 'QUIT') { w('221 bye'); sock.end(); }
        else w('250 ok');
      }
    });
    sock.on('error', () => {});
  });
  return new Promise((res) => servidor.listen(porta, '127.0.0.1', () => res({ mensagens, parar: () => new Promise((r) => servidor.close(r)) })));
}

/** Decodifica um e-mail simples: assunto, remetente e a parte de texto. */
export function lerMensagem(m) {
  const [cab, ...resto] = m.texto.split('\r\n\r\n'); const corpo = resto.join('\r\n\r\n');
  const dec = (v) => v.replace(/=\?UTF-8\?B\?([^?]+)\?=/gi, (_, b) => Buffer.from(b, 'base64').toString('utf8'));
  const h = (nome) => { const r = cab.match(new RegExp('^' + nome + ':\\s*(.*)$', 'im')); return r ? dec(r[1]) : ''; };
  const parte = corpo.match(/Content-Type: text\/plain[^\r]*\r\nContent-Transfer-Encoding: base64\r\n\r\n([\s\S]*?)\r\n--/i);
  const simples64 = /^Content-Transfer-Encoding:\s*base64/im.test(cab);   // mensagem de uma parte só, com acentos
  return { assunto: h('Subject'), de: h('From'), para: h('To'), texto: parte ? Buffer.from(parte[1].replace(/\s+/g, ''), 'base64').toString('utf8') : simples64 ? Buffer.from(corpo.replace(/\s+/g, ''), 'base64').toString('utf8') : corpo };
}
