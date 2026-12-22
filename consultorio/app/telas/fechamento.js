/* Fechamento do mês: o que ainda falta conferir antes de fechar o mês, os números do mês e o pacote para o contador (um .zip com
   resumo, resultado, carnê-leão e recibos). Tudo é montado aqui no navegador; nada vai para fora. */
import { api } from '../api.js';
import { App } from '../estado.js';
import { html, raw, montar, brl, aviso, somarMeses, mesAno, dataBR, fmtCPF } from '../ui.js';
import { csvTexto, criarZip, baixarArquivo } from '../arquivos.js';
import { reais, csvResultado, csvCarne } from './relatorios.js';

let raiz = null; let dados = null; let mes = '';
const CHAVE = (m) => `axis_fechamento_${App.eu?.conta?.id}_${m}`;
const lerMarcas = () => { try { return JSON.parse(localStorage.getItem(CHAVE(mes)) || '{}'); } catch { return {}; } };
const gravarMarcas = (m) => { try { localStorage.setItem(CHAVE(mes), JSON.stringify(m)); } catch { /* sem armazenamento: vale só nesta visita */ } };
const MANUAIS = [['banco', 'Conferi o saldo do banco com o saldo do Áxis'], ['contador', 'Enviei o pacote ao contador']];

export async function abrir(el, args) {
  raiz = el; el.onclick = clique; el.onchange = muda;
  mes = /^\d{4}-\d{2}$/.test(args[0] || '') ? args[0] : '';
  await carregar();
}
async function carregar() {
  try { dados = await api.get('fechamento' + (mes ? `?mes=${mes}` : '')); }
  catch (e) { montar(raiz, html`<div class="cartao vazio"><h2>Não foi possível carregar</h2><p>${e.message}</p></div>`); return; }
  mes = dados.mes; desenhar();
}

function desenhar() {
  const r = dados.resumo; const marcas = lerMarcas(); const feitos = dados.itens.filter((i) => i.ok).length + MANUAIS.filter(([k]) => marcas[k]).length; const total = dados.itens.length + MANUAIS.length;
  const pronto = dados.pendentes === 0 && MANUAIS.every(([k]) => marcas[k]);
  montar(raiz, html`<div class="cabeca"><div><h1>Fechamento do mês</h1><p>Confira o que falta antes de fechar o mês e leve tudo para o contador de uma vez.</p></div>
      <div class="ag-nav"><button class="btn btn-sec btn-peq" data-mes="-1" aria-label="Mês anterior">‹</button><strong style="align-self:center;min-width:150px;text-align:center">${mesAno(mes + '-01')}</strong><button class="btn btn-sec btn-peq" data-mes="1" aria-label="Próximo mês">›</button></div></div>
    ${dados.mesAtual ? html`<p class="aviso-clinico" style="margin:0 0 12px">Este mês ainda não terminou. Você pode conferir agora, mas o ideal é fechar depois do último dia.</p>` : ''}
    <div class="kpis"><div class="kpi ok"><span>Recebido</span><strong>${brl(r.receitas)}</strong></div><div class="kpi"><span>Despesas pagas</span><strong>${brl(r.despesas)}</strong></div>
      <div class="kpi ${r.resultado < 0 ? 'alerta' : ''}"><span>Resultado</span><strong>${brl(r.resultado)}</strong></div><div class="kpi"><span>Sessões realizadas</span><strong>${r.sessoesRealizadas}</strong><small class="suave">${r.faltas} ${r.faltas === 1 ? 'falta' : 'faltas'}</small></div></div>
    <div class="cartao"><div class="cartao-t"><h2>Lista de conferência</h2><span class="suave peq" role="status">${feitos} de ${total} ${pronto ? '· pronto para fechar' : ''}</span></div>
      <ul class="lista fecha">${dados.itens.map((i) => html`<li class="linha fecha-item ${i.ok ? 'feito' : 'pendente'}"><span class="fecha-marca" aria-hidden="true">${i.ok ? '✓' : '!'}</span>
        <div class="corpo"><span class="tit">${i.titulo}<span class="sr"> — ${i.ok ? 'em dia' : 'pendente'}</span></span><span class="sub">${i.texto}${!i.ok && i.valor ? ` Valor: ${brl(i.valor)}.` : ''}</span></div>
        ${i.ok ? '' : html`<a class="btn btn-sec btn-peq" href="${i.link}">${i.acao}</a>`}</li>`)}
        ${MANUAIS.map(([k, t]) => html`<li class="linha fecha-item ${marcas[k] ? 'feito' : ''}"><label class="marca" style="margin:0;flex:1"><input type="checkbox" data-manual="${k}" ${marcas[k] ? raw('checked') : ''}><span>${t}</span></label></li>`)}</ul></div>
    <div class="cartao"><h2>Pacote do contador</h2><p class="suave" style="margin-top:0">Um arquivo .zip com o resumo do mês (inclusive o que ainda estiver pendente), o resultado por categoria, o apoio ao carnê-leão e a lista de recibos. Abre no Excel.</p>
      <button type="button" class="btn btn-pri" data-pacote>Baixar pacote de ${mesAno(mes + '-01')}</button>
      <p class="suave peq" style="margin:10px 0 0">Os arquivos são montados neste aparelho e contêm dados pessoais (nomes e CPF de quem pagou): envie só ao seu contador, por um canal que você confie.</p></div>`);
}

function muda(e) { const m = e.target.closest('[data-manual]'); if (m) { const x = lerMarcas(); x[m.dataset.manual] = m.checked; gravarMarcas(x); desenhar(); } }

async function pacote(btn) {
  btn.disabled = true; const antes = btn.textContent; btn.textContent = 'Montando…';
  try {
    const [res, carne, rec] = await Promise.all([api.get(`relatorios/resultado?mes=${mes}`), api.get(`relatorios/carne-leao?mes=${mes}`), api.get(`recibos?de=${dados.de}&ate=${dados.ate}`)]);
    const a = csvResultado(res); const b = csvCarne(carne);
    const recibos = csvTexto(['Número', 'Data', 'Pagador', 'CPF/CNPJ', 'Valor (R$)', 'Referência', 'Forma', 'Situação'],
      rec.itens.map((x) => [String(x.numero).padStart(4, '0'), dataBR(x.data), x.pagadorNome, x.pagadorCpf ? fmtCPF(x.pagadorCpf) : '', reais(x.valor), x.referencia, x.forma || '', x.cancelado ? `Cancelado${x.canceladoMotivo ? ': ' + x.canceladoMotivo : ''}` : 'Válido']));
    const r = dados.resumo;
    const linhas = [`Fechamento de ${mesAno(mes + '-01')} — ${App.eu.conta.nome}`, `Gerado em ${dataBR(App.hoje)} pelo Áxis`, '',
      `Recebido no mês: R$ ${reais(r.receitas)}`, `Despesas pagas no mês: R$ ${reais(r.despesas)}`, `Resultado: R$ ${reais(r.resultado)}`, `Sessões realizadas: ${r.sessoesRealizadas} (faltas: ${r.faltas})`, '',
      'Conferência:', ...dados.itens.map((i) => `  [${i.ok ? 'x' : ' '}] ${i.titulo}: ${i.texto}${!i.ok && i.valor ? ` (R$ ${reais(i.valor)})` : ''}`), '',
      'Arquivos neste pacote:', `  resultado-${mes}.csv  receitas e despesas por categoria (regime de caixa)`, `  carne-leao-${mes}.csv  rendimentos por pagador, livro-caixa e base estimada`, `  recibos-${mes}.csv  recibos emitidos no mês`, '',
      'Observação: material de apoio gerado a partir dos lançamentos informados no Áxis. Não substitui a escrituração nem a conferência do contador.'];
    const zip = criarZip([{ nome: `resumo-${mes}.txt`, conteudo: '﻿' + linhas.join('\r\n') + '\r\n' }, { nome: `resultado-${mes}.csv`, conteudo: csvTexto(a.cab, a.linhas) }, { nome: `carne-leao-${mes}.csv`, conteudo: csvTexto(b.cab, b.linhas) }, { nome: `recibos-${mes}.csv`, conteudo: recibos }]);
    baixarArquivo(`fechamento-${mes}.zip`, new Blob([zip], { type: 'application/zip' })); aviso('Pacote baixado.');
  } catch (er) { aviso(er.message, 'erro', 6000); } finally { btn.disabled = false; btn.textContent = antes; }
}

function clique(e) {
  const m = e.target.closest('[data-mes]'); if (m) { mes = somarMeses(mes + '-01', Number(m.dataset.mes)).slice(0, 7); location.hash = '#/fechamento/' + mes; return; }
  const p = e.target.closest('[data-pacote]'); if (p) pacote(p);
}
