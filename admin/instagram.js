/* Aba "Instagram" do painel administrativo: as capas das últimas publicações que aparecem na página inicial do site.
   Cada item é uma imagem (guardada no próprio site) + o link da publicação no Instagram. O site não carrega nada do Instagram.
   Fala com /api/admin/instagram e /api/admin/upload usando a mesma credencial (HTTP Basic) do painel. Usa os ajudantes de admin.js (window.CMPainel). */
(function () {
  'use strict';
  var P = window.CMPainel;
  var lista = document.getElementById('listaInstagram');
  if (!P || !lista) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = P.esc;
  var NA_HOME = 4;               // a página inicial mostra as 4 mais recentes
  var LARGURA_MAX = 720;         // a capa é reduzida aqui antes de subir (4:5 → 720 x 900)

  var est = { itens: [], perfil: '', maximo: 24, editId: null, imagemAtual: '', arquivo: null, enviando: false };
  var modal = document.getElementById('modalInstagram');
  var form = document.getElementById('formInstagram');
  var previa = document.getElementById('igPrevia');

  function chamar(metodo, rota, dados) {
    return fetch(rota, { method: metodo, headers: dados ? { Authorization: P.credencial(), 'Content-Type': 'application/json' } : { Authorization: P.credencial() }, body: dados ? JSON.stringify(dados) : undefined, cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.message || 'Erro ' + r.status); return d; }); });
  }

  function carregar() {
    if (!P.credencial()) return Promise.resolve();
    var botao = document.getElementById('btnRecarregarInstagram');
    P.girar(botao, true); if (!est.itens.length) P.mostrarCarregando(lista, 2);
    return chamar('GET', '/api/admin/instagram').then(function (r) {
      est.itens = r.itens || []; est.perfil = r.perfil || ''; est.maximo = r.maximo || 24; desenhar();
    }).catch(function (e) { P.mostrarErro(lista, e.message, carregar); }).then(function () { P.girar(botao, false); });
  }

  function dataCurta(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }

  function desenhar() {
    if (!est.itens.length) {
      P.mostrarVazio(lista, { icone: 'instagram', titulo: 'Nenhuma publicação cadastrada', texto: 'Sem capas, a seção Instagram não aparece na página inicial do site.', acao: '<button type="button" class="btn btn-primary btn-sm" data-acao-vazio="novo">Adicionar a primeira</button>' });
      $('[data-acao-vazio="novo"]', lista).addEventListener('click', function () { abrir(null); });
      return;
    }
    lista.innerHTML = est.itens.map(function (it, i) {
      var naHome = i < NA_HOME;
      return '<article class="item" data-id="' + esc(it.id) + '">' +
        '<span class="item-avatar ig-thumb"><img src="' + esc(it.imagem) + '" alt="" loading="lazy"></span>' +
        '<button type="button" class="item-corpo" data-acao="editar">' +
          '<div class="item-titulo"><span class="item-titulo-texto">' + esc(it.alt || 'Publicação sem descrição') + '</span></div>' +
          '<div class="item-sub">' + (it.link ? esc(it.link) : 'Sem link próprio: abre o perfil @cm.financeiro') + '</div>' +
          '<div class="item-meta"><span class="etq ' + (naHome ? 'etq-ok' : '') + '">' + (naHome ? 'Na página inicial' : 'Fora da página inicial') + '</span>' + (dataCurta(it.criadoEm) ? '<span>Cadastrada em ' + dataCurta(it.criadoEm) + '</span>' : '') + '</div>' +
        '</button>' +
        '<div class="item-acoes">' +
          '<button type="button" class="ib" data-acao="editar" aria-label="Editar" title="Editar">' + P.ico('edit') + '</button>' +
          '<button type="button" class="ib" data-acao="remover" aria-label="Remover" title="Remover">' + P.ico('trash') + '</button>' +
        '</div></article>';
    }).join('');
  }

  lista.addEventListener('click', function (e) {
    var alvo = e.target.closest('[data-acao]'); if (!alvo || !lista.contains(alvo)) return;
    var item = alvo.closest('.item'); if (!item) return;
    e.preventDefault();
    if (alvo.dataset.acao === 'editar') abrir(item.dataset.id);
    if (alvo.dataset.acao === 'remover') remover(item.dataset.id);
  });

  /* ---------- imagem: reduzida no navegador antes de subir ---------- */
  function reduzir(arquivo) {
    return new Promise(function (ok, erro) {
      var url = URL.createObjectURL(arquivo), img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h) return erro(new Error('Não foi possível ler essa imagem.'));
        var k = Math.min(1, LARGURA_MAX / w), cw = Math.round(w * k), ch = Math.round(h * k);
        var c = document.createElement('canvas'); c.width = cw; c.height = ch;
        var g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, cw, ch); g.drawImage(img, 0, 0, cw, ch);
        c.toBlob(function (b) { b ? ok(b) : erro(new Error('Não foi possível preparar a imagem.')); }, 'image/jpeg', 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(url); erro(new Error('Não foi possível ler essa imagem. Use jpg, png ou webp.')); };
      img.src = url;
    });
  }

  function mostrarPrevia(src) {
    previa.innerHTML = src ? '<img src="' + esc(src) + '" alt="">' : '<span>Sem imagem</span>';
  }

  $('#igArquivo').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    est.arquivo = null; if (!f) { mostrarPrevia(est.imagemAtual); return; }
    reduzir(f).then(function (blob) {
      est.arquivo = blob; mostrarPrevia(URL.createObjectURL(blob));
    }).catch(function (err) { e.target.value = ''; mostrarPrevia(est.imagemAtual); P.avisar(err.message, 'erro'); });
  });

  /* ---------- formulário ---------- */
  function abrir(id) {
    var it = id ? est.itens.find(function (x) { return x.id === id; }) : null;
    est.editId = it ? it.id : null; est.imagemAtual = it ? it.imagem : ''; est.arquivo = null;
    $('#modalInstagramTitulo').textContent = it ? 'Editar publicação' : 'Nova publicação';
    $('#igArquivo').value = ''; $('#igLink').value = it ? it.link : ''; $('#igAlt').value = it ? it.alt : '';
    mostrarPrevia(est.imagemAtual);
    P.abrirModal(modal);
  }
  document.getElementById('btnNovoInstagram').addEventListener('click', function () {
    if (est.itens.length >= est.maximo) { P.avisar('Já são ' + est.maximo + ' publicações. Remova alguma antiga para adicionar outra.', 'erro'); return; }
    abrir(null);
  });
  document.getElementById('btnRecarregarInstagram').addEventListener('click', function () { carregar(); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (est.enviando) return;
    if (!est.arquivo && !est.imagemAtual) { P.avisar('Escolha a imagem da capa.', 'erro'); return; }
    var link = $('#igLink').value.trim();
    if (link && !/^https:\/\/(www\.)?instagram\.com\//i.test(link)) { P.avisar('O link precisa ser do Instagram (começa com https://www.instagram.com/).', 'erro'); return; }
    est.enviando = true;
    var botao = $('#btnSalvarInstagram'); botao.disabled = true; botao.textContent = 'Salvando...';
    var subida = est.arquivo
      ? (function () {
          var fd = new FormData(); fd.append('arquivo', new File([est.arquivo], 'capa-instagram.jpg', { type: 'image/jpeg' }));
          return fetch('/api/admin/upload', { method: 'POST', headers: { Authorization: P.credencial() }, body: fd, cache: 'no-store' })
            .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.message || 'Não foi possível enviar a imagem.'); return d.url; }); });
        })()
      : Promise.resolve(est.imagemAtual);
    subida.then(function (url) {
      return chamar('PUT', '/api/admin/instagram', { id: est.editId || undefined, imagem: url, link: link, alt: $('#igAlt').value.trim() });
    }).then(function () {
      P.fecharModal(modal); P.avisar(est.editId ? 'Publicação atualizada.' : 'Publicação adicionada. Ela já aparece na página inicial.'); return carregar();
    }).catch(function (err) { P.avisar(err.message, 'erro'); })
      .then(function () { est.enviando = false; botao.disabled = false; botao.textContent = 'Salvar publicação'; });
  });

  function remover(id) {
    var it = est.itens.find(function (x) { return x.id === id; }); if (!it) return;
    P.confirmar({ titulo: 'Remover esta publicação?', texto: 'A capa sai do site. A publicação no Instagram continua onde está.', ok: 'Remover', perigo: true }).then(function (ok) {
      if (!ok) return;
      return chamar('DELETE', '/api/admin/instagram?id=' + encodeURIComponent(id)).then(function () { P.avisar('Publicação removida.'); return carregar(); })
        .catch(function (err) { P.avisar(err.message, 'erro'); });
    });
  }

  document.addEventListener('cm:aba', function (e) { if (e.detail === 'instagram') carregar(); });
  document.addEventListener('cm:recarregar', function (e) { if (e.detail === 'instagram') carregar(); });
})();
