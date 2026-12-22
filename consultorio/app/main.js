/* Áxis: ponto de entrada. Decide a primeira tela (acesso restrito, entrar, aplicativo), monta a casca e troca as telas. */
import { api, aoOcorrer, definirCsrf } from './api.js';
import { App, defineEu, carregarBase, atualizarSelosChamados, pode } from './estado.js';
import { html, raw, montar, $, $$, abrirModal, aviso, esc } from './ui.js';
import { icone } from './icones.js';
import { iniciarInstalacao } from './instalar.js';
import * as acesso from './telas/acesso.js';

const raiz = document.getElementById('app');
let NAV_INF = ['inicio', 'agenda', 'pacientes', 'receber'];
const NAV = [
  { itens: [['inicio', 'Início'], ['agenda', 'Agenda'], ['confirmacoes', 'Confirmações'], ['pacientes', 'Pacientes'], ['pacotes', 'Pacotes de sessões']] },
  { titulo: 'Financeiro', itens: [['receber', 'A receber'], ['pagar', 'A pagar'], ['caixa', 'Fluxo de caixa'], ['contas', 'Contas e cartões'], ['movimentacoes', 'Movimentações bancárias'], ['extrato', 'Extrato bancário'], ['fechamento', 'Fechamento do mês']] },
  { titulo: 'Documentos', itens: [['recibos', 'Recibos'], ['relatorios', 'Relatórios']] },
  { titulo: 'Cadastros', itens: [['fornecedores', 'Fornecedores'], ['importar', 'Importar planilha']] },
  { itens: [['chamados', 'Ajuda e chamados'], ['acessos', 'Equipe e acessos'], ['atividades', 'Histórico de atividades'], ['config', 'Configurações']] },
];
/* O que cada tela exige do perfil da pessoa (basta uma das capacidades). Sem regra = todos veem. O servidor confere de novo em cada pedido (papeis.php). */
const CAPS_TELA = { agenda: ['agenda', 'ler_agenda'], confirmacoes: ['agenda', 'ler_agenda'], pacientes: ['pacientes', 'ler_pacientes'], pacotes: ['receber'], receber: ['receber', 'financeiro'], pagar: ['financeiro'], caixa: ['financeiro'], contas: ['financeiro'], movimentacoes: ['financeiro'],
  extrato: ['financeiro'], fechamento: ['financeiro'], recibos: ['receber'], relatorios: ['financeiro', 'agenda', 'ler_agenda'], fornecedores: ['financeiro'], importar: ['pacientes', 'financeiro'], acessos: ['acessos'], atividades: ['acessos'] };
const visivel = (k) => !CAPS_TELA[k] || pode(...CAPS_TELA[k]);
const NAV_INF_CAND = ['inicio', 'agenda', 'pacientes', 'receber', 'pagar', 'caixa'];

const ROTULO = Object.fromEntries(NAV.flatMap((g) => g.itens));
/* Telas já construídas (cada uma é um módulo em telas/). As demais mostram "Em construção" sem fazer pedido ao servidor;
   ao construir uma tela, acrescente-a aqui. Se uma tela listada falhar ao carregar, o erro aparece de verdade (não vira "em construção"). */
const PRONTAS = new Set(['inicio', 'config', 'pacientes', 'agenda', 'receber', 'pagar', 'contas', 'caixa', 'extrato', 'recibos', 'relatorios', 'fornecedores', 'importar', 'pacotes', 'movimentacoes', 'chamados', 'acessos', 'atividades', 'confirmacoes', 'fechamento']);
const PUBLICAS = new Set(['entrar', 'cadastro', 'esqueci', 'redefinir', 'verificar', 'convite']);
let limpar = null;
let casca = false;
const CHAVE_MENU = 'clincm_menu_recolhido';
const menuRecolhido = () => { try { return localStorage.getItem(CHAVE_MENU) === '1'; } catch { return false; } };
const lembrarMenu = (v) => { try { localStorage.setItem(CHAVE_MENU, v ? '1' : '0'); } catch { /* sem armazenamento: vale só nesta visita */ } };

/* "#/pacientes/12?busca=x" → { seg: 'pacientes', resto: ['12'], consulta: URLSearchParams } */
const rota = () => {
  const [caminho, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const partes = caminho.split('/');
  return { seg: partes[0] || '', resto: partes.slice(1).filter((x) => x !== ''), consulta: new URLSearchParams(query) };
};

async function iniciar() {
  iniciarInstalacao();
  aoOcorrer('sessao-expirou', () => { if (App.eu) { App.eu = null; casca = false; aviso('Sua sessão terminou. Entre de novo.', 'aviso'); location.hash = '#/entrar'; } });
  aoOcorrer('restrito', () => { App.eu = null; casca = false; acesso.restrito(raiz); });
  aoOcorrer('doisfatores', async () => { try { defineEu(await api.get('auth/eu')); } catch { /* segue */ } if (App.eu?.doisFatores?.pendente) location.hash = '#/config/conta'; });
  aoOcorrer('assinatura', async () => { try { defineEu(await api.get('auth/eu')); faixas(); } catch { /* segue */ } });
  window.addEventListener('hashchange', rotear);
  try { App.estado = await api.get('estado'); } catch (e) {
    montar(raiz, html`<div class="acesso"><div class="acesso-caixa cartao"><h1>Sem conexão</h1><p>${e.message}</p><button class="btn btn-pri" onclick="location.reload()">Tentar de novo</button></div></div>`);
    return;
  }
  if (!App.estado.liberado) return acesso.restrito(raiz);
  try {
    const eu = await api.get('auth/eu');
    if (eu.logado) { defineEu(eu); definirCsrf(eu.csrf); if (!eu.doisFatores?.pendente) await carregarBase(); }
  } catch (e) { if (e.dados?.restrito) return acesso.restrito(raiz); }
  rotear();
}

let navegacao = 0;
async function rotear() {
  const { seg, resto } = rota();
  if (seg === 'verificar') return acesso.verificar(raiz, resto[0]);
  if (!App.eu) {
    if (!PUBLICAS.has(seg)) { location.replace('#/entrar'); return; }
    casca = false;
    if (limpar) limpar();
    limpar = null;
    return acesso.mostrar(raiz, seg, resto);
  }
  if (PUBLICAS.has(seg) || seg === '') { location.replace('#/inicio'); return; }
  /* a conta exige a verificação em duas etapas e esta pessoa ainda não a ativou: só "Minha conta" fica disponível até ativar */
  if (App.eu.doisFatores?.pendente && !(seg === 'config' && (resto[0] || 'conta') === 'conta')) { location.replace('#/config/conta'); return; }
  if (!casca) montarCasca();
  atualizarNavegacao(seg);
  /* Cada navegação ganha um "#conteudo" novo: uma tela que ainda esperava o servidor quando a pessoa trocou de página termina escrevendo num elemento
     que já saiu da página, em vez de sobrescrever (ou quebrar) a tela atual. */
  const minha = ++navegacao;
  const antigo = $('#conteudo'); const alvo = antigo.cloneNode(false); antigo.replaceWith(alvo);
  if (limpar) limpar();
  limpar = null;
  montar(alvo, html`<div class="carregando">Carregando…</div>`);
  if (!visivel(seg)) {
    montar(alvo, html`<div class="cabeca"><div><h1>${ROTULO[seg] || 'Página'}</h1></div></div><div class="cartao vazio"><h2>Sem permissão para ver esta página</h2><p>O seu perfil de acesso (${App.eu.usuario.papelRotulo || ''}) não inclui esta parte do sistema. Se você precisa dela, fale com quem administra a conta.</p><a class="btn btn-sec" href="#/inicio">Ir para o início</a></div>`);
    window.scrollTo(0, 0);
    return;
  }
  if (!PRONTAS.has(seg)) {
    montar(alvo, html`<div class="cabeca"><div><h1>${ROTULO[seg] || 'Página'}</h1></div></div><div class="cartao vazio"><h2>Em construção</h2><p>Esta parte da plataforma ainda está sendo desenvolvida.</p></div>`);
    window.scrollTo(0, 0);
    return;
  }
  try {
    const mod = await import(`./telas/${seg}.js`);
    const r = rota(); const aoSair = await mod.abrir(alvo, r.resto, r.consulta);
    if (minha !== navegacao) { if (typeof aoSair === 'function') aoSair(); return; }   // a pessoa já foi para outra página: desfaz o que esta tela deixou ligado
    if (typeof aoSair === 'function') limpar = aoSair;
  } catch (e) {
    console.error(e);
    if (minha !== navegacao) return;
    montar(alvo, html`<div class="cartao vazio"><h2>Não foi possível abrir esta página</h2><p>${e.message || 'Erro inesperado.'}</p><button class="btn btn-sec" onclick="location.reload()">Recarregar</button></div>`);
  }
  window.scrollTo(0, 0);
}

function montarCasca() {
  casca = true;
  const p = App.eu.usuario;
  NAV_INF = NAV_INF_CAND.filter(visivel).slice(0, 4);
  const link = (k, t) => `<a href="#/${k}" data-nav="${k}" title="${esc(t)}">${icone(k)}<span>${esc(t)}</span>${k === 'chamados' ? '<b class="selo-nav" data-selo-chamados hidden></b>' : ''}</a>`;
  const lateral = NAV.slice(0, -1).map((g) => ({ ...g, itens: g.itens.filter(([k]) => visivel(k)) })).filter((g) => g.itens.length).map((g) => `${g.titulo ? `<h6>${esc(g.titulo)}</h6>` : ''}${g.itens.map(([k, t]) => link(k, t)).join('')}`).join('');
  const fixos = NAV[NAV.length - 1].itens.filter(([k]) => visivel(k)).map(([k, t]) => link(k, t)).join('');   // Ajuda e Configurações: sempre à vista, mesmo com o menu rolando
  const inferior = NAV_INF.map((k) => link(k, ROTULO[k])).join('') + `<button type="button" data-mais>${icone('mais')}<span>Mais</span><i class="ponto-mais" data-mais-ponto hidden></i></button>`;
  const min = menuRecolhido();
  raiz.innerHTML = `<a class="pular" href="#conteudo" data-pular>Pular para o conteúdo</a><div class="app ${min ? 'menu-min' : ''}">
    <aside class="lateral" aria-label="Menu"><div class="lateral-topo"><div class="marca-app"><img src="app/img/marca-escura.svg" alt="Áxis" width="58" height="64"></div>
      <button type="button" class="lateral-recolher" data-recolher aria-expanded="${!min}" aria-label="${min ? 'Expandir o menu' : 'Recolher o menu'}" title="${min ? 'Expandir o menu' : 'Recolher o menu'}">${icone('voltar', 18)}</button></div><nav class="lateral-nav" aria-label="Seções">${lateral}</nav><nav class="lateral-fixos" aria-label="Ajuda e configurações">${fixos}</nav>
      <div class="rodape"><span class="rodape-txt"><strong>${esc(p.nome)}</strong>${esc(p.papelRotulo || '')} · ${esc(App.eu.conta.nome)}<br></span><div class="rodape-acoes"><button type="button" class="link" data-reportar title="Relatar um problema ou pedir uma ferramenta">${icone('chamados', 18)}<span class="rot">Relatar um problema</span></button>
        <button type="button" class="link" data-sair title="Sair">${icone('sair', 18)}<span class="rot">Sair</span></button></div></div></aside>
    <div class="coluna"><header class="topo"><div class="marca-app"><img src="app/img/marca-escura.svg" alt="Áxis" width="36" height="40"></div></header>
      <div id="faixas" role="region" aria-label="Avisos"></div><main class="principal" id="conteudo" tabindex="-1"></main></div>
    <nav class="nav-inf" aria-label="Menu principal">${inferior}</nav></div>`;
  raiz.onclick = aoClicar;
  faixas();
  atualizarSelosChamados();
}

function aoClicar(e) {
  if (e.target.closest('[data-pular]')) { e.preventDefault(); const c = $('#conteudo'); if (c) c.focus(); return; }
  const dsp = e.target.closest('[data-dispensar]');
  if (dsp) { try { sessionStorage.setItem('ax_verif_off', '1'); } catch { /* sem armazenamento: some só até a próxima tela */ } faixas(); return; }
  const rec = e.target.closest('[data-recolher]');
  if (rec) {
    const app = rec.closest('.app'); const min = !app.classList.contains('menu-min'); app.classList.toggle('menu-min', min); lembrarMenu(min);
    rec.setAttribute('aria-expanded', String(!min)); rec.setAttribute('aria-label', min ? 'Expandir o menu' : 'Recolher o menu'); rec.title = min ? 'Expandir o menu' : 'Recolher o menu'; return;
  }
  if (e.target.closest('[data-reportar]')) { const { seg } = rota(); location.hash = '#/chamados?novo=1' + (seg && seg !== 'chamados' ? '&de=' + encodeURIComponent(seg) : ''); return; }
  if (e.target.closest('[data-sair]')) return sair();
  if (e.target.closest('[data-mais]')) return maisFolha();
  const rv = e.target.closest('[data-reenviar-verif]');
  if (rv) { rv.disabled = true; api.post('auth/reenviar-verificacao').then(() => aviso('Enviamos um novo link para o seu e-mail.')).catch((er) => aviso(er.message, 'erro')); }
}

function maisFolha() {
  const restantes = NAV.flatMap((g) => g.itens).filter(([k]) => visivel(k) && !NAV_INF.includes(k));
  const m = abrirModal({
    titulo: 'Mais',
    corpo: html`<nav class="mais-folha">${restantes.map(([k, t]) => html`<a href="#/${k}" data-fechar>${raw(icone(k))}<span>${t}</span>${k === 'chamados' && App.eu.chamadosNovos ? html`<b class="selo-nav">${App.eu.chamadosNovos > 9 ? '9+' : App.eu.chamadosNovos}</b>` : ''}</a>`)}<a href="#/chamados?novo=1&de=${rota().seg}" data-fechar>${raw(icone('alerta'))}<span>Relatar um problema</span></a><a href="#" data-sair-mais>${raw(icone('sair'))}<span>Sair</span></a></nav>`,
  });
  m.el.addEventListener('click', (e) => { if (e.target.closest('[data-sair-mais]')) { e.preventDefault(); m.fechar(); sair(); } });
}

async function sair() {
  try { await api.post('auth/sair'); } catch { /* sai mesmo assim */ }
  App.eu = null; App.cache = {}; definirCsrf(''); casca = false;
  location.hash = '#/entrar';
}

function atualizarNavegacao(seg) {
  $$('[data-nav]').forEach((a) => {
    const on = a.dataset.nav === seg;
    a.classList.toggle('ativo', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  document.title = (ROTULO[seg] ? ROTULO[seg] + ' · ' : '') + 'Áxis';
}

/** Avisos no topo: modo restrito, teste grátis, e-mail por confirmar. */
export function faixas() {
  const el = $('#faixas');
  if (!el || !App.eu) return;
  const pl = App.eu.plano;
  const f = [];
  if (App.estado?.acesso === 'restrito') f.push(html`<div class="faixa faixa-restrito">Modo restrito: só a equipe da CM enxerga esta plataforma por enquanto.</div>`);
  if (pl.plano === 'expirado') f.push(html`<div class="faixa faixa-ruim">Seu teste grátis terminou. Você ainda vê e exporta seus dados, mas não é possível registrar novidades.</div>`);
  else if (pl.plano === 'suspenso') f.push(html`<div class="faixa faixa-ruim">Esta conta está suspensa.</div>`);
  else if (pl.plano === 'teste' && pl.diasRestantes != null) f.push(html`<div class="faixa faixa-info">Teste grátis: ${pl.diasRestantes <= 1 ? 'último dia' : 'faltam ' + pl.diasRestantes + ' dias'}.</div>`);
  let dispensada = false; try { dispensada = sessionStorage.getItem('ax_verif_off') === '1'; } catch { /* ok */ }
  if (!App.eu.usuario.verificado && !dispensada) f.push(html`<div class="faixa faixa-aten"><span>Confirme seu e-mail pelo link que enviamos.</span> <button type="button" class="link" data-reenviar-verif>Reenviar</button> <button type="button" class="fx-x" data-dispensar aria-label="Dispensar este aviso até a próxima visita" title="Dispensar">×</button></div>`);
  montar(el, html`${f}`);
}

iniciar();
