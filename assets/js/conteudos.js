// Páginas de conteúdos e de venda de infoprodutos: menu no celular, ampliar imagens,
// copiar fórmula/link e barra de compra fixa. Sem dependências.
(function () {
  'use strict';

  // menu do celular (mesmo comportamento da página inicial)
  var header = document.querySelector('.site-header');
  var toggle = document.getElementById('navToggle');
  if (header && toggle) {
    toggle.addEventListener('click', function () {
      var aberto = header.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(aberto));
    });
    var nav = document.getElementById('nav');
    if (nav) nav.addEventListener('click', function (e) { if (e.target.tagName === 'A') header.classList.remove('open'); });
  }

  // ampliar imagem ao clicar
  function fechar() {
    var lb = document.querySelector('.lb');
    if (lb) lb.remove();
  }
  document.addEventListener('click', function (e) {
    var img = e.target.closest && e.target.closest('img[data-zoom]');
    if (img) {
      fechar();
      var lb = document.createElement('div');
      lb.className = 'lb';
      lb.setAttribute('role', 'dialog');
      lb.setAttribute('aria-label', 'Imagem ampliada');
      var g = document.createElement('img');
      g.src = img.currentSrc || img.src;
      g.alt = img.alt || '';
      var x = document.createElement('button');
      x.type = 'button';
      x.setAttribute('aria-label', 'Fechar');
      x.textContent = '×';
      lb.appendChild(g);
      lb.appendChild(x);
      lb.addEventListener('click', fechar);
      document.body.appendChild(lb);
      return;
    }
    var copiar = e.target.closest && e.target.closest('[data-copiar]');
    if (copiar) {
      var code = copiar.closest('.b-formula').querySelector('code');
      copiarTexto(code ? code.textContent : '', copiar, 'Copiado!');
      return;
    }
    var link = e.target.closest && e.target.closest('[data-copiar-link]');
    if (link) copiarTexto(link.getAttribute('data-copiar-link') || location.href, link, 'Link copiado!');
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fechar(); });

  function copiarTexto(texto, botao, aviso) {
    var original = botao.textContent;
    function ok() {
      botao.textContent = aviso;
      setTimeout(function () { botao.textContent = original; }, 1600);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(texto).then(ok, function () { alternativo(); });
    } else {
      alternativo();
    }
    function alternativo() {
      var t = document.createElement('textarea');
      t.value = texto;
      t.setAttribute('readonly', '');
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      try { document.execCommand('copy'); ok(); } catch (err) { /* sem permissão: nada a fazer */ }
      t.remove();
    }
  }

  // compartilhar no Instagram: o Instagram não tem endereço de compartilhamento para o navegador, então o botão abre uma janela
  // com a imagem do artigo (Stories ou feed) para compartilhar pelo celular, baixar ou publicar, e deixa o link copiado
  var gatilhoIg = document.querySelector('[data-instagram]');
  var dlgIg = document.getElementById('igDialog');
  if (gatilhoIg && dlgIg) {
    var previa = dlgIg.querySelector('.ig-previa');
    var imagem = previa.querySelector('img');
    var aviso = dlgIg.querySelector('.ig-aviso');
    var btnCompartilhar = dlgIg.querySelector('[data-ig-compartilhar]');
    var btnBaixar = dlgIg.querySelector('[data-ig-baixar]');
    var btnCopiar = dlgIg.querySelector('[data-ig-copiar]');
    var chips = dlgIg.querySelectorAll('[data-ig-formato]');
    var d = gatilhoIg.dataset;
    var dados = { story: d.igStory, feed: d.igFeed, link: d.igLink || location.href, titulo: d.igTitulo || document.title, arquivo: d.igArquivo || 'cm-post' };
    var nomes = { story: 'stories', feed: 'feed' };
    var legendas = { story: 'Stories', feed: 'feed' };
    var formato = 'story';
    var arquivos = {};   // formato -> promessa do arquivo de imagem (já baixado antes do toque, para o compartilhamento não perder a permissão)
    var podeCompartilharArquivo = false;
    try {
      var teste = new File(['x'], 'a.png', { type: 'image/png' });
      podeCompartilharArquivo = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [teste] }));
    } catch (err) { podeCompartilharArquivo = false; }
    btnCompartilhar.hidden = !podeCompartilharArquivo;

    var mostrarAviso = function (texto) { aviso.textContent = texto || ''; };
    var arquivoDe = function (f) {
      if (!arquivos[f]) {
        arquivos[f] = fetch(dados[f], { credentials: 'same-origin' })
          .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.blob(); })
          .then(function (b) { return new File([b], dados.arquivo + '-' + nomes[f] + '.png', { type: 'image/png' }); })
          .catch(function () { delete arquivos[f]; return null; });
      }
      return arquivos[f];
    };
    var copiarLinkSilencioso = function () {
      // deixa o link do artigo copiado: no Stories ele é colado no adesivo "Link"
      if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(dados.link).then(function () { return true; }, function () { return false; });
      return Promise.resolve(false);
    };
    var escolher = function (f) {
      formato = f;
      Array.prototype.forEach.call(chips, function (c) { c.setAttribute('aria-pressed', c.getAttribute('data-ig-formato') === f ? 'true' : 'false'); });
      previa.setAttribute('data-formato', f);
      previa.classList.add('carregando');
      imagem.alt = 'Imagem do artigo "' + dados.titulo + '" para ' + legendas[f];
      imagem.src = dados[f];
      btnBaixar.href = dados[f];
      btnBaixar.setAttribute('download', dados.arquivo + '-' + nomes[f] + '.png');
      mostrarAviso('');
      if (podeCompartilharArquivo) arquivoDe(f);
    };
    imagem.addEventListener('load', function () { previa.classList.remove('carregando', 'falhou'); });
    imagem.addEventListener('error', function () {
      previa.classList.remove('carregando');
      previa.classList.add('falhou');
      mostrarAviso('Não foi possível gerar a imagem agora. Tente novamente em instantes.');
    });

    var abrir = function () {
      escolher('story');
      document.body.classList.add('ig-aberto');
      if (typeof dlgIg.showModal === 'function') dlgIg.showModal(); else dlgIg.setAttribute('open', '');
    };
    var fecharIg = function () {
      if (typeof dlgIg.close === 'function') { if (dlgIg.open) dlgIg.close(); } else dlgIg.removeAttribute('open');
      document.body.classList.remove('ig-aberto');
    };
    gatilhoIg.addEventListener('click', function (e) { e.preventDefault(); abrir(); });
    dlgIg.addEventListener('close', function () { document.body.classList.remove('ig-aberto'); });
    dlgIg.addEventListener('click', function (e) {
      if (e.target === dlgIg || (e.target.closest && e.target.closest('[data-ig-fechar]'))) fecharIg(); // toque fora da janela ou no ×
    });
    Array.prototype.forEach.call(chips, function (c) {
      c.addEventListener('click', function () { escolher(c.getAttribute('data-ig-formato')); });
    });

    btnCopiar.addEventListener('click', function () { copiarTexto(dados.link, btnCopiar, 'Link copiado!'); });

    btnBaixar.addEventListener('click', function () {
      // o download segue normalmente (atributo download); aqui só deixamos o link copiado e dizemos o que fazer
      copiarLinkSilencioso().then(function (ok) {
        mostrarAviso(ok ? 'Imagem baixada e link do artigo copiado. Publique a imagem no Instagram e cole o link no adesivo "Link" dos Stories.'
                        : 'Imagem baixada. Publique no Instagram e use o botão "Copiar link do artigo" para colar o endereço.');
      });
    });

    btnCompartilhar.addEventListener('click', function () {
      var f = formato;
      var copiou = copiarLinkSilencioso();
      mostrarAviso('Preparando a imagem…');
      arquivoDe(f).then(function (arq) {
        if (!arq) throw new Error('sem imagem');
        var pacote = { files: [arq], title: dados.titulo, text: dados.titulo + '\n' + dados.link };
        if (!navigator.canShare(pacote)) pacote = { files: [arq] };
        return navigator.share(pacote).then(function () { return copiou; });
      }).then(function (ok) {
        mostrarAviso(ok ? 'Link do artigo copiado: no Stories, toque em Adesivos › Link e cole.' : '');
      }, function (err) {
        if (err && err.name === 'AbortError') { mostrarAviso(''); return; } // a pessoa fechou a janela de compartilhar
        mostrarAviso('Não foi possível abrir o compartilhamento. Use "Baixar imagem" e publique pelo Instagram.');
      });
    });
  }

  // barra de compra: aparece quando o botão principal sai da tela
  var barra = document.getElementById('buybar');
  var botao = document.getElementById('vendaBotao');
  if (barra && botao && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (itens) {
      var visivel = itens[0].isIntersecting;
      var abaixo = itens[0].boundingClientRect.top > 0; // ainda não chegou no botão: não mostra
      var mostrar = !visivel && !abaixo;
      barra.hidden = !mostrar;
      document.body.classList.toggle('tem-buybar', mostrar);
    });
    io.observe(botao);
  }
})();
