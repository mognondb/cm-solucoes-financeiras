/* Histórico de atividades: quem fez o quê e quando na conta (trilha de auditoria). Só dono e administrador.
   Não mostra o conteúdo de anotações nem dados de saúde: só o fato (por exemplo, "escreveu uma anotação sobre Fulana"). */
import { api } from '../api.js';
import { html, raw, montar, $, selo } from '../ui.js';

let raiz = null; let estado = { pessoa: '', sensiveis: false, itens: [], proximo: null, pessoas: [] };

const quando = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const dia = (iso) => new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export async function abrir(el) {
  raiz = el; estado = { pessoa: '', sensiveis: false, itens: [], proximo: null, pessoas: [] };
  el.onclick = clique; el.onchange = muda;
  await carregar(true);
}

async function carregar(zerar) {
  const q = new URLSearchParams();
  if (!zerar && estado.proximo) q.set('antes', estado.proximo);
  if (estado.pessoa) q.set('pessoa', estado.pessoa);
  if (estado.sensiveis) q.set('sensiveis', '1');
  let r;
  try { r = await api.get('atividades' + (q.toString() ? '?' + q : '')); }
  catch (e) { montar(raiz, html`<div class="cartao vazio"><h2>Não foi possível carregar</h2><p>${e.message}</p></div>`); return; }
  estado.itens = zerar ? r.itens : estado.itens.concat(r.itens); estado.proximo = r.mais ? r.proximo : null; estado.pessoas = r.pessoas;
  desenhar();
}

function desenhar() {
  let ultimoDia = '';
  const linhas = estado.itens.map((a) => {
    const d = dia(a.quando); const cab = d !== ultimoDia ? html`<li class="dia-sep"><span class="suave peq">${d}</span></li>` : ''; ultimoDia = d;
    return html`${cab}<li class="linha ativ ${a.sensivel ? 'ativ-sensivel' : ''}"><div class="corpo"><span class="tit"><strong>${a.quem}</strong> ${a.texto}${a.alvo ? html` <strong>${a.alvo}</strong>` : ''}</span><span class="sub">${quando(a.quando)}</span></div>${a.sensivel ? selo('Sensível', 'aten') : ''}</li>`;
  });
  montar(raiz, html`<div class="cabeca"><div><h1>Histórico de atividades</h1><p>Quem fez o quê no Áxis do seu consultório. Ajuda a saber quem mexeu em um cadastro, apagou algo ou exportou dados. Não mostra o conteúdo das anotações.</p></div></div>
    <div class="cartao"><div class="filtros" style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end">
      <div class="campo" style="margin:0;min-width:220px"><label for="ativ-pessoa">Pessoa</label>
        <select id="ativ-pessoa"><option value="">Todas</option>${estado.pessoas.map((p) => html`<option value="${p.id}" ${String(p.id) === String(estado.pessoa) ? raw('selected') : ''}>${p.nome}</option>`)}</select></div>
      <label class="marca" style="margin:0 0 10px"><input type="checkbox" id="ativ-sens" ${estado.sensiveis ? raw('checked') : ''}><span>Só ações sensíveis (apagar, exportar, anotações, acessos)</span></label></div></div>
    <div class="cartao" style="padding:6px 14px">${estado.itens.length ? html`<ul class="lista ativs">${linhas}</ul>` : html`<p class="suave" style="margin:14px 0">Nenhuma atividade encontrada.</p>`}
      ${estado.proximo ? html`<div style="text-align:center;padding:10px 0"><button type="button" class="btn btn-sec" data-mais>Mostrar mais</button></div>` : ''}</div>`);
}

function muda(e) {
  if (e.target.id === 'ativ-pessoa') { estado.pessoa = e.target.value; carregar(true); }
  if (e.target.id === 'ativ-sens') { estado.sensiveis = e.target.checked; carregar(true); }
}
function clique(e) { if (e.target.closest('[data-mais]')) carregar(false); }
