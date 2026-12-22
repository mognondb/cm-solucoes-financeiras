/* Seção "Áxis" do painel administrativo: abre a plataforma (Áxis), controla se ela está restrita
   à equipe ou aberta ao público e acompanha as contas e os testes grátis. Fala com /consultorio/api/admin/* usando a mesma
   credencial (HTTP Basic) que o painel já guarda no navegador. Usa os ajudantes de admin.js (window.CMPainel). */
(function () {
  'use strict';
  var corpo = document.getElementById('consultorioCorpo');
  var P = window.CMPainel;
  if (!corpo || !P) return;

  var API = '/consultorio/api/';
  var esc = P.esc;
  function chamar(metodo, rota, dados) {
    return fetch(API + rota, { method: metodo, headers: { Authorization: P.credencial(), 'Content-Type': 'application/json' }, body: dados ? JSON.stringify(dados) : undefined, credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.message || 'Erro ' + r.status); return d; }); });
  }
  function dataBR(iso) { return iso ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) + '/' + String(iso).slice(0, 4) : ''; }
  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

  var PLANOS = { teste: 'Teste grátis', ativo: 'Ativa', expirado: 'Teste encerrado', suspenso: 'Suspensa' };
  var PLANO_ETQ = { teste: 'etq-info', ativo: 'etq-ok', expirado: 'etq-aten', suspenso: 'etq-ruim' };
  // adoção: o que a CM deve fazer com cada conta (a API só manda números de uso, nunca conteúdo de pacientes)
  function situacao(c) {
    var t = c.dias_trial, d = c.dias_sem_acesso;
    var mapa = {
      trial_acabando_usando: ['etq-ok', 'Teste acaba em ' + t + (t === 1 ? ' dia' : ' dias') + ' e está usando: bom momento para propor a assinatura'],
      trial_acabando_parada: ['etq-ruim', 'Teste acaba em ' + t + (t === 1 ? ' dia' : ' dias') + ' e quase não usou: vale entrar em contato'],
      nao_comecou: ['etq-aten', 'Ainda não começou a usar (sem pacientes cadastrados)'],
      parada: ['etq-aten', 'Sem acesso há ' + d + ' dias']
    };
    return mapa[c.situacao] || null;
  }
  function uso(c) {
    var ult = c.dias_sem_acesso == null ? 'nunca acessou' : (c.dias_sem_acesso === 0 ? 'acessou hoje' : 'último acesso há ' + c.dias_sem_acesso + (c.dias_sem_acesso === 1 ? ' dia' : ' dias'));
    return ult + ' · ' + plural(c.sessoes_30d || 0, 'sessão realizada', 'sessões realizadas') + ' e ' + plural(c.pagamentos_30d || 0, 'pagamento registrado', 'pagamentos registrados') + ' em 30 dias' + (c.chamados_abertos > 0 ? ' · ' + plural(c.chamados_abertos, 'chamado aberto', 'chamados abertos') : '');
  }

  function desenhar(resumo, contas) {
    // contas que pedem uma ação da CM vêm primeiro
    var atencao = contas.filter(function (x) { return x.situacao && x.situacao !== 'ativa'; });
    contas = atencao.concat(contas.filter(function (x) { return !(x.situacao && x.situacao !== 'ativa'); }));
    var aberto = resumo.acesso === 'aberto';
    var c = resumo.contas; var a = resumo.acessos || { incluidos: 2, precoExtraCentavos: null };
    corpo.innerHTML =
      '<div class="cartao">' +
        '<div class="estado-acesso">' +
          '<div><h3>Acesso <span class="etq ' + (aberto ? 'etq-ruim' : 'etq-ok') + '">' + (aberto ? 'Aberto ao público' : 'Restrito à equipe da CM') + '</span></h3>' +
          '<p>' + (aberto
            ? 'Qualquer pessoa com o endereço pode criar uma conta e usar o teste grátis. Volte para restrito se precisar fechar a porta de entrada.'
            : 'Só quem entra por esta página consegue usar a plataforma. Ela não aparece no site e ninguém consegue criar conta.') + '</p></div>' +
          '<div class="acoes"><button type="button" class="btn btn-primary" id="psiAbrir">' + P.ico('external') + '<span>Abrir a plataforma</span></button>' +
          '<button type="button" class="btn btn-outline" id="psiAlternar">' + (aberto ? 'Voltar para restrito' : 'Abrir ao público…') + '</button></div>' +
        '</div>' +
        '<div class="estatisticas">' +
          '<div class="estatistica"><strong>' + c.total + '</strong><span>' + (c.total === 1 ? 'conta' : 'contas') + '</span></div>' +
          '<div class="estatistica"><strong>' + c.teste + '</strong><span>em teste grátis</span></div>' +
          '<div class="estatistica"><strong>' + c.ativo + '</strong><span>' + (c.ativo === 1 ? 'ativa' : 'ativas') + '</span></div>' +
          '<div class="estatistica"><strong>' + c.expirado + '</strong><span>teste encerrado</span></div>' +
          '<div class="estatistica"><strong>' + resumo.pacientes + '</strong><span>' + (resumo.pacientes === 1 ? 'paciente cadastrado' : 'pacientes cadastrados') + '</span></div>' +
        '</div>' +
        '<div class="trial-linha"><label for="psiDias">Dias de teste grátis para novas contas:</label>' +
        '<input type="number" id="psiDias" min="1" max="365" value="' + esc(resumo.trialDias) + '" inputmode="numeric">' +
        '<button type="button" class="btn btn-outline btn-sm" id="psiDiasSalvar">Salvar</button></div>' +
        '<div class="trial-linha"><label for="psiIncl">Acessos incluídos em cada conta (o dono conta como um):</label>' +
        '<input type="number" id="psiIncl" min="1" max="20" value="' + esc(a.incluidos) + '" inputmode="numeric">' +
        '<label for="psiPreco">Valor de cada acesso extra, por mês (R$):</label>' +
        '<input type="text" id="psiPreco" value="' + esc(a.precoExtraCentavos == null ? '' : (a.precoExtraCentavos / 100).toFixed(2).replace('.', ',')) + '" inputmode="decimal" placeholder="a combinar" style="max-width:120px">' +
        '<button type="button" class="btn btn-outline btn-sm" id="psiAcessosSalvar">Salvar</button></div>' +
        '<p class="item-sub" style="margin:6px 0 0">O valor aparece para o cliente quando ele atinge o limite de acessos. A cobrança é feita por você; depois de combinar, libere os extras na conta abaixo.</p>' +
      '</div>' +
      '<h3 class="secao-titulo">Contas</h3>' +
      (atencao.length ? '<div class="cartao"><h3>Precisam de atenção <span class="etq etq-aten">' + atencao.length + '</span></h3><p class="item-sub" style="margin:0">Contas que acabaram de entrar, que estão perto do fim do teste ou que pararam de usar. Ficam no topo da lista abaixo.</p></div>' : '') +
      (contas.length ? '<div class="lista">' + contas.map(function (c) {
        var inicial = (String(c.nome || '?').trim().charAt(0) || '?').toUpperCase();
        return '<article class="item">' +
          '<span class="item-avatar tom-1">' + esc(inicial) + '</span>' +
          '<div class="item-corpo"><div class="item-titulo"><span class="item-titulo-texto">' + esc(c.nome) + ' <small>— ' + esc(c.email || 'sem e-mail') + '</small></span></div>' +
          '<div class="item-sub">' + plural(c.pacientes, 'paciente', 'pacientes') + ' · ' + plural(c.agendamentos, 'agendamento', 'agendamentos') + ' · acessos: ' + esc(c.usuarios_ativos) + ' de ' + (a.incluidos + Number(c.acessos_extras || 0)) + '</div>' +
          '<div class="item-sub">' + esc(uso(c)) + '</div>' + (situacao(c) ? '<div class="item-meta"><span class="etq ' + situacao(c)[0] + '">' + esc(situacao(c)[1]) + '</span></div>' : '') +
          '<div class="item-meta"><span class="etq ' + (PLANO_ETQ[c.plano] || '') + '">' + esc(PLANOS[c.plano] || c.plano) + (c.plano === 'teste' && c.trial_ate ? ' até ' + dataBR(c.trial_ate) : '') + '</span>' +
          '<span>criada em ' + dataBR(String(c.criado_em).slice(0, 10)) + '</span></div></div>' +
          '<div class="item-acoes"><label class="peq-rotulo" for="ex' + esc(c.id) + '">Acessos extras</label><input type="number" id="ex' + esc(c.id) + '" data-extras="' + esc(c.id) + '" min="0" max="50" value="' + esc(c.acessos_extras || 0) + '" inputmode="numeric" style="width:72px">' +
          '<select data-conta="' + esc(c.id) + '" aria-label="Plano da conta de ' + esc(c.nome) + '">' +
          Object.keys(PLANOS).map(function (k) { return '<option value="' + k + '"' + (k === c.plano ? ' selected' : '') + '>' + PLANOS[k] + '</option>'; }).join('') +
          '</select></div></article>';
      }).join('') + '</div>'
      : '<div class="vazio"><span class="vazio-icone">' + P.ico('users') + '</span><h4>Nenhuma conta ainda</h4><p>As contas criadas na plataforma aparecem aqui, com o plano e o fim do teste grátis.</p></div>');
  }

  function carregar() {
    var botao = document.getElementById('btnRecarregarConsultorio');
    P.girar(botao, true);
    P.mostrarCarregando(corpo, 3);
    Promise.all([chamar('GET', 'admin/resumo'), chamar('GET', 'admin/contas')])
      .then(function (r) { desenhar(r[0], r[1].itens); })
      .catch(function (e) { P.mostrarErro(corpo, e.message, carregar); })
      .then(function () { P.girar(botao, false); });
  }

  corpo.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    if (t.id === 'psiAbrir') {
      var janela = window.open('', '_blank'); // abre já (antes do fetch) para o navegador não bloquear
      chamar('POST', 'restrito/entrar', {}).then(function () { if (janela) janela.location.href = '/consultorio/'; else window.location.href = '/consultorio/'; })
        .catch(function (er) { if (janela) janela.close(); P.avisar(er.message, 'erro'); });
    } else if (t.id === 'psiAlternar') {
      var abrir = t.textContent.indexOf('Abrir ao público') === 0;
      var seguir = abrir
        ? P.confirmar({ titulo: 'Abrir ao público?', texto: 'Qualquer pessoa com o endereço poderá criar uma conta e usar o teste grátis. Confirme só quando a plataforma estiver pronta para o lançamento.', ok: 'Abrir ao público', perigo: true })
        : Promise.resolve(true);
      seguir.then(function (ok) {
        if (!ok) return;
        chamar('POST', 'admin/acesso', { acesso: abrir ? 'aberto' : 'restrito' })
          .then(function () { P.avisar(abrir ? 'A plataforma está aberta ao público.' : 'A plataforma voltou a ser restrita.'); carregar(); })
          .catch(function (er) { P.avisar(er.message, 'erro'); });
      });
    } else if (t.id === 'psiAcessosSalvar') {
      var preco = document.getElementById('psiPreco').value.trim().replace(/\./g, '').replace(',', '.');
      chamar('POST', 'admin/acessos', { incluidos: Number(document.getElementById('psiIncl').value), precoExtraCentavos: preco === '' ? null : Math.round(Number(preco) * 100) })
        .then(function () { P.avisar('Acessos salvos.'); carregar(); })
        .catch(function (er) { P.avisar(er.message, 'erro'); });
    } else if (t.id === 'psiDiasSalvar') {
      chamar('POST', 'admin/trial', { dias: Number(document.getElementById('psiDias').value) })
        .then(function () { P.avisar('Dias de teste salvos.'); })
        .catch(function (er) { P.avisar(er.message, 'erro'); });
    }
  });
  corpo.addEventListener('change', function (e) {
    var x = e.target.closest('input[data-extras]');
    if (x) {
      chamar('POST', 'admin/contas/' + x.getAttribute('data-extras') + '/acessos', { extras: Number(x.value) })
        .then(function () { P.avisar('Acessos extras atualizados.'); carregar(); })
        .catch(function (er) { P.avisar(er.message, 'erro'); carregar(); });
      return;
    }
    var s = e.target.closest('select[data-conta]'); if (!s) return;
    chamar('POST', 'admin/contas/' + s.getAttribute('data-conta'), { plano: s.value })
      .then(function () { P.avisar('Plano atualizado.'); })
      .catch(function (er) { P.avisar(er.message, 'erro'); carregar(); });
  });

  document.addEventListener('cm:aba', function (e) { if (e.detail === 'consultorio') carregar(); });
  document.addEventListener('cm:recarregar', function (e) { if (e.detail === 'consultorio') carregar(); });
  document.getElementById('btnRecarregarConsultorio').addEventListener('click', carregar);
})();
