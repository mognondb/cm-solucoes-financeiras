/* Medição da página inicial: para onde as pessoas vão e até onde rolam.
 *
 * Tudo passa por window.cmTrack (analytics.js): só chega ao Google Analytics DEPOIS do aceite de cookies, e não leva nenhum dado pessoal
 * (só o nome do evento e o local). Para conferir sem os códigos: abra a página com ?cm_debug=1 e olhe o console.
 *
 * Eventos (aparecem em Relatórios > Engajamento > Eventos do GA4, um por nome):
 *   nav_<item>              clique no menu do topo (nav_sobre, nav_conteudos, nav_painel, nav_servicos, nav_bpo, nav_infoprodutos, nav_contato, nav_portal)
 *   cta_hero_diagnostico    botão principal do topo; cta_diag_*: botões do bloco do diagnóstico
 *   hero_perfil_empresa / _autonomo / _clinica   atalhos "Ou escolha o seu caso", na primeira tela
 *   conteudo_card           clique num dos 3 posts (parâmetro "slug"); conteudo_ver_todos
 *   painel_interagiu        primeira vez que a pessoa mexe no painel de demonstração; painel_ver_relatorio
 *   servico_bpo_*           links dentro do cartão de BPO; quero_<servico>: botões "Quero esse serviço"
 *   infoproduto_*           detalhes, baixar, comprar, ver todos
 *   form_contato_iniciou    primeira vez que a pessoa digita ou escolhe algo no formulário de contato
 *   vista_<secao>           a seção chegou à metade da tela (uma vez por visita)
 *   rolagem_25/50/75/90     quanto da página foi rolado (uma vez por visita)
 *   instagram_click         (main.js) cliques que levam ao Instagram
 */
(function () {
  'use strict';
  var feitos = {};
  function enviar(nome, params) { if (window.cmTrack) window.cmTrack(nome, params || { local: 'home' }); }
  function uma(nome, params) { if (feitos[nome]) return; feitos[nome] = true; enviar(nome, params); }
  function slug(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 28);
  }

  /* ---------- cliques: tudo que tem data-evt, e os botões "Quero esse serviço" ---------- */
  // fase de captura: roda antes dos outros códigos da página (o painel de demonstração, por exemplo, redesenha a tela ao ser clicado)
  document.addEventListener('click', function (e) {
    var alvo = e.target;
    if (!alvo || !alvo.closest) return;
    var marcado = alvo.closest('[data-evt]');
    if (marcado) {
      var p = { local: 'home' };
      if (marcado.dataset.slug) p.slug = marcado.dataset.slug.slice(0, 80);
      enviar(marcado.getAttribute('data-evt'), p);
      return;
    }
    var botao = alvo.closest('.card-servico .card-btn');
    if (botao) {
      var cartao = botao.closest('[data-interesse]');
      var nome = cartao ? cartao.getAttribute('data-interesse') : '';
      if (nome) enviar('quero_' + slug(nome), { local: 'home', servico: nome.slice(0, 60) });
    }
    if (alvo.closest('#dash')) uma('painel_interagiu', { local: 'home' });
  }, true);

  /* ---------- formulário de contato: quem começou a preencher ---------- */
  // conta quando a pessoa DIGITA ou escolhe algo, não quando o campo ganha foco (os botões "Quero esse serviço" rolam até o formulário e focam um campo sozinhos)
  var form = document.getElementById('formRelatorio');
  if (form) ['input', 'change'].forEach(function (ev) { form.addEventListener(ev, function () { uma('form_contato_iniciou', { local: 'home' }); }); });

  /* ---------- seções que a pessoa chegou a ver ---------- */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (itens) {
      itens.forEach(function (i) {
        if (!i.isIntersecting) return;
        uma('vista_' + i.target.id, { local: 'home' });
        io.unobserve(i.target);
      });
    }, { rootMargin: '0px 0px -50% 0px', threshold: 0 });   // conta quando o topo da seção passa da metade da tela
    document.querySelectorAll('main > section[id]').forEach(function (s) { io.observe(s); });
  }

  /* ---------- até onde a página foi rolada ---------- */
  var MARCOS = [25, 50, 75, 90], agendado = false;
  function rolagem() {
    var total = document.documentElement.scrollHeight - window.innerHeight;
    if (total <= 0) return;
    var pct = 100 * window.scrollY / total;
    MARCOS.forEach(function (m) { if (pct >= m) uma('rolagem_' + m, { local: 'home' }); });
  }
  window.addEventListener('scroll', function () {
    if (agendado) return;
    agendado = true;
    window.requestAnimationFrame(function () { agendado = false; rolagem(); });
  }, { passive: true });
})();
