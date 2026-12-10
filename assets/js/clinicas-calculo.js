/**
 * Raio-X financeiro para clínicas: cálculos (funções puras, sem tela e sem rede).
 * Tudo acontece no navegador de quem usa: nenhum número informado é enviado ou guardado.
 *
 * Entradas (inp), todas numéricas; percentuais de 0 a 100:
 *   salas, profissionais (opcional), dias (dias de atendimento por mês), horas (horas de atendimento por dia), duracao (minutos por atendimento),
 *   atend (atendimentos REALIZADOS por mês), pctConv (% de atendimentos por convênio), tktPart, tktConv (valor médio por atendimento),
 *   faltas (% de agendamentos que não comparecem), glosa (% do faturado em convênio que não é pago), prazoConv (dias para receber do convênio),
 *   repasse, insumos, impostos, cartao (custos que variam com a receita, em % da receita líquida),
 *   fixas (R$ por mês) e prolabore (retirada dos sócios, R$ por mês).
 *
 * Premissas (estimativa, não é contabilidade):
 *  - a receita líquida é o faturado menos a glosa; os custos variáveis incidem sobre ela;
 *  - a capacidade da agenda é salas x horas por dia x dias por mês ÷ duração do atendimento (um profissional por sala);
 *  - uma falta não é remarcada nem reposta: o horário se perde, e o que se perde é a receita líquida média de um atendimento.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.CmClinicaCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Sugestões para começar, por especialidade (valores de exemplo: o usuário deve ajustar para a realidade da clínica). */
  var ESPECIALIDADES = {
    medicina: { rotulo: 'Medicina', duracao: 30, tktPart: 350, tktConv: 110, pctConv: 50, repasse: 50, insumos: 3, impostos: 8, cartao: 2 },
    odonto: { rotulo: 'Odontologia', duracao: 45, tktPart: 280, tktConv: 90, pctConv: 35, repasse: 40, insumos: 12, impostos: 8, cartao: 2.5 },
    fisio: { rotulo: 'Fisioterapia', duracao: 50, tktPart: 140, tktConv: 60, pctConv: 40, repasse: 45, insumos: 3, impostos: 8, cartao: 2 },
    psico: { rotulo: 'Psicologia', duracao: 50, tktPart: 190, tktConv: 90, pctConv: 20, repasse: 50, insumos: 0, impostos: 6, cartao: 2 },
    nutri: { rotulo: 'Nutrição', duracao: 45, tktPart: 220, tktConv: 100, pctConv: 15, repasse: 45, insumos: 1, impostos: 6, cartao: 2 },
    fono: { rotulo: 'Fonoaudiologia', duracao: 40, tktPart: 160, tktConv: 70, pctConv: 30, repasse: 45, insumos: 2, impostos: 6, cartao: 2 },
    estetica: { rotulo: 'Estética', duracao: 60, tktPart: 280, tktConv: 0, pctConv: 0, repasse: 40, insumos: 15, impostos: 7, cartao: 3 },
    outra: { rotulo: 'Outra', duracao: 45, tktPart: 200, tktConv: 80, pctConv: 25, repasse: 45, insumos: 5, impostos: 8, cartao: 2 }
  };

  /** Exemplo completo para a especialidade escolhida (usado no botão "preencher com exemplo"). */
  function exemplo(esp) {
    var e = ESPECIALIDADES[esp] || ESPECIALIDADES.outra;
    var salas = 3, horas = 8, dias = 22;
    var slots = salas * horas * 60 / e.duracao * dias;
    var inp = {
      salas: salas, profissionais: 3, dias: dias, horas: horas, duracao: e.duracao,
      atend: Math.round(slots * 0.66 / 10) * 10, pctConv: e.pctConv, tktPart: e.tktPart, tktConv: e.tktConv,
      faltas: 12, glosa: e.pctConv > 0 ? 6 : 0, prazoConv: e.pctConv > 0 ? 40 : 0,
      repasse: e.repasse, insumos: e.insumos, impostos: e.impostos, cartao: e.cartao, fixas: 0, prolabore: 0
    };
    // despesas do exemplo proporcionais à receita (cerca de 80% da margem de contribuição), para o exemplo mostrar um caso realista e não um extremo
    var tot = Math.round(calcular(inp).contrib * 0.8 / 500) * 500;
    inp.prolabore = Math.round(tot * 0.25 / 500) * 500; inp.fixas = tot - inp.prolabore;
    return inp;
  }

  // ------------------------------------------------------------------------------------------------ números e formatos
  /** Lê um número digitado em português ("1.234,56", "R$ 2.500", "12,5%", "40"). Devolve NaN se não houver número. */
  function lerNumero(txt) {
    if (typeof txt === 'number') return isFinite(txt) ? txt : NaN;
    var s = String(txt == null ? '' : txt).replace(/[^\d.,-]/g, '');
    if (s === '' || s === '-') return NaN;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    var n = parseFloat(s);
    return isFinite(n) ? n : NaN;
  }
  function brl(v, casas) {
    if (!isFinite(v)) return '—';
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: casas == null ? 0 : casas, maximumFractionDigits: casas == null ? 0 : casas });
  }
  function pct(v, casas) {
    if (!isFinite(v)) return '—';
    return (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: casas == null ? 0 : casas, maximumFractionDigits: casas == null ? 0 : casas }) + '%';
  }
  function num(v, casas) {
    if (!isFinite(v)) return '—';
    return v.toLocaleString('pt-BR', { minimumFractionDigits: casas == null ? 0 : casas, maximumFractionDigits: casas == null ? 0 : casas });
  }

  // ------------------------------------------------------------------------------------------------ validação
  var LIMITES = {
    salas: [1, 100], profissionais: [0, 500], dias: [1, 31], horas: [1, 24], duracao: [5, 480],
    atend: [1, 100000], pctConv: [0, 100], tktPart: [0, 100000], tktConv: [0, 100000], faltas: [0, 60], glosa: [0, 60], prazoConv: [0, 365],
    repasse: [0, 95], insumos: [0, 95], impostos: [0, 60], cartao: [0, 20], fixas: [0, 10000000], prolabore: [0, 10000000]
  };
  var ROTULOS = {
    salas: 'Consultórios ou salas', profissionais: 'Profissionais', dias: 'Dias de atendimento por mês', horas: 'Horas de atendimento por dia', duracao: 'Duração média do atendimento',
    atend: 'Atendimentos realizados por mês', pctConv: '% de atendimentos por convênio', tktPart: 'Valor médio do atendimento particular', tktConv: 'Valor médio do atendimento de convênio',
    faltas: '% de faltas', glosa: '% de glosa', prazoConv: 'Prazo de recebimento do convênio', repasse: 'Repasse aos profissionais', insumos: 'Insumos e materiais',
    impostos: 'Impostos', cartao: 'Taxas de cartão', fixas: 'Despesas fixas', prolabore: 'Retirada dos sócios'
  };

  /** Devolve { campo: mensagem } com o que está fora do esperado. Campos opcionais vazios (NaN) viram 0 antes de chamar. */
  function validar(inp) {
    var erros = {};
    Object.keys(LIMITES).forEach(function (k) {
      var v = inp[k], lim = LIMITES[k];
      if (typeof v !== 'number' || !isFinite(v)) { erros[k] = 'Informe um número.'; return; }
      if (v < lim[0] || v > lim[1]) erros[k] = 'Use um valor entre ' + num(lim[0]) + ' e ' + num(lim[1]) + '.';
    });
    if (!erros.repasse && !erros.insumos && !erros.impostos && !erros.cartao) {
      if (inp.repasse + inp.insumos + inp.impostos + inp.cartao >= 100) erros.repasse = 'Repasse, insumos, impostos e taxas somam 100% ou mais: não sobra nada para as despesas fixas.';
    }
    return erros;
  }

  // ------------------------------------------------------------------------------------------------ cálculo
  function calcular(inp) {
    var atend = inp.atend, nConv = atend * inp.pctConv / 100, nPart = atend - nConv;
    var recPart = nPart * inp.tktPart, recConv = nConv * inp.tktConv;
    var faturado = recPart + recConv;
    var glosaR = recConv * inp.glosa / 100;
    var rl = faturado - glosaR;                                     // receita líquida (o que a clínica de fato tende a receber)
    var rlMed = atend > 0 ? rl / atend : 0;
    var v = (inp.repasse + inp.insumos + inp.impostos + inp.cartao) / 100, m = 1 - v;
    var variaveis = rl * v, contrib = rl * m;
    var fixasTot = inp.fixas + inp.prolabore;
    var resultadoOper = contrib - inp.fixas, resultado = contrib - fixasTot;
    var peOper = m > 0 ? inp.fixas / m : NaN, pe = m > 0 ? fixasTot / m : NaN;
    var peAtend = rlMed > 0 ? pe / rlMed : NaN;
    var slots = inp.salas * inp.horas * 60 / inp.duracao * inp.dias;
    var ocup = slots > 0 ? atend / slots : NaN;
    var f = inp.faltas / 100, agendados = f < 1 ? atend / (1 - f) : NaN, faltasN = agendados - atend;
    var faltasRec = faltasN * rlMed, faltasRes = faltasRec * m;
    var convPreso = recConv * (1 - inp.glosa / 100) * inp.prazoConv / 30;      // dinheiro de convênio "a caminho" em média
    var horasMes = inp.salas * inp.horas * inp.dias;
    return {
      nConv: nConv, nPart: nPart, recPart: recPart, recConv: recConv, faturado: faturado, glosaR: glosaR, rl: rl, rlMed: rlMed,
      v: v, m: m, variaveis: variaveis, contrib: contrib, fixasTot: fixasTot, resultadoOper: resultadoOper, resultado: resultado,
      peOper: peOper, pe: pe, peAtend: peAtend, peAtendDia: peAtend / inp.dias,
      margSeg: rl > 0 && isFinite(pe) ? (rl - pe) / rl : NaN, folgaAtend: isFinite(peAtend) ? atend - peAtend : NaN,
      slots: slots, ocup: ocup, agendados: agendados, faltasN: faltasN, faltasRec: faltasRec, faltasRes: faltasRes, convPreso: convPreso,
      horaConsultorio: horasMes > 0 ? fixasTot / horasMes : NaN,
      custoAtend: atend > 0 ? (variaveis + fixasTot) / atend : NaN, resultadoAtend: atend > 0 ? resultado / atend : NaN,
      pesoFixas: rl > 0 ? fixasTot / rl : NaN,
      recProf: inp.profissionais > 0 ? rl / inp.profissionais : NaN, atendProf: inp.profissionais > 0 ? atend / inp.profissionais : NaN
    };
  }

  /** Recalcula com alterações: { faltas: fração das faltas recuperadas, glosa: fração da glosa reduzida, ocup: pontos de ocupação (0,05 = 5 p.p.),
   *  preco: reajuste do valor particular (0,05 = 5%), fixas: fração de redução das despesas fixas }. */
  function cenario(inp, mods) {
    mods = mods || {};
    var base = calcular(inp), novo = {}, k;
    for (k in inp) novo[k] = inp[k];
    var extra = (mods.faltas || 0) * base.faltasN + (mods.ocup || 0) * base.slots;
    novo.atend = inp.atend + extra;
    if (base.slots > 0 && novo.atend > base.slots) novo.atend = base.slots;           // a agenda tem um teto
    novo.glosa = inp.glosa * (1 - (mods.glosa || 0));
    novo.tktPart = inp.tktPart * (1 + (mods.preco || 0));
    novo.fixas = inp.fixas * (1 - (mods.fixas || 0));
    return calcular(novo);
  }

  /** As cinco "alavancas" com o ganho mensal estimado no resultado, da maior para a menor. */
  function alavancas(inp) {
    var base = calcular(inp), L = [];
    function add(id, titulo, como, mods) { L.push({ id: id, titulo: titulo, como: como, ganho: cenario(inp, mods).resultado - base.resultado, mods: mods }); }
    if (base.faltasN > 0) add('faltas', 'Recuperar 3 de cada 10 faltas', 'Confirmação ativa do horário, lista de espera e política de remarcação.', { faltas: 0.3 });
    if (inp.pctConv > 0 && inp.glosa > 0) add('glosa', 'Cortar a glosa pela metade', 'Conferir guia e autorização antes do atendimento, recorrer das glosas e acompanhar os motivos.', { glosa: 0.5 });
    if (base.ocup < 0.95) add('ocup', 'Ocupar mais 5 pontos da agenda', 'Preencher os horários ociosos: encaixes, horários alternativos e relacionamento com pacientes inativos.', { ocup: 0.05 });
    if (inp.pctConv < 100 && inp.tktPart > 0) add('preco', 'Reajustar 5% o atendimento particular', 'Revisar a tabela de particular e os pacotes, comunicando o reajuste com antecedência.', { preco: 0.05 });
    if (inp.fixas > 0) add('fixas', 'Reduzir 10% das despesas fixas', 'Renegociar aluguel, contratos e assinaturas, e rever o que não dá retorno.', { fixas: 0.1 });
    L.sort(function (a, b) { return b.ganho - a.ganho; });
    return L;
  }

  /** Para cada R$ 100 faturados: para onde vai. */
  function paraOndeVai(inp, r) {
    if (!(r.faturado > 0)) return [];
    var base = r.faturado, rl = r.rl, linhas = [
      { id: 'glosa', rotulo: 'Glosas (convênio não pago)', v: r.glosaR },
      { id: 'repasse', rotulo: 'Repasse aos profissionais', v: rl * inp.repasse / 100 },
      { id: 'insumos', rotulo: 'Insumos e materiais', v: rl * inp.insumos / 100 },
      { id: 'impostos', rotulo: 'Impostos', v: rl * inp.impostos / 100 },
      { id: 'cartao', rotulo: 'Taxas de cartão', v: rl * inp.cartao / 100 },
      { id: 'fixas', rotulo: 'Despesas fixas', v: inp.fixas },
      { id: 'prolabore', rotulo: 'Retirada dos sócios', v: inp.prolabore },
      { id: 'sobra', rotulo: r.resultado >= 0 ? 'Sobra' : 'Falta (prejuízo)', v: r.resultado }
    ];
    return linhas.filter(function (l) { return Math.abs(l.v) > 0.005; }).map(function (l) { l.por100 = l.v / base * 100; return l; });
  }

  /** Pontos para o gráfico do ponto de equilíbrio (receita líquida x custo total). */
  function pontosGrafico(inp, r) {
    if (!isFinite(r.pe) || !(r.rl > 0)) return null;
    var xmax = Math.max(r.pe, r.rl) * 1.35, n = 24, pts = [];
    for (var i = 0; i <= n; i++) { var x = xmax * i / n; pts.push({ x: x, receita: x, custo: r.fixasTot + r.v * x }); }
    return { xmax: xmax, ymax: Math.max(xmax, r.fixasTot + r.v * xmax), pts: pts };
  }

  // ------------------------------------------------------------------------------------------------ leitura dos números (alertas)
  /** Observações para a pessoa, em linguagem simples. Os limites são referências gerais: variam por especialidade, região e porte. */
  function achados(inp, r) {
    var A = [];
    function add(nivel, titulo, texto) { A.push({ nivel: nivel, titulo: titulo, texto: texto }); }
    if (r.resultado < 0) {
      var falta = isFinite(r.peAtend) ? Math.max(0, Math.ceil(r.peAtend - inp.atend)) : 0;
      add('alerta', 'No ritmo atual, o mês fecha no prejuízo',
        'A estimativa é de ' + brl(r.resultado) + ' por mês. Para empatar, a clínica precisaria de cerca de ' + num(falta) + ' atendimentos a mais por mês (' + num(r.peAtend) + ' no total), ou de uma combinação de preço, faltas, glosa e despesas fixas.');
    } else if (isFinite(r.margSeg) && r.margSeg < 0.1) {
      add('atencao', 'Pouca folga antes do prejuízo', 'A receita está só ' + pct(r.margSeg) + ' acima do ponto de equilíbrio. Uma queda pequena nas consultas, ou um mês com mais faltas, já zera o resultado.');
    } else if (isFinite(r.margSeg)) {
      add('ok', 'Há folga acima do ponto de equilíbrio', 'A receita está ' + pct(r.margSeg) + ' acima do ponto de equilíbrio: as vendas podem cair até esse ponto antes de o resultado ficar negativo.');
    }
    if (inp.pctConv > 0 && inp.glosa >= 5) add('atencao', 'Glosa relevante', 'A glosa estimada é de ' + brl(r.glosaR) + ' por mês (' + num(inp.glosa, 1) + '% do que é faturado em convênio). Referência geral: acima de 5% costuma indicar falha de cadastro, guia ou autorização.');
    if (inp.faltas >= 10) add(inp.faltas >= 20 ? 'alerta' : 'atencao', 'Faltas custando caro', 'Com ' + num(inp.faltas, 1) + '% de faltas, a clínica deixa de atender cerca de ' + num(r.faltasN) + ' pacientes por mês: ' + brl(r.faltasRec) + ' de receita e ' + brl(r.faltasRes) + ' de resultado (referência geral: acima de 10% já pede atenção).');
    if (inp.pctConv > 0 && inp.prazoConv > 45) add('atencao', 'Convênio demora a pagar', 'Com ' + num(inp.prazoConv) + ' dias de prazo, há em média ' + brl(r.convPreso) + ' "a caminho" de convênios. É capital de giro que a clínica precisa ter em caixa para pagar as contas do mês.');
    if (isFinite(r.ocup)) {
      if (r.ocup > 1.05) add('info', 'Confira os números da agenda', 'Os atendimentos informados superam a capacidade calculada (' + num(r.slots) + ' horários por mês). Talvez haja mais de um profissional por sala ou a duração média seja menor que a informada: ajuste para o raio-X ficar mais fiel.');
      else if (r.ocup < 0.6) add('atencao', 'Agenda com muito horário vazio', 'Apenas ' + pct(r.ocup) + ' da agenda é ocupada. Os custos fixos são pagos com a agenda cheia ou vazia: cada ponto de ocupação a mais tende a cair quase inteiro no resultado.');
      else if (r.ocup >= 0.9) add('info', 'Agenda quase cheia', 'Com ' + pct(r.ocup) + ' de ocupação, crescer passa por mais horas, mais salas ou melhor valor por atendimento, mais do que por mais pacientes.');
    }
    if (isFinite(r.pesoFixas) && r.pesoFixas > 0.4) add('atencao', 'Despesas fixas pesadas', 'As despesas fixas e a retirada somam ' + pct(r.pesoFixas) + ' da receita líquida. Quanto maior esse peso, maior o ponto de equilíbrio e menor a folga (referência geral: acima de 40% merece revisão).');
    if (r.m < 0.35) add('atencao', 'Pouco sobra de cada atendimento', 'De cada R$ 100 recebidos, só R$ ' + num(r.m * 100) + ' ficam para pagar as despesas fixas e o lucro. Veja o repasse, o preço e as taxas.');
    return A;
  }

  /** Resumo em texto simples (copiar, colar ou enviar junto do contato). Não inclui nome, só os números informados e os resultados. */
  function resumoTexto(inp, r, esp) {
    var e = (ESPECIALIDADES[esp] || ESPECIALIDADES.outra).rotulo, L = [];
    L.push('--- Raio-X financeiro da clínica (estimativa com números aproximados) ---');
    L.push('Especialidade: ' + e + ' | ' + num(inp.salas) + ' consultório(s) | ' + num(inp.atend) + ' atendimentos/mês | ' + num(inp.pctConv) + '% convênio | faltas ' + num(inp.faltas, 1) + '% | glosa ' + num(inp.glosa, 1) + '%');
    L.push('Receita líquida: ' + brl(r.rl) + '/mês | Resultado: ' + brl(r.resultado) + '/mês | Margem de contribuição: ' + pct(r.m));
    L.push('Ponto de equilíbrio: ' + brl(r.pe) + '/mês (' + num(r.peAtend) + ' atendimentos/mês, ' + num(r.peAtendDia, 1) + ' por dia) | Margem de segurança: ' + pct(r.margSeg));
    L.push('Ocupação da agenda: ' + pct(r.ocup) + ' | Perda estimada com faltas: ' + brl(r.faltasRec) + '/mês | Glosa: ' + brl(r.glosaR) + '/mês');
    var al = alavancas(inp).slice(0, 3);
    if (al.length) L.push('Maiores oportunidades: ' + al.map(function (a) { return a.titulo + ' (+' + brl(a.ganho) + '/mês)'; }).join('; '));
    return L.join('\n');
  }

  return {
    ESPECIALIDADES: ESPECIALIDADES, LIMITES: LIMITES, ROTULOS: ROTULOS,
    exemplo: exemplo, lerNumero: lerNumero, brl: brl, pct: pct, num: num,
    validar: validar, calcular: calcular, cenario: cenario, alavancas: alavancas, paraOndeVai: paraOndeVai, pontosGrafico: pontosGrafico, achados: achados, resumoTexto: resumoTexto
  };
});
