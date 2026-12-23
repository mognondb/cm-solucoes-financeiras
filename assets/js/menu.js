/* Menu do topo: as listas suspensas "Serviços" e "Ferramentas".
 * No computador abrem ao passar o mouse (CSS) e também ao clicar ou apertar Enter no botão (teclado e toque).
 * No celular ficam dentro do menu aberto, como sanfona. Esc ou um clique fora fecham. */
(function () {
  'use strict';
  var itens = document.querySelectorAll('.nav-item');
  if (!itens.length) return;

  function fechar(exceto) {
    itens.forEach(function (it) {
      if (it === exceto) return;
      it.classList.remove('aberto');
      var b = it.querySelector('.nav-trigger');
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  }

  itens.forEach(function (it) {
    var botao = it.querySelector('.nav-trigger');
    if (!botao) return;
    botao.addEventListener('click', function (e) {
      var abrir = !it.classList.contains('aberto');
      fechar(it);
      it.classList.toggle('aberto', abrir);
      botao.setAttribute('aria-expanded', String(abrir));
      e.stopPropagation();
    });
    // Tab para fora da lista fecha
    it.addEventListener('focusout', function (e) {
      if (!e.relatedTarget || !it.contains(e.relatedTarget)) { it.classList.remove('aberto'); botao.setAttribute('aria-expanded', 'false'); }
    });
  });

  document.addEventListener('click', function (e) { if (!e.target.closest('.nav-item')) fechar(); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var aberto = document.querySelector('.nav-item.aberto .nav-trigger');
    fechar();
    if (aberto) aberto.focus();
  });
})();
