/* Confirmações: a fila do dia seguinte. A secretária (ou o profissional) avisa cada paciente pelo WhatsApp com a mensagem pronta,
   o sistema marca quem já foi avisado e quem confirmou. O envio é manual: o Áxis só prepara a mensagem e o link. */
import { api } from '../api.js';
import { App, somenteLeituraDe } from '../estado.js';
import { html, montar, selo, dataLonga, hhmm, somarDias, dataBR, aviso } from '../ui.js';
import { linkConfirmacao, mudarSituacaoSessao } from '../financeiro.js';

let raiz = null; let dados = null; let dia = '';

export async function abrir(el, args) {
  raiz = el; el.onclick = clique;
  dia = /^\d{4}-\d{2}-\d{2}$/.test(args[0] || '') ? args[0] : '';
  await carregar();
}

async function carregar() {
  try { dados = await api.get('confirmacoes' + (dia ? `?data=${dia}` : '')); }
  catch (e) { montar(raiz, html`<div class="cartao vazio"><h2>Não foi possível carregar</h2><p>${e.message}</p></div>`); return; }
  dia = dados.data; desenhar();
}

const nomeDe = (a) => a.pac.apelido || a.pac.nome;
const horaAviso = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const rotuloDia = () => (dia === App.hoje ? 'Hoje' : dia === dados.amanha ? 'Amanhã' : dia === somarDias(App.hoje, -1) ? 'Ontem' : '');
const aberta = (a) => a.status === 'agendada' || a.status === 'confirmada';
const semTelefone = (a) => !linkConfirmacao(a);
const proximo = () => dados.itens.find((a) => a.status === 'agendada' && !a.avisadoEm && !semTelefone(a));

function desenhar() {
  const r = dados.resumo; const pode = !somenteLeituraDe('agenda'); const prox = pode ? proximo() : null;
  const abertas = dados.itens.filter(aberta); const outras = dados.itens.filter((a) => !aberta(a));
  montar(raiz, html`<div class="cabeca"><div><h1>Confirmações</h1><p>Avise os pacientes pelo WhatsApp e acompanhe quem já confirmou. A mensagem é a de Configurações → Agenda e cobrança.</p></div></div>
    <div class="cartao"><div class="conf-dia">
      <button type="button" class="btn btn-sec btn-peq" data-dia="${somarDias(dia, -1)}" aria-label="Dia anterior">‹ Dia anterior</button>
      <div class="conf-titulo"><strong>${rotuloDia() ? rotuloDia() + ' · ' : ''}${dataLonga(dia)}</strong><span class="suave peq">${dataBR(dia)}</span></div>
      <button type="button" class="btn btn-sec btn-peq" data-dia="${somarDias(dia, 1)}" aria-label="Dia seguinte">Dia seguinte ›</button>
      ${dia !== dados.amanha ? html`<button type="button" class="btn btn-ghost btn-peq" data-dia="${dados.amanha}">Ir para amanhã</button>` : ''}</div>
      <p class="conf-resumo" role="status"><strong>${r.total}</strong> ${r.total === 1 ? 'sessão' : 'sessões'} · <span class="${r.semAviso ? 'ruim' : ''}"><strong>${r.semAviso}</strong> sem aviso</span> · <strong>${r.avisadas}</strong> ${r.avisadas === 1 ? 'avisada' : 'avisadas'}, esperando resposta · <strong>${r.confirmadas}</strong> ${r.confirmadas === 1 ? 'confirmada' : 'confirmadas'}</p>
      ${prox ? html`<button type="button" class="btn btn-pri" data-proximo>Avisar o próximo: ${nomeDe(prox)} (${hhmm(prox.inicio)})</button>` : ''}</div>
    <div class="cartao" style="padding:6px 14px">${abertas.length ? html`<ul class="lista">${abertas.map(linha)}</ul>` : html`<p class="suave" style="margin:14px 0">Nenhuma sessão para confirmar neste dia.</p>`}</div>
    ${outras.length ? html`<div class="cartao"><h2>Já registradas</h2><ul class="lista">${outras.map((a) => html`<li class="linha"><span class="hj-hora">${hhmm(a.inicio)}</span><div class="corpo"><span class="tit">${nomeDe(a)}</span></div>${selo(a.status === 'realizada' ? 'Realizada' : a.status === 'falta' ? 'Faltou' : 'Falta justificada', a.status === 'realizada' ? 'ok' : 'aten')}</li>`)}</ul></div>` : ''}`);
}

function linha(a) {
  const pode = !somenteLeituraDe('agenda'); const sem = semTelefone(a);
  const estado = a.status === 'confirmada' ? selo('Confirmada', 'ok') : a.avisadoEm ? selo(`Avisado às ${horaAviso(a.avisadoEm)}`, 'info') : sem ? selo('Sem telefone', 'aten') : selo('Sem aviso', 'neutro');
  const acoes = !pode ? '' : html`<span class="acoes-rapidas">
    ${a.status === 'agendada' && !sem ? html`<button type="button" class="btn ${a.avisadoEm ? 'btn-sec' : 'btn-pri'} btn-peq" data-avisar="${a.id}">${a.avisadoEm ? 'Avisar de novo' : 'Avisar no WhatsApp'}</button>` : ''}
    ${a.status === 'agendada' ? html`<button type="button" class="btn btn-sec btn-peq" data-confirmou="${a.id}">Confirmou</button>` : html`<button type="button" class="btn btn-ghost btn-peq" data-desconfirmar="${a.id}">Desfazer confirmação</button>`}
    ${a.avisadoEm && a.status === 'agendada' ? html`<button type="button" class="btn btn-ghost btn-peq" data-desfazer-aviso="${a.id}">Desfazer aviso</button>` : ''}</span>`;
  return html`<li class="linha hj"><span class="hj-hora">${hhmm(a.inicio)}</span><div class="corpo"><span class="tit"><a href="#/pacientes/${a.pacienteId}" style="text-decoration:none;color:inherit">${nomeDe(a)}</a></span>
    <span class="sub">${a.modalidade === 'online' ? 'Online' : 'Presencial'}${sem ? html` · <a href="#/pacientes/${a.pacienteId}">cadastrar o telefone</a>` : ''}</span></div>${estado}${acoes}</li>`;
}

async function marcar(id, desfazer = false) {
  try { await api.post(`confirmacoes/${id}/avisado`, { desfazer }); } catch (e) { aviso(e.message, 'erro'); }
}
/** Abre o WhatsApp com a mensagem pronta (primeiro, para o navegador não bloquear) e registra o aviso. */
async function avisar(id) {
  const a = dados.itens.find((x) => x.id === id); if (!a) return;
  const url = linkConfirmacao(a); if (!url) return aviso('Este paciente não tem telefone cadastrado.', 'aviso');
  window.open(url, '_blank', 'noopener');
  await marcar(id); await carregar();
}

async function clique(e) {
  const d = e.target.closest('[data-dia]'); if (d) { dia = d.dataset.dia; location.hash = '#/confirmacoes/' + dia; return; }
  if (e.target.closest('[data-proximo]')) { const p = proximo(); if (p) await avisar(p.id); return; }
  const av = e.target.closest('[data-avisar]'); if (av) return avisar(Number(av.dataset.avisar));
  const cf = e.target.closest('[data-confirmou]'); if (cf) { cf.disabled = true; if (await mudarSituacaoSessao(Number(cf.dataset.confirmou), 'confirmada')) await carregar(); else cf.disabled = false; return; }
  const dc = e.target.closest('[data-desconfirmar]'); if (dc) { dc.disabled = true; if (await mudarSituacaoSessao(Number(dc.dataset.desconfirmar), 'agendada')) await carregar(); else dc.disabled = false; return; }
  const da = e.target.closest('[data-desfazer-aviso]'); if (da) { await marcar(Number(da.dataset['desfazerAviso']), true); await carregar(); }
}
