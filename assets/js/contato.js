/**
 * Formulários de contato do site (página inicial e página do BPO).
 * Qualquer <form data-contato-form data-origem="..."> é enviado para /api/contato (grava no painel e avisa a CM por e-mail).
 * Também guarda, durante a visita, de qual anúncio/campanha a pessoa veio (UTM, gclid, fbclid) e manda junto com o contato.
 */
(function () {
  'use strict';

  var CHAVES = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'];
  var CHAVE_SESSAO = 'cm_campanha';

  /** Origem da visita: vale a do endereço atual; se não houver, a guardada antes na mesma visita (outra página do site). */
  function lerCampanha() {
    var atual = {}, achou = false;
    try {
      var q = new URLSearchParams(window.location.search);
      CHAVES.forEach(function (k) {
        var v = q.get(k);
        if (v) { atual[k] = String(v).slice(0, 120); achou = true; }
      });
    } catch (e) { /* navegador antigo: segue sem campanha */ }
    try {
      if (achou) sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(atual));
      else {
        var guardada = sessionStorage.getItem(CHAVE_SESSAO);
        if (guardada) atual = JSON.parse(guardada) || {};
      }
    } catch (e) { /* armazenamento bloqueado: segue com o que tem */ }
    return atual;
  }

  function valor(form, nome) {
    var el = form.elements[nome];
    return el ? String(el.value || '').trim() : '';
  }

  function iniciar(form) {
    var feedback = form.querySelector('[data-contato-feedback]') || form.querySelector('.form-feedback');
    var botao = form.querySelector('button[type="submit"]');
    var rotuloBotao = botao ? botao.textContent : '';

    function mostrar(texto, tipo) {
      if (!feedback) return;
      feedback.textContent = texto;
      feedback.className = 'form-feedback' + (tipo ? ' ' + tipo : '');
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      mostrar('', '');
      var aceite = form.elements.consentimento;
      var dados = {
        nome: valor(form, 'nome'),
        email: valor(form, 'email'),
        telefone: valor(form, 'telefone'),
        empresa: valor(form, 'empresa'),
        interesse: valor(form, 'interesse') || form.getAttribute('data-interesse-padrao') || '',
        mensagem: valor(form, 'mensagem'),
        website: valor(form, 'website'),                      // campo-armadilha: pessoas não veem, robôs preenchem
        consentimento: !!(aceite && aceite.checked),
        origem: form.getAttribute('data-origem') || 'site',
        pagina: window.location.pathname,
        campanha: lerCampanha()
      };

      if (botao) { botao.disabled = true; botao.textContent = 'Enviando...'; }

      fetch(form.getAttribute('action') || '/api/contato', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(dados)
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (corpo) { return { ok: res.ok, corpo: corpo }; });
      }).then(function (r) {
        if (r.ok) {
          mostrar('Recebemos o seu contato! Em breve a CM fala com você.', 'success');
          form.reset();
          if (typeof window.cmTrack === 'function') window.cmTrack('lead', { origem: dados.origem, interesse: dados.interesse });
        } else {
          // mensagens da API (campo faltando, limite de envios) são em português e seguras para mostrar
          mostrar((r.corpo && r.corpo.message) || 'Não foi possível enviar agora. Tente de novo em instantes ou fale com a gente pelo WhatsApp.', 'error');
        }
      }).catch(function () {
        mostrar('Não foi possível enviar agora. Tente de novo em instantes ou fale com a gente pelo WhatsApp.', 'error');
      }).then(function () {
        if (botao) { botao.disabled = false; botao.textContent = rotuloBotao; }
      });
    });
  }

  lerCampanha(); // registra a origem já na chegada, mesmo que o formulário fique em outra página
  Array.prototype.forEach.call(document.querySelectorAll('form[data-contato-form]'), iniciar);
})();
