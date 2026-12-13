/* Seção "Chamados" do painel administrativo: o que os profissionais do Portal CLINCM relatam (problema de funcionamento ou de estrutura, falta de ferramenta).
   A equipe responde aqui e muda a situação; o profissional recebe um aviso por e-mail e vê a resposta dentro do portal. Fala com /consultorio/api/admin/chamados*
   usando a mesma credencial (HTTP Basic) do painel. Usa os ajudantes de admin.js (window.CMPainel). */
(function () {
  'use strict';
  var P = window.CMPainel;
  var lista = document.getElementById('listaChamados');
  if (!P || !lista) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = P.esc;
  var API = '/consultorio/api/';

  function chamar(metodo, rota, dados) {
    return fetch(API + rota, { method: metodo, headers: { Authorization: P.credencial(), 'Content-Type': 'application/json' }, body: dados ? JSON.stringify(dados) : undefined, credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.message || 'Erro ' + r.status); return d; }); });
  }

  var TIPOS = { funcionamento: 'Funcionamento', estrutura: 'Estrutura', ferramenta: 'Falta de ferramenta', outro: 'Outro assunto' };
  var STATUS = { aberto: ['Aberto', 'etq-info'], em_analise: ['Em análise', 'etq-info'], em_andamento: ['Em andamento', 'etq-aten'], resolvido: ['Resolvido', 'etq-ok'], fechado: ['Encerrado', ''] };
  var PRIORIDADES = { baixa: ['Pode esperar', ''], normal: ['Atrapalha o trabalho', 'etq-aten'], alta: ['Não consegue trabalhar', 'etq-ruim'] };

  var est = { filtro: 'aguardando', busca: '', itens: [], contagem: {}, aberto: null, carregando: false };
  var temporizador = null;

  function carregar(silencioso) {
    if (est.carregando || !P.credencial()) return Promise.resolve();
    est.carregando = true;
    var botao = document.getElementById('btnRecarregarChamados');
    if (!silencioso) { P.girar(botao, true); if (!est.itens.length) P.mostrarCarregando(lista); }
    var consulta = '?filtro=' + encodeURIComponent(est.filtro) + (est.busca ? '&busca=' + encodeURIComponent(est.busca) : '');
    return chamar('GET', 'admin/chamados' + consulta).then(function (r) {
      est.itens = r.itens; est.contagem = r.contagem;
      P.definirContador('chamados', r.contagem.aguardando);
      desenharChips(); desenhar();
    }).catch(function (e) {
      if (!silencioso) P.mostrarErro(lista, e.message, function () { carregar(); });
    }).then(function () { est.carregando = false; P.girar(botao, false); });
  }

  function desenharChips() {
    var c = est.contagem || {};
    document.querySelectorAll('#chipsChamados .chip').forEach(function (b) {
      var n = c[b.dataset.valor];
      var rot = { aguardando: 'Aguardando a CM', abertos: 'Em aberto', encerrados: 'Encerrados', todos: 'Todos' }[b.dataset.valor];
      b.innerHTML = esc(rot) + (n != null ? '<span class="chip-n">' + n + '</span>' : '');
      b.classList.toggle('ativo', b.dataset.valor === est.filtro);
    });
  }

  function desenhar() {
    if (!est.itens.length) {
      var vazio = est.busca ? 'Nenhum chamado combina com a busca.' : est.filtro === 'aguardando' ? 'Nenhum chamado esperando resposta. Tudo em dia.' : 'Nenhum chamado por aqui ainda.';
      P.mostrarVazio(lista, { icone: 'lifebuoy', titulo: est.busca ? 'Nada encontrado' : 'Sem chamados', texto: vazio });
      return;
    }
    lista.innerHTML = est.itens.map(function (c) {
      var st = STATUS[c.status] || [c.status, ''], pr = PRIORIDADES[c.prioridade] || ['', ''];
      return '<article class="item ' + (c.aguardandoCm ? 'novo' : '') + '" data-id="' + c.id + '">' +
        '<span class="item-avatar ' + P.tomDe(c.conta.nome) + '">' + esc(P.inicial(c.conta.nome)) + '</span>' +
        '<button type="button" class="item-corpo" data-acao="abrir">' +
          '<div class="item-titulo"><span class="item-titulo-texto">' + esc(c.titulo) + '</span>' + (c.aguardandoCm ? '<span class="etq etq-novo">Aguarda a CM</span>' : '') + '</div>' +
          '<div class="item-sub">' + esc(c.conta.nome) + (c.usuario.nome ? ' · ' + esc(c.usuario.nome) : '') + '</div>' +
          '<div class="item-meta"><span class="etq ' + st[1] + '">' + esc(st[0]) + '</span><span class="etq">' + esc(TIPOS[c.tipo] || c.tipo) + '</span>' +
          (c.prioridade !== 'baixa' ? '<span class="etq ' + pr[1] + '">' + esc(pr[0]) + '</span>' : '') +
          '<time title="' + esc(P.fmtDataHora(c.atualizadoEm)) + '">' + esc(P.quando(c.atualizadoEm)) + '</time>' +
          (c.respostas ? '<span>' + esc(P.plural(c.respostas, 'mensagem', 'mensagens')) + '</span>' : '') + '</div>' +
        '</button></article>';
    }).join('');
  }

  lista.addEventListener('click', function (e) {
    var b = e.target.closest('[data-acao="abrir"]'); if (!b) return;
    abrirChamado(Number(b.closest('.item').dataset.id));
  });

  /* ---------- conversa ---------- */
  var modal = document.getElementById('modalChamado');

  function campoDet(rotulo, html) { return html ? '<div class="det-item"><dt>' + esc(rotulo) + '</dt><dd>' + html + '</dd></div>' : ''; }

  function desenharConversa(c) {
    var st = STATUS[c.status] || [c.status, ''], pr = PRIORIDADES[c.prioridade] || ['', ''];
    document.getElementById('chTitulo').textContent = c.titulo;
    document.getElementById('chSub').textContent = '#' + c.id + ' · ' + c.conta.nome + ' · aberto em ' + P.fmtDataHora(c.criadoEm);
    var primeira = { autor: 'cliente', autorNome: c.usuario.nome || 'Profissional', texto: c.descricao, criadoEm: c.criadoEm };
    var msgs = [primeira].concat(c.mensagens || []);
    var opcoes = [['', 'Manter' + (c.status === 'aberto' ? ' (passa para "Em análise")' : '')], ['em_analise', 'Em análise'], ['em_andamento', 'Em andamento'], ['resolvido', 'Resolvido'], ['fechado', 'Encerrado']]
      .filter(function (o) { return o[0] !== c.status; });
    document.getElementById('chConteudo').innerHTML =
      '<dl class="det-grade">' +
        campoDet('Situação', '<span class="etq ' + st[1] + '">' + esc(st[0]) + '</span>') +
        campoDet('Tipo', esc(TIPOS[c.tipo] || c.tipo)) +
        campoDet('Quanto atrapalha', '<span class="etq ' + pr[1] + '">' + esc(pr[0]) + '</span>') +
        campoDet('Consultório', esc(c.conta.nome)) +
        campoDet('Quem abriu', esc(c.usuario.nome || '—') + (c.usuario.email ? '<br><a href="mailto:' + esc(c.usuario.email) + '">' + esc(c.usuario.email) + '</a>' : '')) +
        campoDet('Tela', esc(c.tela || '')) +
      '</dl>' +
      (c.navegador ? '<p class="admin-field-hint" style="margin:10px 0 0">Navegador: ' + esc(c.navegador) + '</p>' : '') +
      '<h3 class="det-titulo">Conversa</h3><div class="conv">' + msgs.map(function (m) {
        return '<article class="conv-msg ' + (m.autor === 'cm' ? 'conv-msg-cm' : '') + '"><header><strong>' + esc(m.autor === 'cm' ? 'Equipe CM' : m.autorNome) + '</strong><time>' + esc(P.fmtDataHora(m.criadoEm)) + '</time></header><p>' + esc(m.texto) + '</p></article>';
      }).join('') + '</div>' +
      '<h3 class="det-titulo">Responder</h3>' +
      '<div class="campo"><label for="chResposta">Sua resposta (o profissional vê dentro do portal e recebe um aviso por e-mail)</label><textarea id="chResposta" rows="5" maxlength="5000" placeholder="Escreva a resposta…"></textarea></div>' +
      '<div class="campo"><label for="chStatus">Depois de responder, marcar como</label><select id="chStatus">' + opcoes.map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + '</option>'; }).join('') + '</select></div>';
    document.getElementById('btnEnviarChamado').textContent = 'Enviar resposta';
  }

  function abrirChamado(id) {
    chamar('GET', 'admin/chamados/' + id).then(function (r) {
      est.aberto = r.item; desenharConversa(r.item); P.abrirModal(modal);
    }).catch(function (e) { P.avisar(e.message, 'erro'); });
  }

  document.getElementById('btnFecharChamado').addEventListener('click', function () { P.fecharModal(modal); });
  document.getElementById('btnEnviarChamado').addEventListener('click', function () {
    var c = est.aberto; if (!c) return;
    var texto = document.getElementById('chResposta').value.trim(), status = document.getElementById('chStatus').value;
    if (!texto && !status) { P.avisar('Escreva a resposta ou escolha a nova situação.', 'erro'); return; }
    var botao = this; botao.disabled = true;
    chamar('POST', 'admin/chamados/' + c.id + '/mensagens', { texto: texto, status: status })
      .then(function (r) {
        est.aberto = r.item; desenharConversa(r.item);
        P.avisar(texto ? 'Resposta enviada.' : 'Situação atualizada.');
        carregar(true);
      })
      .catch(function (e) { P.avisar(e.message, 'erro'); })
      .then(function () { botao.disabled = false; });
  });

  /* ---------- filtros e atualização ---------- */
  P.ligarChips('#chipsChamados', function (v) { est.filtro = v; carregar(); });
  var buscaTimer = null;
  document.getElementById('buscaChamados').addEventListener('input', function (e) {
    est.busca = e.target.value.trim(); clearTimeout(buscaTimer); buscaTimer = setTimeout(function () { carregar(true); }, 250);
  });
  document.getElementById('btnRecarregarChamados').addEventListener('click', function () { carregar(); });
  document.addEventListener('cm:aba', function (e) { if (e.detail === 'chamados') carregar(); });
  document.addEventListener('cm:recarregar', function (e) { if (e.detail === 'chamados') carregar(); });
  // ao entrar no painel carrega para acender o selo do menu; depois confere de tempos em tempos, só com a aba visível
  document.addEventListener('cm:logado', function () {
    carregar(true);
    clearInterval(temporizador);
    temporizador = setInterval(function () { if (!document.hidden) carregar(true); }, 180000);
  });
})();
