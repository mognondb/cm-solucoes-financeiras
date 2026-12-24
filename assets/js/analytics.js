/**
 * Medição do site (Google Analytics 4, Google Ads e Meta Pixel) com aviso de cookies (LGPD).
 *
 * COMO LIGAR: preencha os códigos abaixo (CONFIG). Enquanto estiverem vazios, este script não carrega nada de terceiros
 * e nem mostra o aviso de cookies: o site funciona exatamente como antes.
 *
 * - Nada de Google/Meta é carregado antes de a pessoa clicar em "Aceitar". Se recusar, o site funciona igual.
 * - A escolha fica guardada neste navegador (localStorage "cm_cookies"). Qualquer link com [data-cookies-preferencias]
 *   (no rodapé) reabre o aviso para mudar de ideia.
 * - Eventos (window.cmTrack): 'lead' (formulário de contato enviado), 'whatsapp' (clique em wa.me),
 *   'diagnostico_iniciado' e 'diagnostico_concluido' (CM Diagnóstico) e 'instagram_click' (clique que leva ao Instagram; vem de main.js, com o local do clique).
 * - Página inicial: cliques no menu/botões/cartões, seções vistas e rolagem (nav_*, cta_*, vista_*, rolagem_*...), em assets/js/home-eventos.js.
 * - Para conferir sem os códigos: abra qualquer página com ?cm_debug=1 e olhe o console do navegador.
 */
(function () {
  'use strict';

  /* ======================= CONFIG: preencha com os códigos das contas ======================= */
  var CONFIG = {
    ga4: 'G-7YC0NGWX7S',     // Google Analytics 4: ID de medição (fluxo "Cmfin")
    googleAds: 'AW-18620266448', // Google Ads: ID da conta, ex.: 'AW-123456789'
    googleAdsRotulos: {      // Google Ads: rótulo (label) de cada conversão criada, ex.: 'AbCdEfGhIjK'
      lead: 'mKlXCM_43cgdENDv6q5F', //   contato enviado pelo formulário (ação "Contato enviado pelo site")
      whatsapp: 'wRgnCJO77tMdENDv6q5F', //   clique no WhatsApp (ação "Clique no WhatsApp", secundária: só observa)
      diagnostico: 'RpgZCJXp4NMdENDv6q5F' //   diagnóstico concluído (ação "Diagnóstico concluído")
    },
    metaPixel: ''            // Meta (Instagram/Facebook): ID do pixel, ex.: '123456789012345'
  };
  /* ========================================================================================== */

  var cfg = CONFIG;
  try { if (window.CM_MEDICAO && typeof window.CM_MEDICAO === 'object') cfg = Object.assign({}, CONFIG, window.CM_MEDICAO); } catch (e) { /* segue com o padrão */ }
  var temCodigo = !!(cfg.ga4 || cfg.googleAds || cfg.metaPixel);
  var debug = /[?&]cm_debug=1\b/.test(window.location.search);
  try { if (debug) localStorage.setItem('cm_debug', '1'); else debug = localStorage.getItem('cm_debug') === '1'; } catch (e) { /* ok */ }
  var CHAVE = 'cm_cookies';
  var carregado = false;

  function log() { if (debug && window.console) console.log.apply(console, ['[cm]'].concat([].slice.call(arguments))); }
  function lerEscolha() { try { return localStorage.getItem(CHAVE); } catch (e) { return null; } }
  function guardarEscolha(v) { try { localStorage.setItem(CHAVE, v); } catch (e) { /* sem armazenamento: pergunta de novo na próxima visita */ } }

  /* ---------- origem da visita (UTM, gclid, fbclid): guardada na sessão para atribuir contatos a anúncios ---------- */
  (function guardarCampanha() {
    var chaves = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'], atual = {}, achou = false;
    try {
      var q = new URLSearchParams(window.location.search);
      chaves.forEach(function (k) { var v = q.get(k); if (v) { atual[k] = String(v).slice(0, 120); achou = true; } });
      if (achou) sessionStorage.setItem('cm_campanha', JSON.stringify(atual));
    } catch (e) { /* ok */ }
  })();

  /* ---------- carregamento das ferramentas (só depois do aceite) ---------- */
  function carregarGoogle() {
    var id = cfg.ga4 || cfg.googleAds;
    if (!id) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    if (cfg.ga4) window.gtag('config', cfg.ga4);
    if (cfg.googleAds) window.gtag('config', cfg.googleAds);
    var s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(s);
  }

  function carregarMeta() {
    if (!cfg.metaPixel || window.fbq) return;
    var n = window.fbq = function () { if (n.callMethod) n.callMethod.apply(n, arguments); else n.queue.push(arguments); };
    if (!window._fbq) window._fbq = n;
    n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
    var s = document.createElement('script');
    s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(s);
    n('init', cfg.metaPixel);
    n('track', 'PageView');
  }

  function carregarTudo() {
    if (carregado || !temCodigo) return;
    carregado = true;
    carregarGoogle(); carregarMeta();
    log('ferramentas carregadas', { ga4: !!cfg.ga4, googleAds: !!cfg.googleAds, metaPixel: !!cfg.metaPixel });
  }

  /* ---------- eventos ---------- */
  function conversaoAds(rotulo) {
    if (cfg.googleAds && cfg.googleAdsRotulos && cfg.googleAdsRotulos[rotulo] && window.gtag) {
      window.gtag('event', 'conversion', { send_to: cfg.googleAds + '/' + cfg.googleAdsRotulos[rotulo] });
    }
  }

  /** Registra um evento do site. Só chega às ferramentas se a pessoa aceitou os cookies (e os códigos estiverem preenchidos). */
  window.cmTrack = function (nome, params) {
    params = params || {};
    log('evento', nome, params);
    if (!carregado) return;
    var g = window.gtag, f = window.fbq;
    switch (nome) {
      case 'lead':
        if (g && cfg.ga4) g('event', 'generate_lead', { origem: params.origem || 'site', interesse: params.interesse || '' });
        conversaoAds('lead');
        if (f) f('track', 'Lead', { content_name: params.origem || 'site' });
        break;
      case 'whatsapp':
        if (g && cfg.ga4) g('event', 'whatsapp_click', { pagina: window.location.pathname });
        conversaoAds('whatsapp');
        if (f) f('track', 'Contact', { content_name: 'whatsapp' });
        break;
      case 'diagnostico_iniciado':
        if (g && cfg.ga4) g('event', 'diagnostico_iniciado', { caminho: params.caminho || '' });
        if (f) f('trackCustom', 'DiagnosticoIniciado');
        break;
      case 'diagnostico_concluido':
        if (g && cfg.ga4) { g('event', 'diagnostico_concluido', { segmento: params.segmento || '' }); g('event', 'generate_lead', { origem: 'diagnostico' }); }
        conversaoAds('diagnostico');
        if (f) f('track', 'Lead', { content_name: 'diagnostico' });
        break;
      default:
        if (g && cfg.ga4) g('event', String(nome).slice(0, 40), params);
    }
  };

  // clique em qualquer link do WhatsApp (botão flutuante, rodapé, páginas de venda)
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href*="wa.me"], a[href*="api.whatsapp.com"]') : null;
    if (a) window.cmTrack('whatsapp');
  }, true);

  /* ---------- aviso de cookies ---------- */
  function estilo() {
    if (document.getElementById('cm-cookies-css')) return;
    var st = document.createElement('style'); st.id = 'cm-cookies-css';
    st.textContent = '#cm-cookies{position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483000;max-width:760px;margin:0 auto;background:#fff;color:#2e2e2e;' +
      'border:1px solid #e0dacf;border-radius:16px;box-shadow:0 16px 48px rgba(46,46,46,.22);padding:18px 20px;display:flex;gap:16px;align-items:center;flex-wrap:wrap;' +
      'font:400 14px/1.5 Inter,system-ui,sans-serif}#cm-cookies p{margin:0;flex:1 1 320px}#cm-cookies a{color:#8f6d38;text-decoration:underline}' +
      '#cm-cookies .cm-ck-bt{display:flex;gap:10px;flex:0 0 auto}#cm-cookies button{font:500 14px Inter,system-ui,sans-serif;border-radius:999px;padding:10px 20px;cursor:pointer;border:1.5px solid #b18a52}' +
      '#cm-cookies .cm-ck-ok{background:#b18a52;color:#2e382a}#cm-cookies .cm-ck-no{background:transparent;color:#5f6f52;border-color:#5f6f52}' +
      '#cm-cookies .cm-ck-m{display:none}' +
      '@media(max-width:560px){#cm-cookies{left:8px;right:8px;bottom:8px;padding:9px 12px;gap:7px;font-size:12.5px;line-height:1.35;border-radius:14px}' +
      '#cm-cookies .cm-ck-d{display:none}#cm-cookies .cm-ck-m{display:inline}#cm-cookies .cm-ck-bt{width:100%;gap:8px}#cm-cookies button{flex:1;padding:6px 12px;font-size:13px}}';
    document.head.appendChild(st);
  }

  function mostrarAviso() {
    if (document.getElementById('cm-cookies')) return;
    estilo();
    var d = document.createElement('div');
    d.id = 'cm-cookies'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Aviso de cookies');
    d.innerHTML = '<p><span class="cm-ck-d">Usamos cookies e tecnologias parecidas para entender como o site é usado e medir o resultado dos nossos anúncios. ' +
      'Você pode aceitar ou recusar: o site funciona do mesmo jeito. Saiba mais na </span><span class="cm-ck-m">Usamos cookies para medir o site e os anúncios. Veja a </span><a href="/privacidade/">Política de Privacidade</a>.</p>' +
      '<div class="cm-ck-bt"><button type="button" class="cm-ck-no">Recusar</button><button type="button" class="cm-ck-ok">Aceitar</button></div>';
    d.querySelector('.cm-ck-ok').addEventListener('click', function () { guardarEscolha('aceito'); d.remove(); carregarTudo(); });
    d.querySelector('.cm-ck-no').addEventListener('click', function () { guardarEscolha('recusado'); d.remove(); });
    document.body.appendChild(d);
  }

  function iniciar() {
    // "Preferências de cookies": só existem quando há ferramentas para ligar
    Array.prototype.forEach.call(document.querySelectorAll('[data-cookies-preferencias]'), function (el) {
      if (!temCodigo) { el.hidden = true; return; }
      el.hidden = false;
      Array.prototype.forEach.call(document.querySelectorAll('[data-cookies-preferencias-sep]'), function (s) { s.hidden = false; });
      el.addEventListener('click', function (e) { e.preventDefault(); mostrarAviso(); });
    });
    if (!temCodigo) { log('sem códigos de medição preenchidos: nada será carregado'); return; }
    var escolha = lerEscolha();
    if (escolha === 'aceito') carregarTudo();
    else if (escolha !== 'recusado') mostrarAviso();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
