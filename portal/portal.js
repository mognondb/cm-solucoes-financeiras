(function () {
  'use strict';

  // API própria do site (PHP + MySQL na Hostinger, mesma origem).
  const API_URL = '';

  let authHeader = localStorage.getItem('cm_admin_auth') || sessionStorage.getItem('cm_admin_auth') || '';
  let papelSessao = localStorage.getItem('cm_admin_papel') || sessionStorage.getItem('cm_admin_papel') || 'admin';

  function limparSessaoSalva() {
    ['cm_admin_auth', 'cm_admin_papel', 'cm_admin_cliente_id', 'cm_admin_relatorio_id'].forEach((k) => {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
  }

  // ---------- Login ----------

  const loginScreen = document.getElementById('loginScreen');
  const painel = document.getElementById('painel');
  const loginForm = document.getElementById('loginForm');
  const userInput = document.getElementById('userInput');
  const passInput = document.getElementById('passInput');
  const loginFeedback = document.getElementById('loginFeedback');
  const btnEntrar = document.getElementById('btnEntrar');

  // ?cliente=<id>: lista de escolha dos relatórios de um cliente (só aparece quando ele tem mais de um).
  const clienteDaUrl = new URLSearchParams(location.search).get('cliente');

  // Quem só tem acesso a um cliente ou a um relatório específico não precisa
  // ver esta lista — vai direto pro relatório dele. (Não existe mais a "pasta do cliente":
  // o relatório personalizado já reúne tudo; a escolha só aparece se houver mais de um.)
  async function redirecionarPorPapel(dadosSessao) {
    if (dadosSessao.papel === 'cliente' && dadosSessao.clienteId) {
      if (clienteDaUrl || !authHeader) return false;     // já na lista de escolha, ou sem sessão (volta ao login)
      try {
        const d = await CMRelatorios.destino(dadosSessao.clienteId, authHeader, '');
        if (d.tipo === 'um') { location.href = d.href; return true; }
      } catch { /* mostra a lista (ou o aviso) logo abaixo */ }
      return false;
    }
    if (dadosSessao.papel === 'dashboard' && dadosSessao.relatorioId) {
      location.href = `relatorio.html?id=${encodeURIComponent(dadosSessao.relatorioId)}`;
      return true;
    }
    return false;
  }

  async function tentarEntrar(e) {
    e.preventDefault();
    btnEntrar.disabled = true;
    loginFeedback.textContent = 'Verificando...';
    loginFeedback.className = 'admin-feedback';

    const tentativaAuth = `Basic ${btoa(`${userInput.value.trim()}:${passInput.value}`)}`;
    try {
      const res = await fetch(`${API_URL}/api/login`, { headers: { Authorization: tentativaAuth } });
      if (res.status === 401) throw new Error('Usuário ou senha inválidos.');
      if (res.status === 429) { const lim = await res.json().catch(() => ({})); throw new Error(lim.message || 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'); }
      if (!res.ok) throw new Error(`Não foi possível falar com o servidor (HTTP ${res.status}).`);
      const dadosSessao = await res.json().catch(() => ({}));

      authHeader = tentativaAuth;
      papelSessao = dadosSessao.papel || 'admin';
      const armazenamento = document.getElementById('manterConectado')?.checked ? localStorage : sessionStorage;
      armazenamento.setItem('cm_admin_auth', authHeader);
      armazenamento.setItem('cm_admin_papel', papelSessao);
      if (dadosSessao.clienteId) armazenamento.setItem('cm_admin_cliente_id', dadosSessao.clienteId);
      if (dadosSessao.relatorioId) armazenamento.setItem('cm_admin_relatorio_id', dadosSessao.relatorioId);

      if (await redirecionarPorPapel(dadosSessao)) return;

      loginScreen.hidden = true;
      iniciar();
    } catch (err) {
      loginFeedback.textContent = err instanceof TypeError
        ? `Não foi possível conectar ao servidor (${err.message}).`
        : err.message;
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
  });

  // ---------- Esqueci minha senha / redefinir senha ----------
  // Cada usuário (cliente, dashboard ou admin acessando pelo portal) tem o próprio
  // e-mail cadastrado — o link de redefinição vai pra lá, não pro e-mail de outra pessoa.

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
      const res = await fetch(`${API_URL}/api/esqueci-senha`, {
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

  // Link que vem no e-mail: ?resetUser=...&resetToken=...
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
        const res = await fetch(`${API_URL}/api/redefinir-senha`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: resetUser, token: resetToken, novaSenha }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.message || 'Não foi possível redefinir a senha.');
        resetFeedback.textContent = 'Senha redefinida! Redirecionando...';
        resetFeedback.className = 'admin-feedback success';
        history.replaceState(null, '', location.pathname);
        setTimeout(async () => {
          if (await redirecionarPorPapel(body)) return;
          resetScreen.hidden = true;
          loginScreen.hidden = false;
          userInput.value = resetUser;
          passInput.focus();
        }, 1200);
      } catch (err) {
        resetFeedback.textContent = err.message;
        resetFeedback.className = 'admin-feedback error';
      } finally {
        btn.disabled = false;
      }
    });
  }

  async function apiGet(path) {
    const res = await fetch(`${API_URL}${path}`, { headers: { Authorization: authHeader } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.message || `Erro (HTTP ${res.status})`);
    return body;
  }

  // Qual tela está aberta (para o "Recarregar"): a lista de clientes (administrador) ou os relatórios de um cliente.
  let vista = { tipo: 'clientes', id: null };

  function iniciar() {
    painel.hidden = false;
    document.getElementById('linkAdmin').hidden = papelSessao !== 'admin';
    const clienteSalvo = localStorage.getItem('cm_admin_cliente_id') || sessionStorage.getItem('cm_admin_cliente_id');
    const alvo = papelSessao === 'cliente' ? clienteSalvo : clienteDaUrl;
    if (alvo) mostrarRelatorios(alvo); else carregarClientes();
  }

  // Link de redefinição de senha (tela própria) tem prioridade sobre reentrar
  // automaticamente numa sessão salva.
  if (!(resetUser && resetToken) && authHeader) {
    const clienteIdSalvo = localStorage.getItem('cm_admin_cliente_id') || sessionStorage.getItem('cm_admin_cliente_id');
    const relatorioIdSalvo = localStorage.getItem('cm_admin_relatorio_id') || sessionStorage.getItem('cm_admin_relatorio_id');
    redirecionarPorPapel({ papel: papelSessao, clienteId: clienteIdSalvo, relatorioId: relatorioIdSalvo }).then((foi) => {
      if (foi) return;
      loginScreen.hidden = true;
      iniciar();
    });
  }

  document.getElementById('btnRecarregar').addEventListener('click', () => (vista.tipo === 'cliente' ? mostrarRelatorios(vista.id) : carregarClientes()));
  document.getElementById('btnVoltarClientes').addEventListener('click', () => { history.replaceState(null, '', location.pathname); carregarClientes(); });

  // ---------- Lista de clientes ----------

  function feedbackEl() { return document.getElementById('feedbackLista'); }

  async function carregarClientes() {
    vista = { tipo: 'clientes', id: null };
    document.getElementById('tituloPortal').textContent = 'Clientes';
    document.getElementById('subPortal').textContent = 'Escolha um cliente para abrir o relatório dele.';
    document.getElementById('btnVoltarClientes').hidden = true;
    const lista = document.getElementById('listaClientes');
    lista.innerHTML = '<p class="loading-placeholder">Carregando...</p>';
    feedbackEl().textContent = '';
    feedbackEl().className = 'admin-feedback';
    try {
      const clientes = await apiGet('/api/clientes');
      if (!clientes.length) {
        lista.innerHTML = '<p class="loading-placeholder">Nenhum cliente cadastrado ainda.</p>';
        return;
      }
      lista.innerHTML = clientes
        .slice()
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .map((c) => `
          <a class="admin-item" href="index.html?cliente=${encodeURIComponent(c.id)}" data-cliente="${escapeHtml(c.id)}" style="text-decoration:none; color:inherit;">
            <div class="admin-item-info">
              <h4>${escapeHtml(c.nome)}</h4>
              <p>${c.qtdRelatorios || 0} relatório${c.qtdRelatorios === 1 ? '' : 's'} cadastrado${c.qtdRelatorios === 1 ? '' : 's'}</p>
            </div>
            <div class="admin-item-actions">
              <span class="btn btn-ghost btn-sm">Abrir →</span>
            </div>
          </a>`).join('');
    } catch (err) {
      lista.innerHTML = '';
      feedbackEl().textContent = err.message;
      feedbackEl().className = 'admin-feedback error';
    }
  }

  // Clicar num cliente abre direto o relatório dele; só se houver mais de um aparece a lista de escolha.
  document.getElementById('listaClientes').addEventListener('click', async (e) => {
    const item = e.target.closest('a[data-cliente]');
    if (!item || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    item.style.opacity = '.6';
    try {
      const d = await CMRelatorios.destino(item.dataset.cliente, authHeader, '');
      if (d.tipo === 'um') { location.href = d.href; return; }
      if (d.tipo === 'varios') { history.replaceState(null, '', `?cliente=${encodeURIComponent(item.dataset.cliente)}`); mostrarRelatorios(item.dataset.cliente); return; }
      feedbackEl().textContent = 'Este cliente ainda não tem relatório ativo cadastrado.';
      feedbackEl().className = 'admin-feedback error';
    } catch (err) {
      feedbackEl().textContent = err.message;
      feedbackEl().className = 'admin-feedback error';
    } finally {
      item.style.opacity = '';
    }
  });

  function tipoLabel(r) {
    if (r.modo === 'embed') return 'Link externo';
    if (r.modo === 'nativo') return 'Gestão de caixa';
    if (r.tipo === 'personalizado') return 'Dashboard';
    return r.tipo === 'fechamento' ? 'Fechamento' : (r.tipo || '—');
  }

  // Lista de escolha: os relatórios de um cliente (o administrador vê também os inativos).
  async function mostrarRelatorios(clienteId) {
    vista = { tipo: 'cliente', id: clienteId };
    const lista = document.getElementById('listaClientes');
    lista.innerHTML = '<p class="loading-placeholder">Carregando...</p>';
    feedbackEl().textContent = '';
    feedbackEl().className = 'admin-feedback';
    document.getElementById('btnVoltarClientes').hidden = papelSessao !== 'admin';
    try {
      const todos = await CMRelatorios.listar(clienteId, authHeader);
      const itens = (papelSessao === 'admin' ? todos : todos.filter((r) => r.ativo !== false))
        .slice().sort((a, b) => (b.atualizadoEm || '').localeCompare(a.atualizadoEm || ''));
      const nome = (todos[0] && todos[0].cliente) || '';
      document.getElementById('tituloPortal').textContent = nome ? `Relatórios de ${nome}` : 'Relatórios';
      document.getElementById('subPortal').textContent = 'Escolha o relatório que você quer abrir.';
      if (!itens.length) {
        lista.innerHTML = '<p class="loading-placeholder">Ainda não há relatório disponível. Fale com a CM Soluções Financeiras.</p>';
        return;
      }
      lista.innerHTML = itens.map((r) => `
        <a class="admin-item ${r.ativo === false ? 'inativo' : ''}" href="relatorio.html?id=${encodeURIComponent(r.id)}" style="text-decoration:none; color:inherit;">
          <div class="admin-item-info">
            <h4>${escapeHtml(r.periodo || 'Relatório')}</h4>
            <p>${r.atualizadoEm ? new Date(r.atualizadoEm).toLocaleDateString('pt-BR') : ''}</p>
            <span class="admin-item-meta">${escapeHtml(tipoLabel(r))}${r.ativo === false ? ' · Inativo' : ''}</span>
          </div>
          <div class="admin-item-actions"><span class="btn btn-ghost btn-sm">Abrir →</span></div>
        </a>`).join('');
    } catch (err) {
      lista.innerHTML = '';
      feedbackEl().textContent = err.message;
      feedbackEl().className = 'admin-feedback error';
    }
  }
})();
