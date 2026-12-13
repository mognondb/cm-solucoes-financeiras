/* Ajuda e chamados: o profissional relata um problema (de funcionamento ou de estrutura) ou a falta de uma ferramenta, acompanha a resposta da equipe da CM
   e conversa por aqui. Funciona mesmo com o teste grátis encerrado. Aviso fixo: não escrever dados de pacientes. */
import { api, qs } from '../api.js';
import { definirChamadosNovos } from '../estado.js';
import { html, raw, montar, $, abrirModal, confirmar, aviso, campo, dadosForm, selo, vazio } from '../ui.js';

const TIPOS = [
  ['funcionamento', 'Problema de funcionamento', 'Algo não faz o que deveria: erro, botão que não responde, valor errado, tela que não carrega.'],
  ['estrutura', 'Problema de estrutura', 'A organização da plataforma atrapalha: campo ou etapa que falta no cadastro, tela confusa, informação difícil de achar.'],
  ['ferramenta', 'Falta de ferramenta', 'Existe uma função de que você precisa no dia a dia e a plataforma ainda não tem.'],
  ['outro', 'Outro assunto', 'Dúvida, sugestão ou qualquer coisa que não se encaixe nas opções acima.'],
];
const TIPO_NOME = Object.fromEntries(TIPOS.map(([k, t]) => [k, t]));
const STATUS = { aberto: ['Aberto', 'info'], em_analise: ['Em análise', 'info'], em_andamento: ['Em andamento', 'aten'], resolvido: ['Resolvido', 'ok'], fechado: ['Encerrado', 'neutro'] };
const PRIORIDADES = [['baixa', 'Pode esperar'], ['normal', 'Atrapalha o meu trabalho'], ['alta', 'Não consigo trabalhar por causa disso']];
const PRIORIDADE_NOME = Object.fromEntries(PRIORIDADES);
const TELAS = { inicio: 'Início', agenda: 'Agenda', pacientes: 'Pacientes', pacotes: 'Pacotes de sessões', receber: 'A receber', pagar: 'A pagar', caixa: 'Fluxo de caixa', contas: 'Contas e cartões', movimentacoes: 'Movimentações bancárias', extrato: 'Extrato bancário', recibos: 'Recibos', relatorios: 'Relatórios', fornecedores: 'Fornecedores', importar: 'Importar planilha', config: 'Configurações', chamados: 'Ajuda e chamados' };

const est = { filtro: 'abertos' };
let raiz = null; let tokenTela = 0;

const quando = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
const curto = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '');

export async function abrir(el, resto, consulta) {
  raiz = el; const meu = ++tokenTela;
  el.onclick = clique; el.onkeydown = (e) => { const li = (e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('li[data-id]'); if (li) { e.preventDefault(); location.hash = '#/chamados/' + li.dataset.id; } };
  if (resto[0]) return detalhe(Number(resto[0]), meu);
  await lista(meu);
  if (consulta && consulta.get('novo')) {
    history.replaceState(null, '', '#/chamados');   // para atualizar a página não reabrir o formulário
    novoChamado({ tela: consulta.get('de') || '' });
  }
}

/* ------------------------------------------------------------------ lista */
async function lista(meu) {
  let r;
  try { r = await api.get('chamados' + qs({ filtro: est.filtro })); }
  catch (e) { montar(raiz, html`<div class="cartao vazio"><h3>Não foi possível carregar</h3><p>${e.message}</p><button class="btn btn-sec" data-recarregar>Tentar de novo</button></div>`); return; }
  if (meu !== tokenTela) return;
  definirChamadosNovos(r.novasRespostas);
  const c = r.contagem; const vazioDe = { abertos: 'Você não tem chamados abertos.', encerrados: 'Nenhum chamado encerrado ainda.', todos: 'Você ainda não abriu nenhum chamado.' }[est.filtro];
  montar(raiz, html`<div class="cabeca"><div><h1>Ajuda e chamados</h1><p>Relate um problema, peça uma melhoria ou uma ferramenta que falta. A equipe da CM responde por aqui.</p></div>
      <div class="pac-acoes" style="margin:0"><button class="btn btn-pri" data-novo>Novo chamado</button></div></div>
    <div class="filtros"><div class="chips" role="group" aria-label="Filtrar chamados">
      ${[['abertos', `Em aberto (${c.abertos})`], ['encerrados', `Encerrados (${c.encerrados})`], ['todos', 'Todos']].map(([k, t]) => html`<button type="button" class="chip" aria-pressed="${est.filtro === k}" data-filtro="${k}">${t}</button>`)}</div></div>
    ${r.itens.length ? html`<div class="cartao" style="padding:6px 14px"><ul class="lista">${r.itens.map((x) => html`<li class="linha linha-link" data-id="${x.id}" tabindex="0" role="button">
        <div class="corpo"><span class="tit">${x.titulo}</span><span class="sub">${TIPO_NOME[x.tipo]} · #${x.id} · ${x.respostas ? `${x.respostas} mensage${x.respostas === 1 ? 'm' : 'ns'} · ` : ''}atualizado em ${curto(x.atualizadoEm)}</span></div>
        <span class="dir">${x.novaResposta ? selo('Resposta nova', 'aten') : ''} ${selo(...STATUS[x.status])}</span></li>`)}</ul></div>`
      : html`<div class="cartao">${vazio(est.filtro === 'abertos' && c.encerrados ? 'Nada em aberto' : 'Nenhum chamado por aqui', vazioDe, raw('<button class="btn btn-pri" data-novo>Abrir um chamado</button>'))}</div>`}
    <div class="cartao" style="margin-top:16px"><h3>Quando abrir um chamado?</h3>
      <ul class="lista">${TIPOS.map(([, t, d]) => html`<li class="linha"><div class="corpo"><span class="tit" style="white-space:normal">${t}</span><span class="sub" style="white-space:normal">${d}</span></div></li>`)}</ul>
      <p class="aviso-clinico" style="margin:10px 0 0"><strong>Importante:</strong> não escreva dados de pacientes (nome, CPF, telefone ou o que foi dito em sessão). Se precisar dar um exemplo, descreva sem identificar a pessoa.</p></div>`);
}

function clique(e) {
  if (e.target.closest('[data-novo]')) return novoChamado();
  if (e.target.closest('[data-recarregar]')) return abrir(raiz, [], null);
  const f = e.target.closest('[data-filtro]'); if (f) { est.filtro = f.dataset.filtro; return lista(tokenTela); }
  const li = e.target.closest('li[data-id]'); if (li) { location.hash = '#/chamados/' + li.dataset.id; return; }
  const acao = e.target.closest('[data-acao]'); if (acao) return acaoDetalhe(acao.dataset.acao, acao);
}

/* ------------------------------------------------------------------ novo chamado */
function novoChamado({ tela = '' } = {}) {
  const telaOk = /^[a-z]{2,30}$/.test(tela) ? tela : '';
  const m = abrirModal({
    titulo: 'Novo chamado', largo: true,
    guarda: () => { const f = $('form', m.el); return !!(f && (f.elements.titulo.value.trim() || f.elements.descricao.value.trim())); },
    corpo: html`<div><p class="erro-form" role="alert" hidden></p>
      <fieldset class="ch-tipos"><legend>O que você quer relatar?</legend>${TIPOS.map(([k, t, d]) => html`<label class="ch-tipo"><input type="radio" name="tipo" value="${k}" ${k === 'funcionamento' ? raw('checked') : ''}><span><strong>${t}</strong><small>${d}</small></span></label>`)}</fieldset>
      ${campo({ id: 'titulo', rotulo: 'Resumo', obrig: true, placeholder: 'Ex.: não consigo emitir o recibo de um pagamento parcial', extra: 'maxlength="140"' })}
      ${campo({ id: 'descricao', rotulo: 'Conte com detalhes', tipo: 'textarea', obrig: true, placeholder: 'O que aconteceu (ou o que falta)? O que você esperava? Em qual tela? Se for um erro, os passos até ele ajudam muito.', extra: 'maxlength="5000" style="min-height:150px"' })}
      ${campo({ id: 'prioridade', rotulo: 'O quanto isso atrapalha?', valor: 'normal', opcoes: PRIORIDADES })}
      ${telaOk ? html`<p class="suave peq" style="margin:0 0 10px">Você estava em: <strong>${TELAS[telaOk] || telaOk}</strong>. Vamos anexar isso ao chamado.</p>` : ''}
      <p class="aviso-clinico" style="margin-bottom:0"><strong>Importante:</strong> não escreva dados de pacientes (nome, CPF, telefone ou o que foi dito em sessão). Se precisar dar um exemplo, descreva sem identificar a pessoa.</p></div>`,
    acoes: [{ id: 'cancelar', rotulo: 'Cancelar' }, { id: 'enviar', rotulo: 'Enviar chamado', classe: 'btn-pri' }],
  });
  const form = $('form', m.el);
  const erro = (msg) => { const e = $('.erro-form', form); e.textContent = msg; e.hidden = false; e.scrollIntoView({ block: 'nearest' }); };
  const enviar = async () => {
    const d = dadosForm(form); const btn = $('[data-acao="enviar"]', m.el); $('.erro-form', form).hidden = true;
    if (d.titulo.length < 5) return erro('Dê um resumo um pouco mais claro (pelo menos 5 letras).');
    if (d.descricao.length < 10) return erro('Conte um pouco mais: descreva o que aconteceu ou o que falta.');
    btn.disabled = true;
    try {
      const r = await api.post('chamados', { tipo: d.tipo, titulo: d.titulo, descricao: d.descricao, prioridade: d.prioridade, tela: telaOk });
      m.fechar(); aviso('Chamado enviado! A equipe da CM responde por aqui.'); location.hash = '#/chamados/' + r.item.id;
    } catch (er) { erro(er.message); } finally { btn.disabled = false; }
  };
  m.el.addEventListener('click', (e) => { const b = e.target.closest('[data-acao]'); if (!b) return; if (b.dataset.acao === 'cancelar') m.tentarFechar(); else if (b.dataset.acao === 'enviar') enviar(); });
}

/* ------------------------------------------------------------------ conversa */
let atual = null;
async function detalhe(id, meu) {
  let r;
  try { r = await api.get('chamados/' + id); }
  catch (e) { montar(raiz, html`<a class="voltar" href="#/chamados">← Chamados</a><div class="cartao vazio"><h3>Chamado não encontrado</h3><p>${e.message}</p></div>`); return; }
  if (meu !== tokenTela) return;
  atual = r.item; definirChamadosNovos(r.novasRespostas); desenharDetalhe();
}
function desenharDetalhe() {
  const c = atual; const [stRot, stTom] = STATUS[c.status];
  const primeira = { autor: 'cliente', autorNome: 'Você', texto: c.descricao, criadoEm: c.criadoEm };
  montar(raiz, html`<a class="voltar" href="#/chamados">← Chamados</a>
    <div class="cartao"><h1 style="margin:0 0 6px">${c.titulo}</h1>
      <div class="ch-metas">${selo(stRot, stTom)}${selo(TIPO_NOME[c.tipo], 'neutro')}${selo(PRIORIDADE_NOME[c.prioridade], c.prioridade === 'alta' ? 'ruim' : 'neutro')}</div>
      <p class="ch-resumo">Chamado #${c.id} · aberto em ${quando(c.criadoEm)}${c.tela ? ` · tela: ${TELAS[c.tela] || c.tela}` : ''}</p>
      ${c.status === 'resolvido' ? html`<p class="aviso-clinico" style="margin:12px 0 0">A CM marcou este chamado como <strong>resolvido</strong>. Se deu certo, é só encerrar. Se ainda não resolveu, responda abaixo que ele volta a ficar aberto.</p>` : ''}</div>
    <div class="cartao" style="margin-top:14px"><div class="ch-conversa">${[primeira, ...c.mensagens].map((m) => html`<article class="ch-msg ${m.autor === 'cm' ? 'ch-msg-cm' : 'ch-msg-eu'}"><header><strong>${m.autor === 'cm' ? 'Equipe CM' : (m.autorNome || 'Você')}</strong><time>${quando(m.criadoEm)}</time></header><p>${m.texto}</p></article>`)}</div></div>
    <div class="cartao" style="margin-top:14px">
      ${campo({ id: 'ch-resp', rotulo: c.encerrado ? 'Responder (isso reabre o chamado)' : 'Responder', tipo: 'textarea', placeholder: 'Escreva sua mensagem…', extra: 'maxlength="5000" style="min-height:110px"' })}
      <p class="suave peq" style="margin:0 0 10px">Lembrete: não escreva dados de pacientes.</p>
      <div class="pac-acoes" style="margin:0"><button class="btn btn-pri" data-acao="enviar-resposta">Enviar mensagem</button>
        ${c.encerrado ? html`<button class="btn btn-sec" data-acao="reabrir">Reabrir chamado</button>` : html`<button class="btn btn-ghost" data-acao="encerrar">Encerrar chamado</button>`}</div></div>`);
}
async function acaoDetalhe(acao, botao) {
  if (!atual) return;
  botao.disabled = true;
  try {
    if (acao === 'enviar-resposta') {
      const texto = $('#ch-resp', raiz).value.trim();
      if (!texto) { aviso('Escreva a mensagem antes de enviar.', 'erro'); return; }
      atual = (await api.post(`chamados/${atual.id}/mensagens`, { texto })).item; aviso('Mensagem enviada.'); desenharDetalhe();
    } else if (acao === 'encerrar') {
      if (!(await confirmar('Encerrar este chamado? Se o problema voltar, é só responder nele para reabrir.', { titulo: 'Encerrar chamado', ok: 'Encerrar' }))) return;
      atual = (await api.post(`chamados/${atual.id}/encerrar`)).item; aviso('Chamado encerrado.'); desenharDetalhe();
    } else if (acao === 'reabrir') {
      atual = (await api.post(`chamados/${atual.id}/reabrir`)).item; aviso('Chamado reaberto.'); desenharDetalhe();
    }
  } catch (e) { aviso(e.message, 'erro'); } finally { botao.disabled = false; }
}
