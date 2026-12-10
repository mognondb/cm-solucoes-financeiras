(function () {
  'use strict';

  const TIPOS = ['infoprodutos'];

  // API própria do site (PHP + MySQL na Hostinger, mesma origem).
  const API_URL = '';

  let config = { apiUrl: API_URL };

  // Credenciais ficam só no navegador: em sessionStorage (somem ao fechar a aba)
  // por padrão, ou em localStorage (persistem entre sessões) se "Manter-me
  // conectado" for marcado no login. O servidor (Cloudflare Worker) é quem de
  // fato valida usuário e senha — nada disso fica no código deste site.
  let authHeader = localStorage.getItem('cm_admin_auth') || sessionStorage.getItem('cm_admin_auth') || '';

  function limparSessaoSalva() {
    localStorage.removeItem('cm_admin_auth');
    localStorage.removeItem('cm_admin_papel');
    sessionStorage.removeItem('cm_admin_auth');
    sessionStorage.removeItem('cm_admin_papel');
  }

  const state = {
    infoprodutos: { items: [], dirty: false, editId: null },
  };

  // ---------- Utilidades ----------

  function slugify(str) {
    return (str || '')
      .toString()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }

  function gerarId(base, existentes) {
    const raiz = slugify(base) || 'item';
    let candidato = raiz;
    let i = 1;
    while (existentes.includes(candidato)) {
      candidato = `${raiz}-${i++}`;
    }
    return candidato;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
  }

  function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // ---------- Chamadas ao servidor (Cloudflare Worker) ----------

  async function apiGetFile(tipo) {
    const res = await fetch(`${config.apiUrl}/api/file?path=${tipo}`, {
      headers: { Authorization: authHeader },
    });
    const body = await res.json().catch(() => ([]));
    if (!res.ok) throw new Error(body.message || `Erro ao carregar ${tipo} (HTTP ${res.status})`);
    return body; // array de itens
  }

  async function apiPutFile(tipo, itens) {
    const res = await fetch(`${config.apiUrl}/api/file?path=${tipo}`, {
      method: 'PUT',
      headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify(itens),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.message || `Erro ao salvar ${tipo} (HTTP ${res.status})`);
    return body;
  }

  // ---------- Login ----------

  const loginScreen = document.getElementById('loginScreen');
  const painel = document.getElementById('painel');
  const loginForm = document.getElementById('loginForm');
  const userInput = document.getElementById('userInput');
  const passInput = document.getElementById('passInput');
  const loginFeedback = document.getElementById('loginFeedback');
  const btnEntrar = document.getElementById('btnEntrar');

  let tentativasFalhas = 0;
  let bloqueadoAte = 0;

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
      const res = await fetch(`${config.apiUrl}/api/login`, {
        headers: { Authorization: tentativaAuth },
      });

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
          location.href = `../portal/cliente.html?id=${encodeURIComponent(dadosSessao.clienteId)}`;
        } else if (dadosSessao.papel === 'dashboard' && dadosSessao.relatorioId) {
          location.href = `../portal/relatorio.html?id=${encodeURIComponent(dadosSessao.relatorioId)}`;
        } else {
          location.href = '../portal/index.html';
        }
        return;
      }

      authHeader = tentativaAuth;
      const armazenamento = document.getElementById('manterConectado')?.checked ? localStorage : sessionStorage;
      armazenamento.setItem('cm_admin_auth', authHeader);

      tentativasFalhas = 0;
      loginScreen.hidden = true;
      painel.hidden = false;
      carregarTudo();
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

  document.getElementById('btnSair').addEventListener('click', () => {
    authHeader = '';
    limparSessaoSalva();
    painel.hidden = true;
    loginScreen.hidden = false;
    passInput.value = '';
    userInput.focus();
  });

  // ---------- Esqueci minha senha / redefinir senha ----------
  // O servidor sempre manda o e-mail de redefinição pra uma caixa fixa combinada
  // com a CM (não existe e-mail por usuário aqui) — esta tela só pede o usuário.

  const btnEsqueciSenha = document.getElementById('btnEsqueciSenha');
  const btnCancelarEsqueciSenha = document.getElementById('btnCancelarEsqueciSenha');
  const formEsqueciSenha = document.getElementById('formEsqueciSenha');
  const esqueciFeedback = document.getElementById('esqueciFeedback');
  const resetScreen = document.getElementById('resetScreen');
  const resetSub = document.getElementById('resetSub');
  const formRedefinirSenha = document.getElementById('formRedefinirSenha');
  const resetFeedback = document.getElementById('resetFeedback');

  btnEsqueciSenha.addEventListener('click', () => {
    loginForm.hidden = true;
    btnEsqueciSenha.hidden = true;
    formEsqueciSenha.hidden = false;
    document.getElementById('esqUsuario').value = userInput.value.trim();
    document.getElementById('esqUsuario').focus();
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
    const username = document.getElementById('esqUsuario').value.trim();
    const website = document.getElementById('esqWebsite').value; // campo-armadilha anti-bot
    const btn = formEsqueciSenha.querySelector('button[type="submit"]');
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
      const novaSenha = document.getElementById('novaSenha').value;
      const confirma = document.getElementById('novaSenhaConfirma').value;
      if (novaSenha !== confirma) {
        resetFeedback.textContent = 'As senhas não coincidem.';
        resetFeedback.className = 'admin-feedback error';
        return;
      }
      const btn = formRedefinirSenha.querySelector('button[type="submit"]');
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
        if (!res.ok) {
          limparSessaoSalva();
          return;
        }
        const dadosSessao = await res.json().catch(() => ({}));
        if (dadosSessao.papel && dadosSessao.papel !== 'admin') {
          limparSessaoSalva();
          return;
        }
        loginScreen.hidden = true;
        painel.hidden = false;
        carregarTudo();
      })
      .catch(() => {});
  }

  // ---------- Conteúdos (publicações do site: artigos e páginas de venda) ----------

  const conteudosState = { itens: [] };

  function rotuloSituacao(p) {
    if (p.status !== 'publicado') return 'Rascunho';
    return p.publicadoEm && new Date(p.publicadoEm) > new Date() ? 'Agendado' : 'Publicado';
  }

  async function carregarConteudos() {
    const lista = document.getElementById('listaConteudos');
    const feedback = document.getElementById('feedbackConteudos');
    lista.innerHTML = '<p class="loading-placeholder">Carregando...</p>';
    feedback.textContent = '';
    feedback.className = 'admin-feedback';
    try {
      const res = await fetch(`${config.apiUrl}/api/admin/posts`, { headers: { Authorization: authHeader } });
      const body = await res.json().catch(() => ([]));
      if (!res.ok) throw new Error(body.message || `Erro ao carregar as publicações (HTTP ${res.status})`);
      conteudosState.itens = body;
      renderListaConteudos();
    } catch (err) {
      lista.innerHTML = '';
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
    }
  }

  function renderListaConteudos() {
    const lista = document.getElementById('listaConteudos');
    const filtro = document.getElementById('filtroConteudos').value;
    const itens = conteudosState.itens.filter((p) => !filtro || p.tipo === filtro);
    if (itens.length === 0) {
      lista.innerHTML = '<p class="loading-placeholder">Nenhuma publicação ainda. Clique em "+ Nova publicação" para começar.</p>';
      return;
    }
    lista.innerHTML = itens.map((p) => {
      const sit = rotuloSituacao(p);
      const venda = p.tipo === 'infoproduto';
      const data = p.publicadoEm ? new Date(p.publicadoEm).toLocaleDateString('pt-BR') : 'sem data';
      return `
      <div class="admin-item ${sit === 'Rascunho' ? 'inativo' : ''}" data-id="${escapeHtml(p.id)}">
        <div class="admin-item-info">
          <h4>${escapeHtml(p.titulo)}</h4>
          <p>${venda ? 'Página de venda' : 'Conteúdo'}${p.categoria ? ` · ${escapeHtml(p.categoria)}` : ''}${venda && p.precoLabel ? ` · ${escapeHtml(p.precoLabel)}` : ''}${venda && p.gratuito ? ' · Grátis' : ''}</p>
          <span class="admin-item-meta">${sit} · ${data}</span>
        </div>
        <div class="admin-item-actions">
          <a class="btn btn-ghost btn-sm" href="conteudo.html?id=${encodeURIComponent(p.id)}">Editar</a>
          ${sit === 'Publicado' ? `<a class="btn btn-ghost btn-sm" href="${escapeHtml(p.url)}" target="_blank" rel="noopener">Ver no site</a>` : ''}
          <button class="btn btn-outline btn-sm" data-acao="remover">Excluir</button>
        </div>
      </div>`;
    }).join('');
    lista.querySelectorAll('.admin-item').forEach((el) => {
      el.querySelector('[data-acao="remover"]').addEventListener('click', () => removerConteudo(el.dataset.id));
    });
  }

  async function removerConteudo(id) {
    const p = conteudosState.itens.find((i) => i.id === id);
    if (!p || !confirm(`Excluir "${p.titulo}"? Isso apaga a página do site e não dá para desfazer.`)) return;
    const feedback = document.getElementById('feedbackConteudos');
    try {
      const res = await fetch(`${config.apiUrl}/api/admin/post?id=${encodeURIComponent(id)}`, { method: 'DELETE', headers: { Authorization: authHeader } });
      if (!res.ok) throw new Error('Não foi possível excluir.');
      conteudosState.itens = conteudosState.itens.filter((i) => i.id !== id);
      renderListaConteudos();
      feedback.textContent = 'Publicação excluída.';
      feedback.className = 'admin-feedback success';
    } catch (err) {
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
    }
  }

  document.getElementById('btnRecarregarConteudos').addEventListener('click', carregarConteudos);
  document.getElementById('filtroConteudos').addEventListener('change', renderListaConteudos);

  // ---------- Abas ----------

  document.querySelectorAll('.admin-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.admin-tab-panel').forEach((p) => { p.hidden = true; });
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).hidden = false;
    });
  });

  // "Clientes" não fica nas abas (cadastro de cliente é uma tarefa à parte, não um
  // conteúdo do site) — abre a mesma seção por um botão separado no cabeçalho.
  document.getElementById('btnClientes').addEventListener('click', () => {
    document.querySelectorAll('.admin-tab').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.admin-tab-panel').forEach((p) => { p.hidden = true; });
    document.getElementById('tab-clientes').hidden = false;
  });

  function carregarTudo() {
    TIPOS.forEach(carregarLista);
    carregarConteudos();
    carregarClientes();
    carregarUsuarios();
    carregarDiagnosticos();
    carregarContatos();
  }

  // ---------- Carregar / Renderizar listas ----------

  async function carregarLista(tipo) {
    const lista = document.getElementById(`lista${capitalize(tipo)}`);
    const feedback = document.getElementById(`feedback${capitalize(tipo)}`);
    lista.innerHTML = '<p class="loading-placeholder">Carregando...</p>';
    feedback.textContent = '';
    feedback.className = 'admin-feedback';
    try {
      state[tipo].items = await apiGetFile(tipo);
      marcarDirty(tipo, false);
      renderLista(tipo);
    } catch (err) {
      lista.innerHTML = '';
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
    }
  }

  function marcarDirty(tipo, valor) {
    state[tipo].dirty = valor;
    document.getElementById(`dirty${capitalize(tipo)}`).hidden = !valor;
  }

  function renderLista(tipo) {
    const lista = document.getElementById(`lista${capitalize(tipo)}`);
    const itens = state[tipo].items;
    if (itens.length === 0) {
      lista.innerHTML = '<p class="loading-placeholder">Nenhum item cadastrado ainda.</p>';
      return;
    }
    lista.innerHTML = itens.map((item) => {
      const ativo = item.ativo !== false;
      const tipoLabel = item.tipo === 'gratis' ? 'Grátis' : (item.precoLabel || 'Pago');
      return `
        <div class="admin-item ${ativo ? '' : 'inativo'}" data-id="${escapeHtml(item.id)}">
          <div class="admin-item-info">
            <h4>${escapeHtml(item.nome)}</h4>
            <p>${escapeHtml(item.descricao)}</p>
            <span class="admin-item-meta">${escapeHtml(tipoLabel)}${ativo ? '' : ' · inativo'}</span>
          </div>
          <div class="admin-item-actions">
            <button class="btn btn-ghost btn-sm" data-acao="editar">Editar</button>
            <button class="btn btn-outline btn-sm" data-acao="remover">Remover</button>
          </div>
        </div>`;
    }).join('');

    lista.querySelectorAll('.admin-item').forEach((el) => {
      const id = el.dataset.id;
      el.querySelector('[data-acao="editar"]').addEventListener('click', () => abrirModalInfoproduto(id));
      el.querySelector('[data-acao="remover"]').addEventListener('click', () => removerItem(tipo, id));
    });
  }

  function removerItem(tipo, id) {
    if (!confirm('Remover este item? Isso só é aplicado de verdade ao clicar em "Salvar alterações".')) return;
    state[tipo].items = state[tipo].items.filter((i) => i.id !== id);
    marcarDirty(tipo, true);
    renderLista(tipo);
  }

  // ---------- Recarregar / Salvar ----------

  document.getElementById('btnRecarregarInfoprodutos').addEventListener('click', () => {
    if (state.infoprodutos.dirty && !confirm('Isso descarta suas alterações não salvas. Continuar?')) return;
    carregarLista('infoprodutos');
  });

  async function salvar(tipo) {
    const feedback = document.getElementById(`feedback${capitalize(tipo)}`);
    feedback.textContent = 'Salvando...';
    feedback.className = 'admin-feedback';
    try {
      await apiPutFile(tipo, state[tipo].items);
      marcarDirty(tipo, false);
      feedback.textContent = 'Alterações salvas! Já estão no ar.';
      feedback.className = 'admin-feedback success';
    } catch (err) {
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
    }
  }

  document.getElementById('btnSalvarInfoprodutos').addEventListener('click', () => salvar('infoprodutos'));

  // ---------- Modal Infoproduto ----------

  const modalInfoproduto = document.getElementById('modalInfoproduto');
  const formInfoproduto = document.getElementById('formInfoproduto');
  const ipTipo = document.getElementById('ipTipo');
  const labelIpLink = document.getElementById('labelIpLink');
  const hintIpLink = document.getElementById('hintIpLink');
  const campoPreco = document.getElementById('campoPreco');

  function atualizarCamposInfoproduto() {
    const gratis = ipTipo.value === 'gratis';
    campoPreco.style.display = gratis ? 'none' : 'block';
    document.getElementById('ipPreco').required = !gratis;
    labelIpLink.textContent = gratis ? 'Caminho do arquivo *' : 'Link de checkout na Hotmart *';
    document.getElementById('ipLink').placeholder = gratis
      ? 'assets/downloads/minha-planilha.csv'
      : 'https://pay.hotmart.com/XXXXXXX';
    hintIpLink.style.display = gratis ? 'block' : 'none';
  }
  ipTipo.addEventListener('change', atualizarCamposInfoproduto);

  function abrirModalInfoproduto(id) {
    state.infoprodutos.editId = id || null;
    const item = id ? state.infoprodutos.items.find((i) => i.id === id) : null;
    document.getElementById('modalInfoprodutoTitulo').textContent = item ? 'Editar infoproduto' : 'Novo infoproduto';
    document.getElementById('ipNome').value = item?.nome || '';
    document.getElementById('ipDescricao').value = item?.descricao || '';
    document.getElementById('ipIcone').value = item?.icone || '';
    ipTipo.value = item?.tipo || 'gratis';
    document.getElementById('ipPreco').value = item?.precoLabel || '';
    document.getElementById('ipLink').value = item?.link || '';
    document.getElementById('ipAtivo').checked = item ? item.ativo !== false : true;
    atualizarCamposInfoproduto();
    modalInfoproduto.hidden = false;
  }

  document.getElementById('btnNovoInfoproduto').addEventListener('click', () => abrirModalInfoproduto(null));
  document.getElementById('btnCancelarInfoproduto').addEventListener('click', () => { modalInfoproduto.hidden = true; });

  formInfoproduto.addEventListener('submit', (e) => {
    e.preventDefault();
    const gratis = ipTipo.value === 'gratis';
    const dados = {
      nome: document.getElementById('ipNome').value.trim(),
      descricao: document.getElementById('ipDescricao').value.trim(),
      icone: document.getElementById('ipIcone').value.trim() || '📦',
      tipo: ipTipo.value,
      precoLabel: gratis ? 'Grátis' : document.getElementById('ipPreco').value.trim(),
      link: document.getElementById('ipLink').value.trim(),
      ativo: document.getElementById('ipAtivo').checked,
    };

    const itens = state.infoprodutos.items;
    if (state.infoprodutos.editId) {
      const idx = itens.findIndex((i) => i.id === state.infoprodutos.editId);
      itens[idx] = { ...itens[idx], ...dados };
    } else {
      const id = gerarId(dados.nome, itens.map((i) => i.id));
      itens.push({ id, ...dados });
    }

    marcarDirty('infoprodutos', true);
    renderLista('infoprodutos');
    modalInfoproduto.hidden = true;
  });

  // ---------- Clientes (pasta por cliente, com relatórios de fechamento) ----------

  const clientesState = { itens: [] };

  async function apiClientes() {
    const res = await fetch(`${config.apiUrl}/api/clientes`, { headers: { Authorization: authHeader } });
    const body = await res.json().catch(() => ([]));
    if (!res.ok) throw new Error(body.message || `Erro (HTTP ${res.status})`);
    return body;
  }
  async function apiSalvarCliente(cliente) {
    const res = await fetch(`${config.apiUrl}/api/cliente`, {
      method: 'PUT',
      headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify(cliente),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.message || `Erro (HTTP ${res.status})`);
    return body;
  }
  async function apiExcluirCliente(id) {
    const res = await fetch(`${config.apiUrl}/api/cliente?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: authHeader },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.message || `Erro (HTTP ${res.status})`);
    return body;
  }

  async function carregarClientes() {
    const lista = document.getElementById('listaClientes');
    const feedback = document.getElementById('feedbackClientes');
    lista.innerHTML = '<p class="loading-placeholder">Carregando...</p>';
    feedback.textContent = '';
    feedback.className = 'admin-feedback';
    try {
      clientesState.itens = await apiClientes();
      renderListaClientes();
    } catch (err) {
      lista.innerHTML = '';
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
    }
  }

  function renderListaClientes() {
    const lista = document.getElementById('listaClientes');
    if (clientesState.itens.length === 0) {
      lista.innerHTML = '<p class="loading-placeholder">Nenhum cliente cadastrado ainda.</p>';
      return;
    }
    lista.innerHTML = clientesState.itens
      .slice()
      .sort((a, b) => (b.atualizadoEm || '').localeCompare(a.atualizadoEm || ''))
      .map((c) => `
        <div class="admin-item" data-id="${escapeHtml(c.id)}">
          <div class="admin-item-info">
            <h4>${escapeHtml(c.nome)}</h4>
            <p>${c.qtdRelatorios || 0} relatório${c.qtdRelatorios === 1 ? '' : 's'} cadastrado${c.qtdRelatorios === 1 ? '' : 's'}</p>
            <span class="admin-item-meta">${c.atualizadoEm ? new Date(c.atualizadoEm).toLocaleString('pt-BR') : ''}</span>
          </div>
          <div class="admin-item-actions">
            <a class="btn btn-ghost btn-sm" href="../portal/cliente.html?id=${encodeURIComponent(c.id)}">Abrir</a>
            <button class="btn btn-outline btn-sm" data-acao="remover">Remover</button>
          </div>
        </div>`).join('');

    lista.querySelectorAll('.admin-item').forEach((el) => {
      const id = el.dataset.id;
      el.querySelector('[data-acao="remover"]').addEventListener('click', () => removerCliente(id));
    });
  }

  async function removerCliente(id) {
    if (!confirm('Excluir este cliente e TODOS os relatórios cadastrados nele? Essa ação não pode ser desfeita.')) return;
    const feedback = document.getElementById('feedbackClientes');
    try {
      await apiExcluirCliente(id);
      clientesState.itens = clientesState.itens.filter((c) => c.id !== id);
      renderListaClientes();
    } catch (err) {
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
    }
  }

  document.getElementById('btnRecarregarClientes').addEventListener('click', carregarClientes);

  const modalCliente = document.getElementById('modalCliente');
  const formCliente = document.getElementById('formCliente');

  document.getElementById('btnNovoCliente').addEventListener('click', () => {
    formCliente.reset();
    modalCliente.hidden = false;
  });
  document.getElementById('btnCancelarCliente').addEventListener('click', () => { modalCliente.hidden = true; });

  formCliente.addEventListener('submit', async (e) => {
    e.preventDefault();
    const feedback = document.getElementById('feedbackClientes');
    try {
      await apiSalvarCliente({
        nome: document.getElementById('cNome').value.trim(),
        observacoes: document.getElementById('cObservacoes').value.trim(),
      });
      modalCliente.hidden = true;
      await carregarClientes();
      feedback.textContent = 'Cliente criado!';
      feedback.className = 'admin-feedback success';
    } catch (err) {
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
    }
  });

  // ---------- Usuários (acessos com permissão limitada) ----------

  const PAPEL_LABEL = { admin: 'Administrador', cliente: 'Cliente', dashboard: 'Dashboard' };
  const usuariosState = { itens: [], editUsername: null };

  async function apiUsuarios() {
    const res = await fetch(`${config.apiUrl}/api/usuarios`, { headers: { Authorization: authHeader } });
    const body = await res.json().catch(() => ([]));
    if (!res.ok) throw new Error(body.message || `Erro (HTTP ${res.status})`);
    return body;
  }
  async function apiSalvarUsuario(usuario) {
    const res = await fetch(`${config.apiUrl}/api/usuario`, {
      method: 'PUT',
      headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify(usuario),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.message || `Erro (HTTP ${res.status})`);
    return body;
  }
  async function apiExcluirUsuario(username) {
    const res = await fetch(`${config.apiUrl}/api/usuario?username=${encodeURIComponent(username)}`, {
      method: 'DELETE',
      headers: { Authorization: authHeader },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.message || `Erro (HTTP ${res.status})`);
    return body;
  }
  async function apiRelatoriosDoCliente(clienteId) {
    const res = await fetch(`${config.apiUrl}/api/relatorios?clienteId=${encodeURIComponent(clienteId)}`, { headers: { Authorization: authHeader } });
    const body = await res.json().catch(() => ([]));
    if (!res.ok) throw new Error(body.message || `Erro (HTTP ${res.status})`);
    return body;
  }

  async function carregarUsuarios() {
    const lista = document.getElementById('listaUsuarios');
    const feedback = document.getElementById('feedbackUsuarios');
    lista.innerHTML = '<p class="loading-placeholder">Carregando...</p>';
    feedback.textContent = '';
    feedback.className = 'admin-feedback';
    try {
      usuariosState.itens = await apiUsuarios();
      renderListaUsuarios();
    } catch (err) {
      lista.innerHTML = '';
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
    }
  }

  function renderListaUsuarios() {
    const lista = document.getElementById('listaUsuarios');
    if (usuariosState.itens.length === 0) {
      lista.innerHTML = '<p class="loading-placeholder">Nenhum usuário adicional cadastrado ainda.</p>';
      return;
    }
    lista.innerHTML = usuariosState.itens
      .slice()
      .sort((a, b) => a.username.localeCompare(b.username))
      .map((u) => {
        const clienteNome = u.papel === 'cliente' ? (clientesState.itens.find((c) => c.id === u.clienteId)?.nome || u.clienteId) : '';
        const escopo = u.papel === 'admin' ? '' : u.papel === 'cliente' ? ` · ${escapeHtml(clienteNome)}` : ` · relatório ${escapeHtml(u.relatorioId || '')}`;
        return `
          <div class="admin-item ${u.ativo === false ? 'inativo' : ''}" data-username="${escapeHtml(u.username)}">
            <div class="admin-item-info">
              <h4>${escapeHtml(u.nome)} <small>(${escapeHtml(u.username)})</small></h4>
              <p>${PAPEL_LABEL[u.papel] || u.papel}${escopo}</p>
              <p class="admin-item-meta">${u.email ? escapeHtml(u.email) : '<span class="admin-text-warn">sem e-mail cadastrado</span>'}</p>
              <span class="admin-item-meta">${u.ativo === false ? 'Inativo' : 'Ativo'}</span>
            </div>
            <div class="admin-item-actions">
              <button class="btn btn-ghost btn-sm" data-acao="editar">Editar</button>
              <button class="btn btn-outline btn-sm" data-acao="remover">Remover</button>
            </div>
          </div>`;
      }).join('');

    lista.querySelectorAll('.admin-item').forEach((el) => {
      const username = el.dataset.username;
      el.querySelector('[data-acao="editar"]').addEventListener('click', () => abrirModalUsuario(username));
      el.querySelector('[data-acao="remover"]').addEventListener('click', () => removerUsuario(username));
    });
  }

  async function removerUsuario(username) {
    if (!confirm(`Excluir o acesso de "${username}"?`)) return;
    const feedback = document.getElementById('feedbackUsuarios');
    try {
      await apiExcluirUsuario(username);
      usuariosState.itens = usuariosState.itens.filter((u) => u.username !== username);
      renderListaUsuarios();
    } catch (err) {
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
    }
  }

  document.getElementById('btnRecarregarUsuarios').addEventListener('click', carregarUsuarios);

  const modalUsuario = document.getElementById('modalUsuario');
  const formUsuario = document.getElementById('formUsuario');
  const uPapel = document.getElementById('uPapel');
  const uSenha = document.getElementById('uSenha');
  const uSenhaObrigatoria = document.getElementById('uSenhaObrigatoria');
  const uUsername = document.getElementById('uUsername');
  const uEmail = document.getElementById('uEmail');
  const campoUsuarioCliente = document.getElementById('campoUsuarioCliente');
  const campoUsuarioRelatorio = document.getElementById('campoUsuarioRelatorio');
  const uCliente = document.getElementById('uCliente');
  const uRelatorioCliente = document.getElementById('uRelatorioCliente');
  const uRelatorio = document.getElementById('uRelatorio');

  function preencherSelectClientes(select) {
    select.innerHTML = clientesState.itens
      .slice()
      .sort((a, b) => a.nome.localeCompare(b.nome))
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.nome)}</option>`).join('');
  }

  async function atualizarSelectRelatorios(clienteId, relatorioIdSelecionado) {
    uRelatorio.innerHTML = '<option value="">Carregando...</option>';
    try {
      const itens = await apiRelatoriosDoCliente(clienteId);
      if (itens.length === 0) {
        uRelatorio.innerHTML = '<option value="">Nenhum relatório cadastrado para esse cliente</option>';
        return;
      }
      uRelatorio.innerHTML = itens
        .map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.tipo)} · ${escapeHtml(r.periodo)}</option>`).join('');
      if (relatorioIdSelecionado) uRelatorio.value = relatorioIdSelecionado;
    } catch {
      uRelatorio.innerHTML = '<option value="">Não foi possível carregar os relatórios</option>';
    }
  }

  function atualizarCamposUsuario() {
    const papel = uPapel.value;
    campoUsuarioCliente.style.display = papel === 'cliente' ? 'block' : 'none';
    campoUsuarioRelatorio.style.display = papel === 'dashboard' ? 'block' : 'none';
    document.getElementById('uCliente').required = papel === 'cliente';
    document.getElementById('uRelatorioCliente').required = papel === 'dashboard';
    document.getElementById('uRelatorio').required = papel === 'dashboard';
  }
  uPapel.addEventListener('change', atualizarCamposUsuario);
  uRelatorioCliente.addEventListener('change', () => atualizarSelectRelatorios(uRelatorioCliente.value));

  async function abrirModalUsuario(username) {
    const item = username ? usuariosState.itens.find((u) => u.username === username) : null;
    usuariosState.editUsername = username || null;

    document.getElementById('modalUsuarioTitulo').textContent = item ? 'Editar usuário' : 'Novo usuário';
    uUsername.value = item?.username || '';
    uUsername.disabled = !!item;
    document.getElementById('uNome').value = item?.nome || '';
    uEmail.value = item?.email || '';
    uSenha.value = '';
    uSenha.required = !item;
    uSenhaObrigatoria.hidden = !!item;
    uSenha.placeholder = item ? 'Deixe em branco para manter a senha atual' : 'Senha inicial — a pessoa vai trocar no primeiro acesso';
    uPapel.value = item?.papel || 'cliente';
    document.getElementById('uAtivo').checked = item ? item.ativo !== false : true;

    preencherSelectClientes(uCliente);
    preencherSelectClientes(uRelatorioCliente);

    if (item?.papel === 'cliente' && item.clienteId) uCliente.value = item.clienteId;
    if (item?.papel === 'dashboard') {
      // Descobre o cliente dono do relatório pra pré-selecionar o combo em cascata.
      let clienteDoRelatorio = clientesState.itens[0]?.id;
      for (const c of clientesState.itens) {
        const itens = await apiRelatoriosDoCliente(c.id).catch(() => []);
        if (itens.some((r) => r.id === item.relatorioId)) { clienteDoRelatorio = c.id; break; }
      }
      if (clienteDoRelatorio) {
        uRelatorioCliente.value = clienteDoRelatorio;
        await atualizarSelectRelatorios(clienteDoRelatorio, item.relatorioId);
      }
    }

    atualizarCamposUsuario();
    modalUsuario.hidden = false;
  }

  document.getElementById('btnNovoUsuario').addEventListener('click', () => abrirModalUsuario(null));
  document.getElementById('btnCancelarUsuario').addEventListener('click', () => { modalUsuario.hidden = true; });

  formUsuario.addEventListener('submit', async (e) => {
    e.preventDefault();
    const feedback = document.getElementById('feedbackUsuarios');
    const dados = {
      username: uUsername.value.trim(),
      nome: document.getElementById('uNome').value.trim(),
      email: uEmail.value.trim(),
      senha: uSenha.value,
      papel: uPapel.value,
      clienteId: uPapel.value === 'cliente' ? uCliente.value : null,
      relatorioId: uPapel.value === 'dashboard' ? uRelatorio.value : null,
      ativo: document.getElementById('uAtivo').checked,
    };
    try {
      await apiSalvarUsuario(dados);
      modalUsuario.hidden = true;
      await carregarUsuarios();
      feedback.textContent = 'Usuário salvo!';
      feedback.className = 'admin-feedback success';
    } catch (err) {
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
    }
  });

  // ---------- Diagnósticos (respostas do formulário público do site) ----------

  const CAMPOS_DIAGNOSTICO = [
    ['empresa', 'Empresa'],
    ['email', 'E-mail'],
    ['telefone', 'WhatsApp'],
    ['ramo', 'Ramo de atuação'],
    ['colaboradores', 'Pessoas no negócio'],
    ['controleAtual', 'Controle financeiro hoje'],
    ['dificuldade', 'Maior dificuldade'],
    ['objetivo', 'O que busca alcançar'],
    ['urgencia', 'Urgência'],
    ['mensagem', 'Mensagem'],
  ];
  const diagnosticosState = { itens: [] };

  async function apiDiagnosticos() {
    const res = await fetch(`${config.apiUrl}/api/diagnosticos`, { headers: { Authorization: authHeader } });
    const body = await res.json().catch(() => ([]));
    if (!res.ok) throw new Error(body.message || `Erro (HTTP ${res.status})`);
    return body;
  }
  async function apiRemoverDiagnostico(id) {
    const res = await fetch(`${config.apiUrl}/api/diagnostico?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: authHeader },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.message || `Erro (HTTP ${res.status})`);
    return body;
  }
  async function apiMarcarDiagnostico(id, lido) {
    const res = await fetch(`${config.apiUrl}/api/diagnostico?id=${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify({ lido }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.message || `Erro (HTTP ${res.status})`);
    return body;
  }

  async function carregarDiagnosticos() {
    const lista = document.getElementById('listaDiagnosticos');
    const feedback = document.getElementById('feedbackDiagnosticos');
    lista.innerHTML = '<p class="loading-placeholder">Carregando...</p>';
    feedback.textContent = '';
    feedback.className = 'admin-feedback';
    try {
      diagnosticosState.itens = await apiDiagnosticos();
      renderListaDiagnosticos();
    } catch (err) {
      lista.innerHTML = '';
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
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

  // Detalhe de um diagnóstico novo: contato, relatório completo (o mesmo que a pessoa viu) e as respostas pergunta a pergunta.
  function detalheDiagnosticoNovo(d) {
    const D = window.CMDiag;
    const pdfEnviado = d.pdfEnviadoEm ? `enviado em ${new Date(d.pdfEnviadoEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}` : 'não enviado (a pessoa pode ter baixado pela tela do relatório)';
    const contato = [['Nome', d.nome], ['Empresa', d.empresa], ['E-mail', d.email], ['WhatsApp', d.telefone], ['Relatório em PDF por e-mail', pdfEnviado]]
      .filter(([, v]) => v).map(([k, v]) => `<li><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</li>`).join('');
    const r = d.respostas || {};
    const linhas = D.sequencia(r).filter((q) => D.respondida(q, r) && r[q.id] !== undefined)
      .map((q) => `<tr><th scope="row">${escapeHtml(D.tituloDe(q, r))}</th><td>${escapeHtml(D.rotuloResposta(q, r))}</td></tr>`).join('');
    return `<ul class="admin-preview-lista">${contato}</ul>
      <div class="dg-root dg-admin">${D.relatorioHtml(d.resultado, {})}</div>
      <h3 class="subtitulo-sm">Respostas, pergunta a pergunta</h3>
      <table class="dg-tab"><tbody>${linhas}</tbody></table>`;
  }

  function renderListaDiagnosticos() {
    const lista = document.getElementById('listaDiagnosticos');
    if (diagnosticosState.itens.length === 0) {
      lista.innerHTML = '<p class="loading-placeholder">Nenhum diagnóstico recebido ainda.</p>';
      return;
    }
    lista.innerHTML = diagnosticosState.itens.map((d) => `
      <div class="admin-item ${d.lido ? '' : 'novo'}" data-id="${escapeHtml(d.id)}">
        <div class="admin-item-info">
          <h4>${escapeHtml(d.nome)}${d.empresa ? ` <small>— ${escapeHtml(d.empresa)}</small>` : ''}</h4>
          <p>${descricaoDiagnostico(d)}</p>
          <span class="admin-item-meta">${d.criadoEm ? new Date(d.criadoEm).toLocaleString('pt-BR') : ''}${!d.lido ? ' · Novo' : ''}</span>
        </div>
        <div class="admin-item-actions">
          <button class="btn btn-ghost btn-sm" data-acao="ver">Ver</button>
          <button class="btn btn-ghost btn-sm" data-acao="alternar-lido">${d.lido ? 'Marcar como novo' : 'Marcar como lido'}</button>
          <button class="btn btn-outline btn-sm" data-acao="remover">Remover</button>
        </div>
      </div>`).join('');

    lista.querySelectorAll('.admin-item').forEach((el) => {
      const id = el.dataset.id;
      el.querySelector('[data-acao="ver"]').addEventListener('click', () => abrirDetalheDiagnostico(id));
      el.querySelector('[data-acao="alternar-lido"]').addEventListener('click', () => alternarLidoDiagnostico(id));
      el.querySelector('[data-acao="remover"]').addEventListener('click', () => removerDiagnostico(id));
    });
  }

  function abrirDetalheDiagnostico(id) {
    const d = diagnosticosState.itens.find((i) => i.id === id);
    if (!d) return;
    document.getElementById('ddNome').textContent = d.nome;
    const novo = d.versao >= 2 && d.resultado && window.CMDiag;
    document.querySelector('#modalDiagnosticoDetalhe .admin-modal-box').classList.toggle('admin-modal-box-xl', !!novo);
    document.getElementById('ddConteudo').innerHTML = novo ? detalheDiagnosticoNovo(d) : `<ul class="admin-preview-lista">${
      CAMPOS_DIAGNOSTICO.filter(([campo]) => d[campo])
        .map(([campo, label]) => `<li><strong>${escapeHtml(label)}:</strong> ${escapeHtml(d[campo])}</li>`)
        .join('')
    }</ul>`;

    document.getElementById('ddEmailLink').href = `mailto:${encodeURIComponent(d.email || '')}`;
    const whatsLink = document.getElementById('ddWhatsLink');
    const telDigits = (d.telefone || '').replace(/\D/g, '');
    if (telDigits) {
      whatsLink.href = `https://wa.me/55${telDigits}`;
      whatsLink.hidden = false;
    } else {
      whatsLink.hidden = true;
    }

    document.getElementById('modalDiagnosticoDetalhe').hidden = false;
    if (!d.lido) alternarLidoDiagnostico(id, true);
  }
  document.getElementById('btnFecharDiagnosticoDetalhe').addEventListener('click', () => {
    document.getElementById('modalDiagnosticoDetalhe').hidden = true;
  });

  async function alternarLidoDiagnostico(id, forcarLido) {
    const d = diagnosticosState.itens.find((i) => i.id === id);
    if (!d) return;
    const feedback = document.getElementById('feedbackDiagnosticos');
    const novoValor = forcarLido !== undefined ? forcarLido : !d.lido;
    try {
      await apiMarcarDiagnostico(id, novoValor);
      d.lido = novoValor;
      renderListaDiagnosticos();
    } catch (err) {
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
    }
  }

  async function removerDiagnostico(id) {
    if (!confirm('Remover este diagnóstico definitivamente?')) return;
    const feedback = document.getElementById('feedbackDiagnosticos');
    try {
      await apiRemoverDiagnostico(id);
      diagnosticosState.itens = diagnosticosState.itens.filter((d) => d.id !== id);
      renderListaDiagnosticos();
    } catch (err) {
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
    }
  }

  document.getElementById('btnRecarregarDiagnosticos').addEventListener('click', carregarDiagnosticos);

  // ---------- Contatos (formulários do site) ----------
  const contatosState = { itens: [] };

  async function apiContatos() {
    const res = await fetch(`${config.apiUrl}/api/contatos`, { headers: { Authorization: authHeader } });
    const body = await res.json().catch(() => ([]));
    if (!res.ok) throw new Error(body.message || `Erro (HTTP ${res.status})`);
    return body;
  }
  async function apiContatoAcao(id, metodo, corpo) {
    const res = await fetch(`${config.apiUrl}/api/contato?id=${encodeURIComponent(id)}`, {
      method: metodo,
      headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.message || `Erro (HTTP ${res.status})`);
    return body;
  }

  async function carregarContatos() {
    const lista = document.getElementById('listaContatos');
    const feedback = document.getElementById('feedbackContatos');
    lista.innerHTML = '<p class="loading-placeholder">Carregando...</p>';
    feedback.textContent = '';
    feedback.className = 'admin-feedback';
    try {
      contatosState.itens = await apiContatos();
      renderListaContatos();
    } catch (err) {
      lista.innerHTML = '';
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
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
  const ORIGENS_CONTATO = { home: 'Página inicial', 'bpo-financeiro': 'Página do BPO Financeiro', site: 'Site' };

  function renderListaContatos() {
    const lista = document.getElementById('listaContatos');
    if (contatosState.itens.length === 0) {
      lista.innerHTML = '<p class="loading-placeholder">Nenhum contato recebido ainda.</p>';
      return;
    }
    lista.innerHTML = contatosState.itens.map((c) => `
      <div class="admin-item ${c.lido ? '' : 'novo'}" data-id="${escapeHtml(c.id)}">
        <div class="admin-item-info">
          <h4>${escapeHtml(c.nome)}${c.empresa ? ` <small>— ${escapeHtml(c.empresa)}</small>` : ''}</h4>
          <p>${escapeHtml(c.interesse || '—')} · ${escapeHtml(ORIGENS_CONTATO[c.origem] || c.origem || 'Site')} · ${escapeHtml(textoCampanha(c))}</p>
          <span class="admin-item-meta">${c.criadoEm ? new Date(c.criadoEm).toLocaleString('pt-BR') : ''}${!c.lido ? ' · Novo' : ''}</span>
        </div>
        <div class="admin-item-actions">
          <button class="btn btn-ghost btn-sm" data-acao="ver">Ver</button>
          <button class="btn btn-ghost btn-sm" data-acao="alternar-lido">${c.lido ? 'Marcar como novo' : 'Marcar como lido'}</button>
          <button class="btn btn-outline btn-sm" data-acao="remover">Remover</button>
        </div>
      </div>`).join('');

    lista.querySelectorAll('.admin-item').forEach((el) => {
      const id = el.dataset.id;
      el.querySelector('[data-acao="ver"]').addEventListener('click', () => abrirDetalheContato(id));
      el.querySelector('[data-acao="alternar-lido"]').addEventListener('click', () => alternarLidoContato(id));
      el.querySelector('[data-acao="remover"]').addEventListener('click', () => removerContato(id));
    });
  }

  function abrirDetalheContato(id) {
    const c = contatosState.itens.find((i) => i.id === id);
    if (!c) return;
    document.getElementById('ctNome').textContent = c.nome;
    const k = c.campanha || {};
    const linhas = [
      ['Nome', c.nome], ['Empresa', c.empresa], ['E-mail', c.email], ['WhatsApp', c.telefone], ['Interesse', c.interesse],
      ['Enviado em', c.criadoEm ? new Date(c.criadoEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : ''],
      ['De onde veio', `${ORIGENS_CONTATO[c.origem] || c.origem || 'Site'}${c.pagina ? ` (${c.pagina})` : ''}`],
      ['Campanha', textoCampanha(c)],
      ['Palavra-chave / termo', k.utm_term], ['Anúncio / conteúdo', k.utm_content],
    ].filter(([, v]) => v).map(([r, v]) => `<li><strong>${escapeHtml(r)}:</strong> ${escapeHtml(v)}</li>`).join('');
    document.getElementById('ctConteudo').innerHTML = `<ul class="admin-preview-lista">${linhas}</ul>`
      + (c.mensagem ? `<h3 class="subtitulo-sm">Mensagem</h3><p style="white-space:pre-wrap">${escapeHtml(c.mensagem)}</p>` : '');

    const email = document.getElementById('ctEmailLink');
    email.href = `mailto:${encodeURIComponent(c.email || '')}`;
    email.hidden = !c.email;
    const wa = document.getElementById('ctWhatsLink');
    const dig = (c.telefone || '').replace(/\D/g, '');
    wa.hidden = !dig;
    if (dig) wa.href = `https://wa.me/${dig.length <= 11 ? '55' + dig : dig}`;
    document.getElementById('modalContatoDetalhe').hidden = false;
    if (!c.lido) alternarLidoContato(id, true);
  }
  document.getElementById('btnFecharContatoDetalhe').addEventListener('click', () => {
    document.getElementById('modalContatoDetalhe').hidden = true;
  });

  async function alternarLidoContato(id, forcarLido) {
    const c = contatosState.itens.find((i) => i.id === id);
    if (!c) return;
    const feedback = document.getElementById('feedbackContatos');
    const novoValor = forcarLido !== undefined ? forcarLido : !c.lido;
    try {
      await apiContatoAcao(id, 'PATCH', { lido: novoValor });
      c.lido = novoValor;
      renderListaContatos();
    } catch (err) {
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
    }
  }

  async function removerContato(id) {
    if (!confirm('Remover este contato definitivamente?')) return;
    const feedback = document.getElementById('feedbackContatos');
    try {
      await apiContatoAcao(id, 'DELETE');
      contatosState.itens = contatosState.itens.filter((c) => c.id !== id);
      renderListaContatos();
    } catch (err) {
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
    }
  }

  document.getElementById('btnRecarregarContatos').addEventListener('click', carregarContatos);

  // Teste do aviso por e-mail: mostra se o servidor aceitou o envio e por qual caminho (SMTP da caixa do domínio ou mail() do PHP).
  document.getElementById('btnTestarEmail').addEventListener('click', async () => {
    const botao = document.getElementById('btnTestarEmail');
    const feedback = document.getElementById('feedbackContatos');
    botao.disabled = true;
    feedback.textContent = 'Enviando e-mail de teste...';
    feedback.className = 'admin-feedback';
    try {
      const res = await fetch(`${config.apiUrl}/api/email-teste`, { method: 'POST', headers: { Authorization: authHeader } });
      const corpo = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(corpo.message || `Erro (HTTP ${res.status})`);
      feedback.textContent = corpo.ok
        ? `E-mail de teste enviado para ${corpo.para}. ${corpo.detalhe}. Confira a caixa de entrada e o spam.`
        : `O e-mail de teste NÃO foi enviado. ${corpo.detalhe}`;
      feedback.className = corpo.ok ? 'admin-feedback' : 'admin-feedback error';
    } catch (err) {
      feedback.textContent = err.message;
      feedback.className = 'admin-feedback error';
    } finally {
      botao.disabled = false;
    }
  });

})();
