// Roda as suítes de teste do Áxis e resume o resultado. Uso:
//   node executar.mjs            → tudo (API + telas)
//   node executar.mjs api        → só as de API (rápidas, sem navegador)
//   node executar.mjs ui         → só as de tela (precisam do Chromium do Playwright)
//   node executar.mjs acessos    → só as suítes cujo nome contém "acessos"
// Antes: o banco de teste e o servidor PHP precisam estar no ar (veja tests/README.md).
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const filtro = process.argv.slice(2);
const suites = [];
for (const pasta of ['api', 'ui']) for (const f of readdirSync(path.join(aqui, pasta)).filter((x) => x.endsWith('.mjs')).sort()) suites.push({ pasta, arquivo: f, caminho: path.join(aqui, pasta, f) });
const escolhidas = suites.filter((s) => !filtro.length || filtro.some((t) => t === s.pasta || s.arquivo.includes(t)));

// A API do site e a do Áxis criam/atualizam as próprias tabelas na primeira chamada: faz essas chamadas antes das suítes.
import { SITE, sql } from './lib/ambiente.mjs';
for (const rota of ['api/preparar-teste', 'consultorio/api/saude']) {
  try { await fetch(SITE + rota); } catch { console.log('Servidor de teste fora do ar em ' + SITE + ' (veja tests/README.md)'); process.exit(2); }
}
// Os testes criam contas novas pelo cadastro público: a plataforma de teste precisa estar com o acesso aberto (na instalação nova ela vem restrita).
sql("INSERT INTO psi_ajustes (chave, valor) VALUES ('acesso', 'aberto') ON DUPLICATE KEY UPDATE valor = 'aberto'");

let falhou = 0; const resumo = [];
for (const s of escolhidas) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [s.caminho], { cwd: aqui, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 10 * 60 * 1000 });
  const saida = (r.stdout || '') + (r.stderr || '');
  const m = saida.match(/(\d+)\/(\d+) verifica/);
  const passou = r.status === 0 && m && m[1] === m[2];
  if (!passou) { falhou++; console.log(`\n--- ${s.pasta}/${s.arquivo} FALHOU ---\n` + saida.split('\n').filter((l) => !/^\s+ok:/.test(l)).slice(-40).join('\n')); }
  resumo.push(`${passou ? 'ok    ' : 'FALHOU'} ${s.pasta}/${s.arquivo.padEnd(22)} ${m ? m[0] : 'sem resultado'} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
}
console.log('\n' + resumo.join('\n'));
console.log(falhou ? `\n${falhou} suíte(s) com falha` : '\nTodas as suítes passaram');
process.exit(falhou ? 1 : 0);
