/* Service worker do Áxis: deixa o app instalável no celular e abre a tela do aplicativo mesmo sem internet.
   - Páginas, scripts, estilos e imagens do aplicativo: tenta a rede primeiro (assim cada publicação chega na hora) e guarda uma cópia para quando estiver sem conexão.
   - NUNCA guarda nem intercepta a API (/consultorio/api/): dados de pacientes e do financeiro não ficam no cache do aparelho. */
const CACHE = 'axis-app-v1';

self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith('/consultorio/') || url.pathname.startsWith('/consultorio/api/')) return;   // fora do app, ou a API: não mexe
  e.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') { const c = res.clone(); caches.open(CACHE).then((ca) => ca.put(req, c)).catch(() => {}); }
      return res;
    } catch {
      const guardado = await caches.match(req, { ignoreSearch: false }) || (req.mode === 'navigate' ? await caches.match('/consultorio/') : null);
      return guardado || new Response('Sem conexão. Abra o Áxis de novo quando a internet voltar.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
