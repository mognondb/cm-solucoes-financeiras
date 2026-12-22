/* Instalar o Áxis no celular (PWA): registra o service worker, guarda o convite de instalação do navegador e desenha o cartão em Minha conta. */
import { html, raw, montar, $, aviso } from './ui.js';

let convite = null;   // evento "beforeinstallprompt" (Chrome/Edge/Android)
const instalado = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

export function iniciarInstalacao() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); convite = e; const c = document.getElementById('cartao-instalar'); if (c) desenharInstalar(c); });
  window.addEventListener('appinstalled', () => { convite = null; const c = document.getElementById('cartao-instalar'); if (c) desenharInstalar(c); });
  if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => { /* sem service worker o app funciona igual, só não instala offline */ }); });
}

export function desenharInstalar(alvo) {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  montar(alvo, html`<h2>Instalar o Áxis no celular</h2>
    ${instalado() ? html`<p class="suave" style="margin:0">O Áxis já está instalado neste aparelho. Ele abre em tela cheia, como um aplicativo.</p>`
      : html`<p class="suave" style="margin-top:0">Coloque o Áxis na tela inicial: abre em tela cheia, como um aplicativo, sem precisar digitar o endereço.</p>
        ${convite ? html`<button type="button" class="btn btn-pri" data-instalar>Instalar agora</button>`
          : ios ? html`<p style="margin:0"><strong>No iPhone ou iPad (Safari):</strong> toque em <strong>Compartilhar</strong> (o quadrado com a seta) e depois em <strong>Adicionar à Tela de Início</strong>.</p>`
          : html`<p style="margin:0"><strong>No Android (Chrome):</strong> abra o menu do navegador (os três pontinhos) e toque em <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>. No computador, use o ícone de instalar na barra de endereço.</p>`}`}`);
  const b = $('[data-instalar]', alvo);
  if (b) b.onclick = async () => { if (!convite) return; convite.prompt(); const r = await convite.userChoice.catch(() => null); convite = null; if (r && r.outcome === 'accepted') aviso('Instalando o Áxis…'); desenharInstalar(alvo); };
}
