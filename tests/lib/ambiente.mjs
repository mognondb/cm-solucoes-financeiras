// Ambiente comum dos testes do Áxis. Tudo pode ser trocado por variáveis de ambiente (veja tests/README.md).
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import path from 'node:path';

export const RAIZ = process.env.AXIS_RAIZ || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PORTA = process.env.AXIS_PORTA || '8128';
export const SITE = `http://127.0.0.1:${PORTA}/`;
export const BASE = SITE + 'consultorio/';          // telas
export const API = BASE + 'api/';                    // API do portal
export const CONFIG = path.join(RAIZ, 'api', 'config.php');
export const SAIDA = process.env.AXIS_SAIDA || path.join(RAIZ, 'tests', '.saida') + '/';   // capturas de tela (não vão para o git)

const BD = { host: process.env.AXIS_BD_HOST || '127.0.0.1', porta: process.env.AXIS_BD_PORTA || '3307', usuario: process.env.AXIS_BD_USUARIO || 'cm', senha: process.env.AXIS_BD_SENHA || 'cm', nome: process.env.AXIS_BD_NOME || 'cm' };
const CLIENTE = process.env.AXIS_SQL_BIN || 'mariadb';
const OPCOES = (process.env.AXIS_SQL_OPCOES || '').split(' ').filter(Boolean);   // ex.: --skip-ssl (cliente novo + servidor de teste sem TLS)

/** Data de hoje (AAAA-MM-DD) no fuso do app (America/Sao_Paulo), não em UTC: das 21h à meia-noite de Brasília o dia em UTC já
 *  é o seguinte, e o app recusa "data no futuro". Todos os testes devem usar esta, nunca new Date().toISOString(). */
export const hojeBR = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

/** Roda um comando SQL no banco de teste e devolve o texto (colunas separadas por tab). */
export const sql = (q) => execFileSync(CLIENTE, ['--no-defaults', ...OPCOES, `-h${BD.host}`, `-P${BD.porta}`, `-u${BD.usuario}`, `-p${BD.senha}`, BD.nome, '-N', '-B', '-e', q], { encoding: 'utf8' }).trim();

/** Biblioteca do axe-core (acessibilidade), instalada pelo npm em tests/node_modules. */
export const axeFonte = () => { const req = createRequire(import.meta.url); return execFileSync('cat', [req.resolve('axe-core/axe.min.js')], { encoding: 'utf8', maxBuffer: 1 << 26 }); };
