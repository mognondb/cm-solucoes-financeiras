/* Arquivos gerados no navegador: CSV que o Excel abre direto e ZIP simples (sem compressão), para o pacote do contador.
   Nada é enviado a servidor nenhum: os dados já estão aqui e o arquivo é montado e baixado localmente. */

/** CSV: separador ";", BOM para os acentos, aspas quando preciso. */
export function csvTexto(cabecalho, linhas) {
  const esc = (v) => { const s = String(v ?? ''); return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '﻿' + [cabecalho, ...linhas].map((l) => l.map(esc).join(';')).join('\r\n');
}

let TABELA = null;
function crc32(bytes) {
  if (!TABELA) { TABELA = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; TABELA[n] = c >>> 0; } }
  let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = TABELA[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

/** Monta um .zip (método "armazenado": sem compressão). arquivos: [{ nome, conteudo: string | Uint8Array }]. Devolve Uint8Array. */
export function criarZip(arquivos, quando = new Date()) {
  const enc = new TextEncoder(); const partes = []; const central = []; let pos = 0;
  const dosHora = (quando.getHours() << 11) | (quando.getMinutes() << 5) | (quando.getSeconds() >> 1);
  const dosData = (Math.max(0, quando.getFullYear() - 1980) << 9) | ((quando.getMonth() + 1) << 5) | quando.getDate();
  const u16 = (v) => Uint8Array.of(v & 255, (v >>> 8) & 255); const u32 = (v) => Uint8Array.of(v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255);
  const junta = (...bs) => { const n = bs.reduce((t, b) => t + b.length, 0); const o = new Uint8Array(n); let i = 0; for (const b of bs) { o.set(b, i); i += b.length; } return o; };
  for (const a of arquivos) {
    const nome = enc.encode(a.nome); const dados = typeof a.conteudo === 'string' ? enc.encode(a.conteudo) : a.conteudo; const crc = crc32(dados);
    const cab = junta(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(dosHora), u16(dosData), u32(crc), u32(dados.length), u32(dados.length), u16(nome.length), u16(0), nome);
    partes.push(cab, dados);
    central.push(junta(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(dosHora), u16(dosData), u32(crc), u32(dados.length), u32(dados.length), u16(nome.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(pos), nome));
    pos += cab.length + dados.length;
  }
  const dirTam = central.reduce((t, b) => t + b.length, 0);
  return junta(...partes, ...central, u32(0x06054b50), u16(0), u16(0), u16(arquivos.length), u16(arquivos.length), u32(dirTam), u32(pos), u16(0));
}

/** Baixa um arquivo (Blob ou texto) com o nome dado. */
export function baixarArquivo(nome, conteudo, tipo = 'application/octet-stream') {
  const url = URL.createObjectURL(conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo }));
  const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
