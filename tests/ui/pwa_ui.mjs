// Teste do aplicativo instalável (PWA): manifesto, ícones, service worker, abrir sem internet e a API fora do cache. Uso: node pwa_ui.mjs
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { randomBytes, createHash, pbkdf2Sync } from 'node:crypto';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
import { API, BASE, axeFonte, sql } from '../lib/ambiente.mjs';
const AXE = axeFonte();
let falhas = 0, total = 0;
const ok = (c, m, x) => { total++; if (!c) { falhas++; console.log('  FALHOU:', m, x !== undefined ? JSON.stringify(x).slice(0, 300) : ''); } else console.log('  ok:', m); };

// admin da CM para liberar acessos extras
const salt = randomBytes(16); sql(`DELETE FROM usuarios WHERE username='cmtest_admin'`);
sql(`INSERT INTO usuarios (username, nome, email, papel, ativo, salt_hex, hash_hex, criado_em, atualizado_em) VALUES ('cmtest_admin','Admin de teste','a@teste.local','admin',1,'${salt.toString('hex')}','${pbkdf2Sync('senha-admin', salt, 100000, 32, 'sha256').toString('hex')}',NOW(),NOW())`);
sql('DELETE FROM psi_tentativas');
const basic = 'Basic ' + Buffer.from('cmtest_admin:senha-admin').toString('base64');

const b = await chromium.launch();
const erros = [];
async function novoCtx(viewport = { width: 1280, height: 860 }) { const c = await b.newContext({ viewport, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }); return c; }
async function api(ctx, metodo, rota, dados, csrf) {
  const r = await ctx.request.fetch(API + rota, { method: metodo, headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-Token': csrf } : {}) }, data: dados === undefined ? undefined : JSON.stringify(dados) });
  return { s: r.status(), d: await r.json().catch(() => ({})) };
}
async function axe(pg, rotulo) {
  await pg.evaluate(AXE);
  const v = await pg.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((x) => x.id + ': ' + x.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')));
  ok(v.length === 0, `acessibilidade (axe): ${rotulo}`, v);
}

console.log('== manifesto e ícones ==');
const ctx = await novoCtx(); const raiz = new URL(BASE).origin;
let r = await ctx.request.get(BASE + 'manifest.webmanifest'); ok(r.status() === 200, 'o manifesto abre', r.status());
const man = await r.json();
ok(man.name && man.short_name === 'Áxis' && man.display === 'standalone' && man.start_url === '/consultorio/' && man.scope === '/consultorio/' && man.theme_color === '#17474c', 'nome, tela cheia, início, escopo e cor do tema', man);
ok(man.icons.some((i) => i.sizes === '192x192') && man.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any') && man.icons.some((i) => i.purpose === 'maskable'), 'tem ícones 192, 512 e maskable');
for (const ic of man.icons) { const x = await ctx.request.get(BASE + ic.src); ok(x.status() === 200 && /png/.test(x.headers()['content-type'] || ''), `o ícone ${ic.src} existe (PNG)`, [x.status(), x.headers()['content-type']]); }
const html0 = await (await ctx.request.get(BASE)).text();
ok(/<link rel="manifest" href="manifest\.webmanifest">/.test(html0) && /<meta name="theme-color" content="#17474c">/.test(html0), 'a página aponta para o manifesto e define a cor do tema');
const sw = await ctx.request.get(BASE + 'sw.js'); ok(sw.status() === 200 && /\/consultorio\/api\//.test(await sw.text()), 'o service worker existe e menciona a exclusão da API');

console.log('== service worker e offline ==');
const pg = await ctx.newPage(); pg.on('pageerror', (e) => erros.push(e.message));
await pg.goto(BASE + '#/entrar'); await pg.waitForTimeout(2500);
await pg.evaluate(() => navigator.serviceWorker.ready);
const sws = ctx.serviceWorkers(); ok(sws.length === 1 && /\/consultorio\/sw\.js$/.test(sws[0].url()), 'o service worker foi registrado', sws.map((w) => w.url()));
await pg.reload(); await pg.waitForTimeout(2500);   // agora o service worker controla a página e guarda as cópias
ok(await pg.evaluate(() => !!navigator.serviceWorker.controller), 'a página passou a ser controlada pelo service worker');
const nomes = await pg.evaluate(async () => (await caches.keys()));
const guardados = await pg.evaluate(async () => { const c = await caches.open('axis-app-v1'); return (await c.keys()).map((r) => new URL(r.url).pathname); });
ok(nomes.includes('axis-app-v1') && guardados.some((p) => /\/consultorio\/app\/main\.js$/.test(p)), 'o cache guarda o aplicativo (main.js e companhia)', guardados.slice(0, 6));
ok(!guardados.some((p) => p.startsWith('/consultorio/api/')), 'e NUNCA guarda respostas da API', guardados.filter((p) => p.startsWith('/consultorio/api/')));
await ctx.setOffline(true);
await pg.reload({ waitUntil: 'domcontentloaded' }).catch(() => {}); await pg.waitForTimeout(2500);
const h1 = await pg.locator('h1').first().innerText().catch(() => '');
ok(/Sem conexão/.test(h1), 'sem internet o aplicativo abre do cache e avisa "Sem conexão" (em vez de tela em branco)', h1);
const apiOff = await pg.evaluate(async () => { try { const r = await fetch('/consultorio/api/estado', { cache: 'no-store' }); return 'respondeu ' + r.status; } catch (e) { return 'falhou'; } });
ok(apiOff === 'falhou', 'e a API continua exigindo internet (nada de dado antigo servido do cache)', apiOff);
await ctx.setOffline(false);

console.log('== cartão de instalação em Minha conta ==');
const email = `pwa${Date.now()}@teste.local`;
const cad = await ctx.request.post(BASE + 'api/auth/cadastro', { data: { nome: 'Pessoa PWA', email, senha: 'Senha-Forte-123', consultorio: 'Consultório PWA', aceite: true } }); ok(cad.status() === 200, 'cadastro para ver a tela');
await pg.goto(BASE + '?novo=1#/config/conta'); await pg.waitForTimeout(2500);   // recarrega o aplicativo (a tela anterior ficou no aviso de "sem conexão")
const t = await pg.locator('#conteudo').innerText();
ok(/Instalar o Áxis no celular/.test(t) && /(Instalar app|Adicionar à tela inicial|Instalar agora|Adicionar à Tela de Início)/.test(t), 'Minha conta explica como instalar no celular', t.slice(t.indexOf('Instalar o Áxis'), t.indexOf('Instalar o Áxis') + 260));
await axe(pg, 'Minha conta com o cartão de instalação');

ok(erros.length === 0, 'nenhum erro de JavaScript', erros);
await b.close();
console.log(`\n${total - falhas}/${total} verificações passaram`);
process.exit(falhas ? 1 : 0);
