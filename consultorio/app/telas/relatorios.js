/* Relatórios: resultado do mês (o que entrou, o que saiu, o que sobrou) e apoio ao carnê-leão (rendimentos de pessoas físicas por pagador
   e despesas que podem entrar no livro-caixa). Regime de caixa: conta o que foi recebido e pago no mês. Não calcula imposto. */
import { api } from '../api.js';
import { App, pode } from '../estado.js';
import { html, montar, brl, selo, vazio, fmtCPF, somarMeses, mesAno } from '../ui.js';

const est = { aba: 'resultado', mes: null };
let raiz = null;

export async function abrir(el) {
  raiz = el; est.mes = est.mes || App.hoje.slice(0, 7); el.onclick = clique;
  if (!pode('financeiro') && est.aba !== 'agenda') est.aba = 'agenda';   // quem não vê o financeiro só tem o relatório da agenda
  await carregar();
}
async function carregar() {
  const rota = est.aba === 'resultado' ? 'relatorios/resultado' : est.aba === 'agenda' ? 'relatorios/agenda' : 'relatorios/carne-leao';
  try { const d = await api.get(`${rota}?mes=${est.mes}`); desenhar(d); } catch (e) { montar(raiz, html`<div class="cartao vazio"><h2>Não foi possível carregar</h2><p>${e.message}</p></div>`); }
}

/** CSV que o Excel abre direto: separador ";", vírgula decimal e BOM para os acentos. */
function baixarCsv(nome, cabecalho, linhas) {
  const esc = (v) => { const s = String(v ?? ''); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const corpo = [cabecalho, ...linhas].map((l) => l.map(esc).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['﻿' + corpo], { type: 'text/csv;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export const reais = (c) => (c / 100).toFixed(2).replace('.', ',');
/* linhas dos CSV (também usadas no pacote do contador, em Fechamento do mês) */
export const csvResultado = (d) => ({ cab: ['Tipo', 'Categoria', 'Grupo', 'Valor (R$)'], linhas: [...d.receitas.map((x) => ['Receita', x.nome, '', reais(x.valor)]), ...d.despesas.map((x) => ['Despesa', x.nome, x.grupo === 'fixa' ? 'fixa' : 'variável', reais(x.valor)]), ['Resultado', '', '', reais(d.totais.resultado)], ...(d.social && d.social.sessoes ? [['Preço social: sessões', '', '', d.social.sessoes], ['Preço social: desconto concedido', '', '', reais(d.social.descontoConcedido)]] : [])] });
export const csvCarne = (d) => ({ cab: ['Tipo', 'Pagador / categoria', 'CPF', 'Pagamentos', 'Valor (R$)'], linhas: [...d.rendimentosPF.map((x) => ['Rendimento PF', x.pagador, x.cpf ? fmtCPF(x.cpf) : '', x.pagamentos, reais(x.valor)]), ...(d.totais.semPaciente ? [['Rendimento sem paciente', '', '', '', reais(d.totais.semPaciente)]] : []), ...d.deducoes.map((x) => ['Livro-caixa', x.nome, '', '', reais(x.valor)]), ['Base estimada', '', '', '', reais(d.totais.baseEstimada)]] });
const variacao = (atual, ant) => (ant ? `${atual >= ant ? '▲' : '▼'} ${Math.abs(Math.round(((atual - ant) / Math.abs(ant)) * 100))}% sobre o mês anterior` : 'Sem mês anterior para comparar');

function barras(itens, total, cor) {
  if (!itens.length) return html`<p class="suave" style="margin:0">Nada neste mês.</p>`;
  return html`<ul class="lista">${itens.map((i) => html`<li class="linha" style="display:block"><div style="display:flex;justify-content:space-between;gap:10px"><span class="tit" style="white-space:normal">${i.nome}${i.grupo === 'fixa' ? html` <span class="selo selo-neutro">fixa</span>` : ''}${i.dedutivel ? html` <span class="selo selo-info">livro-caixa</span>` : ''}</span><strong class="num">${brl(i.valor)}</strong></div>
    <div class="rl-barra"><i style="width:${total ? Math.max(2, Math.round((i.valor / total) * 100)) : 0}%;background:${cor}"></i></div><span class="suave peq">${total ? Math.round((i.valor / total) * 100) : 0}% do total</span></li>`)}</ul>`;
}

function desenhar(d) {
  const nav = html`<div class="ag-nav"><button class="btn btn-sec btn-peq" data-mes="-1" aria-label="Mês anterior">‹</button><strong style="align-self:center;min-width:150px;text-align:center">${mesAno(est.mes + '-01')}</strong><button class="btn btn-sec btn-peq" data-mes="1" aria-label="Próximo mês">›</button></div>`;
  montar(raiz, html`<div class="cabeca"><div><h1>Relatórios</h1><p>Para saber como o consultório está e organizar a declaração.</p></div>${nav}</div>
    <div class="abas" role="tablist">${pode('financeiro') ? html`<button role="tab" aria-selected="${est.aba === 'resultado'}" data-aba="resultado">Resultado do mês</button><button role="tab" aria-selected="${est.aba === 'carne'}" data-aba="carne">Apoio ao carnê-leão</button>` : ''}<button role="tab" aria-selected="${est.aba === 'agenda'}" data-aba="agenda">Agenda e pacientes</button></div>
    ${est.aba === 'resultado' ? resultado(d) : est.aba === 'agenda' ? agenda(d) : carne(d)}`);
}

const SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const comparar = (atual, ant, unid = '') => (ant === 0 && atual === 0 ? 'Sem dados no mês anterior' : ant === 0 ? 'Mês anterior sem dados' : `${atual >= ant ? '▲' : '▼'} ${Math.abs(Math.round(((atual - ant) / ant) * 100))}% sobre o mês anterior${unid}`);
const num1 = (n) => String(n).replace('.', ',');

/** Agenda e pacientes: faltas, horas, ticket médio, dias mais cheios, previsão e perfil dos pacientes. */
function agenda(d) {
  const a = d.atual; const ant = d.anterior; const p = d.pacientes; const pv = d.previsao;
  const maior = Math.max(1, ...d.diasDaSemana.map((x) => x.realizadas + x.faltas));
  const dias = [1, 2, 3, 4, 5, 6, 0].map((i) => [SEMANA[i], d.diasDaSemana[i]]).filter(([, x], k) => k < 5 || x.realizadas + x.faltas > 0);
  const temDados = a.realizadas + a.faltas + a.faltasJustificadas > 0;
  return html`<div class="kpis">
      <div class="kpi ok"><span>Sessões realizadas</span><strong>${a.realizadas}</strong><small class="suave">${comparar(a.realizadas, ant.realizadas)}</small></div>
      <div class="kpi ${a.taxaFalta >= 15 ? 'alerta' : ''}"><span>Taxa de falta</span><strong>${num1(a.taxaFalta)}%</strong><small class="suave">${a.faltas} sem aviso · ${a.faltasJustificadas} justificada${a.faltasJustificadas === 1 ? '' : 's'}</small></div>
      <div class="kpi"><span>Horas atendidas</span><strong>${num1(a.horas)} h</strong><small class="suave">${comparar(a.horas, ant.horas)}</small></div>
      <div class="kpi"><span>Ticket médio</span><strong>${a.ticketMedio ? brl(a.ticketMedio) : '—'}</strong><small class="suave">Só sessões cobradas por sessão</small></div></div>
    ${temDados ? '' : html`<div class="cartao vazio"><h2>Sem sessões registradas neste mês</h2><p>Quando as sessões forem marcadas como realizadas ou como falta, os números aparecem aqui.</p></div>`}
    <div class="cols"><div class="cartao"><div class="cartao-t"><h2>Dias da semana</h2><span class="suave peq">sessões realizadas e faltas</span></div>
        ${temDados ? html`<ul class="lista">${dias.map(([nome, x]) => html`<li class="linha" style="display:block"><div style="display:flex;justify-content:space-between;gap:10px"><span class="tit">${nome}</span><span class="num suave">${x.realizadas} realizada${x.realizadas === 1 ? '' : 's'}${x.faltas ? ` · ${x.faltas} falta${x.faltas === 1 ? '' : 's'}` : ''}</span></div>
          <div class="rl-barra"><i style="width:${Math.round(((x.realizadas + x.faltas) / maior) * 100)}%;background:var(--oliva)"></i></div></li>`)}</ul>` : html`<p class="suave" style="margin:0">Nada neste mês.</p>`}</div>
      <div><div class="cartao"><div class="cartao-t"><h2>O que ainda vem neste mês</h2></div>
          <p style="margin:0 0 6px"><strong>${pv.sessoesPorAcontecer}</strong> ${pv.sessoesPorAcontecer === 1 ? 'sessão marcada' : 'sessões marcadas'} daqui para frente${pv.valorPrevisto ? html`, cerca de <strong>${brl(pv.valorPrevisto)}</strong> em cobranças por sessão` : ''}.</p>
          ${pv.passadasSemRegistro ? html`<p class="aviso-clinico" style="margin:8px 0 0">${pv.passadasSemRegistro} ${pv.passadasSemRegistro === 1 ? 'sessão deste mês já passou e ainda está' : 'sessões deste mês já passaram e ainda estão'} como “agendada”. <a href="#/agenda">Registrar na agenda</a></p>` : ''}</div>
        <div class="cartao"><div class="cartao-t"><h2>Pacientes</h2></div><dl class="detalhes">
          <dt>Ativos</dt><dd>${p.ativos}</dd><dt>Novos neste mês</dt><dd>${p.novosNoMes}</dd>
          <dt>Atendidos no mês</dt><dd>${p.atendidosNoMes}${p.atendidosNoMes ? ` · ${num1(p.sessoesPorPaciente)} sessões por paciente` : ''}</dd>
          <dt>Tempo médio de acompanhamento</dt><dd>${p.ativos ? `${num1(p.mesesDeAcompanhamento)} ${p.mesesDeAcompanhamento === 1 ? 'mês' : 'meses'}` : '—'}</dd></dl></div></div></div>
    <p class="suave peq">Taxa de falta = faltas (com ou sem justificativa) ÷ (sessões realizadas + faltas). Horas e ticket médio contam só sessões realizadas. Pacientes que pagam mensalidade não entram no ticket médio.</p>`;
}

function resultado(d) {
  const t = d.totais; const a = d.anterior;
  return html`<div class="kpis"><div class="kpi ok"><span>Recebido no mês</span><strong>${brl(t.receitas)}</strong><small class="suave">${variacao(t.receitas, a.receitas)}</small></div>
      <div class="kpi"><span>Pago no mês</span><strong>${brl(t.despesas)}</strong><small class="suave">Fixas ${brl(t.despesasFixas)} · variáveis ${brl(t.despesasVariaveis)}</small></div>
      <div class="kpi ${t.resultado < 0 ? 'alerta' : 'ok'}"><span>Resultado</span><strong>${brl(t.resultado)}</strong><small class="suave">${t.receitas ? `${Math.round((t.resultado / t.receitas) * 100)}% do que entrou` : 'Sem recebimentos'}</small></div>
      <div class="kpi"><span>Sessões realizadas</span><strong>${t.sessoesRealizadas}</strong><small class="suave">${t.ticketMedio ? `Ticket médio ${brl(t.ticketMedio)}` : 'Sem sessões'}</small></div></div>
    <div class="cols"><div class="cartao"><div class="cartao-t"><h2>De onde veio o dinheiro</h2></div>${barras(d.receitas, t.receitas, 'var(--ok)')}</div>
      <div class="cartao"><div class="cartao-t"><h2>Para onde foi</h2></div>${barras(d.despesas, t.despesas, 'var(--atencao)')}</div></div>
    ${d.social && d.social.sessoes ? html`<div class="cartao" data-social><div class="cartao-t"><h2>Preço social</h2></div><div class="kpis">
        <div class="kpi"><span>Sessões com preço social</span><strong>${d.social.sessoes}</strong><small class="suave">${d.social.percentual}% das ${d.social.sessoesTotal} sessões realizadas</small></div>
        <div class="kpi"><span>Desconto concedido</span><strong>${brl(d.social.descontoConcedido)}</strong><small class="suave">${d.social.comValorDeTabela < d.social.sessoes ? `Só ${d.social.comValorDeTabela} de ${d.social.sessoes} têm valor de tabela informado` : 'Valor de tabela − valor cobrado'}</small></div>
        <div class="kpi"><span>Cobrado nessas sessões</span><strong>${brl(d.social.cobrado)}</strong></div>
        <div class="kpi ok"><span>Recebido de cobranças sociais</span><strong>${brl(d.social.recebido)}</strong><small class="suave">Dinheiro que entrou no mês</small></div></div>
      <p class="suave peq" style="margin:4px 0 0">O desconto concedido é o que você deixou de cobrar em relação ao valor de tabela. Não é despesa: não entra no resultado acima.</p></div>` : ''}
    <div class="cartao"><div class="cartao-t"><h2>Quem mais pagou no mês</h2></div>${d.topPacientes.length ? html`<ul class="lista">${d.topPacientes.map((p) => html`<li class="linha"><div class="corpo"><span class="tit"><a href="#/pacientes/${p.id}" style="text-decoration:none">${p.nome}</a></span></div><strong class="num">${brl(p.valor)}</strong></li>`)}</ul>` : html`<p class="suave" style="margin:0">Sem recebimentos de pacientes neste mês.</p>`}</div>
    <div class="pac-acoes"><button class="btn btn-sec btn-peq" data-csv-resultado>Baixar CSV</button><button class="btn btn-ghost btn-peq" data-imprimir>Imprimir</button></div>
    <p class="suave peq" style="margin:10px 4px">Regime de caixa: conta o que foi efetivamente recebido e pago no mês (compras no cartão contam no dia da compra). Cobranças em aberto aparecem em "A receber" e "A pagar".</p>`;
}

function carne(d) {
  const t = d.totais;
  return html`<div class="faixa faixa-aten" style="border-radius:12px;margin-bottom:14px;text-align:left;padding:12px 16px">${d.aviso}</div>
    <div class="kpis"><div class="kpi ok"><span>Rendimentos de pessoas físicas</span><strong>${brl(t.rendimentosPF)}</strong><small class="suave">${d.rendimentosPF.length} pagador${d.rendimentosPF.length === 1 ? '' : 'es'}</small></div>
      <div class="kpi"><span>Recebido sem paciente</span><strong>${brl(t.semPaciente)}</strong><small class="suave">Informe o pagador ao declarar</small></div>
      <div class="kpi"><span>Despesas do livro-caixa</span><strong>${brl(t.deducoes)}</strong><small class="suave">Categorias marcadas como dedutíveis</small></div>
      <div class="kpi"><span>Base estimada</span><strong>${brl(t.baseEstimada)}</strong><small class="suave">Rendimentos − despesas</small></div></div>
    ${t.semCpf ? html`<div class="cartao" style="border-color:var(--atencao)"><p style="margin:0"><strong>${brl(t.semCpf)}</strong> recebidos de pessoas sem CPF cadastrado. O carnê-leão exige o CPF do pagador: complete na ficha do paciente.</p></div>` : ''}
    <div class="cartao"><div class="cartao-t"><h2>Rendimentos por pagador</h2></div>${d.rendimentosPF.length ? html`<div class="rolagem"><table class="tabela"><thead><tr><th>Pagador</th><th>CPF</th><th class="dir">Pagamentos</th><th class="dir">Valor</th></tr></thead><tbody>${d.rendimentosPF.map((p) => html`<tr><td>${p.pagador}</td><td>${p.cpf ? fmtCPF(p.cpf) : html`<span class="ruim">não informado</span>`}</td><td class="dir num">${p.pagamentos}</td><td class="dir num">${brl(p.valor)}</td></tr>`)}</tbody></table></div>` : html`<p class="suave" style="margin:0">Nenhum recebimento de pessoa física neste mês.</p>`}
      ${t.convenio ? html`<p class="suave peq" style="margin:10px 0 0">Fora desta lista: ${brl(t.convenio)} recebidos de convênios e empresas (retenção na fonte).</p>` : ''}</div>
    <div class="cartao"><div class="cartao-t"><h2>Despesas que podem entrar no livro-caixa</h2></div>${d.deducoes.length ? html`<ul class="lista">${d.deducoes.map((x) => html`<li class="linha"><div class="corpo"><span class="tit">${x.nome}</span></div><strong class="num">${brl(x.valor)}</strong></li>`)}</ul>` : html`<p class="suave" style="margin:0">Nenhuma despesa dedutível paga neste mês. Marque as categorias em Configurações → Categorias.</p>`}</div>
    <div class="pac-acoes"><button class="btn btn-sec btn-peq" data-csv-carne>Baixar CSV</button><button class="btn btn-ghost btn-peq" data-imprimir>Imprimir</button></div>`;
}

let dadosAtuais = null;
async function clique(e) {
  const t = e.target;
  const aba = t.closest('[data-aba]'); if (aba) { est.aba = aba.dataset.aba; return carregar(); }
  const mes = t.closest('[data-mes]'); if (mes) { est.mes = somarMeses(est.mes + '-01', Number(mes.dataset.mes)).slice(0, 7); return carregar(); }
  if (t.closest('[data-imprimir]')) return window.print();
  if (t.closest('[data-csv-resultado]')) {
    const d = await api.get(`relatorios/resultado?mes=${est.mes}`);
    const x = csvResultado(d); baixarCsv(`resultado-${est.mes}.csv`, x.cab, x.linhas);
  }
  if (t.closest('[data-csv-carne]')) {
    const d = await api.get(`relatorios/carne-leao?mes=${est.mes}`);
    const x = csvCarne(d); baixarCsv(`carne-leao-${est.mes}.csv`, x.cab, x.linhas);
  }
}
