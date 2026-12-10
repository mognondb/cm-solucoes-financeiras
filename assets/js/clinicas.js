/**
 * Raio-X financeiro para clínicas: tela (etapas, resultado, gráfico e simulador).
 * Os cálculos ficam em clinicas-calculo.js. Nada do que a pessoa digita sai do navegador: não há chamada de rede com esses números
 * (só vão para a CM se a pessoa usar o formulário de contato e marcar a opção de enviar o resultado junto).
 */
(function () {
  'use strict';
  var C = window.CmClinicaCalc;
  var form = document.getElementById('clin-form');
  if (!C || !form) return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var res = document.getElementById('clin-resultado'), passosEl = document.getElementById('clin-passos');
  var selEsp = document.getElementById('clin-esp'), btnAv = document.getElementById('clin-avancar'), btnVolta = document.getElementById('clin-voltar');
  var etapa = 1, iniciou = false, ultimo = null;
  var OPCIONAIS_ZERO = ['profissionais', 'pctConv', 'tktConv', 'faltas', 'glosa', 'prazoConv', 'repasse', 'insumos', 'impostos', 'cartao', 'prolabore'];

  function campo(id) { return $('[data-campo="' + id + '"]', form); }
  function entrada(id) { return document.getElementById('c-' + id); }
  function track(nome, p) { try { if (typeof window.cmTrack === 'function') window.cmTrack(nome, p || {}); } catch (e) { /* medição nunca atrapalha */ } }

  // ------------------------------------------------------------------------------------------------ leitura e validação
  /** Lê os campos. Opcional em branco vale 0; um campo de convênio não conta se a clínica não atende convênio. */
  function ler() {
    var inp = {};
    Object.keys(C.LIMITES).forEach(function (k) {
      var el = entrada(k), txt = el ? el.value.trim() : '';
      inp[k] = txt === '' ? (OPCIONAIS_ZERO.indexOf(k) >= 0 ? 0 : NaN) : C.lerNumero(txt);
    });
    if (inp.pctConv === 0) { inp.tktConv = 0; inp.glosa = 0; inp.prazoConv = 0; }
    if (inp.pctConv === 100 && isNaN(inp.tktPart)) inp.tktPart = 0;
    if (inp.pctConv === 0 && isNaN(inp.tktConv)) inp.tktConv = 0;
    return inp;
  }
  function mostrarErro(id, msg) {
    var c = campo(id); if (!c) return;
    var s = $('.clin-erro', c); if (s) s.textContent = msg || '';
    c.classList.toggle('com-erro', !!msg);
    var i = entrada(id); if (i) i.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
  function limparErros() { $$('.clin-campo[data-campo]', form).forEach(function (c) { mostrarErro(c.getAttribute('data-campo'), ''); }); }
  /** Valida os campos da etapa informada; devolve true se está tudo certo (e mostra os erros, focando o primeiro). */
  function validarEtapa(n) {
    var inp = ler(), erros = C.validar(inp), primeiro = null, ok = true;
    $$('fieldset[data-etapa="' + n + '"] .clin-campo[data-campo]', form).forEach(function (c) {
      var id = c.getAttribute('data-campo'), msg = erros[id];
      if (msg === 'Informe um número.') msg = 'Informe este número.';
      if (id === 'repasse' && !msg) { /* soma dos custos variáveis é checada na etapa 3 */ }
      mostrarErro(id, msg || '');
      if (msg) { ok = false; if (!primeiro) primeiro = id; }
    });
    if (n === 3 && erros.repasse && !$('fieldset[data-etapa="3"] .com-erro', form)) { mostrarErro('repasse', erros.repasse); ok = false; primeiro = 'repasse'; }
    if (primeiro) { var el = entrada(primeiro); if (el) el.focus(); }
    return ok;
  }

  // ------------------------------------------------------------------------------------------------ etapas
  function ir(n, rolar) {
    etapa = n;
    $$('fieldset.clin-etapa', form).forEach(function (f) { f.hidden = Number(f.getAttribute('data-etapa')) !== n; });
    $$('li', passosEl).forEach(function (li) {
      var p = Number(li.getAttribute('data-passo'));
      li.classList.toggle('ativo', p === n); li.classList.toggle('feito', p < n);
      if (p === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    btnVolta.hidden = n === 1;
    btnAv.textContent = n === 3 ? 'Ver o meu raio-X' : 'Continuar';
    form.hidden = false; res.hidden = true;
    if (rolar) { var topo = document.getElementById('clin-ferramenta'); if (topo) topo.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validarEtapa(etapa)) return;
    if (etapa < 3) { ir(etapa + 1, true); return; }
    var inp = ler(), erros = C.validar(inp);
    if (Object.keys(erros).length) { limparErros(); Object.keys(erros).forEach(function (k) { mostrarErro(k, erros[k]); }); return; }
    ultimo = { inp: inp, r: C.calcular(inp), esp: selEsp.value };
    renderizar();
    track('raiox_clinica_concluido', { segmento: selEsp.value });
  });
  btnVolta.addEventListener('click', function () { ir(Math.max(1, etapa - 1), true); });
  form.addEventListener('input', function () { if (!iniciou) { iniciou = true; track('raiox_clinica_iniciado'); } atualizarConvenio(); });
  form.addEventListener('focusout', function (e) {            // formata moeda ao sair do campo
    var el = e.target, c = el.closest && el.closest('.clin-campo[data-campo]');
    if (!c || c.getAttribute('data-tipo') !== 'moeda') return;
    var n = C.lerNumero(el.value); if (!isNaN(n)) el.value = C.num(n, n % 1 ? 2 : 0);
  });

  /** Sem convênio, os campos de convênio ficam esmaecidos (e não entram na conta). */
  function atualizarConvenio() {
    var p = C.lerNumero(entrada('pctConv').value), sem = !(p > 0);
    ['tktConv', 'glosa', 'prazoConv'].forEach(function (id) { var c = campo(id); if (c) c.classList.toggle('desligado', sem); });
    var c = campo('tktPart'); if (c) c.classList.toggle('desligado', p === 100);
  }

  // ------------------------------------------------------------------------------------------------ sugestões e exemplo
  function sugestoes() {
    var e = C.ESPECIALIDADES[selEsp.value] || C.ESPECIALIDADES.outra, ph = { duracao: e.duracao, tktPart: e.tktPart, tktConv: e.tktConv, pctConv: e.pctConv, repasse: e.repasse, insumos: e.insumos, impostos: e.impostos, cartao: e.cartao };
    Object.keys(ph).forEach(function (k) { var i = entrada(k); if (i) i.placeholder = 'ex.: ' + C.num(ph[k], ph[k] % 1 ? 1 : 0); });
  }
  selEsp.addEventListener('change', sugestoes);
  document.getElementById('clin-exemplo').addEventListener('click', function () {
    var ex = C.exemplo(selEsp.value);
    Object.keys(ex).forEach(function (k) { var i = entrada(k); if (i) i.value = C.num(ex[k], ex[k] % 1 ? 1 : 0); });
    limparErros(); atualizarConvenio(); ir(1, true);
    if (!iniciou) { iniciou = true; track('raiox_clinica_iniciado'); }
  });

  // ------------------------------------------------------------------------------------------------ resultado
  var brl = C.brl, pct = C.pct, num = C.num;
  function cartao(rot, valor, sub, extra) { return '<div class="clin-kpi' + (extra ? ' ' + extra : '') + '"><span class="clin-kpi-r">' + rot + '</span><strong>' + valor + '</strong><small>' + sub + '</small></div>'; }
  function eixo(v) { return v >= 1e6 ? (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi' : v >= 1e3 ? Math.round(v / 1e3) + ' mil' : String(Math.round(v)); }

  function grafico(inp, r) {
    var g = C.pontosGrafico(inp, r); if (!g) return '';
    var W = 620, H = 300, ml = 64, mr = 20, mt = 20, mb = 46;
    var x = function (v) { return (ml + v / g.xmax * (W - ml - mr)).toFixed(1); }, y = function (v) { return (H - mb - v / g.ymax * (H - mt - mb)).toFixed(1); };
    var linha = function (campo) { return g.pts.map(function (p, i) { return (i ? 'L' : 'M') + x(p.x) + ' ' + y(p[campo]); }).join(' '); };
    var s = '<svg class="clin-grafico" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Gráfico: a receita líquida cruza o custo total no ponto de equilíbrio de ' + brl(r.pe) + ' por mês; hoje a receita líquida é ' + brl(r.rl) + '.">';
    for (var i = 0; i <= 4; i++) {
      var vy = g.ymax * i / 4, vx = g.xmax * i / 4;
      s += '<line x1="' + ml + '" x2="' + (W - mr) + '" y1="' + y(vy) + '" y2="' + y(vy) + '" class="g-grade"/><text x="' + (ml - 8) + '" y="' + (Number(y(vy)) + 4) + '" class="g-eixo" text-anchor="end">' + eixo(vy) + '</text>';
      s += '<text x="' + x(vx) + '" y="' + (H - mb + 18) + '" class="g-eixo" text-anchor="middle">' + eixo(vx) + '</text>';
    }
    s += '<path d="' + linha('receita') + '" class="g-receita"/><path d="' + linha('custo') + '" class="g-custo"/>';
    var px = x(r.pe), py = y(r.pe), hx = x(r.rl);
    s += '<line x1="' + px + '" x2="' + px + '" y1="' + py + '" y2="' + (H - mb) + '" class="g-pe-linha"/><circle cx="' + px + '" cy="' + py + '" r="6" class="g-pe"/>';
    s += '<line x1="' + hx + '" x2="' + hx + '" y1="' + (mt) + '" y2="' + (H - mb) + '" class="g-hoje-linha"/>';
    var lado = Number(hx) > Number(px);
    s += '<text x="' + (Number(px) + (lado ? -10 : 10)) + '" y="' + (Number(py) - 14) + '" class="g-rot" text-anchor="' + (lado ? 'end' : 'start') + '">Ponto de equilíbrio</text>';
    s += '<text x="' + (Number(hx) + (lado ? 8 : -8)) + '" y="' + (mt + 12) + '" class="g-rot g-rot-hoje" text-anchor="' + (lado ? 'start' : 'end') + '">Hoje</text>';
    s += '<text x="' + (ml + (W - ml - mr) / 2) + '" y="' + (H - 6) + '" class="g-eixo" text-anchor="middle">Receita líquida por mês (R$)</text></svg>';
    s += '<div class="clin-legenda"><span class="l-receita">Receita líquida</span><span class="l-custo">Custo total (despesas fixas + custos que variam)</span><span class="l-pe">Ponto de equilíbrio</span></div>';
    return s;
  }

  function slider(id, rot, min, max, passo, sufixo) {
    return '<div class="clin-sim-c"><label for="s-' + id + '">' + rot + '<output id="o-' + id + '">0' + sufixo + '</output></label><input type="range" id="s-' + id + '" min="' + min + '" max="' + max + '" step="' + passo + '" value="0" data-sufixo="' + sufixo + '"></div>';
  }

  function renderizar() {
    var inp = ultimo.inp, r = ultimo.r, e = C.ESPECIALIDADES[ultimo.esp] || C.ESPECIALIDADES.outra;
    var status = Math.abs(r.resultado) < 0.005 * Math.max(1, r.rl) ? 'zero' : (r.resultado > 0 ? 'lucro' : 'prejuizo');
    var titulo = status === 'prejuizo' ? 'Prejuízo estimado de ' + brl(-r.resultado) + ' por mês' : status === 'lucro' ? 'Resultado estimado de ' + brl(r.resultado) + ' por mês' : 'Resultado no zero a zero';
    var frase = 'Com ' + num(inp.atend) + ' atendimentos por mês, a clínica precisa de ' + brl(r.pe) + ' de receita líquida para empatar: ' + num(r.peAtend) + ' atendimentos por mês, cerca de ' + num(r.peAtendDia, 1) + ' por dia de atendimento. Esse cálculo já considera a retirada dos sócios.';
    var h = '';
    h += '<div class="clin-print-cab">Raio-X financeiro da clínica · ' + e.rotulo + ' · estimativa com números aproximados, gerada em ' + new Date().toLocaleDateString('pt-BR') + ' · CM Soluções Financeiras</div>';
    h += '<div class="clin-res-cab clin-' + status + '"><p class="clin-res-eyebrow">Resultado do raio-X · ' + e.rotulo + '</p><h3>' + titulo + '</h3><p>' + frase + '</p></div>';

    h += '<h3 class="clin-h">Equilíbrio do mês</h3><div class="clin-kpis">';
    h += cartao('Receita líquida', brl(r.rl), 'Faturado ' + brl(r.faturado) + (r.glosaR > 0 ? ', menos ' + brl(r.glosaR) + ' de glosa' : ''));
    h += cartao('Ponto de equilíbrio', brl(r.pe), num(r.peAtend) + ' atendimentos por mês · ' + num(r.peAtendDia, 1) + ' por dia');
    h += cartao('Margem de segurança', isFinite(r.margSeg) ? pct(r.margSeg) : '—', r.margSeg >= 0 ? 'A receita pode cair isso antes do prejuízo' : 'A receita está abaixo do ponto de equilíbrio', r.margSeg < 0 ? 'neg' : '');
    h += cartao('Margem de contribuição', pct(r.m), 'De cada R$ 100 recebidos, R$ ' + num(r.m * 100) + ' pagam as despesas fixas e o lucro');
    h += '</div>';

    h += '<h3 class="clin-h">Agenda e perdas</h3><div class="clin-kpis">';
    h += cartao('Ocupação da agenda', isFinite(r.ocup) ? pct(r.ocup) : '—', num(inp.atend) + ' de ' + num(r.slots) + ' horários possíveis por mês');
    h += cartao('Custo de uma hora de sala', brl(r.horaConsultorio), 'Só de despesas fixas e retirada, por hora de sala disponível');
    h += cartao('Perda com faltas', brl(r.faltasRec), num(r.faltasN) + ' pacientes por mês · ' + brl(r.faltasRes) + ' de resultado', r.faltasRec > 0 ? 'neg' : '');
    h += cartao('Convênio "a caminho"', inp.pctConv > 0 ? brl(r.convPreso) : '—', inp.pctConv > 0 ? 'Dinheiro de convênio ainda por receber, em média, com ' + num(inp.prazoConv) + ' dias de prazo' : 'A clínica não atende convênio');
    h += cartao('Resultado por atendimento', brl(r.resultadoAtend, 2), 'Receita líquida média ' + brl(r.rlMed, 2) + ' · custo ' + brl(r.custoAtend, 2), r.resultadoAtend < 0 ? 'neg' : '');
    if (isFinite(r.recProf)) h += cartao('Receita por profissional', brl(r.recProf), num(r.atendProf) + ' atendimentos por profissional por mês');
    h += '</div>';

    var al = C.alavancas(inp);
    h += '<h3 class="clin-h">Onde está o dinheiro</h3><p class="clin-h-sub">Ganho mensal estimado no resultado se cada medida for aplicada sozinha. Ordenadas da maior para a menor oportunidade.</p><ol class="clin-alav">';
    var maxg = Math.max.apply(null, al.map(function (a) { return Math.max(0, a.ganho); }).concat([1]));
    al.forEach(function (a) {
      h += '<li><div class="clin-alav-t"><strong>' + a.titulo + '</strong><span>+' + brl(a.ganho) + ' por mês <em>(' + brl(a.ganho * 12) + ' por ano)</em></span></div>' +
           '<div class="clin-barra"><i style="width:' + Math.max(2, Math.round(Math.max(0, a.ganho) / maxg * 100)) + '%"></i></div><p>' + a.como + '</p></li>';
    });
    h += '</ol>';

    var vai = C.paraOndeVai(inp, r), maxv = Math.max.apply(null, vai.map(function (l) { return Math.abs(l.por100); }).concat([1]));
    h += '<h3 class="clin-h">Para onde vai cada R$ 100 faturados</h3><ul class="clin-vai">';
    vai.forEach(function (l) {
      h += '<li class="' + (l.id === 'sobra' ? (l.v >= 0 ? 'sobra' : 'falta') : '') + '"><span>' + l.rotulo + '</span><div class="clin-barra"><i style="width:' + Math.max(2, Math.round(Math.abs(l.por100) / maxv * 100)) + '%"></i></div><b>' + (l.v < 0 ? '−' : '') + 'R$ ' + num(Math.abs(l.por100), 1) + '</b></li>';
    });
    h += '</ul>';

    var gr = grafico(inp, r);
    if (gr) h += '<h3 class="clin-h">O ponto de equilíbrio no gráfico</h3><p class="clin-h-sub">Abaixo do ponto em que as duas linhas se cruzam, o custo é maior que a receita. Acima, cada real a mais vira resultado.</p>' + gr;

    var ach = C.achados(inp, r);
    if (ach.length) {
      h += '<h3 class="clin-h">O que merece atenção</h3><ul class="clin-achados">';
      ach.forEach(function (a) { h += '<li class="n-' + a.nivel + '"><strong>' + a.titulo + '</strong><p>' + a.texto + '</p></li>'; });
      h += '</ul>';
    }

    h += '<div class="clin-sim"><h3 class="clin-h">Simule mudanças</h3><p class="clin-h-sub">Mexa nos controles e veja o efeito combinado no resultado e no ponto de equilíbrio.</p><div class="clin-sim-g">' +
      slider('faltas', 'Recuperar faltas', 0, 100, 5, '%') + slider('glosa', 'Reduzir a glosa', 0, 100, 5, '%') + slider('ocup', 'Ocupar mais a agenda', 0, 20, 1, ' p.p.') +
      slider('preco', 'Reajustar o particular', 0, 20, 1, '%') + slider('fixas', 'Reduzir despesas fixas', 0, 30, 1, '%') +
      '</div><div class="clin-sim-r" id="clin-sim-r" aria-live="polite"></div></div>';

    h += '<h3 class="clin-h">Primeiros passos para esta semana</h3><ol class="clin-passos-lista">';
    al.slice(0, 3).forEach(function (a) { h += '<li><strong>' + a.titulo + '.</strong> ' + a.como + '</li>'; });
    h += '<li><strong>Refazer o raio-X com números reais.</strong> Troque as estimativas por valores do último fechamento (agenda, extrato e faturamento de convênios) e compare.</li></ol>';

    h += '<div class="clin-cta"><div><h3>Quer ver isso com os números reais da clínica?</h3><p>A CM transforma o extrato, a agenda e o faturamento de convênios em um relatório mensal que mostra tudo isso sem esforço. Converse com a gente: se quiser, o resultado deste raio-X vai junto.</p></div>' +
      '<div class="clin-cta-b"><a class="btn btn-primary" href="#contato">Falar com a CM</a><a class="btn btn-outline" href="/diagnostico/">Fazer o CM Diagnóstico</a></div></div>';
    h += '<div class="clin-acoes"><button type="button" class="btn btn-ghost" data-acao="editar">Editar os números</button><button type="button" class="btn btn-ghost" data-acao="copiar">Copiar resumo</button><button type="button" class="btn btn-ghost" data-acao="pdf">Salvar em PDF</button></div>';
    h += '<p class="clin-aviso-final">Estimativa feita com os números aproximados informados e premissas simples. Não substitui a análise de um profissional de contabilidade ou finanças. Os limites usados nos alertas são referências gerais e variam por especialidade, região e porte.</p>';

    res.innerHTML = h; res.hidden = false; form.hidden = true;
    $$('li', passosEl).forEach(function (li) { var p = Number(li.getAttribute('data-passo')); li.classList.toggle('ativo', p === 4); li.classList.toggle('feito', p < 4); });
    $$('input[type="range"]', res).forEach(function (s) { s.addEventListener('input', simular); });
    $$('[data-acao]', res).forEach(function (b) { b.addEventListener('click', acao); });
    simular();
    var wrap = document.getElementById('cl-enviar-wrap'); if (wrap) wrap.hidden = false;
    document.getElementById('clin-ferramenta').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function simular() {
    if (!ultimo) return;
    var inp = ultimo.inp, r = ultimo.r, v = function (id) { return Number(document.getElementById('s-' + id).value); };
    $$('input[type="range"]', res).forEach(function (s) { var o = document.getElementById('o-' + s.id.slice(2)); if (o) o.textContent = ' ' + s.value + s.getAttribute('data-sufixo'); });
    var n = C.cenario(inp, { faltas: v('faltas') / 100, glosa: v('glosa') / 100, ocup: v('ocup') / 100, preco: v('preco') / 100, fixas: v('fixas') / 100 });
    var d = n.resultado - r.resultado, alvo = document.getElementById('clin-sim-r');
    alvo.innerHTML =
      '<div class="clin-kpi"><span class="clin-kpi-r">Resultado por mês</span><strong>' + brl(n.resultado) + '</strong><small>Hoje: ' + brl(r.resultado) + '</small></div>' +
      '<div class="clin-kpi' + (d > 0 ? ' pos' : '') + '"><span class="clin-kpi-r">Diferença</span><strong>' + (d >= 0 ? '+' : '−') + brl(Math.abs(d)) + '</strong><small>' + (d >= 0 ? '+' : '−') + brl(Math.abs(d) * 12) + ' por ano</small></div>' +
      '<div class="clin-kpi"><span class="clin-kpi-r">Ponto de equilíbrio</span><strong>' + brl(n.pe) + '</strong><small>Hoje: ' + brl(r.pe) + ' · ' + num(n.peAtendDia, 1) + ' atendimentos por dia</small></div>' +
      '<div class="clin-kpi"><span class="clin-kpi-r">Margem de segurança</span><strong>' + (isFinite(n.margSeg) ? pct(n.margSeg) : '—') + '</strong><small>Hoje: ' + (isFinite(r.margSeg) ? pct(r.margSeg) : '—') + '</small></div>';
  }

  function copiar(texto, botao) {
    var ok = function () { if (botao) { var t = botao.textContent; botao.textContent = 'Resumo copiado!'; setTimeout(function () { botao.textContent = t; }, 1800); } };
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(texto).then(ok, function () { fallback(); }); return; }
    function fallback() { var t = document.createElement('textarea'); t.value = texto; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); ok(); } catch (e) { /* sem cópia */ } t.remove(); }
    fallback();
  }
  function acao(ev) {
    var a = ev.currentTarget.getAttribute('data-acao');
    if (a === 'editar') { ir(1, true); }
    else if (a === 'copiar') { copiar(C.resumoTexto(ultimo.inp, ultimo.r, ultimo.esp), ev.currentTarget); }
    else if (a === 'pdf') { track('raiox_clinica_pdf', { segmento: ultimo.esp }); window.print(); }
  }

  // ------------------------------------------------------------------------------------------------ envio do resultado junto do contato (só se a pessoa marcar)
  var formContato = document.getElementById('formClinicas');
  if (formContato) {
    formContato.addEventListener('submit', function () {
      var marca = document.getElementById('cl-enviar'), ta = formContato.elements.mensagem;
      if (!ta) return;
      var base = ta.value.split('\n\n--- Raio-X')[0].slice(0, 700);
      ta.value = (marca && marca.checked && ultimo) ? (base + '\n\n' + C.resumoTexto(ultimo.inp, ultimo.r, ultimo.esp)).trim() : base;
    });
  }

  sugestoes(); atualizarConvenio(); ir(1, false);
})();
