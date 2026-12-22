/* Pacientes: lista com busca e filtros, ficha com a situação financeira, anotações das sessões e formulário de cadastro.
   Os campos do cadastro são administrativos (os textos avisam); o que é das sessões vai nas anotações, em espaço próprio e criptografado. */
import { api, qs } from '../api.js';
import { App, carregarBase, servicoPorId, profissionalPorId, somenteLeituraDe, pode as podeCap } from '../estado.js';
import { cobrarWhatsApp, detalheLancamento, abrirContato, abrirLancamento, CANAL_NOME } from '../financeiro.js';
import { html, raw, montar, $, $$, abrirModal, confirmar, aviso, campo, campoDinheiro, dadosForm, lerReais, brl, selo, vazio, fmtCPF, fmtTel, dataBR, dataCurta, dataDe, hhmm, diasEntre, linkWhats, preencher, primeiroNome, DIAS, DIAS_CURTOS } from '../ui.js';
import { venderPacote, abrirPacote, barraPacote, textoSaldo, SELO_PACOTE, pacotesDoPaciente } from '../pacotes.js';
import { abrirAnotacao, previa, quandoDaNota, SESSAO_SELO } from '../anotacoes.js';

const STATUS = { ativo: 'Ativo', pausado: 'Em pausa', alta: 'Alta', arquivado: 'Arquivado' };
const TIPOS = [['individual', 'Individual'], ['casal', 'Casal'], ['familia', 'Família'], ['infantil', 'Criança ou adolescente'], ['grupo', 'Grupo']];
const MODALIDADES = [['sessao', 'Por sessão'], ['mensal', 'Mensalidade'], ['convenio', 'Convênio / plano de saúde']];
const FORMAS = [['', 'Sem preferência'], ['pix', 'PIX'], ['dinheiro', 'Dinheiro'], ['debito', 'Cartão de débito'], ['credito', 'Cartão de crédito'], ['transferencia', 'Transferência bancária'], ['boleto', 'Boleto'], ['convenio', 'Convênio'], ['debito_automatico', 'Débito automático'], ['outro', 'Outro']];
const FORMA_NOME = Object.fromEntries(FORMAS.filter(([k]) => k));
const SESSAO = { agendada: ['Agendada', 'neutro'], confirmada: ['Confirmada', 'info'], realizada: ['Realizada', 'ok'], falta: ['Faltou', 'ruim'], falta_justificada: ['Falta justificada', 'aten'], cancelada: ['Cancelada', 'neutro'] };

/* Os filtros ficam guardados para a lista voltar do jeito que estava depois de abrir uma ficha. */
const filtro = { status: 'ativo', busca: '', atraso: false };

export async function abrir(el, args) {
  await carregarBase(['servicos']);
  if (args[0]) return ficha(el, Number(args[0]));
  return lista(el);
}

const inicial = (n) => (String(n || '?').trim().slice(0, 1) || '?').toUpperCase();
const corDe = (p) => (profissionalPorId(p.profissionalId) || {}).cor || '';
const avatar = (p) => { const cor = (App.eu.profissionais || []).length > 1 ? corDe(p) : ''; return html`<span class="avatar" style="${cor ? `background:${cor};color:#fff` : ''}">${inicial(p.nome)}</span>`; };
const rotuloNome = (p) => (p.apelido ? `${p.nome} (${p.apelido})` : p.nome);

/** "Hoje, 10:00", "Amanhã, 10:00", "seg 17/11, 10:00". */
/** "Anotar" / "Anotação" ao lado de cada sessão da ficha (o ponto indica que já há anotação). */
const botaoAnotar = (a) => (podeCap('anotacoes') && (a.temAnotacao || !somenteLeituraDe('anotacoes')) ? html`<button type="button" class="link peq btn-nota" data-anotar="${a.id}" data-quando="${a.inicio}">${a.temAnotacao ? html`<span class="ponto-nota" aria-hidden="true"></span>Ver anotação` : 'Anotar sessão'}</button>` : '');

function quando(dt) {
  if (!dt) return '';
  const d = String(dt).slice(0, 10); const n = diasEntre(App.hoje, d);
  const dia = n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : n === -1 ? 'Ontem' : `${DIAS_CURTOS[dataDe(d).getDay()]} ${dataCurta(d)}`;
  return `${dia}, ${hhmm(dt)}`;
}

function resumoCobranca(p) {
  if (p.modalidade === 'mensal') return `Mensalidade ${brl(p.valorMensal)}${p.diaVencimento ? ` · vence dia ${p.diaVencimento}` : ''}`;
  if (p.modalidade === 'convenio') return `${p.convenioNome || 'Convênio'}${p.valorSessao ? ` · ${brl(p.valorSessao)} por sessão` : ''}`;
  const s = servicoPorId(p.servicoId); const v = p.valorSessao || (s && s.valor) || 0;
  return v ? `${brl(v)} por sessão` : 'Valor da sessão não definido';
}

/* ================================================================= lista */
async function lista(el) {
  const podeEditar = !somenteLeituraDe('pacientes');
  montar(el, html`<div class="cabeca"><div><h1>Pacientes</h1><p id="pac-sub">&nbsp;</p></div>${podeEditar ? html`<div class="pac-acoes" style="margin:0"><a class="btn btn-sec" href="#/importar?tipo=pacientes">Importar planilha</a><button class="btn btn-pri" id="pac-novo">Novo paciente</button></div>` : ''}</div>
    <div class="filtros"><div class="campo busca"><label class="sr" for="pac-busca">Buscar paciente</label><input id="pac-busca" type="search" placeholder="Buscar por nome, telefone ou CPF" autocomplete="off" value="${filtro.busca}"></div></div>
    <div class="chips" id="pac-chips" role="group" aria-label="Filtrar por situação" style="margin-bottom:14px"></div>
    <div id="pac-lista"><div class="carregando">Carregando…</div></div>`);
  let seq = 0; let ultimo = { contagem: {} };

  const desenharChips = () => {
    const c = ultimo.contagem || {};
    $('#pac-chips', el).innerHTML = [...Object.keys(STATUS).map((k) => `<button type="button" class="chip" data-st="${k}" aria-pressed="${!filtro.atraso && filtro.status === k}">${STATUS[k]}${c[k] ? ` · ${Number(c[k])}` : ''}</button>`),
      `<button type="button" class="chip" data-atraso="1" aria-pressed="${filtro.atraso}">Em atraso</button>`].join('');
  };
  const carregar = async () => {
    const minha = ++seq;
    try {
      const r = await api.get('pacientes' + qs({ status: filtro.atraso ? 'ativo' : filtro.status, busca: filtro.busca, inadimplentes: filtro.atraso ? 1 : '' }));
      if (minha !== seq) return; // chegou uma resposta mais nova (digitação rápida)
      ultimo = r; desenharChips(); desenharLista(r.itens);
      const total = Object.values(r.contagem || {}).reduce((a, b) => a + Number(b), 0);
      $('#pac-sub', el).textContent = total ? `${Number((r.contagem || {}).ativo || 0)} em acompanhamento` : 'Cadastre quem você atende para organizar agenda e cobranças.';
    } catch (e) { if (minha === seq) $('#pac-lista', el).innerHTML = `<div class="cartao vazio"><h2>Não foi possível carregar</h2><p>${e.message}</p></div>`; }
  };
  const desenharLista = (itens) => {
    const alvo = $('#pac-lista', el);
    const total = Object.values(ultimo.contagem || {}).reduce((a, b) => a + Number(b), 0);
    if (!itens.length) {
      montar(alvo, total === 0
        ? html`<div class="cartao">${vazio('Nenhum paciente ainda', 'Cadastre o primeiro para começar a agendar sessões e acompanhar os pagamentos.', podeEditar ? html`<button class="btn btn-pri" data-novo>Cadastrar paciente</button>` : '')}</div>`
        : html`<div class="cartao">${vazio(filtro.busca ? 'Ninguém encontrado' : filtro.atraso ? 'Nenhum pagamento em atraso' : 'Nenhum paciente nesta situação', filtro.busca ? 'Confira a grafia ou tente só parte do nome.' : filtro.atraso ? 'Tudo em dia por aqui.' : 'Use os filtros acima para ver os outros.')}</div>`);
      return;
    }
    montar(alvo, html`${ultimo.limitado ? html`<p class="aviso-clinico" role="status" style="margin:0 0 10px">Mostrando os primeiros 1.000 pacientes (em ordem alfabética). Use a busca para encontrar os outros.</p>` : ''}<div class="cartao" style="padding:6px 14px"><ul class="lista">${itens.map((p) => html`<li class="linha linha-link" data-id="${p.id}">
      ${avatar(p)}<div class="corpo"><span class="tit"><a href="#/pacientes/${p.id}">${rotuloNome(p)}</a></span><span class="sub">${p.proxima ? `Próxima: ${quando(p.proxima)}` : p.status === 'ativo' ? 'Sem sessão marcada' : STATUS[p.status]} · ${resumoCobranca(p)}</span></div>
      <span class="dir">${p.vencido > 0 ? selo(`Em atraso ${brl(p.vencido)}`, 'ruim') : p.aberto > 0 ? selo(`A receber ${brl(p.aberto)}`, 'aten') : ''}${p.social ? selo('Preço social', 'info') : ''}${p.status !== 'ativo' && p.status !== 'arquivado' ? selo(STATUS[p.status], 'neutro') : ''}</span></li>`)}</ul></div>`);
  };

  const novo = () => formulario(null, () => carregar());
  $('#pac-novo', el)?.addEventListener('click', novo);
  el.onclick = (e) => {
    if (e.target.closest('[data-novo]')) return novo();
    const st = e.target.closest('[data-st]'); if (st) { filtro.status = st.dataset.st; filtro.atraso = false; return carregar(); }
    if (e.target.closest('[data-atraso]')) { filtro.atraso = !filtro.atraso; return carregar(); }
    const li = e.target.closest('li[data-id]'); if (li) location.hash = '#/pacientes/' + li.dataset.id;
  };
  el.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('li[data-id]')) { e.preventDefault(); location.hash = '#/pacientes/' + e.target.dataset.id; } };
  let t; $('#pac-busca', el).addEventListener('input', (e) => { filtro.busca = e.target.value.trim(); clearTimeout(t); t = setTimeout(carregar, 250); });
  await carregar();
}

/* ================================================================= ficha */
async function ficha(el, id) {
  montar(el, html`<div class="carregando">Carregando…</div>`);
  let r;
  try { r = await api.get('pacientes/' + id); } catch (e) {
    montar(el, html`<a class="voltar" href="#/pacientes">← Pacientes</a><div class="cartao vazio"><h2>Paciente não encontrado</h2><p>${e.message}</p></div>`); return;
  }
  const p = r.paciente; const f = r.financeiro; const podeEditar = !somenteLeituraDe('pacientes') && !r.paciente.anonimizado; const pacotes = await pacotesDoPaciente(id);
  const veNotas = podeCap('anotacoes'); let notas = null; let ocultas = 0; if (veNotas) { try { const rn = await api.get(`pacientes/${id}/anotacoes`); notas = rn.itens; ocultas = rn.ocultas || 0; } catch { /* o cartão mostra o aviso */ } }
  const prof = profissionalPorId(p.profissionalId); const servico = servicoPorId(p.servicoId);
  const contato = p.respTelefone && (p.tipo === 'infantil' || p.respNome) ? p.respTelefone : p.telefone;
  const zap = linkWhats(p.telefone || p.respTelefone, '');
  const restante = (l) => l.valor - l.pago;
  const atrasado = (l) => l.vencimento < App.hoje;
  const diasAtraso = (l) => diasEntre(l.vencimento, App.hoje);

  montar(el, html`<a class="voltar" href="#/pacientes">← Pacientes</a>
    <div class="cartao"><div class="pac-topo">${avatar(p)}<div class="corpo"><h1>${rotuloNome(p)}</h1>
      <p class="suave" style="margin:2px 0 0">${(TIPOS.find(([k]) => k === p.tipo) || [])[1]} ${selo(STATUS[p.status], p.status === 'ativo' ? 'ok' : 'neutro')}${p.social ? html` ${selo('Preço social', 'info')}` : ''}${p.desde ? ` · desde ${dataBR(p.desde)}` : ''}${prof && (App.eu.profissionais || []).length > 1 ? ` · ${prof.nome}` : ''}</p></div></div>
      <div class="pac-acoes">${zap ? html`<a class="btn btn-sec btn-peq" href="${zap}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
        ${podeEditar ? html`<button class="btn btn-sec btn-peq" data-editar>Editar cadastro</button>
          <a class="btn btn-pri btn-peq" href="#/agenda?paciente=${p.id}">Agendar sessão</a><button class="btn btn-sec btn-peq" data-vender-pacote>Vender pacote</button>` : ''}
        ${!p.anonimizado && podeCap('acessos') && !somenteLeituraDe('pacientes') ? html`<button class="btn btn-ghost btn-peq" data-anonimizar>Anonimizar (LGPD)</button>` : ''}</div>
      ${p.anonimizado ? html`<p class="aviso-clinico" style="margin:12px 0 0"><strong>Cadastro anonimizado.</strong> Os dados pessoais e as anotações foram apagados. A agenda e o financeiro continuam, sem o nome, e os recibos já emitidos não mudam.</p>` : ''}</div>
    <div class="kpis" style="margin-top:16px">
      <div class="kpi ${f.vencido > 0 ? 'alerta' : ''}"><span>Em atraso</span><strong>${brl(f.vencido)}</strong></div>
      <div class="kpi"><span>A receber (total)</span><strong>${brl(f.aberto)}</strong></div>
      <div class="kpi ok"><span>Já recebido</span><strong>${brl(f.recebido)}</strong></div>
      <div class="kpi"><span>Próxima sessão</span><strong style="font-size:1.05rem">${r.proximas.length ? quando(r.proximas[0].inicio) : 'Nenhuma marcada'}</strong><small class="suave">${r.historico.length ? `Última: ${dataBR(r.historico[0].inicio.slice(0, 10))}` : 'Sem sessões anteriores'} · ${f.sessoesRealizadas} realizada${f.sessoesRealizadas === 1 ? '' : 's'}</small></div></div>
    <div class="cols">
      <div>
        ${veNotas ? html`<div class="cartao" data-notas><div class="cartao-t"><h2>Anotações das sessões</h2>${podeEditar && !somenteLeituraDe('anotacoes') ? html`<button class="btn btn-ghost btn-peq" data-nova-nota>+ Nova anotação</button>` : ''}</div>
          <p class="suave peq" style="margin:-4px 0 10px">Cada anotação é vista só por quem a escreveu (e pelo profissional responsável), a não ser que o autor a compartilhe com a equipe. Ficam criptografadas e não substituem o prontuário.</p>
          ${ocultas ? html`<p class="aviso-clinico" style="margin:0 0 10px">Há ${ocultas} ${ocultas === 1 ? 'anotação' : 'anotações'} de outros profissionais da equipe sobre este paciente que ${ocultas === 1 ? 'não foi compartilhada' : 'não foram compartilhadas'} com você.</p>` : ''}
          ${notas === null ? html`<p class="suave">Não foi possível carregar as anotações agora. Recarregue a página.</p>`
            : notas.length ? html`<ul class="lista notas">${notas.map((n) => html`<li class="linha linha-link nota-linha" data-nota="${n.id}"><div class="corpo"><button type="button" class="tit tit-btn">${quandoDaNota(n)}</button>${n.ilegivel ? html`<span class="sub ruim">Não foi possível abrir esta anotação. Avise a CM e não a apague.</span>` : html`<span class="nota-previa">${previa(n.texto)}</span>`}${!n.minha && n.autorNome ? html`<span class="sub">Escrita por ${n.autorNome}${n.compartilhada ? ' · compartilhada com a equipe' : ' · você é o profissional responsável'}</span>` : n.compartilhada ? html`<span class="sub">Compartilhada com a equipe clínica</span>` : ''}</div>${n.status ? selo(...(SESSAO_SELO[n.status] || [n.status])) : ''}</li>`)}</ul>`
              : html`<p class="suave peq" style="margin:0">Nenhuma anotação ainda. Anote pela agenda, pelo histórico ou em “Nova anotação”.</p>`}</div>` : ''}
        <div class="cartao"><div class="cartao-t"><h2>Em aberto</h2><span class="pac-acoes" style="margin:0">${r.abertos.length && contato ? html`<button class="btn btn-sec btn-peq" data-cobrar>Cobrar no WhatsApp</button>` : ''}${r.abertos.length && podeEditar ? html`<button class="btn btn-ghost btn-peq" data-contato>Registrar contato</button>` : ''}${podeEditar ? html`<button class="btn btn-ghost btn-peq" data-nova-cobranca>+ Cobrança</button>` : ''}</span></div>
          ${r.abertos.length ? html`<ul class="lista">${r.abertos.map((l) => html`<li class="linha linha-link" data-lanc="${l.id}"><div class="corpo"><button type="button" class="tit tit-btn">${l.descricao}</button><span class="sub">Vence em ${dataBR(l.vencimento)}${l.pago ? ` · já pagou ${brl(l.pago)}` : ''}</span></div>
            <span class="dir"><strong class="num">${brl(restante(l))}</strong>${atrasado(l) ? selo(`${diasAtraso(l)} dia${diasAtraso(l) === 1 ? '' : 's'} de atraso`, 'ruim') : ''}</span></li>`)}</ul>` : html`<p class="suave">Nada em aberto. Quando uma sessão for realizada, a cobrança aparece aqui.</p>`}</div>
        ${pacotes.length || podeEditar ? html`<div class="cartao" data-pacotes><div class="cartao-t"><h2>Pacotes de sessões</h2>${podeEditar ? html`<button class="btn btn-ghost btn-peq" data-vender-pacote>+ Vender pacote</button>` : ''}</div>
          ${pacotes.length ? html`<ul class="lista">${pacotes.map((k) => html`<li class="linha linha-link pk-linha" data-pacote="${k.id}"><div class="corpo"><button type="button" class="tit tit-btn">${k.nome}</button><span class="sub">${textoSaldo(k)}</span>${barraPacote(k)}</div><span class="dir">${selo(...SELO_PACOTE[k.situacao])}${k.aReceber ? selo(`a receber ${brl(k.aReceber)}`, 'aten') : ''}</span></li>`)}</ul>` : html`<p class="suave">Nenhum pacote. Se ${p.nome.split(' ')[0]} pagar várias sessões de uma vez, venda um pacote: as sessões marcadas com ele não geram nova cobrança.</p>`}</div>` : ''}
        ${(r.cobrancas || []).length ? html`<div class="cartao"><div class="cartao-t"><h2>Contatos de cobrança</h2></div><ul class="lista">${r.cobrancas.map((c) => html`<li class="linha"><div class="corpo"><span class="tit">${CANAL_NOME[c.canal] || c.canal} · ${dataBR(String(c.criado_em).slice(0, 10))}</span><span class="sub">${c.obs || ''}${c.promessa_em ? ` · prometeu pagar até ${dataBR(c.promessa_em)}` : ''}</span></div></li>`)}</ul></div>` : ''}
        <div class="cartao"><div class="cartao-t"><h2>Próximas sessões</h2></div>
          ${(r.series || []).length ? html`<p class="peq" style="margin:0 0 8px">${(r.series).map((s) => html`<span class="selo selo-info" style="margin-right:6px">↻ ${s.frequencia === 'quinzenal' ? 'A cada 15 dias, ' : 'Toda '}${DIAS[s.diaSemana]} às ${s.hora}</span>`)}</p>` : ''}
          ${r.proximas.length ? html`<ul class="lista">${r.proximas.map((a) => html`<li class="linha"><div class="corpo"><span class="tit">${quando(a.inicio)}</span><span class="sub">${a.modalidade === 'online' ? 'Online' : 'Presencial'}${a.valor ? ` · ${brl(a.valor)}` : ''}</span>${botaoAnotar(a)}</div>${selo(...SESSAO[a.status] || [a.status])}</li>`)}</ul>` : html`<p class="suave">Nenhuma sessão marcada.</p>`}</div>
        <div class="cartao"><div class="cartao-t"><h2>Histórico</h2></div>
          ${r.historico.length ? html`<ul class="lista">${r.historico.map((a) => html`<li class="linha"><div class="corpo"><span class="tit">${dataBR(a.inicio.slice(0, 10))} · ${hhmm(a.inicio)}</span>${botaoAnotar(a)}</div>${selo(...SESSAO[a.status] || [a.status])}</li>`)}</ul>` : html`<p class="suave">Ainda sem sessões anteriores.</p>`}</div>
      </div>
      <div>
        <div class="cartao"><h2>Como paga</h2><dl class="detalhes">
          <dt>Forma de cobrança</dt><dd>${(MODALIDADES.find(([k]) => k === p.modalidade) || [])[1]}</dd>
          <dt>Valor</dt><dd>${resumoCobranca(p)}</dd>
          ${p.modalidade === 'convenio' ? html`<dt>Prazo do convênio</dt><dd>${p.convenioPrazoDias} dias</dd>` : p.modalidade === 'sessao' ? html`<dt>Prazo de pagamento</dt><dd>${p.prazoDias ? `${p.prazoDias} dia${p.prazoDias === 1 ? '' : 's'} após a sessão` : 'No dia da sessão'}</dd>` : ''}
          ${p.formaPagamento ? html`<dt>Forma preferida</dt><dd>${FORMA_NOME[p.formaPagamento] || p.formaPagamento}</dd>` : ''}
          ${servico ? html`<dt>Tipo de atendimento</dt><dd>${servico.nome}</dd>` : ''}</dl></div>
        <div class="cartao"><h2>Contato</h2><dl class="detalhes">
          <dt>Telefone</dt><dd>${fmtTel(p.telefone) || '—'}</dd><dt>E-mail</dt><dd>${p.email || '—'}</dd><dt>CPF</dt><dd>${fmtCPF(p.cpf) || '—'}</dd>
          ${p.nascimento ? html`<dt>Nascimento</dt><dd>${dataBR(p.nascimento)}</dd>` : ''}</dl>
          ${p.respNome || p.respTelefone || p.respCpf ? html`<h4 style="margin:18px 0 0">Responsável financeiro</h4><dl class="detalhes"><dt>Nome</dt><dd>${p.respNome || '—'}</dd><dt>Telefone</dt><dd>${fmtTel(p.respTelefone) || '—'}</dd><dt>CPF</dt><dd>${fmtCPF(p.respCpf) || '—'}</dd></dl>` : ''}
          ${p.obs ? html`<h4 style="margin:18px 0 4px">Observações</h4><p style="white-space:pre-wrap;margin:0">${p.obs}</p>` : ''}</div>
        ${podeEditar ? html`<div class="cartao"><h2>Situação do cadastro</h2><p class="suave peq">Quem está em pausa, de alta ou arquivado sai da lista principal, mas o histórico e as cobranças continuam guardados.</p>
          <div class="pac-acoes" style="margin-top:0">${p.status === 'ativo' ? html`<button class="btn btn-sec btn-peq" data-st="pausado">Pausar</button><button class="btn btn-sec btn-peq" data-st="alta">Dar alta</button><button class="btn btn-sec btn-peq" data-st="arquivado">Arquivar</button>` : html`<button class="btn btn-pri btn-peq" data-st="ativo">Reativar</button>${p.status !== 'arquivado' ? html`<button class="btn btn-sec btn-peq" data-st="arquivado">Arquivar</button>` : ''}`}
            <button class="btn btn-ghost btn-peq" data-apagar style="color:var(--perigo)">Apagar cadastro</button></div></div>` : ''}
      </div></div>`);

  el.onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('li[data-nota]')) { e.preventDefault(); const n = (notas || []).find((x) => x.id === Number(e.target.dataset.nota)); if (n) abrirNotaDaLista(n, p, () => ficha(el, id)); } else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('li[data-lanc]')) { e.preventDefault(); detalheLancamento(Number(e.target.dataset.lanc), () => ficha(el, id)); } else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('li[data-pacote]')) { e.preventDefault(); abrirPacote(Number(e.target.dataset.pacote), () => ficha(el, id)); } };
  el.onclick = async (e) => {
    if (e.target.closest('[data-editar]')) return formulario(p, () => ficha(el, id));
    if (e.target.closest('[data-anonimizar]')) return anonimizar(p);
    if (e.target.closest('[data-nova-nota]')) return abrirAnotacao({ pacienteId: id, titulo: `Nova anotação · ${p.apelido || p.nome}`, depois: () => ficha(el, id) });
    const nt = e.target.closest('[data-nota]'); if (nt) { const n = (notas || []).find((x) => x.id === Number(nt.dataset.nota)); return n && abrirNotaDaLista(n, p, () => ficha(el, id)); }
    const an = e.target.closest('[data-anotar]'); if (an) return abrirAnotacao({ sessaoId: Number(an.dataset.anotar), titulo: `Anotação · ${p.apelido || p.nome}`, sub: `${dataBR(an.dataset.quando.slice(0, 10))}, ${hhmm(an.dataset.quando)}`, depois: () => ficha(el, id) });
    if (e.target.closest('[data-vender-pacote]')) return venderPacote({ pacienteId: id, depois: () => ficha(el, id) });
    const pk = e.target.closest('[data-pacote]'); if (pk) return abrirPacote(Number(pk.dataset.pacote), () => ficha(el, id));
    const st = e.target.closest('[data-st]');
    if (st) { try { await api.post(`pacientes/${id}/status`, { status: st.dataset.st }); aviso('Situação atualizada.'); await ficha(el, id); } catch (er) { aviso(er.message, 'erro'); } return; }
    if (e.target.closest('[data-apagar]')) {
      if (!(await confirmar(`Apagar o cadastro de ${p.nome}? Isso não pode ser desfeito. (Só é possível se nunca houve agenda nem cobrança; senão, arquive.)`, { titulo: 'Apagar cadastro', ok: 'Apagar', perigo: true }))) return;
      try { await api.del('pacientes/' + id); aviso('Cadastro apagado.'); location.hash = '#/pacientes'; } catch (er) { aviso(er.message, 'erro'); }
      return;
    }
    if (e.target.closest('[data-cobrar]')) return cobrarWhatsApp(p, r.abertos.map((l) => ({ ...l, restante: l.valor - l.pago })), () => ficha(el, id));
    if (e.target.closest('[data-contato]')) return abrirContato(id, p.nome, () => ficha(el, id));
    if (e.target.closest('[data-nova-cobranca]')) return abrirLancamento({ tipo: 'receber', pacienteId: id }, () => ficha(el, id));
    const lc = e.target.closest('[data-lanc]'); if (lc) return detalheLancamento(Number(lc.dataset.lanc), () => ficha(el, id));
  };
}

/** Anonimização (LGPD): explica o que muda e só segue depois de digitar ANONIMIZAR. Sem volta. */
function anonimizar(p) {
  const m = abrirModal({ titulo: 'Anonimizar paciente', corpo: html`<div><p class="erro-form" role="alert" hidden></p>
      <p style="margin-top:0">Use quando o paciente pedir a eliminação dos dados dele (LGPD). <strong>Não tem volta.</strong></p>
      <p class="suave peq"><strong>O que é apagado:</strong> nome, apelido, CPF, nascimento, telefone, e-mail, dados do responsável, observações e <strong>todas as anotações das sessões</strong>.<br>
      <strong>O que fica:</strong> a agenda e os valores financeiros (datas, valores, pagamentos), sem o nome, porque a lei exige guardar registros financeiros. Os <strong>recibos já emitidos não mudam</strong> (são documentos fiscais).</p>
      ${campo({ id: 'confirmacao', rotulo: 'Digite ANONIMIZAR para confirmar', obrig: true, extra: 'autocomplete="off"' })}</div>`,
    acoes: [{ id: 'cancelar', rotulo: 'Cancelar' }, { id: 'ok', rotulo: 'Anonimizar para sempre', classe: 'btn-perigo' }] });
  const f = $('form', m.el);
  m.el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-acao]'); if (!b) return; if (b.dataset.acao === 'cancelar') return m.fechar();
    const x = $('.erro-form', f); x.hidden = true; b.disabled = true;
    try { await api.post(`pacientes/${p.id}/anonimizar`, { confirmacao: dadosForm(f).confirmacao }); m.fechar(); aviso('Paciente anonimizado.'); location.hash = '#/pacientes'; }
    catch (er) { x.textContent = er.message; x.hidden = false; b.disabled = false; }
  });
}

/** Abre uma anotação da lista da ficha: a de sessão pelo vínculo com a sessão, a avulsa pelo próprio registro. */
function abrirNotaDaLista(n, p, depois) {
  const titulo = `Anotação · ${p.apelido || p.nome}`;
  if (n.avulsa) return abrirAnotacao({ pacienteId: p.id, nota: n, titulo, sub: 'Anotação avulsa (sem sessão ligada)', depois });
  return abrirAnotacao({ sessaoId: n.agendamentoId, nota: n, titulo, sub: `${quandoDaNota(n)}`, depois });
}

/* ================================================================= formulário */
function formulario(p, depois) {
  const edit = !!p; const profs = (App.eu.profissionais || []).filter((x) => x.ativo || (p && x.id === p.profissionalId)); const servicos = App.cache.servicos.filter((s) => s.ativo || (p && s.id === p.servicoId));
  const v = p || { tipo: 'individual', modalidade: 'sessao', valorSessao: 0, valorMensal: 0, prazoDias: App.eu.config.prazo_padrao_dias || 0, status: 'ativo', convenioPrazoDias: 30 };
  const respAberto = !!(p && (p.respNome || p.respTelefone || p.respCpf)) || v.tipo === 'infantil';
  const m = abrirModal({ titulo: edit ? 'Editar paciente' : 'Novo paciente', largo: true, corpo: html`<div id="pac-form"><p class="erro-form" role="alert" hidden></p>
    <div class="grade-2">${campo({ id: 'nome', rotulo: 'Nome completo', valor: v.nome || '', obrig: true })}${campo({ id: 'apelido', rotulo: 'Como prefere ser chamado(a)', valor: v.apelido || '', placeholder: 'Opcional' })}</div>
    <div class="grade-3">${campo({ id: 'tipo', rotulo: 'Tipo de atendimento', valor: v.tipo, opcoes: TIPOS })}${campo({ id: 'telefone', rotulo: 'Telefone / WhatsApp', tipo: 'tel', valor: fmtTel(v.telefone), placeholder: '(48) 99999-9999' })}${campo({ id: 'email', rotulo: 'E-mail', tipo: 'email', valor: v.email || '' })}</div>
    <div class="grade-3">${campo({ id: 'cpf', rotulo: 'CPF', valor: fmtCPF(v.cpf), ajuda: 'Necessário para emitir recibo no nome do paciente.' })}${campo({ id: 'nascimento', rotulo: 'Data de nascimento', tipo: 'date', valor: v.nascimento || '' })}${campo({ id: 'desde', rotulo: 'Início do atendimento', tipo: 'date', valor: v.desde || '' })}</div>
    <details class="bloco" id="bloco-resp" ${respAberto ? raw('open') : ''}><summary>Responsável financeiro (quem paga, quando não é o paciente)</summary>
      <div class="grade-3">${campo({ id: 'respNome', rotulo: 'Nome', valor: v.respNome || '' })}${campo({ id: 'respTelefone', rotulo: 'Telefone', tipo: 'tel', valor: fmtTel(v.respTelefone) })}${campo({ id: 'respCpf', rotulo: 'CPF', valor: fmtCPF(v.respCpf), ajuda: 'O recibo sai neste CPF.' })}</div></details>
    <h2 style="margin-top:6px">Como este paciente paga</h2>
    <div class="grade-2">${campo({ id: 'modalidade', rotulo: 'Forma de cobrança', valor: v.modalidade, opcoes: MODALIDADES })}${campo({ id: 'servicoId', rotulo: 'Tipo de atendimento padrão', valor: v.servicoId || '', opcoes: [['', 'Sem tipo definido'], ...servicos.map((s) => [s.id, `${s.nome}${s.valor ? ` · ${brl(s.valor)}` : ''}`])] })}</div>
    <label class="marca" style="margin:4px 0 10px"><input type="checkbox" name="social" ${v.social ? raw('checked') : ''}><span><strong>Preço social</strong> <small class="suave">Atendido com valor reduzido (vulnerabilidade socioeconômica). As sessões já nascem com o valor social do tipo de atendimento. Marca só o preço: não registre o motivo nem documentos.</small></span></label>
    <div data-modal="sessao"><div class="grade-2">${campoDinheiro({ id: 'valorSessao', rotulo: 'Valor da sessão', valor: v.valorSessao, ajuda: 'Deixe em branco para usar o valor do tipo de atendimento (com preço social, o valor social).' })}${campo({ id: 'prazoDias', rotulo: 'Prazo de pagamento (dias após a sessão)', tipo: 'number', valor: v.prazoDias ?? 0, extra: 'min="0" max="365"', ajuda: '0 = vence no dia da sessão.' })}</div></div>
    <div data-modal="mensal"><div class="grade-2">${campoDinheiro({ id: 'valorMensal', rotulo: 'Valor da mensalidade', valor: v.valorMensal, obrig: true })}${campo({ id: 'diaVencimento', rotulo: 'Dia do vencimento', tipo: 'number', valor: v.diaVencimento || '', obrig: true, extra: 'min="1" max="31"' })}</div></div>
    <div data-modal="convenio"><div class="grade-3">${campo({ id: 'convenioNome', rotulo: 'Convênio', valor: v.convenioNome || '', obrig: true, placeholder: 'Ex.: Unimed' })}${campoDinheiro({ id: 'valorSessaoConv', rotulo: 'Valor por sessão', valor: v.valorSessao })}${campo({ id: 'convenioPrazoDias', rotulo: 'Prazo de repasse (dias)', tipo: 'number', valor: v.convenioPrazoDias ?? 30, extra: 'min="0" max="365"' })}</div></div>
    <div class="grade-2">${campo({ id: 'formaPagamento', rotulo: 'Forma de pagamento preferida', valor: v.formaPagamento || '', opcoes: FORMAS })}${profs.length > 1 ? campo({ id: 'profissionalId', rotulo: 'Profissional', valor: v.profissionalId || '', opcoes: [['', 'Sem profissional definida'], ...profs.map((x) => [x.id, x.nome])] }) : ''}</div>
    ${edit ? campo({ id: 'status', rotulo: 'Situação do cadastro', valor: v.status, opcoes: Object.entries(STATUS) }) : ''}
    <p class="aviso-clinico"><strong>Atenção:</strong> use este campo só para o que é administrativo (ex.: "prefere horário de manhã"). O que for das sessões vai em <strong>Anotações das sessões</strong>, na ficha do paciente (espaço próprio, protegido).</p>
    ${campo({ id: 'obs', rotulo: 'Observações administrativas', tipo: 'textarea', valor: v.obs || '' })}</div>`,
    acoes: [{ id: 'cancelar', rotulo: 'Cancelar' }, { id: 'salvar', rotulo: 'Salvar', classe: 'btn-pri' }] });

  const form = $('form', m.el); // o <form> é o do próprio modal (formulários não se aninham)
  const modal = () => form.elements.modalidade.value;
  const alternar = () => { $$('[data-modal]', form).forEach((d) => { d.hidden = d.dataset.modal !== modal(); }); };
  form.elements.modalidade.addEventListener('change', alternar); alternar();
  form.elements.tipo.addEventListener('change', () => { if (form.elements.tipo.value === 'infantil') $('#bloco-resp', form).open = true; });
  const erro = (msg) => { const e = $('.erro-form', form); e.textContent = msg; e.hidden = false; e.scrollIntoView({ block: 'nearest' }); };

  const salvar = async (confirmarDuplicado = false) => {
    const d = dadosForm(form); const mod = d.modalidade;
    const corpo = {
      nome: d.nome, apelido: d.apelido, tipo: d.tipo, telefone: d.telefone, email: d.email, cpf: d.cpf, nascimento: d.nascimento, desde: d.desde,
      respNome: d.respNome, respTelefone: d.respTelefone, respCpf: d.respCpf, social: !!d.social, modalidade: mod, servicoId: d.servicoId ? Number(d.servicoId) : null,
      valorSessao: lerReais(mod === 'convenio' ? d.valorSessaoConv : d.valorSessao) ?? 0, valorMensal: lerReais(d.valorMensal) ?? 0,
      diaVencimento: d.diaVencimento ? Number(d.diaVencimento) : null, prazoDias: d.prazoDias === '' || d.prazoDias == null ? 0 : Number(d.prazoDias),
      convenioNome: d.convenioNome, convenioPrazoDias: d.convenioPrazoDias === '' || d.convenioPrazoDias == null ? null : Number(d.convenioPrazoDias),
      formaPagamento: d.formaPagamento || null, profissionalId: d.profissionalId ? Number(d.profissionalId) : (p ? p.profissionalId : null), status: edit ? d.status : 'ativo', obs: d.obs,
    };
    if (confirmarDuplicado) corpo.confirmarDuplicado = true;
    if (edit && p.versao) corpo.versao = p.versao;   // se outra pessoa salvar antes, o servidor avisa em vez de sobrescrever
    const btn = $('[data-acao="salvar"]', m.el); btn.disabled = true; $('.erro-form', form).hidden = true;
    try {
      let id = p && p.id;
      if (edit) await api.put('pacientes/' + p.id, corpo); else id = (await api.post('pacientes', corpo)).id;
      m.fechar(); aviso(edit ? 'Cadastro atualizado.' : 'Paciente cadastrado.');
      if (!edit) location.hash = '#/pacientes/' + id; else depois && depois();
    } catch (er) {
      if (er.status === 409 && er.dados && er.dados.conflito) {
        if (await confirmar(er.message, { titulo: 'Cadastro alterado por outra pessoa', ok: 'Recarregar a ficha' })) { m.fechar(); depois && depois(); }
      } else if (er.status === 409 && er.dados && er.dados.duplicado) {
        if (await confirmar(`${er.message}`, { titulo: 'Nome repetido', ok: 'Cadastrar mesmo assim' })) return salvar(true);
      } else erro(er.message);
    } finally { btn.disabled = false; }
  };
  m.el.addEventListener('click', (e) => { const b = e.target.closest('[data-acao]'); if (!b) return; if (b.dataset.acao === 'cancelar') m.fechar(); else if (b.dataset.acao === 'salvar') salvar(); });
}
