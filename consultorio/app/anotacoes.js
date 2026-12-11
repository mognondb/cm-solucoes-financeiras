/* Anotações das sessões: janela para escrever/editar/apagar a anotação de uma sessão (ou uma anotação avulsa na ficha) e o bloco que a mostra.
   Espaço de apoio às observações do profissional: não é prontuário. O texto é guardado criptografado no servidor (api/lib/anotacoes.php) e só aparece para quem está logado na conta. */
import { api } from './api.js';
import { App, somenteLeitura } from './estado.js';
import { html, raw, montar, $, abrirModal, confirmar, aviso, dataBR, dataLonga, hhmm } from './ui.js';

export const NOTA_MAX = 10000;
export const SESSAO_SELO = { agendada: ['Agendada', 'neutro'], confirmada: ['Confirmada', 'info'], realizada: ['Realizada', 'ok'], falta: ['Faltou', 'ruim'], falta_justificada: ['Falta justificada', 'aten'], cancelada: ['Cancelada', 'neutro'] };
const DICA = 'Como chegou, o que foi trabalhado, combinados, pontos para retomar na próxima sessão…';

/** "quarta-feira, 9 de dezembro · 14:00" (sessão) ou "9 de dezembro" (avulsa). */
export const quandoDaNota = (n) => (n.avulsa ? `${dataBR(n.data)} · anotação avulsa` : `${dataLonga(n.data)}, ${n.hora}`);

/** Prévia curta para listas (quebras de linha viram espaço). */
export const previa = (texto, max = 220) => { const t = String(texto || '').replace(/\s+/g, ' ').trim(); return t.length > max ? t.slice(0, max).trimEnd() + '…' : t; };

/**
 * Abre a janela da anotação.
 *  sessaoId  → anotação da sessão (cria, altera ou apaga); `nota` opcional (se já foi carregada, evita um pedido)
 *  notaId    → altera uma anotação avulsa já existente (`nota` obrigatório); sem sessaoId nem notaId → nova anotação avulsa de `pacienteId`
 *  titulo/sub: o que aparece no topo (nome do paciente e a data da sessão)
 *  depois(nota|null): chamado depois de salvar (nota) ou apagar (null)
 */
export async function abrirAnotacao({ sessaoId = null, pacienteId = null, nota, titulo = 'Anotação', sub = '', depois }) {
  let atual = nota;
  if (sessaoId && atual === undefined) {
    try { atual = (await api.get(`agenda/${sessaoId}/anotacao`)).anotacao; } catch (e) { aviso(e.message, 'erro'); return; }
  }
  atual = atual || null;
  const avulsa = !sessaoId; const edita = !!(atual && atual.id); const leitura = somenteLeitura();
  if (atual && atual.ilegivel) { aviso('Esta anotação não pôde ser aberta neste momento. Avise a CM; não a apague.', 'erro', 7000); return; }
  const original = atual ? atual.texto || '' : '';
  const m = abrirModal({
    titulo, largo: true, guarda: () => !leitura && $('#nota-texto', m.el).value.trim() !== original.trim(),
    corpo: html`<div id="nota-form"><p class="erro-form" role="alert" hidden></p>
      ${sub ? html`<p class="suave" style="margin:0 0 12px">${sub}</p>` : ''}
      ${avulsa ? html`<div class="campo" style="max-width:220px"><label for="nota-data">Data a que se refere</label><input id="nota-data" type="date" value="${atual ? atual.data : App.hoje}" max="${App.hoje}" ${leitura ? raw('disabled') : ''}></div>` : ''}
      <div class="campo"><label for="nota-texto">Anotação</label>
        <textarea id="nota-texto" rows="12" maxlength="${NOTA_MAX}" placeholder="${DICA}" ${leitura ? raw('readonly') : ''} style="min-height:240px">${original}</textarea>
        <small class="ajuda"><span id="nota-cont">0</span> / ${NOTA_MAX.toLocaleString('pt-BR')} caracteres</small></div>
      <p class="aviso-clinico" style="margin-bottom:0">Só você vê esta anotação. Ela fica guardada criptografada. É um espaço de apoio às suas observações: <strong>não substitui o prontuário</strong> nem o registro documental exigido pelo seu conselho profissional.</p></div>`,
    acoes: leitura ? [{ id: 'cancelar', rotulo: 'Fechar' }]
      : [{ id: 'cancelar', rotulo: 'Cancelar' }, ...(edita ? [{ id: 'apagar', rotulo: 'Apagar anotação', classe: 'btn-perigo' }] : []), { id: 'salvar', rotulo: 'Salvar', classe: 'btn-pri' }],
  });
  const caixa = $('#nota-texto', m.el); const cont = $('#nota-cont', m.el); const form = $('#nota-form', m.el);
  const atualizarCont = () => { cont.textContent = caixa.value.length.toLocaleString('pt-BR'); };
  caixa.addEventListener('input', atualizarCont); atualizarCont();
  if (!leitura) { caixa.focus(); caixa.setSelectionRange(caixa.value.length, caixa.value.length); }
  const erro = (msg) => { const e = $('.erro-form', form); e.textContent = msg; e.hidden = false; e.scrollIntoView({ block: 'nearest' }); };

  const salvar = async () => {
    const texto = caixa.value.trim();
    if (!texto && !edita) { erro('Escreva a anotação antes de salvar.'); return; }
    if (!texto && edita && avulsa) { erro('A anotação está vazia. Para removê-la, use "Apagar anotação".'); return; }
    const btn = $('[data-acao="salvar"]', m.el); btn.disabled = true; $('.erro-form', form).hidden = true;
    try {
      let r;
      if (sessaoId) r = await api.put(`agenda/${sessaoId}/anotacao`, { texto });
      else if (edita) r = await api.put(`anotacoes/${atual.id}`, { texto, data: $('#nota-data', m.el).value });
      else r = await api.post(`pacientes/${pacienteId}/anotacoes`, { texto, data: $('#nota-data', m.el).value });
      m.fechar(); aviso(texto ? 'Anotação salva.' : 'Anotação removida.'); depois && depois(r.anotacao || null);
    } catch (er) { erro(er.message); } finally { btn.disabled = false; }
  };
  const apagar = async () => {
    if (!(await confirmar('Apagar esta anotação? Isso não pode ser desfeito.', { titulo: 'Apagar anotação', ok: 'Apagar', perigo: true }))) return;
    try { if (sessaoId) await api.put(`agenda/${sessaoId}/anotacao`, { texto: '' }); else await api.del(`anotacoes/${atual.id}`); m.fechar(); aviso('Anotação apagada.'); depois && depois(null); }
    catch (er) { erro(er.message); }
  };
  m.el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-acao]'); if (!b) return;
    if (b.dataset.acao === 'cancelar') m.tentarFechar(); else if (b.dataset.acao === 'salvar') salvar(); else if (b.dataset.acao === 'apagar') apagar();
  });
}

/** Bloco "Anotações da sessão" da janela da sessão na agenda: mostra a anotação (ou o convite para escrever) dentro de `alvo`. */
export async function blocoAnotacaoDaSessao(alvo, a) {
  const pode = !somenteLeitura(); let n = null;
  try { n = (await api.get(`agenda/${a.id}/anotacao`)).anotacao; } catch (e) { montar(alvo, html`<p class="suave peq" style="margin:0">Não foi possível carregar a anotação. ${e.message}</p>`); return; }
  const titulo = a.pac ? (a.pac.apelido || a.pac.nome) : 'Sessão'; const sub = `${dataLonga(a.inicio.slice(0, 10))}, ${hhmm(a.inicio)}`;
  const abrir = () => abrirAnotacao({ sessaoId: a.id, nota: n, titulo: `Anotação · ${titulo}`, sub, depois: () => blocoAnotacaoDaSessao(alvo, a) });
  if (!n) montar(alvo, html`<p class="suave peq" style="margin:0 0 8px">Nenhuma anotação ainda.</p>${pode ? html`<button type="button" class="btn btn-sec btn-peq" data-anotar>Anotar esta sessão</button>` : ''}`);
  else if (n.ilegivel) montar(alvo, html`<p class="ruim peq" style="margin:0">Esta anotação não pôde ser aberta. Avise a CM e não a apague.</p>`);
  else montar(alvo, html`<p class="nota-previa">${previa(n.texto, 360)}</p><button type="button" class="btn btn-sec btn-peq" data-anotar>${pode ? 'Abrir / editar anotação' : 'Ler anotação completa'}</button>`);
  const b = $('[data-anotar]', alvo); if (b) b.onclick = abrir;
}
