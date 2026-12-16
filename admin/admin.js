(function () {
  'use strict';

  // API própria do site (PHP + MySQL na Hostinger, mesma origem).
  const config = { apiUrl: '' };

  // Credenciais ficam só no navegador: em sessionStorage (somem ao fechar a aba)
  // por padrão, ou em localStorage (persistem entre sessões) se "Manter-me
  // conectado" for marcado no login. O servidor é quem de fato valida usuário
  // e senha — nada disso fica no código deste site.
  let authHeader = localStorage.getItem('cm_admin_auth') || sessionStorage.getItem('cm_admin_auth') || '';

  function limparSessaoSalva() {
    localStorage.removeItem('cm_admin_auth');
    localStorage.removeItem('cm_admin_papel');
    sessionStorage.removeItem('cm_admin_auth');
    sessionStorage.removeItem('cm_admin_papel');
  }

  // ---------- Utilidades ----------

  const $ = (sel, raiz = document) => raiz.querySelector(sel);
  const $$ = (sel, raiz = document) => Array.from(raiz.querySelectorAll(sel));

  function slugify(str) {
    return (str || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
      .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }
  function gerarId(base, existentes) {
    const raiz = slugify(base) || 'item';
    let candidato = raiz;
    let i = 1;
    while (existentes.includes(candidato)) candidato = `${raiz}-${i++}`;
    return candidato;
  }
  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  const ico = (nome) => `<svg class="ico" aria-hidden="true"><use href="#i-${nome}"/></svg>`;
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  const FUSO = 'America/Sao_Paulo';
  function fmtDataHora(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function fmtData(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('pt-BR', { timeZone: FUSO });
  }
  const diaSP = (d) => d.toLocaleDateString('en-CA', { timeZone: FUSO });
  // "há 5 min", "há 3 h", "ontem", "há 4 dias" ou a data, quando já passou de uma semana.
  function quando(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d)) return '';
    const min = Math.round((Date.now() - d.getTime()) / 60000);
    if (min < 1) return 'agora';
    if (min < 60) return `há ${min} min`;
    const dias = Math.round((new Date(diaSP(new Date())) - new Date(diaSP(d))) / 86400000);
    if (dias === 0) return `há ${Math.round(min / 60)} h`;
    if (dias === 1) return 'ontem';
    if (dias < 7) return `há ${dias} dias`;
    return fmtData(iso);
  }
  function fmtTel(t) {
    const d = String(t || '').replace(/\D/g, '');
    const n = d.length > 11 && d.startsWith('55') ? d.slice(2) : d;
    if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
    if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
    return t || '';
  }
  function linkWhats(t) {
    const d = String(t || '').replace(/\D/g, '');
    return d ? `https://wa.me/${d.length <= 11 ? '55' + d : d}` : '';
  }
  const inicial = (nome) => (String(nome || '?').trim().charAt(0) || '?').toUpperCase();
  function tomDe(texto) {
    let h = 0;
    for (const c of String(texto || '')) h = (h * 31 + c.charCodeAt(0)) % 5;
    return `tom-${h + 1}`;
  }

  // ---------- Chamadas ao servidor ----------

  async function api(caminho, { metodo = 'GET', corpo, padrao = {} } = {}) {
    const cabecalhos = { Authorization: authHeader };
    if (corpo !== undefined) cabecalhos['Content-Type'] = 'application/json';
    const res = await fetch(`${config.apiUrl}/api/${caminho}`, {
      method: metodo, headers: cabecalhos, body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });
    const body = await res.json().catch(() => padrao);
    if (res.status === 401 && logado) {
      sair('Sua sessão expirou. Entre de novo para continuar.');
      throw new Error('Sessão expirada.');
    }
    if (!res.ok) throw new Error(body.message || `Erro (HTTP ${res.status})`);
    return body;
  }
  const apiGetFile = (tipo) => api(`file?path=${tipo}`, { padrao: [] });
  const apiPutFile = (tipo, itens) => api(`file?path=${tipo}`, { metodo: 'PUT', corpo: itens });

  // ---------- Avisos (toasts), confirmação e janelas ----------

  function avisar(texto, tipo = 'ok') {
    const caixa = $('#avisos');
    const el = document.createElement('div');
    el.className = `aviso ${tipo === 'erro' ? 'erro' : ''}`;
    el.setAttribute('role', tipo === 'erro' ? 'alert' : 'status');
    el.innerHTML = `${ico(tipo === 'erro' ? 'alert' : 'ok')}<span>${escapeHtml(texto)}</span>`;
    caixa.appendChild(el);
    while (caixa.children.length > 3) caixa.firstChild.remove();
    const fechar = () => { el.classList.add('saindo'); setTimeout(() => el.remove(), 300); };
    setTimeout(fechar, tipo === 'erro' ? 8000 : 4200);
    el.addEventListener('click', fechar);
  }

  const pilhaModais = [];
  let focoAntes = null;
  function abrirModal(el) {
    if (!pilhaModais.includes(el)) pilhaModais.push(el);
    if (pilhaModais.length === 1) focoAntes = document.activeElement;
    el.hidden = false;
    document.body.classList.add('sem-rolagem');
    const corpo = $('.modal-corpo', el);
    if (corpo) corpo.scrollTop = 0;
    setTimeout(() => {
      const alvo = $('input:not([type=hidden]):not([type=checkbox]):not([disabled]), select, textarea', el) || $('.btn-primary', el);
      if (alvo && window.innerWidth >= 700 && !el.contains(document.activeElement)) alvo.focus();   // no celular não abre o teclado; e nunca rouba o foco de um campo que a pessoa já escolheu
    }, 30);
  }
  function fecharModal(el) {
    if (el.hidden) return;
    el.hidden = true;
    const i = pilhaModais.indexOf(el);
    if (i >= 0) pilhaModais.splice(i, 1);
    if (!pilhaModais.length) {
      document.body.classList.remove('sem-rolagem');
      if (focoAntes && document.contains(focoAntes)) focoAntes.focus();
    }
    if (el.id === 'modalConfirmar' && el._resolver) { const r = el._resolver; el._resolver = null; r(false); }
  }
  // Janelas de "só leitura" fecham ao clicar no fundo; formulários não (para não perder o que foi digitado).
  const FECHAM_NO_FUNDO = ['modalContatoDetalhe', 'modalDiagnosticoDetalhe', 'modalConfirmar'];
  document.addEventListener('click', (e) => {
    const modal = e.target.closest('.admin-modal');
    if (!modal) return;
    if (e.target.closest('[data-fechar]') || (e.target === modal && FECHAM_NO_FUNDO.includes(modal.id))) fecharModal(modal);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!$('#folhaMais').hidden) { fecharFolha(); return; }
      const topo = pilhaModais[pilhaModais.length - 1];
      if (topo) { fecharModal(topo); return; }
      fecharMenus();
    }
    if (e.key === 'Tab') {   // mantém o foco dentro da janela aberta
      const topo = pilhaModais[pilhaModais.length - 1];
      if (!topo) return;
      const focaveis = $$('a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled])', topo).filter((x) => x.offsetParent !== null);
      if (!focaveis.length) return;
      const primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    }
  });

  function confirmar({ titulo = 'Confirmar', texto = '', ok = 'Confirmar', perigo = false } = {}) {
    const modal = $('#modalConfirmar');
    $('#confirmarTitulo').textContent = titulo;
    $('#confirmarTexto').textContent = texto;
    const sim = $('#confirmarSim');
    sim.textContent = ok;
    sim.className = `btn ${perigo ? 'btn-perigo' : 'btn-primary'}`;
    return new Promise((resolve) => {
      modal._resolver = resolve;
      abrirModal(modal);
      setTimeout(() => $('#confirmarNao').focus(), 40);
    });
  }
  $('#confirmarSim').addEventListener('click', () => {
    const modal = $('#modalConfirmar');
    const r = modal._resolver; modal._resolver = null;
    fecharModal(modal);
    if (r) r(true);
  });
  $('#confirmarNao').addEventListener('click', () => fecharModal($('#modalConfirmar')));

  // Menus "⋯" de cada item da lista.
  function fecharMenus(exceto) {
    $$('.menu-lista:not([hidden])').forEach((m) => {
      if (m === exceto) return;
      m.hidden = true;
      const b = m.previousElementSibling;
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  }
  document.addEventListener('click', (e) => {
    const botao = e.target.closest('[data-menu]');
    if (botao) {
      const lista = botao.nextElementSibling;
      const abrir = lista.hidden;
      fecharMenus(lista);
      lista.hidden = !abrir;
      botao.setAttribute('aria-expanded', String(abrir));
      return;
    }
    if (!e.target.closest('.menu-lista')) fecharMenus();
  });

  const menuItem = (acao, icone, rotulo, perigo = false) => `<button type="button" role="menuitem" data-acao="${acao}"${perigo ? ' class="perigo"' : ''}>${ico(icone)}<span>${rotulo}</span></button>`;
  const menuHtml = (itens) => `<div class="menu"><button type="button" class="ib" data-menu aria-haspopup="menu" aria-expanded="false" aria-label="Mais ações" title="Mais ações">${ico('more')}</button><div class="menu-lista" role="menu" hidden>${itens}</div></div>`;

  // Um único ouvinte por lista (as linhas são redesenhadas, os ouvintes não se acumulam).
  function ligarLista(lista, acoes) {
    lista.addEventListener('click', (e) => {
      const alvo = e.target.closest('[data-acao]');
      if (!alvo || !lista.contains(alvo)) return;
      const item = alvo.closest('.item');
      const fn = acoes[alvo.dataset.acao];
      if (!fn || !item) return;
      e.preventDefault();
      fecharMenus();
      fn(item.dataset.id, item, alvo);
    });
  }

  // Estados de uma lista: carregando, vazia, com erro.
  function mostrarCarregando(lista, n = 3) {
    lista.innerHTML = Array.from({ length: n }, () => '<div class="esqueleto"></div>').join('');
  }
  function mostrarVazio(lista, { icone = 'inbox', titulo, texto, acao = '' }) {
    lista.innerHTML = `<div class="vazio"><span class="vazio-icone">${ico(icone)}</span><h4>${escapeHtml(titulo)}</h4><p>${escapeHtml(texto || '')}</p>${acao}</div>`;
  }
  function mostrarErro(lista, mensagem, recarregar) {
    lista.innerHTML = `<div class="vazio erro"><span class="vazio-icone">${ico('alert')}</span><h4>Não foi possível carregar</h4><p>${escapeHtml(mensagem)}</p><button type="button" class="btn btn-outline btn-sm" data-tentar>Tentar de novo</button></div>`;
    $('[data-tentar]', lista).addEventListener('click', recarregar);
  }
  function girar(botao, ligado) { if (botao) botao.classList.toggle('girando', ligado); }

  // ---------- Login ----------

  const loginScreen = $('#loginScreen');
  const painel = $('#painel');
  const loginForm = $('#loginForm');
  const userInput = $('#userInput');
  const passInput = $('#passInput');
  const loginFeedback = $('#loginFeedback');
  const btnEntrar = $('#btnEntrar');

  let logado = false;
  let tentativasFalhas = 0;
  let bloqueadoAte = 0;

  $('#btnVerSenha').addEventListener('click', (e) => {
    const mostrar = passInput.type === 'password';
    passInput.type = mostrar ? 'text' : 'password';
    e.currentTarget.textContent = mostrar ? 'Ocultar' : 'Mostrar';
    e.currentTarget.setAttribute('aria-pressed', String(mostrar));
    e.currentTarget.setAttribute('aria-label', mostrar ? 'Ocultar a senha' : 'Mostrar a senha');
  });

  function nomeDoLogin() {
    try { return atob(authHeader.replace(/^Basic /, '')).split(':')[0] || ''; } catch { return ''; }
  }
  function entrarNoPainel() {
    logado = true;
    loginScreen.hidden = true;
    painel.hidden = false;
    const nome = nomeDoLogin() || 'Administrador';
    $('#usuarioNome').textContent = nome;
    $('#usuarioInicial').textContent = inicial(nome);
    atualizarSaudacao();
    mostrarSecao(secaoDoHash());
    carregarTudo();
    document.dispatchEvent(new CustomEvent('cm:logado'));
  }

  async function tentarEntrar(e) {
    e.preventDefault();

    if (Date.now() < bloqueadoAte) {
      const segundos = Math.ceil((bloqueadoAte - Date.now()) / 1000);
      loginFeedback.textContent = `Muitas tentativas. Aguarde ${segundos}s e tente de novo.`;
      loginFeedback.className = 'admin-feedback error';
      return;
    }

    btnEntrar.disabled = true;
    loginFeedback.textContent = 'Verificando...';
    loginFeedback.className = 'admin-feedback';

    const tentativaAuth = `Basic ${btoa(`${userInput.value.trim()}:${passInput.value}`)}`;

    try {
      const res = await fetch(`${config.apiUrl}/api/login`, { headers: { Authorization: tentativaAuth } });

      if (res.status === 401) {
        tentativasFalhas += 1;
        if (tentativasFalhas >= 5) {
          bloqueadoAte = Date.now() + 30000;
          tentativasFalhas = 0;
          throw new Error('Muitas tentativas incorretas. Aguarde 30s e tente de novo.');
        }
        throw new Error('Usuário ou senha inválidos.');
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || `Não foi possível falar com o servidor (HTTP ${res.status}).`);
      }

      const dadosSessao = await res.json().catch(() => ({}));
      if (dadosSessao.papel && dadosSessao.papel !== 'admin') {
        loginFeedback.textContent = 'Este login é para clientes — redirecionando para o portal...';
        loginFeedback.className = 'admin-feedback';
        if (dadosSessao.papel === 'cliente' && dadosSessao.clienteId) {
          location.href = '../portal/index.html';
        } else if (dadosSessao.papel === 'dashboard' && dadosSessao.relatorioId) {
          location.href = `../portal/relatorio.html?id=${encodeURIComponent(dadosSessao.relatorioId)}`;
        } else {
          location.href = '../portal/index.html';
        }
        return;
      }

      authHeader = tentativaAuth;
      const armazenamento = $('#manterConectado')?.checked ? localStorage : sessionStorage;
      armazenamento.setItem('cm_admin_auth', authHeader);

      tentativasFalhas = 0;
      loginFeedback.textContent = '';
      passInput.value = '';
      entrarNoPainel();
    } catch (err) {
      if (err instanceof TypeError) {
        // fetch() falhou antes de receber qualquer resposta: rede, CORS, DNS, etc.
        loginFeedback.textContent = `Não foi possível conectar ao servidor (${err.message}). Veja o console (F12) para mais detalhes.`;
        console.error('Erro de rede ao conectar no servidor do painel:', err);
      } else {
        loginFeedback.textContent = err.message;
      }
      loginFeedback.className = 'admin-feedback error';
    } finally {
      btnEntrar.disabled = false;
    }
  }

  loginForm.addEventListener('submit', tentarEntrar);

  function sair(mensagem) {
    authHeader = '';
    logado = false;
    limparSessaoSalva();
    painel.hidden = true;
    loginScreen.hidden = false;
    passInput.value = '';
    pilhaModais.slice().forEach(fecharModal);
    fecharFolha();
    if (mensagem) { loginFeedback.textContent = mensagem; loginFeedback.className = 'admin-feedback error'; }
    else { loginFeedback.textContent = ''; }
    document.title = 'Painel Administrativo | CM Soluções Financeiras';
    userInput.focus();
  }
  $('#btnSair').addEventListener('click', () => sair());
  $('#btnSairMobile').addEventListener('click', () => sair());

  // ---------- Esqueci minha senha / redefinir senha ----------
  // O servidor sempre manda o e-mail de redefinição pra uma caixa fixa combinada
  // com a CM (não existe e-mail por usuário aqui) — esta tela só pede o usuário.

  const btnEsqueciSenha = $('#btnEsqueciSenha');
  const btnCancelarEsqueciSenha = $('#btnCancelarEsqueciSenha');
  const formEsqueciSenha = $('#formEsqueciSenha');
  const esqueciFeedback = $('#esqueciFeedback');
  const resetScreen = $('#resetScreen');
  const resetSub = $('#resetSub');
  const formRedefinirSenha = $('#formRedefinirSenha');
  const resetFeedback = $('#resetFeedback');

  btnEsqueciSenha.addEventListener('click', () => {
    loginForm.hidden = true;
    btnEsqueciSenha.hidden = true;
    formEsqueciSenha.hidden = false;
    $('#esqUsuario').value = userInput.value.trim();
    $('#esqUsuario').focus();
  });

  btnCancelarEsqueciSenha.addEventListener('click', () => {
    formEsqueciSenha.hidden = true;
    loginForm.hidden = false;
    btnEsqueciSenha.hidden = false;
    esqueciFeedback.textContent = '';
    esqueciFeedback.className = 'admin-feedback';
  });

  formEsqueciSenha.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = $('#esqUsuario').value.trim();
    const website = $('#esqWebsite').value; // campo-armadilha anti-bot
    const btn = $('button[type="submit"]', formEsqueciSenha);
    btn.disabled = true;
    esqueciFeedback.textContent = 'Enviando...';
    esqueciFeedback.className = 'admin-feedback';
    try {
      const res = await fetch(`${config.apiUrl}/api/esqueci-senha`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, website }),
      });
      const body = await res.json().catch(() => ({}));
      esqueciFeedback.textContent = body.message || 'Se o usuário existir, um e-mail de redefinição foi enviado.';
      esqueciFeedback.className = 'admin-feedback success';
    } catch (err) {
      esqueciFeedback.textContent = 'Não foi possível falar com o servidor. Tente de novo em instantes.';
      esqueciFeedback.className = 'admin-feedback error';
    } finally {
      btn.disabled = false;
    }
  });

  // Link que vem no e-mail de redefinição: ?resetUser=...&resetToken=...
  const paramsUrl = new URLSearchParams(location.search);
  const resetUser = paramsUrl.get('resetUser');
  const resetToken = paramsUrl.get('resetToken');
  if (resetUser && resetToken) {
    loginScreen.hidden = true;
    resetScreen.hidden = false;
    resetSub.textContent = `Escolha uma senha nova para o usuário "${resetUser}".`;

    formRedefinirSenha.addEventListener('submit', async (e) => {
      e.preventDefault();
      const novaSenha = $('#novaSenha').value;
      const confirma = $('#novaSenhaConfirma').value;
      if (novaSenha !== confirma) {
        resetFeedback.textContent = 'As senhas não coincidem.';
        resetFeedback.className = 'admin-feedback error';
        return;
      }
      const btn = $('button[type="submit"]', formRedefinirSenha);
      btn.disabled = true;
      resetFeedback.textContent = 'Salvando...';
      resetFeedback.className = 'admin-feedback';
      try {
        const res = await fetch(`${config.apiUrl}/api/redefinir-senha`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: resetUser, token: resetToken, novaSenha }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.message || 'Não foi possível redefinir a senha.');
        resetFeedback.textContent = 'Senha redefinida! Você já pode entrar com a senha nova.';
        resetFeedback.className = 'admin-feedback success';
        history.replaceState(null, '', location.pathname);
        setTimeout(() => {
          resetScreen.hidden = true;
          loginScreen.hidden = false;
          userInput.value = resetUser;
          passInput.focus();
        }, 1800);
      } catch (err) {
        resetFeedback.textContent = err.message;
        resetFeedback.className = 'admin-feedback error';
      } finally {
        btn.disabled = false;
      }
    });
  }

  // Se já existe uma sessão salva (reentrou na aba, ou marcou "Manter-me
  // conectado" numa visita anterior), reentra direto — exceto se a tela de
  // redefinição de senha estiver aberta (link do e-mail tem prioridade).
  if (!(resetUser && resetToken) && authHeader) {
    fetch(`${config.apiUrl}/api/login`, { headers: { Authorization: authHeader } })
      .then(async (res) => {
        if (!res.ok) { limparSessaoSalva(); authHeader = ''; return; }
        const dadosSessao = await res.json().catch(() => ({}));
        if (dadosSessao.papel && dadosSessao.papel !== 'admin') { limparSessaoSalva(); authHeader = ''; return; }
        entrarNoPainel();
      })
      .catch(() => {});
  }

  // ---------- Navegação entre as seções ----------

  const SECOES = {
    visao: { titulo: 'Visão geral', recarregar: () => carregarTudo(true) },
    infoprodutos: { titulo: 'Infoprodutos', recarregar: () => recarregarInfoprodutos() },
    conteudos: { titulo: 'Conteúdos', recarregar: () => carregarConteudos() },
    instagram: { titulo: 'Instagram', recarregar: () => document.dispatchEvent(new CustomEvent('cm:recarregar', { detail: 'instagram' })) },
    contatos: { titulo: 'Contatos', recarregar: () => carregarContatos() },
    diagnosticos: { titulo: 'Diagnósticos', recarregar: () => { carregarDiagnosticos(); document.dispatchEvent(new CustomEvent('cm:recarregar', { detail: 'diagnosticos' })); } },
    clientes: { titulo: 'Clientes', recarregar: () => carregarClientes() },
    usuarios: { titulo: 'Usuários', recarregar: () => carregarUsuarios() },
    consultorio: { titulo: 'Portal CLINCM', recarregar: () => document.dispatchEvent(new CustomEvent('cm:recarregar', { detail: 'consultorio' })) },
    chamados: { titulo: 'Chamados', recarregar: () => document.dispatchEvent(new CustomEvent('cm:recarregar', { detail: 'chamados' })) },
  };
  const NAS_ABAS = ['visao', 'contatos', 'diagnosticos', 'conteudos'];
  let secaoAtual = 'visao';

  const secaoDoHash = () => { const h = location.hash.replace(/^#/, ''); return SECOES[h] ? h : 'visao'; };

  function mostrarSecao(nome) {
    secaoAtual = nome;
    $$('.pagina').forEach((p) => { p.hidden = p.id !== `tab-${nome}`; });
    $$('[data-tab]').forEach((a) => {
      if (a.dataset.tab === nome) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    const mais = $('#btnMais');
    if (NAS_ABAS.includes(nome)) mais.removeAttribute('aria-current'); else mais.setAttribute('aria-current', 'page');
    $('#topoTitulo').textContent = SECOES[nome].titulo;
    atualizarTitulo();
    fecharFolha();
    fecharMenus();
    window.scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent('cm:aba', { detail: nome }));
  }
  window.addEventListener('hashchange', () => { if (logado) mostrarSecao(secaoDoHash()); });

  function atualizarTitulo() {
    const novos = contagemNovos();
    document.title = `${novos ? `(${novos}) ` : ''}${SECOES[secaoAtual].titulo} | Painel CM`;
  }

  $('#btnTopoAtualizar').addEventListener('click', () => SECOES[secaoAtual].recarregar());
  $('#btnAtualizarTudo').addEventListener('click', () => carregarTudo(true));

  // Folha "Mais" (celular): copia os itens do menu lateral.
  function montarFolha() {
    const grade = $('#folhaGrade');
    grade.innerHTML = $$('#menuPrincipal .nav-item').map((a) => {
      const aba = a.dataset.tab;
      const icone = a.querySelector('use').getAttribute('href').slice(1).replace(/^i-/, '');
      return `<a class="folha-item" href="#${aba}" data-tab="${aba}">${ico(icone)}<span>${escapeHtml(a.querySelector('span').textContent)}</span>${['contatos', 'diagnosticos', 'chamados'].includes(aba) ? `<b class="nav-cont" data-cont="${aba}" hidden></b>` : ''}${aba === 'infoprodutos' ? '<i class="nav-ponto" data-sujo="infoprodutos" hidden></i>' : ''}</a>`;
    }).join('');
  }
  function abrirFolha() { const f = $('#folhaMais'); f.hidden = false; $('#btnMais').setAttribute('aria-expanded', 'true'); document.body.classList.add('sem-rolagem'); }
  function fecharFolha() { const f = $('#folhaMais'); if (f.hidden) return; f.hidden = true; $('#btnMais').setAttribute('aria-expanded', 'false'); if (!pilhaModais.length) document.body.classList.remove('sem-rolagem'); }
  $('#btnMais').addEventListener('click', abrirFolha);
  $('#folhaMais').addEventListener('click', (e) => { if (e.target.id === 'folhaMais' || e.target.closest('a')) fecharFolha(); });
  montarFolha();

  // ---------- Contadores de "novos" e visão geral ----------

  const carregou = { infoprodutos: false, conteudos: false, contatos: false, diagnosticos: false, clientes: false, usuarios: false };
  // contadores vindos de outros arquivos (hoje: chamados aguardando a CM, de chamados.js)
  const extras = { chamados: 0 };
  const contagemNovos = () => contatosState.itens.filter((c) => !c.lido).length + diagnosticosState.itens.filter((d) => !d.lido).length + extras.chamados;

  function atualizarContadores() {
    const porTipo = { contatos: contatosState.itens.filter((c) => !c.lido).length, diagnosticos: diagnosticosState.itens.filter((d) => !d.lido).length, ...extras };
    $$('[data-cont]').forEach((b) => {
      const n = porTipo[b.dataset.cont] || 0;
      b.hidden = n === 0;
      b.textContent = n > 99 ? '99+' : String(n);
      b.setAttribute('aria-label', `${n} novos`);
    });
    atualizarTitulo();
  }

  function atualizarSaudacao() {
    const h = Number(new Date().toLocaleString('pt-BR', { timeZone: FUSO, hour: '2-digit', hour12: false })) % 24;
    $('#saudacao').textContent = `${h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}! Veja o que chegou e o que precisa da sua atenção.`;
  }

  function atualizarResumo() {
    atualizarContadores();
    const n = (ok, valor) => (ok ? String(valor) : '—');
    const novosC = contatosState.itens.filter((c) => !c.lido).length;
    const novosD = diagnosticosState.itens.filter((d) => !d.lido).length;
    const sit = { publicado: 0, rascunho: 0, agendado: 0 };
    conteudosState.itens.forEach((p) => { sit[situacaoChave(p)] += 1; });
    const ativos = state.infoprodutos.items.filter((i) => i.ativo !== false).length;
    const relatorios = clientesState.itens.reduce((s, c) => s + (c.qtdRelatorios || 0), 0);
    const cartoes = [
      { href: '#contatos', icone: 'mail', num: n(carregou.contatos, novosC), rotulo: novosC === 1 ? 'Contato novo' : 'Contatos novos', nota: carregou.contatos ? `${contatosState.itens.length} no total` : 'carregando…', destaque: novosC > 0 },
      { href: '#diagnosticos', icone: 'clipboard', num: n(carregou.diagnosticos, novosD), rotulo: novosD === 1 ? 'Diagnóstico novo' : 'Diagnósticos novos', nota: carregou.diagnosticos ? `${diagnosticosState.itens.length} no total` : 'carregando…', destaque: novosD > 0 },
      { href: '#conteudos', icone: 'file', num: n(carregou.conteudos, sit.publicado), rotulo: 'Publicações no ar', nota: carregou.conteudos ? `${plural(sit.rascunho, 'rascunho', 'rascunhos')}${sit.agendado ? ` · ${plural(sit.agendado, 'agendada', 'agendadas')}` : ''}` : 'carregando…' },
      { href: '#infoprodutos', icone: 'package', num: n(carregou.infoprodutos, ativos), rotulo: 'Infoprodutos ativos', nota: carregou.infoprodutos ? `${state.infoprodutos.items.length} cadastrados` : 'carregando…' },
      { href: '#clientes', icone: 'folder', num: n(carregou.clientes, clientesState.itens.length), rotulo: 'Clientes', nota: carregou.clientes ? plural(relatorios, 'relatório', 'relatórios') : 'carregando…' },
      { href: '#usuarios', icone: 'users', num: n(carregou.usuarios, usuariosState.itens.length), rotulo: 'Acessos extras', nota: carregou.usuarios ? 'clientes e dashboards' : 'carregando…' },
    ];
    $('#resumoCartoes').innerHTML = cartoes.map((c) => `
      <a class="resumo-cartao ${c.destaque ? 'destaque' : ''}" href="${c.href}">
        <span class="resumo-icone">${ico(c.icone)}</span>
        <span class="resumo-num">${c.num}</span>
        <span class="resumo-rotulo">${escapeHtml(c.rotulo)}</span>
        <span class="resumo-nota">${escapeHtml(c.nota)}</span>
      </a>`).join('');

    // "O que chegou": os novos primeiro; se houver poucos, completa com os mais recentes já lidos.
    const todos = [
      ...contatosState.itens.map((c) => ({ tipo: 'contato', id: c.id, nome: c.nome, empresa: c.empresa, linha: c.interesse || 'Contato pelo site', criadoEm: c.criadoEm, lido: !!c.lido })),
      ...diagnosticosState.itens.map((d) => ({ tipo: 'diagnostico', id: d.id, nome: d.nome, empresa: d.empresa, linha: 'Respondeu o CM Diagnóstico', criadoEm: d.criadoEm, lido: !!d.lido })),
    ].sort((a, b) => String(b.criadoEm || '').localeCompare(String(a.criadoEm || '')));
    const novos = todos.filter((t) => !t.lido);
    const mostrar = novos.slice(0, 6);
    if (mostrar.length < 4) mostrar.push(...todos.filter((t) => t.lido).slice(0, 4 - mostrar.length));
    $('#chegouNota').textContent = novos.length ? plural(novos.length, 'novo', 'novos') : '';
    const alvo = $('#resumoChegou');
    if (!carregou.contatos && !carregou.diagnosticos) mostrarCarregando(alvo, 3);
    else if (!mostrar.length) alvo.innerHTML = `<div class="vazio"><span class="vazio-icone">${ico('inbox')}</span><h4>Nada por aqui ainda</h4><p>Quando alguém enviar o formulário ou responder o diagnóstico, aparece aqui.</p></div>`;
    else {
      alvo.innerHTML = (novos.length ? '' : `<p class="admin-field-hint" style="margin:0 0 4px">${ico('ok').replace('class="ico"', 'class="ico" style="width:16px;height:16px;vertical-align:-3px;color:var(--p-ok)"')} Tudo em dia. Estes são os mais recentes:</p>`)
        + mostrar.map((t) => `
        <article class="item ${t.lido ? '' : 'novo'}" data-id="${escapeHtml(t.id)}" data-tipo="${t.tipo}">
          <span class="item-avatar ${tomDe(t.nome)}">${ico(t.tipo === 'contato' ? 'mail' : 'clipboard')}</span>
          <button type="button" class="item-corpo" data-acao="abrir-${t.tipo}">
            <div class="item-titulo"><span class="item-titulo-texto">${escapeHtml(t.nome)}${t.empresa ? ` <small>— ${escapeHtml(t.empresa)}</small>` : ''}</span></div>
            <div class="item-sub">${escapeHtml(t.linha)} · ${escapeHtml(quando(t.criadoEm))}</div>
          </button>
          <span></span>
        </article>`).join('');
    }
  }
  ligarLista($('#resumoChegou'), {
    'abrir-contato': (id) => abrirDetalheContato(id),
    'abrir-diagnostico': (id) => abrirDetalheDiagnostico(id),
  });

  function carregarTudo(avisarAoFim) {
    girar($('#btnAtualizarTudo'), true);
    // Infoprodutos com alterações ainda não salvas não são recarregados (senão o que foi digitado se perderia).
    const tarefas = [state.infoprodutos.dirty ? Promise.resolve() : carregarInfoprodutos(), carregarConteudos(), carregarClientes(), carregarUsuarios(), carregarDiagnosticos(), carregarContatos()];
    Promise.allSettled(tarefas).then(() => { girar($('#btnAtualizarTudo'), false); if (avisarAoFim === true) avisar('Tudo atualizado.'); });
  }

  // ---------- Infoprodutos (lista de itens do site, salva de uma vez) ----------

  const state = { infoprodutos: { items: [], dirty: false, editId: null } };

  function marcarDirty(valor) {
    state.infoprodutos.dirty = valor;
    $('#barraSalvarInfoprodutos').hidden = !valor;
    $('#tab-infoprodutos').classList.toggle('sujo', valor);
    $$('[data-sujo="infoprodutos"]').forEach((p) => { p.hidden = !valor; });
  }
  window.addEventListener('beforeunload', (e) => {
    if (state.infoprodutos.dirty) { e.preventDefault(); e.returnValue = ''; }
  });

  async function carregarInfoprodutos() {
    const lista = $('#listaInfoprodutos');
    mostrarCarregando(lista);
    girar($('#btnRecarregarInfoprodutos'), true);
    try {
      state.infoprodutos.items = await apiGetFile('infoprodutos');
      carregou.infoprodutos = true;
      marcarDirty(false);
      renderLista();
    } catch (err) {
      if (!logado) return;
      mostrarErro(lista, err.message, carregarInfoprodutos);
    } finally {
      girar($('#btnRecarregarInfoprodutos'), false);
      atualizarResumo();
    }
  }
  // Pergunta antes de descartar o que ainda não foi salvo.
  async function recarregarInfoprodutos() {
    if (state.infoprodutos.dirty) {
      const ok = await confirmar({ titulo: 'Descartar alterações?', texto: 'Recarregar a lista descarta as alterações que você ainda não salvou.', ok: 'Descartar e recarregar', perigo: true });
      if (!ok) return;
    }
    return carregarInfoprodutos();
  }

  function renderLista() {
    const lista = $('#listaInfoprodutos');
    const itens = state.infoprodutos.items;
    if (itens.length === 0) {
      mostrarVazio(lista, { icone: 'package', titulo: 'Nenhum infoproduto ainda', texto: 'Cadastre planilhas, e-books e outros materiais para aparecerem na página inicial do site.', acao: '<button type="button" class="btn btn-primary btn-sm" data-acao-vazio="novo">Cadastrar o primeiro</button>' });
      $('[data-acao-vazio="novo"]', lista).addEventListener('click', () => abrirModalInfoproduto(null));
      return;
    }
    lista.innerHTML = itens.map((item) => {
      const ativo = item.ativo !== false;
      const gratis = item.tipo === 'gratis';
      const tipoLabel = gratis ? 'Grátis' : (item.precoLabel || 'Pago');
      return `
        <article class="item ${ativo ? '' : 'inativo'}" data-id="${escapeHtml(item.id)}">
          <span class="item-avatar emoji" aria-hidden="true">${escapeHtml(item.icone || '📦')}</span>
          <button type="button" class="item-corpo" data-acao="editar">
            <div class="item-titulo"><span class="item-titulo-texto">${escapeHtml(item.nome)}</span></div>
            <div class="item-sub duas">${escapeHtml(item.descricao)}</div>
            <div class="item-meta"><span class="etq ${gratis ? 'etq-ok' : 'etq-info'}">${escapeHtml(tipoLabel)}</span>${ativo ? '' : '<span class="etq">Oculto no site</span>'}</div>
          </button>
          <div class="item-acoes">
            <button type="button" class="mini-sw" role="switch" aria-checked="${ativo}" aria-label="Visível no site" title="${ativo ? 'Visível no site' : 'Oculto no site'}" data-acao="alternar-ativo"></button>
            ${menuHtml(menuItem('editar', 'edit', 'Editar') + menuItem('remover', 'trash', 'Remover da lista', true))}
          </div>
        </article>`;
    }).join('');
  }
  ligarLista($('#listaInfoprodutos'), {
    editar: (id) => abrirModalInfoproduto(id),
    'alternar-ativo': (id) => {
      const item = state.infoprodutos.items.find((i) => i.id === id);
      if (!item) return;
      item.ativo = item.ativo === false;
      marcarDirty(true);
      renderLista();
    },
    remover: async (id) => {
      const item = state.infoprodutos.items.find((i) => i.id === id);
      if (!item) return;
      const ok = await confirmar({ titulo: 'Remover da lista?', texto: `"${item.nome}" sai da lista. A mudança só vai ao ar depois de clicar em "Salvar alterações".`, ok: 'Remover', perigo: true });
      if (!ok) return;
      state.infoprodutos.items = state.infoprodutos.items.filter((i) => i.id !== id);
      marcarDirty(true);
      renderLista();
      atualizarResumo();
    },
  });

  $('#btnRecarregarInfoprodutos').addEventListener('click', () => recarregarInfoprodutos());
  $('#btnDescartarInfoprodutos').addEventListener('click', () => recarregarInfoprodutos());

  async function salvarInfoprodutos() {
    const botao = $('#btnSalvarInfoprodutos');
    botao.disabled = true;
    botao.setAttribute('aria-busy', 'true');
    try {
      await apiPutFile('infoprodutos', state.infoprodutos.items);
      marcarDirty(false);
      avisar('Alterações salvas! Já estão no ar.');
      atualizarResumo();
    } catch (err) {
      avisar(err.message, 'erro');
    } finally {
      botao.disabled = false;
      botao.removeAttribute('aria-busy');
    }
  }
  $('#btnSalvarInfoprodutos').addEventListener('click', salvarInfoprodutos);

  // Modal de infoproduto
  const modalInfoproduto = $('#modalInfoproduto');
  const formInfoproduto = $('#formInfoproduto');
  const ipTipo = $('#ipTipo');

  function atualizarCamposInfoproduto() {
    const gratis = ipTipo.value === 'gratis';
    $('#campoPreco').hidden = gratis;
    $('#ipPreco').required = !gratis;
    $('#labelIpLink').textContent = gratis ? 'Caminho do arquivo *' : 'Link de checkout na Hotmart *';
    $('#ipLink').placeholder = gratis ? 'assets/downloads/minha-planilha.csv' : 'https://pay.hotmart.com/XXXXXXX';
    $('#hintIpLink').hidden = !gratis;
  }
  ipTipo.addEventListener('change', atualizarCamposInfoproduto);

  function abrirModalInfoproduto(id) {
    state.infoprodutos.editId = id || null;
    const item = id ? state.infoprodutos.items.find((i) => i.id === id) : null;
    $('#modalInfoprodutoTitulo').textContent = item ? 'Editar infoproduto' : 'Novo infoproduto';
    $('#ipNome').value = item?.nome || '';
    $('#ipDescricao').value = item?.descricao || '';
    $('#ipIcone').value = item?.icone || '';
    ipTipo.value = item?.tipo || 'gratis';
    $('#ipPreco').value = item?.precoLabel || '';
    $('#ipLink').value = item?.link || '';
    $('#ipAtivo').checked = item ? item.ativo !== false : true;
    atualizarCamposInfoproduto();
    abrirModal(modalInfoproduto);
  }
  $('#btnNovoInfoproduto').addEventListener('click', () => abrirModalInfoproduto(null));
  $('#atalhoInfoproduto').addEventListener('click', () => { location.hash = '#infoprodutos'; abrirModalInfoproduto(null); });
  $('#btnCancelarInfoproduto').addEventListener('click', () => fecharModal(modalInfoproduto));

  formInfoproduto.addEventListener('submit', (e) => {
    e.preventDefault();
    const gratis = ipTipo.value === 'gratis';
    const dados = {
      nome: $('#ipNome').value.trim(),
      descricao: $('#ipDescricao').value.trim(),
      icone: $('#ipIcone').value.trim() || '📦',
      tipo: ipTipo.value,
      precoLabel: gratis ? 'Grátis' : $('#ipPreco').value.trim(),
      link: $('#ipLink').value.trim(),
      ativo: $('#ipAtivo').checked,
    };

    const itens = state.infoprodutos.items;
    if (state.infoprodutos.editId) {
      const idx = itens.findIndex((i) => i.id === state.infoprodutos.editId);
      itens[idx] = { ...itens[idx], ...dados };
    } else {
      const id = gerarId(dados.nome, itens.map((i) => i.id));
      itens.push({ id, ...dados });
    }

    marcarDirty(true);
    renderLista();
    atualizarResumo();
    fecharModal(modalInfoproduto);
    avisar('Item atualizado na lista. Clique em "Salvar alterações" para publicar.');
  });

  // ---------- Conteúdos (publicações do site: artigos e páginas de venda) ----------

  const conteudosState = { itens: [], busca: '', situacao: '', tipo: '' };

  function situacaoChave(p) {
    if (p.status !== 'publicado') return 'rascunho';
    return p.publicadoEm && new Date(p.publicadoEm) > new Date() ? 'agendado' : 'publicado';
  }
  const SITUACAO_ROTULO = { publicado: 'Publicado', agendado: 'Agendado', rascunho: 'Rascunho' };
  const SITUACAO_ETQ = { publicado: 'etq-ok', agendado: 'etq-aten', rascunho: '' };

  async function carregarConteudos() {
    const lista = $('#listaConteudos');
    mostrarCarregando(lista);
    girar($('#btnRecarregarConteudos'), true);
    try {
      conteudosState.itens = await api('admin/posts', { padrao: [] });
      carregou.conteudos = true;
      renderListaConteudos();
    } catch (err) {
      if (!logado) return;
      mostrarErro(lista, err.message, carregarConteudos);
    } finally {
      girar($('#btnRecarregarConteudos'), false);
      atualizarResumo();
    }
  }

  function renderListaConteudos() {
    const lista = $('#listaConteudos');
    const { busca, situacao, tipo } = conteudosState;
    const termo = slugify(busca).replace(/-/g, ' ');
    const itens = conteudosState.itens.filter((p) => {
      if (tipo && p.tipo !== tipo) return false;
      if (situacao && situacaoChave(p) !== situacao) return false;
      if (termo && !slugify(`${p.titulo} ${p.categoria || ''}`).replace(/-/g, ' ').includes(termo)) return false;
      return true;
    });
    if (conteudosState.itens.length === 0) {
      mostrarVazio(lista, { icone: 'file', titulo: 'Nenhuma publicação ainda', texto: 'Escreva artigos, manuais ou uma página de venda e publique no site.', acao: '<a class="btn btn-primary btn-sm" href="conteudo.html">Escrever a primeira</a>' });
      return;
    }
    if (itens.length === 0) {
      mostrarVazio(lista, { icone: 'search', titulo: 'Nada encontrado', texto: 'Nenhuma publicação combina com a busca e os filtros escolhidos.', acao: '<button type="button" class="btn btn-outline btn-sm" data-limpar>Limpar filtros</button>' });
      $('[data-limpar]', lista).addEventListener('click', () => {
        Object.assign(conteudosState, { busca: '', situacao: '', tipo: '' });
        $('#buscaConteudos').value = '';
        $$('#chipsSituacaoConteudos .chip, #chipsTipoConteudos .chip').forEach((c) => c.classList.toggle('ativo', c.dataset.valor === ''));
        renderListaConteudos();
      });
      return;
    }
    lista.innerHTML = itens.map((p) => {
      const sit = situacaoChave(p);
      const venda = p.tipo === 'infoproduto';
      const data = p.publicadoEm ? fmtData(p.publicadoEm) : 'sem data';
      const sub = [venda ? 'Página de venda' : 'Conteúdo', p.categoria, venda && p.precoLabel, venda && p.gratuito && 'Grátis'].filter(Boolean).join(' · ');
      const publicado = sit === 'publicado';
      return `
      <article class="item" data-id="${escapeHtml(p.id)}">
        <span class="item-avatar ${venda ? 'tom-2' : 'tom-1'}">${ico(venda ? 'package' : 'file')}</span>
        <a class="item-corpo" href="conteudo.html?id=${encodeURIComponent(p.id)}">
          <div class="item-titulo"><span class="item-titulo-texto">${escapeHtml(p.titulo)}</span></div>
          <div class="item-sub">${escapeHtml(sub)}</div>
          <div class="item-meta"><span class="etq ${SITUACAO_ETQ[sit]}">${SITUACAO_ROTULO[sit]}</span><time>${escapeHtml(data)}</time></div>
        </a>
        <div class="item-acoes">
          ${publicado ? `<a class="ib" href="${escapeHtml(p.url)}" target="_blank" rel="noopener" aria-label="Ver no site" title="Ver no site">${ico('external')}</a>` : ''}
          <a class="ib" href="conteudo.html?id=${encodeURIComponent(p.id)}" aria-label="Editar" title="Editar">${ico('edit')}</a>
          ${menuHtml(`<a role="menuitem" href="conteudo.html?id=${encodeURIComponent(p.id)}">${ico('edit')}<span>Editar</span></a>${publicado ? `<a role="menuitem" href="${escapeHtml(p.url)}" target="_blank" rel="noopener">${ico('external')}<span>Ver no site</span></a>` : ''}${menuItem('remover', 'trash', 'Excluir', true)}`)}
        </div>
      </article>`;
    }).join('');
  }
  ligarLista($('#listaConteudos'), {
    remover: async (id) => {
      const p = conteudosState.itens.find((i) => i.id === id);
      if (!p) return;
      const ok = await confirmar({ titulo: 'Excluir publicação?', texto: `"${p.titulo}" será apagada do site e não dá para desfazer.`, ok: 'Excluir', perigo: true });
      if (!ok) return;
      try {
        await api(`admin/post?id=${encodeURIComponent(id)}`, { metodo: 'DELETE' });
        conteudosState.itens = conteudosState.itens.filter((i) => i.id !== id);
        renderListaConteudos();
        atualizarResumo();
        avisar('Publicação excluída.');
      } catch (err) {
        avisar(err.message || 'Não foi possível excluir.', 'erro');
      }
    },
  });
  $('#btnRecarregarConteudos').addEventListener('click', carregarConteudos);
  $('#buscaConteudos').addEventListener('input', (e) => { conteudosState.busca = e.target.value; renderListaConteudos(); });
  function ligarChips(seletor, aoEscolher) {
    $(seletor).addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      $$('.chip', $(seletor)).forEach((c) => c.classList.toggle('ativo', c === chip));
      aoEscolher(chip.dataset.valor);
    });
  }
  ligarChips('#chipsSituacaoConteudos', (v) => { conteudosState.situacao = v; renderListaConteudos(); });
  ligarChips('#chipsTipoConteudos', (v) => { conteudosState.tipo = v; renderListaConteudos(); });

  // ---------- Clientes (cada um com o seu relatório personalizado) ----------

  const clientesState = { itens: [] };

  async function carregarClientes() {
    const lista = $('#listaClientes');
    mostrarCarregando(lista);
    girar($('#btnRecarregarClientes'), true);
    try {
      clientesState.itens = await api('clientes', { padrao: [] });
      carregou.clientes = true;
      renderListaClientes();
    } catch (err) {
      if (!logado) return;
      mostrarErro(lista, err.message, carregarClientes);
    } finally {
      girar($('#btnRecarregarClientes'), false);
      atualizarResumo();
    }
  }

  function renderListaClientes() {
    const lista = $('#listaClientes');
    if (clientesState.itens.length === 0) {
      mostrarVazio(lista, { icone: 'folder', titulo: 'Nenhum cliente ainda', texto: 'Cadastre um cliente para vincular o relatório personalizado dele.', acao: '<button type="button" class="btn btn-primary btn-sm" data-acao-vazio="novo">Cadastrar o primeiro cliente</button>' });
      $('[data-acao-vazio="novo"]', lista).addEventListener('click', abrirModalCliente);
      return;
    }
    lista.innerHTML = clientesState.itens.slice()
      .sort((a, b) => (b.atualizadoEm || '').localeCompare(a.atualizadoEm || ''))
      .map((c) => {
        const q = c.qtdRelatorios || 0;
        return `
        <article class="item" data-id="${escapeHtml(c.id)}">
          <span class="item-avatar ${tomDe(c.nome)}">${escapeHtml(inicial(c.nome))}</span>
          <button type="button" class="item-corpo" data-acao="abrir">
            <div class="item-titulo"><span class="item-titulo-texto">${escapeHtml(c.nome)}</span></div>
            <div class="item-sub">${q ? plural(q, 'relatório cadastrado', 'relatórios cadastrados') : 'Nenhum relatório cadastrado ainda'}</div>
            <div class="item-meta">${c.atualizadoEm ? `<span>Atualizado ${escapeHtml(quando(c.atualizadoEm))}</span>` : ''}</div>
          </button>
          <div class="item-acoes">
            <button type="button" class="btn btn-outline btn-sm" data-acao="abrir">${ico('arrow')}<span class="rotulo">Abrir relatório</span></button>
            ${menuHtml(menuItem('abrir', 'arrow', 'Abrir relatório') + menuItem('remover', 'trash', 'Remover cliente', true))}
          </div>
        </article>`;
      }).join('');
  }
  ligarLista($('#listaClientes'), {
    // Não há mais a "pasta do cliente": abre direto o relatório personalizado (e só pergunta qual se o cliente tiver mais de um).
    abrir: async (id, item) => {
      item.classList.add('abrindo');
      try {
        const d = await CMRelatorios.destino(id, authHeader, '../portal/');
        if (d.tipo === 'nenhum') { avisar('Este cliente ainda não tem um relatório ativo cadastrado.', 'erro'); return; }
        location.href = d.href;
      } catch (err) {
        avisar(err.message, 'erro');
      } finally {
        item.classList.remove('abrindo');
      }
    },
    remover: async (id) => {
      const c = clientesState.itens.find((i) => i.id === id);
      const ok = await confirmar({ titulo: 'Excluir cliente?', texto: `${c ? `"${c.nome}" e ` : ''}TODOS os relatórios cadastrados nele serão apagados. Essa ação não pode ser desfeita.`, ok: 'Excluir cliente', perigo: true });
      if (!ok) return;
      try {
        await api(`cliente?id=${encodeURIComponent(id)}`, { metodo: 'DELETE' });
        clientesState.itens = clientesState.itens.filter((x) => x.id !== id);
        renderListaClientes();
        atualizarResumo();
        avisar('Cliente excluído.');
      } catch (err) {
        avisar(err.message, 'erro');
      }
    },
  });
  $('#btnRecarregarClientes').addEventListener('click', carregarClientes);

  const modalCliente = $('#modalCliente');
  const formCliente = $('#formCliente');
  function abrirModalCliente() { formCliente.reset(); abrirModal(modalCliente); }
  $('#btnNovoCliente').addEventListener('click', abrirModalCliente);
  $('#atalhoCliente').addEventListener('click', () => { location.hash = '#clientes'; abrirModalCliente(); });
  $('#btnCancelarCliente').addEventListener('click', () => fecharModal(modalCliente));

  formCliente.addEventListener('submit', async (e) => {
    e.preventDefault();
    const botao = $('button[type="submit"]', formCliente);
    botao.disabled = true;
    try {
      await api('cliente', { metodo: 'PUT', corpo: { nome: $('#cNome').value.trim(), observacoes: $('#cObservacoes').value.trim() } });
      fecharModal(modalCliente);
      await carregarClientes();
      avisar('Cliente criado!');
    } catch (err) {
      avisar(err.message, 'erro');
    } finally {
      botao.disabled = false;
    }
  });

  // ---------- Usuários (acessos com permissão limitada) ----------

  const PAPEL_LABEL = { admin: 'Administrador', cliente: 'Cliente', dashboard: 'Dashboard' };
  const usuariosState = { itens: [], editUsername: null };

  async function carregarUsuarios() {
    const lista = $('#listaUsuarios');
    mostrarCarregando(lista);
    girar($('#btnRecarregarUsuarios'), true);
    try {
      usuariosState.itens = await api('usuarios', { padrao: [] });
      carregou.usuarios = true;
      renderListaUsuarios();
    } catch (err) {
      if (!logado) return;
      mostrarErro(lista, err.message, carregarUsuarios);
    } finally {
      girar($('#btnRecarregarUsuarios'), false);
      atualizarResumo();
    }
  }

  function renderListaUsuarios() {
    const lista = $('#listaUsuarios');
    if (usuariosState.itens.length === 0) {
      mostrarVazio(lista, { icone: 'users', titulo: 'Nenhum acesso extra ainda', texto: 'Crie um login para o cliente ver o relatório dele (ou um relatório específico).', acao: '<button type="button" class="btn btn-primary btn-sm" data-acao-vazio="novo">Criar o primeiro acesso</button>' });
      $('[data-acao-vazio="novo"]', lista).addEventListener('click', () => abrirModalUsuario(null));
      return;
    }
    lista.innerHTML = usuariosState.itens.slice()
      .sort((a, b) => a.username.localeCompare(b.username))
      .map((u) => {
        const clienteNome = u.papel === 'cliente' ? (clientesState.itens.find((c) => c.id === u.clienteId)?.nome || u.clienteId) : '';
        const escopo = u.papel === 'admin' ? 'Acesso total ao painel' : u.papel === 'cliente' ? `Relatório de ${clienteNome}` : `Relatório ${u.relatorioId || ''}`;
        const inativo = u.ativo === false;
        return `
        <article class="item ${inativo ? 'inativo' : ''}" data-id="${escapeHtml(u.username)}">
          <span class="item-avatar ${tomDe(u.nome)}">${escapeHtml(inicial(u.nome))}</span>
          <button type="button" class="item-corpo" data-acao="editar">
            <div class="item-titulo"><span class="item-titulo-texto">${escapeHtml(u.nome)} <small>(${escapeHtml(u.username)})</small></span></div>
            <div class="item-sub">${escapeHtml(escopo)}</div>
            <div class="item-meta">
              <span class="etq ${u.papel === 'admin' ? 'etq-info' : ''}">${escapeHtml(PAPEL_LABEL[u.papel] || u.papel)}</span>
              <span class="etq ${inativo ? 'etq-ruim' : 'etq-ok'}">${inativo ? 'Inativo' : 'Ativo'}</span>
              ${u.email ? `<span>${escapeHtml(u.email)}</span>` : '<span class="etq etq-aten">Sem e-mail cadastrado</span>'}
            </div>
          </button>
          <div class="item-acoes">
            <button type="button" class="btn btn-outline btn-sm" data-acao="editar">${ico('edit')}<span class="rotulo">Editar</span></button>
            ${menuHtml(menuItem('editar', 'edit', 'Editar') + menuItem('remover', 'trash', 'Remover acesso', true))}
          </div>
        </article>`;
      }).join('');
  }
  ligarLista($('#listaUsuarios'), {
    editar: (username) => abrirModalUsuario(username),
    remover: async (username) => {
      const ok = await confirmar({ titulo: 'Remover acesso?', texto: `O login "${username}" deixa de funcionar. Isso não apaga nenhum relatório.`, ok: 'Remover acesso', perigo: true });
      if (!ok) return;
      try {
        await api(`usuario?username=${encodeURIComponent(username)}`, { metodo: 'DELETE' });
        usuariosState.itens = usuariosState.itens.filter((u) => u.username !== username);
        renderListaUsuarios();
        atualizarResumo();
        avisar('Acesso removido.');
      } catch (err) {
        avisar(err.message, 'erro');
      }
    },
  });
  $('#btnRecarregarUsuarios').addEventListener('click', carregarUsuarios);

  const modalUsuario = $('#modalUsuario');
  const formUsuario = $('#formUsuario');
  const uPapel = $('#uPapel');
  const uSenha = $('#uSenha');
  const uUsername = $('#uUsername');
  const uEmail = $('#uEmail');
  const uCliente = $('#uCliente');
  const uRelatorioCliente = $('#uRelatorioCliente');
  const uRelatorio = $('#uRelatorio');

  function preencherSelectClientes(select) {
    select.innerHTML = clientesState.itens.slice()
      .sort((a, b) => a.nome.localeCompare(b.nome))
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.nome)}</option>`).join('');
  }

  async function atualizarSelectRelatorios(clienteId, relatorioIdSelecionado) {
    uRelatorio.innerHTML = '<option value="">Carregando...</option>';
    try {
      const itens = await api(`relatorios?clienteId=${encodeURIComponent(clienteId)}`, { padrao: [] });
      if (itens.length === 0) {
        uRelatorio.innerHTML = '<option value="">Nenhum relatório cadastrado para esse cliente</option>';
        return;
      }
      uRelatorio.innerHTML = itens.map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.tipo)} · ${escapeHtml(r.periodo)}</option>`).join('');
      if (relatorioIdSelecionado) uRelatorio.value = relatorioIdSelecionado;
    } catch {
      uRelatorio.innerHTML = '<option value="">Não foi possível carregar os relatórios</option>';
    }
  }

  function atualizarCamposUsuario() {
    const papel = uPapel.value;
    $('#campoUsuarioCliente').hidden = papel !== 'cliente';
    $('#campoUsuarioRelatorio').hidden = papel !== 'dashboard';
    uCliente.required = papel === 'cliente';
    uRelatorioCliente.required = papel === 'dashboard';
    uRelatorio.required = papel === 'dashboard';
  }
  uPapel.addEventListener('change', atualizarCamposUsuario);
  uRelatorioCliente.addEventListener('change', () => atualizarSelectRelatorios(uRelatorioCliente.value));

  async function abrirModalUsuario(username) {
    const item = username ? usuariosState.itens.find((u) => u.username === username) : null;
    usuariosState.editUsername = username || null;

    $('#modalUsuarioTitulo').textContent = item ? 'Editar usuário' : 'Novo usuário';
    uUsername.value = item?.username || '';
    uUsername.disabled = !!item;
    $('#uNome').value = item?.nome || '';
    uEmail.value = item?.email || '';
    uSenha.value = '';
    uSenha.required = !item;
    $('#uSenhaObrigatoria').hidden = !!item;
    uSenha.placeholder = item ? 'Deixe em branco para manter a senha atual' : 'Senha inicial — a pessoa vai trocar no primeiro acesso';
    uPapel.value = item?.papel || 'cliente';
    $('#uAtivo').checked = item ? item.ativo !== false : true;

    preencherSelectClientes(uCliente);
    preencherSelectClientes(uRelatorioCliente);
    atualizarCamposUsuario();
    abrirModal(modalUsuario);

    if (item?.papel === 'cliente' && item.clienteId) uCliente.value = item.clienteId;
    if (item?.papel === 'dashboard') {
      // Descobre o cliente dono do relatório pra pré-selecionar o combo em cascata.
      let clienteDoRelatorio = clientesState.itens[0]?.id;
      for (const c of clientesState.itens) {
        const itens = await api(`relatorios?clienteId=${encodeURIComponent(c.id)}`, { padrao: [] }).catch(() => []);
        if (itens.some((r) => r.id === item.relatorioId)) { clienteDoRelatorio = c.id; break; }
      }
      if (clienteDoRelatorio) {
        uRelatorioCliente.value = clienteDoRelatorio;
        await atualizarSelectRelatorios(clienteDoRelatorio, item.relatorioId);
      }
    }
  }

  $('#btnNovoUsuario').addEventListener('click', () => abrirModalUsuario(null));
  $('#btnCancelarUsuario').addEventListener('click', () => fecharModal(modalUsuario));

  formUsuario.addEventListener('submit', async (e) => {
    e.preventDefault();
    const botao = $('button[type="submit"]', formUsuario);
    const dados = {
      username: uUsername.value.trim(),
      nome: $('#uNome').value.trim(),
      email: uEmail.value.trim(),
      senha: uSenha.value,
      papel: uPapel.value,
      clienteId: uPapel.value === 'cliente' ? uCliente.value : null,
      relatorioId: uPapel.value === 'dashboard' ? uRelatorio.value : null,
      ativo: $('#uAtivo').checked,
    };
    botao.disabled = true;
    try {
      await api('usuario', { metodo: 'PUT', corpo: dados });
      fecharModal(modalUsuario);
      await carregarUsuarios();
      avisar('Usuário salvo!');
    } catch (err) {
      avisar(err.message, 'erro');
    } finally {
      botao.disabled = false;
    }
  });

  // ---------- Diagnósticos (respostas do formulário público do site) ----------

  const CAMPOS_DIAGNOSTICO = [
    ['empresa', 'Empresa'], ['email', 'E-mail'], ['telefone', 'WhatsApp'], ['ramo', 'Ramo de atuação'],
    ['colaboradores', 'Pessoas no negócio'], ['controleAtual', 'Controle financeiro hoje'], ['dificuldade', 'Maior dificuldade'],
    ['objetivo', 'O que busca alcançar'], ['urgencia', 'Urgência'], ['mensagem', 'Mensagem'],
  ];
  const diagnosticosState = { itens: [], busca: '', filtro: '' };

  async function carregarDiagnosticos() {
    const lista = $('#listaDiagnosticos');
    mostrarCarregando(lista);
    girar($('#btnRecarregarDiagnosticos'), true);
    try {
      diagnosticosState.itens = await api('diagnosticos', { padrao: [] });
      carregou.diagnosticos = true;
      renderListaDiagnosticos();
    } catch (err) {
      if (!logado) return;
      mostrarErro(lista, err.message, carregarDiagnosticos);
    } finally {
      girar($('#btnRecarregarDiagnosticos'), false);
      atualizarResumo();
    }
  }

  // Diagnósticos novos (CM Diagnóstico): segmento e nível de cada análise; antigos (formulário curto): ramo e dificuldade.
  function descricaoDiagnostico(d) {
    const D = window.CMDiag;
    if (d.versao >= 2 && d.resultado && D) {
      const seg = (D.SEGMENTOS.find((s) => s.id === d.segmento) || {}).rotulo || d.segmento || '—';
      const r = D.resumo(d.resultado);
      const modo = d.resultado.modo === 'preciso' ? ` · Completo${d.resultado.importacao ? ' (com extrato)' : ''}` : d.resultado.modo === 'intermediario' ? ` · Intermediário${d.resultado.importacao ? ' (com extrato)' : ''}` : '';
      return `${escapeHtml(seg)} · Saúde: ${escapeHtml(r.saude)} · Gestão: ${escapeHtml(r.maturidade)} · Eficiência: ${escapeHtml(r.eficiencia)}${modo}`;
    }
    return `${escapeHtml(d.ramo || '—')} · ${escapeHtml(d.dificuldade || '—')}`;
  }

  const campoDet = (rotulo, valor, html) => (valor ? `<div class="det-item"><dt>${escapeHtml(rotulo)}</dt><dd>${html || escapeHtml(valor)}</dd></div>` : '');

  // Detalhe de um diagnóstico novo: contato, relatório completo (o mesmo que a pessoa viu) e as respostas pergunta a pergunta.
  function detalheDiagnosticoNovo(d) {
    const D = window.CMDiag;
    const pdfEnviado = d.pdfEnviadoEm ? `enviado em ${fmtDataHora(d.pdfEnviadoEm)}` : 'não enviado (a pessoa pode ter baixado pela tela do relatório)';
    const contato = [
      campoDet('E-mail', d.email, d.email ? `<a href="mailto:${escapeHtml(d.email)}">${escapeHtml(d.email)}</a>` : ''),
      campoDet('WhatsApp', d.telefone, d.telefone ? escapeHtml(fmtTel(d.telefone)) : ''),
      campoDet('Relatório em PDF por e-mail', pdfEnviado),
    ].join('');
    const r = d.respostas || {};
    const linhas = D.sequencia(r).filter((q) => D.respondida(q, r) && r[q.id] !== undefined)
      .map((q) => `<tr><th scope="row">${escapeHtml(D.tituloDe(q, r))}</th><td>${escapeHtml(D.rotuloResposta(q, r))}</td></tr>`).join('');
    return `<dl class="det-grade">${contato}</dl>
      <div class="dg-root dg-admin">${D.relatorioHtml(d.resultado, {})}</div>
      <h3 class="det-titulo">Respostas, pergunta a pergunta</h3>
      <table class="dg-tab"><tbody>${linhas}</tbody></table>`;
  }

  const combinaBusca = (campos, termo) => !termo || slugify(campos.filter(Boolean).join(' ')).replace(/-/g, ' ').includes(termo);

  function renderListaDiagnosticos() {
    const lista = $('#listaDiagnosticos');
    const termo = slugify(diagnosticosState.busca).replace(/-/g, ' ');
    const todos = diagnosticosState.itens;
    if (todos.length === 0) {
      mostrarVazio(lista, { icone: 'clipboard', titulo: 'Nenhum diagnóstico recebido ainda', texto: 'Quando alguém responder o CM Diagnóstico no site, o relatório aparece aqui.' });
      return;
    }
    const itens = todos.filter((d) => (diagnosticosState.filtro !== 'novos' || !d.lido) && combinaBusca([d.nome, d.empresa, d.email, d.ramo, d.dificuldade], termo));
    if (itens.length === 0) {
      mostrarVazio(lista, { icone: 'search', titulo: 'Nada encontrado', texto: diagnosticosState.filtro === 'novos' && !termo ? 'Não há diagnósticos novos. Tudo foi lido.' : 'Nenhum diagnóstico combina com a busca.' });
      return;
    }
    lista.innerHTML = itens.map((d) => {
      const zap = linkWhats(d.telefone);
      return `
      <article class="item ${d.lido ? '' : 'novo'}" data-id="${escapeHtml(d.id)}">
        <span class="item-avatar ${tomDe(d.nome)}">${escapeHtml(inicial(d.nome))}</span>
        <button type="button" class="item-corpo" data-acao="ver">
          <div class="item-titulo"><span class="item-titulo-texto">${escapeHtml(d.nome)}</span>${d.lido ? '' : '<span class="etq etq-novo">Novo</span>'}</div>
          <div class="item-sub duas">${d.empresa ? `${escapeHtml(d.empresa)} · ` : ''}${descricaoDiagnostico(d)}</div>
          <div class="item-meta"><time title="${escapeHtml(fmtDataHora(d.criadoEm))}">${escapeHtml(quando(d.criadoEm))}</time></div>
        </button>
        <div class="item-acoes">
          ${zap ? `<a class="ib" href="${zap}" target="_blank" rel="noopener" aria-label="Chamar no WhatsApp" title="Chamar no WhatsApp">${ico('chat')}</a>` : ''}
          ${menuHtml(menuItem('ver', 'eye', 'Ver relatório') + menuItem('alternar-lido', 'check', d.lido ? 'Marcar como novo' : 'Marcar como lido') + menuItem('remover', 'trash', 'Remover', true))}
        </div>
      </article>`;
    }).join('');
  }
  ligarLista($('#listaDiagnosticos'), {
    ver: (id) => abrirDetalheDiagnostico(id),
    'alternar-lido': (id) => alternarLidoDiagnostico(id),
    remover: async (id) => {
      const ok = await confirmar({ titulo: 'Remover diagnóstico?', texto: 'O diagnóstico e as respostas serão apagados definitivamente.', ok: 'Remover', perigo: true });
      if (!ok) return;
      try {
        await api(`diagnostico?id=${encodeURIComponent(id)}`, { metodo: 'DELETE' });
        diagnosticosState.itens = diagnosticosState.itens.filter((d) => d.id !== id);
        renderListaDiagnosticos();
        atualizarResumo();
        avisar('Diagnóstico removido.');
      } catch (err) {
        avisar(err.message, 'erro');
      }
    },
  });

  function abrirDetalheDiagnostico(id) {
    const d = diagnosticosState.itens.find((i) => i.id === id);
    if (!d) return;
    $('#ddNome').textContent = d.nome;
    $('#ddSub').textContent = ['Diagnóstico', d.empresa, d.criadoEm && `enviado em ${fmtDataHora(d.criadoEm)}`].filter(Boolean).join(' · ');
    const novo = d.versao >= 2 && d.resultado && window.CMDiag;
    $('#modalDiagnosticoDetalhe .admin-modal-box').classList.toggle('admin-modal-box-xl', !!novo);
    $('#ddConteudo').innerHTML = novo ? detalheDiagnosticoNovo(d)
      : `<dl class="det-grade">${CAMPOS_DIAGNOSTICO.filter(([campo]) => d[campo] && !['mensagem', 'dificuldade', 'objetivo'].includes(campo))
        .map(([campo, label]) => campoDet(label, d[campo], campo === 'telefone' ? escapeHtml(fmtTel(d[campo])) : '')).join('')}</dl>`
        + ['dificuldade', 'objetivo', 'mensagem'].filter((c) => d[c]).map((c) => `<h3 class="det-titulo">${escapeHtml(CAMPOS_DIAGNOSTICO.find((x) => x[0] === c)[1])}</h3><p class="det-msg">${escapeHtml(d[c])}</p>`).join('');

    const email = $('#ddEmailLink');
    email.href = `mailto:${encodeURIComponent(d.email || '')}`;
    email.hidden = !d.email;
    const wa = $('#ddWhatsLink');
    const zap = linkWhats(d.telefone);
    wa.hidden = !zap;
    if (zap) wa.href = zap;

    abrirModal($('#modalDiagnosticoDetalhe'));
    if (!d.lido) alternarLidoDiagnostico(id, true);
  }
  $('#btnFecharDiagnosticoDetalhe').addEventListener('click', () => fecharModal($('#modalDiagnosticoDetalhe')));

  async function alternarLidoDiagnostico(id, forcarLido) {
    const d = diagnosticosState.itens.find((i) => i.id === id);
    if (!d) return;
    const novoValor = forcarLido !== undefined ? forcarLido : !d.lido;
    try {
      await api(`diagnostico?id=${encodeURIComponent(id)}`, { metodo: 'PATCH', corpo: { lido: novoValor } });
      d.lido = novoValor;
      renderListaDiagnosticos();
      atualizarResumo();
    } catch (err) {
      avisar(err.message, 'erro');
    }
  }

  $('#btnRecarregarDiagnosticos').addEventListener('click', carregarDiagnosticos);
  $('#buscaDiagnosticos').addEventListener('input', (e) => { diagnosticosState.busca = e.target.value; renderListaDiagnosticos(); });
  ligarChips('#chipsDiagnosticos', (v) => { diagnosticosState.filtro = v; renderListaDiagnosticos(); });

  // ---------- Contatos (formulários do site) ----------

  const contatosState = { itens: [], busca: '', filtro: '' };

  async function carregarContatos() {
    const lista = $('#listaContatos');
    mostrarCarregando(lista);
    girar($('#btnRecarregarContatos'), true);
    try {
      contatosState.itens = await api('contatos', { padrao: [] });
      carregou.contatos = true;
      renderListaContatos();
    } catch (err) {
      if (!logado) return;
      mostrarErro(lista, err.message, carregarContatos);
    } finally {
      girar($('#btnRecarregarContatos'), false);
      atualizarResumo();
    }
  }

  // "google / cpc / nome-da-campanha" quando veio de anúncio; "acesso direto ou orgânico" quando não há marcação.
  function textoCampanha(c) {
    const k = c.campanha || {};
    const partes = [k.utm_source, k.utm_medium, k.utm_campaign].filter(Boolean);
    if (partes.length) return partes.join(' / ');
    if (k.gclid) return 'Google Ads (gclid)';
    if (k.fbclid) return 'Meta / Instagram (fbclid)';
    return 'acesso direto, orgânico ou indicação';
  }
  const veioDeAnuncio = (c) => { const k = c.campanha || {}; return !!(k.utm_source || k.utm_medium || k.utm_campaign || k.gclid || k.fbclid); };
  const ORIGENS_CONTATO = { home: 'Página inicial', 'bpo-financeiro': 'Página do BPO Financeiro', site: 'Site' };

  function renderListaContatos() {
    const lista = $('#listaContatos');
    const termo = slugify(contatosState.busca).replace(/-/g, ' ');
    const todos = contatosState.itens;
    if (todos.length === 0) {
      mostrarVazio(lista, { icone: 'mail', titulo: 'Nenhum contato recebido ainda', texto: 'As mensagens enviadas pelos formulários do site aparecem aqui, com a campanha de origem.' });
      return;
    }
    const itens = todos.filter((c) => (contatosState.filtro !== 'novos' || !c.lido) && combinaBusca([c.nome, c.empresa, c.email, c.interesse, c.telefone], termo));
    if (itens.length === 0) {
      mostrarVazio(lista, { icone: 'search', titulo: 'Nada encontrado', texto: contatosState.filtro === 'novos' && !termo ? 'Não há contatos novos. Tudo foi lido.' : 'Nenhum contato combina com a busca.' });
      return;
    }
    lista.innerHTML = itens.map((c) => {
      const zap = linkWhats(c.telefone);
      const anuncio = veioDeAnuncio(c);
      return `
      <article class="item ${c.lido ? '' : 'novo'}" data-id="${escapeHtml(c.id)}">
        <span class="item-avatar ${tomDe(c.nome)}">${escapeHtml(inicial(c.nome))}</span>
        <button type="button" class="item-corpo" data-acao="ver">
          <div class="item-titulo"><span class="item-titulo-texto">${escapeHtml(c.nome)}</span>${c.lido ? '' : '<span class="etq etq-novo">Novo</span>'}</div>
          <div class="item-sub">${escapeHtml([c.empresa, c.interesse || 'Sem interesse informado'].filter(Boolean).join(' · '))}</div>
          <div class="item-meta">
            <span class="etq ${anuncio ? 'etq-info' : ''}">${escapeHtml(anuncio ? textoCampanha(c) : (ORIGENS_CONTATO[c.origem] || c.origem || 'Site'))}</span>
            <time title="${escapeHtml(fmtDataHora(c.criadoEm))}">${escapeHtml(quando(c.criadoEm))}</time>
          </div>
        </button>
        <div class="item-acoes">
          ${zap ? `<a class="ib" href="${zap}" target="_blank" rel="noopener" aria-label="Chamar no WhatsApp" title="Chamar no WhatsApp">${ico('chat')}</a>` : ''}
          ${menuHtml(menuItem('ver', 'eye', 'Ver mensagem') + menuItem('alternar-lido', 'check', c.lido ? 'Marcar como novo' : 'Marcar como lido') + menuItem('remover', 'trash', 'Remover', true))}
        </div>
      </article>`;
    }).join('');
  }
  ligarLista($('#listaContatos'), {
    ver: (id) => abrirDetalheContato(id),
    'alternar-lido': (id) => alternarLidoContato(id),
    remover: async (id) => {
      const ok = await confirmar({ titulo: 'Remover contato?', texto: 'O contato será apagado definitivamente.', ok: 'Remover', perigo: true });
      if (!ok) return;
      try {
        await api(`contato?id=${encodeURIComponent(id)}`, { metodo: 'DELETE' });
        contatosState.itens = contatosState.itens.filter((c) => c.id !== id);
        renderListaContatos();
        atualizarResumo();
        avisar('Contato removido.');
      } catch (err) {
        avisar(err.message, 'erro');
      }
    },
  });

  function abrirDetalheContato(id) {
    const c = contatosState.itens.find((i) => i.id === id);
    if (!c) return;
    $('#ctNome').textContent = c.nome;
    $('#ctSub').textContent = [c.empresa, c.criadoEm && `enviado em ${fmtDataHora(c.criadoEm)}`].filter(Boolean).join(' · ');
    const k = c.campanha || {};
    const onde = `${ORIGENS_CONTATO[c.origem] || c.origem || 'Site'}${c.pagina ? ` (${c.pagina})` : ''}`;
    $('#ctConteudo').innerHTML = `
      <dl class="det-grade">
        ${campoDet('E-mail', c.email, c.email ? `<a href="mailto:${escapeHtml(c.email)}">${escapeHtml(c.email)}</a>` : '')}
        ${campoDet('WhatsApp', c.telefone, c.telefone ? escapeHtml(fmtTel(c.telefone)) : '')}
        ${campoDet('Interesse', c.interesse)}
      </dl>
      <h3 class="det-titulo">De onde veio</h3>
      <dl class="det-grade">
        ${campoDet('Página', onde)}
        ${campoDet('Campanha', textoCampanha(c))}
        ${campoDet('Palavra-chave / termo', k.utm_term)}
        ${campoDet('Anúncio / conteúdo', k.utm_content)}
      </dl>
      ${c.mensagem ? `<h3 class="det-titulo">Mensagem</h3><p class="det-msg">${escapeHtml(c.mensagem)}</p>` : ''}`;

    const email = $('#ctEmailLink');
    email.href = `mailto:${encodeURIComponent(c.email || '')}`;
    email.hidden = !c.email;
    const wa = $('#ctWhatsLink');
    const zap = linkWhats(c.telefone);
    wa.hidden = !zap;
    if (zap) wa.href = zap;
    abrirModal($('#modalContatoDetalhe'));
    if (!c.lido) alternarLidoContato(id, true);
  }
  $('#btnFecharContatoDetalhe').addEventListener('click', () => fecharModal($('#modalContatoDetalhe')));

  async function alternarLidoContato(id, forcarLido) {
    const c = contatosState.itens.find((i) => i.id === id);
    if (!c) return;
    const novoValor = forcarLido !== undefined ? forcarLido : !c.lido;
    try {
      await api(`contato?id=${encodeURIComponent(id)}`, { metodo: 'PATCH', corpo: { lido: novoValor } });
      c.lido = novoValor;
      renderListaContatos();
      atualizarResumo();
    } catch (err) {
      avisar(err.message, 'erro');
    }
  }

  $('#btnRecarregarContatos').addEventListener('click', carregarContatos);
  $('#buscaContatos').addEventListener('input', (e) => { contatosState.busca = e.target.value; renderListaContatos(); });
  ligarChips('#chipsContatos', (v) => { contatosState.filtro = v; renderListaContatos(); });

  // Teste do aviso por e-mail: mostra se o servidor aceitou o envio e por qual caminho (SMTP da caixa do domínio ou mail() do PHP).
  $('#btnTestarEmail').addEventListener('click', async () => {
    const botao = $('#btnTestarEmail');
    botao.disabled = true;
    avisar('Enviando e-mail de teste…');
    try {
      const corpo = await api('email-teste', { metodo: 'POST' });
      if (corpo.ok) avisar(`E-mail de teste enviado para ${corpo.para}. ${corpo.detalhe}. Confira a caixa de entrada e o spam.`);
      else avisar(`O e-mail de teste NÃO foi enviado. ${corpo.detalhe}`, 'erro');
    } catch (err) {
      avisar(err.message, 'erro');
    } finally {
      botao.disabled = false;
    }
  });

  // Ajudantes para a seção "Portal CLINCM" (consultorio.js, carregado depois).
  window.CMPainel = { avisar, confirmar, ico, esc: escapeHtml, credencial: () => authHeader, quando, mostrarCarregando, mostrarErro, girar, mostrarVazio, abrirModal, fecharModal, ligarChips, fmtDataHora, tomDe, inicial, slugify, plural,
    definirContador(chave, n) { extras[chave] = Number(n) || 0; atualizarContadores(); } };
})();
