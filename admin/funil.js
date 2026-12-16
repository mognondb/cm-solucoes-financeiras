/* Diagnósticos > "Quem não terminou": o funil anônimo do CM Diagnóstico (quantas pessoas começaram, quantas chegaram ao relatório e em que tela
   parou quem desistiu no meio). Os dados vêm de GET /api/diagnostico/funil (só admin) e são gravados pelo próprio diagnóstico a cada tela,
   sem nome, e-mail, telefone nem o valor das respostas. Usa os ajudantes de admin.js (window.CMPainel) e os textos das perguntas (window.CMDiag). */
(function () {
  'use strict';
  var P = window.CMPainel, D = window.CMDiag;
  var bloco = document.getElementById('funilDiagnosticos');
  var respostas = document.getElementById('diagRespostas');
  if (!P || !bloco || !respostas) return;
  var esc = P.esc;
  var est = { visao: 'respostas', dias: 30, dados: null, carregando: false };

  var CAMINHOS = { rapido: 'Rápida', intermediario: 'Intermediária', preciso: 'Completa' };
  var TELAS = {
    empresa: 'Nome da empresa (primeira tela)',
    perfil: 'Resumo do perfil (fim da etapa 1)',
    importar: 'Importar extrato ou planilha',
    importado: 'Conferir os dados importados',
    contato: 'Formulário de contato (viu e não enviou)'
  };
  function nomeEtapa(n) {
    var e = D && D.ETAPAS ? D.ETAPAS.filter(function (x) { return x.id === n; })[0] : null;
    return e ? e.nome : '';
  }
  function rotuloPasso(passo) {
    if (TELAS[passo]) return TELAS[passo];
    if (passo.indexOf('q:') === 0) {
      var id = passo.slice(2), q = D && D.pergunta ? D.pergunta(id) : null;
      return q ? (q.curto || q.titulo || id) : 'Pergunta “' + id + '” (removida do percurso)';
    }
    return passo;
  }
  function rotuloSegmento(id) {
    var s = D && D.SEGMENTOS ? D.SEGMENTOS.filter(function (x) { return x.id === id; })[0] : null;
    return s ? s.rotulo : id;
  }
  function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }
  function num(n) { return Number(n || 0).toLocaleString('pt-BR'); }

  function chamar(dias) {
    return fetch('/api/diagnostico/funil?dias=' + dias, { headers: { Authorization: P.credencial() }, credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.message || 'Erro ' + r.status); return d; }); });
  }

  function carregar() {
    if (est.carregando || !P.credencial()) return;
    est.carregando = true;
    var botao = document.getElementById('btnRecarregarDiagnosticos');
    P.girar(botao, true);
    if (!est.dados) P.mostrarCarregando(bloco, 4);
    chamar(est.dias).then(function (d) { est.dados = d; desenhar(); })
      .catch(function (e) { P.mostrarErro(bloco, e.message, function () { est.dados = null; carregar(); }); })
      .then(function () { est.carregando = false; P.girar(botao, false); });
  }

  function cartao(valor, rotulo, nota, destaque) {
    return '<div class="resumo-cartao fn-card' + (destaque ? ' destaque' : '') + '"><span class="resumo-num">' + esc(valor) + '</span><span class="resumo-rotulo">' + esc(rotulo) + '</span><span class="resumo-nota">' + esc(nota) + '</span></div>';
  }

  function desenhar() {
    var d = est.dados, r = d.resumo;
    var periodo = '<div class="funil-topo"><span class="funil-periodo-rotulo">Período</span><div class="chips" role="group" aria-label="Período" id="chipsPeriodoFunil">'
      + [7, 30, 90].map(function (n) { return '<button type="button" class="chip' + (n === est.dias ? ' ativo' : '') + '" data-valor="' + n + '">' + n + ' dias</button>'; }).join('')
      + '</div></div>';
    if (!r.iniciaram) {
      bloco.innerHTML = periodo;
      var vazio = document.createElement('div'); bloco.appendChild(vazio);
      P.mostrarVazio(vazio, { icone: 'clipboard', titulo: 'Ainda não há registros neste período', texto: 'Cada pessoa que clicar em “Começar” no CM Diagnóstico passa a aparecer aqui, sem nome nem contato. Os registros começam a partir do momento em que esta função entrou no ar.' });
      return;
    }
    var pararam = r.pararam, concl = r.concluiram;
    var finalizados = concl + pararam; // quem ainda está respondendo não entra na taxa
    var html = periodo
      + '<div class="resumo funil-resumo">'
      + cartao(num(r.iniciaram), 'Começaram', 'clicaram em “Começar”')
      + cartao(num(concl), 'Chegaram ao relatório', finalizados ? pct(concl, finalizados) + '% de quem já saiu do percurso' : 'ainda sem conclusões')
      + cartao(num(pararam), 'Não terminaram', finalizados ? pct(pararam, finalizados) + '% de quem já saiu do percurso' : '—', pararam > 0)
      + cartao(num(r.andamento), 'Respondendo agora', 'ativos nos últimos ' + d.paradoMin + ' min')
      + '</div>';

    // onde pararam
    html += '<section class="cartao funil-sec" aria-labelledby="fnPassos"><div class="cartao-topo"><h3 id="fnPassos">Onde as pessoas pararam</h3><span class="cartao-nota">' + esc(P.plural(pararam, 'pessoa', 'pessoas')) + ' · última tela vista</span></div>';
    if (!d.passos.length) html += '<p class="funil-vazio">Ninguém parou no meio do percurso neste período.</p>';
    else {
      var max = d.passos[0].n;
      html += '<ol class="fn-passos">' + d.passos.map(function (p) {
        var contato = p.passo === 'contato', e = nomeEtapa(p.etapa);
        return '<li class="fn-passo' + (contato ? ' fn-contato' : '') + '"><div class="fn-linha"><span class="fn-nome">' + esc(rotuloPasso(p.passo)) + '</span><span class="fn-n">' + num(p.n) + ' <small>' + pct(p.n, pararam) + '%</small></span></div>'
          + '<div class="fn-barra" aria-hidden="true"><i style="width:' + Math.max(3, Math.round((p.n / max) * 100)) + '%"></i></div>'
          + '<div class="fn-meta">' + esc(contato ? 'Responderam tudo e pararam na hora de informar nome e contato' : 'Etapa ' + p.etapa + (e ? ' · ' + e : '')) + '</div></li>';
      }).join('') + '</ol>';
    }
    html += '</section>';

    // por caminho
    html += '<section class="cartao funil-sec" aria-labelledby="fnCaminhos"><div class="cartao-topo"><h3 id="fnCaminhos">Por caminho escolhido</h3></div><div class="fn-tabela" role="table">'
      + '<div class="fn-th" role="row"><span role="columnheader">Caminho</span><span role="columnheader">Começaram</span><span role="columnheader">Concluíram</span><span role="columnheader">Pararam</span></div>'
      + d.caminhos.map(function (c) {
        var fin = c.concluiram + c.pararam;
        return '<div class="fn-tr" role="row"><span role="cell"><strong>' + esc(CAMINHOS[c.chave] || c.chave) + '</strong></span><span role="cell">' + num(c.iniciaram) + '</span><span role="cell">' + num(c.concluiram) + (fin ? ' <small>' + pct(c.concluiram, fin) + '%</small>' : '') + '</span><span role="cell">' + num(c.pararam) + (fin ? ' <small>' + pct(c.pararam, fin) + '%</small>' : '') + '</span></div>';
      }).join('') + '</div>';
    var extra = d.segmentos.map(function (s) { return esc(rotuloSegmento(s.chave)) + ' (' + s.iniciaram + ')'; }).join(' · ');
    var apar = d.aparelhos.map(function (s) { return (s.chave === 'm' ? 'celular' : 'computador') + ' (' + s.iniciaram + ')'; }).join(' · ');
    if (extra) html += '<p class="fn-resto"><strong>Segmentos:</strong> ' + extra + '</p>';
    if (apar) html += '<p class="fn-resto"><strong>Aparelhos:</strong> ' + esc(apar) + '</p>';
    html += '</section>';

    // quem parou, do mais recente ao mais antigo
    html += '<section class="cartao funil-sec" aria-labelledby="fnRecentes"><div class="cartao-topo"><h3 id="fnRecentes">Últimas pessoas que pararam</h3><span class="cartao-nota">empresa só se informada e autorizada</span></div>';
    if (!d.recentes.length) html += '<p class="funil-vazio">Nenhuma ainda.</p>';
    else html += '<ul class="fn-recentes">' + d.recentes.map(function (p) {
      return '<li>' + (p.empresa ? '<div class="fn-r-emp">' + esc(p.empresa) + '</div>' : '') + '<div class="fn-r-topo"><strong>' + esc(P.quando(p.atualizadoEm)) + '</strong><span class="etq">' + esc(CAMINHOS[p.caminho] || p.caminho) + '</span>'
        + (p.segmento ? '<span class="etq">' + esc(rotuloSegmento(p.segmento)) + '</span>' : '') + (p.disp ? '<span class="etq">' + (p.disp === 'm' ? 'Celular' : 'Computador') + '</span>' : '') + '</div>'
        + '<div class="fn-r-corpo">Parou em <strong>' + esc(rotuloPasso(p.passo)) + '</strong>' + (p.total ? ' · respondeu ' + p.respondidas + ' de ' + p.total + ' perguntas' : '') + '</div></li>';
    }).join('') + '</ul>';
    html += '</section>';

    html += '<p class="funil-nota">Como ler: “começou” é quem clicou em “Começar”; “chegou ao relatório” é quem viu o resultado; “não terminou” é quem ficou mais de ' + d.paradoMin
      + ' minutos parado sem ver o relatório (se voltar depois pelo mesmo aparelho, deixa de contar como parada). O nome da empresa aparece só de quem o informou na primeira tela e concordou em ter o nome e o andamento guardados; '
      + 'quem não informou fica anônimo. E-mail e WhatsApp só existem de quem concluiu o diagnóstico. Nada é registrado do que foi respondido.</p>';
    bloco.innerHTML = html;
  }

  bloco.addEventListener('click', function (e) {
    var chip = e.target.closest('#chipsPeriodoFunil .chip'); if (!chip) return;
    var n = Number(chip.dataset.valor); if (n === est.dias) return;
    est.dias = n; est.dados = null; carregar();
  });

  function mostrar(visao) {
    est.visao = visao;
    respostas.hidden = visao !== 'respostas';
    bloco.hidden = visao !== 'funil';
    if (visao === 'funil') carregar();
  }
  var chipsVisao = document.getElementById('visaoDiagnosticos');
  if (chipsVisao) P.ligarChips('#visaoDiagnosticos', mostrar);
  document.getElementById('btnRecarregarDiagnosticos').addEventListener('click', function () { if (est.visao === 'funil') carregar(); });
  document.addEventListener('cm:aba', function (e) { if (e.detail === 'diagnosticos' && est.visao === 'funil') carregar(); });
  document.addEventListener('cm:recarregar', function (e) { if (e.detail === 'diagnosticos' && est.visao === 'funil') carregar(); }); // botão de atualizar do topo (celular)
})();
