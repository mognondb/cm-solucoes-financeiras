/* Equipe e acessos: quem pode entrar no Áxis do consultório (sócia, secretária, financeiro...) e o que cada pessoa vê.
   O limite de acessos e o valor dos extras vêm do servidor; quem libera mais acessos é a CM (pelo painel administrativo). */
import { api } from '../api.js';
import { App, somenteLeitura } from '../estado.js';
import { html, raw, montar, $, abrirModal, confirmar, aviso, campo, dadosForm, brl, selo, dataBR, copiarTexto } from '../ui.js';

let raiz = null; let dados = null;

export async function abrir(el) {
  raiz = el; el.onclick = clique;
  await carregar();
}
async function carregar() {
  try { dados = await api.get('usuarios'); }
  catch (e) { montar(raiz, html`<div class="cartao vazio"><h2>Não foi possível carregar</h2><p>${e.message}</p></div>`); return; }
  desenhar();
}

const quando = (iso) => (iso ? dataBR(String(iso).slice(0, 10)) : '');
const TOM = { dono: 'ok', administrador: 'info', profissional: 'neutro', secretaria: 'neutro', financeiro: 'neutro' };

function textoLimite(a) {
  const taxa = a.precoExtraCentavos != null ? `Cada acesso a partir do ${a.incluidos + 1}º tem uma taxa de ${brl(a.precoExtraCentavos)} por mês.` : `Cada acesso a partir do ${a.incluidos + 1}º tem uma taxa mensal, combinada com a CM.`;
  const base = `O plano inclui ${a.incluidos} acessos (você conta como um).${a.extras ? ` A CM já liberou mais ${a.extras} ${a.extras === 1 ? 'acesso extra' : 'acessos extras'}.` : ''}`;
  return `${base} ${taxa}`;
}

function desenhar() {
  const a = dados.acessos; const pode = !somenteLeitura(); const cheio = a.livres <= 0;
  const pct = Math.min(100, Math.round((a.usados / Math.max(1, a.limite)) * 100));
  montar(raiz, html`<div class="cabeca"><div><h1>Equipe e acessos</h1><p>Quem pode entrar no Áxis do seu consultório e o que cada pessoa vê. Cada pessoa tem o próprio login.</p></div>
      <div class="pac-acoes" style="margin:0">${pode ? html`<button class="btn btn-pri" data-convidar ${cheio ? raw('disabled') : ''}>Convidar pessoa</button>` : ''}</div></div>
    <div class="cartao"><div class="cartao-t"><h2>Acessos em uso</h2><strong class="num">${a.usados} de ${a.limite}</strong></div>
      <div class="pk-barra" role="img" aria-label="${a.usados} de ${a.limite} acessos em uso"><i class="pk-usadas" style="width:${pct}%"></i></div>
      <p class="suave peq" style="margin:10px 0 0">${textoLimite(a)}</p>
      ${cheio ? html`<p style="margin:10px 0 0"><strong>Todos os acessos estão em uso.</strong> Para convidar mais gente, peça à CM: <a href="#/chamados?novo=1&de=acessos">Pedir mais acessos</a>.</p>` : ''}</div>
    <div class="cartao" style="padding:6px 14px"><ul class="lista">${dados.itens.map(linha)}</ul></div>
    ${dados.seguranca.souDono ? html`<div class="cartao"><h2>Segurança da equipe</h2>
      <label class="marca"><input type="checkbox" id="exigir-2fa" ${dados.seguranca.exigir2fa ? raw('checked') : ''} ${pode ? '' : raw('disabled')}><span><strong>Exigir verificação em duas etapas</strong> de quem acessa anotações de pacientes (dono, administradores e profissionais)</span></label>
      <p class="suave peq" style="margin:8px 0 0">${dados.seguranca.eu2fa ? 'Quem ainda não ativou será levado direto a Minha conta, na próxima vez que usar o sistema. Secretária e financeiro não são afetados.' : html`Para exigir da equipe, ative primeiro a sua própria verificação em <a href="#/config/conta">Configurações → Minha conta</a>.`}</p></div>` : ''}
    <div class="cartao"><h2>O que cada perfil vê</h2><dl class="detalhes">${dados.perfis.map((p) => html`<dt>${p.rotulo}</dt><dd>${p.descricao}</dd>`)}</dl>
      <p class="suave peq" style="margin:10px 0 0">As anotações das sessões são dados de saúde: só os perfis que atendem (dono, administrador e profissional) têm anotações, e cada anotação só é lida por quem a escreveu, pelo profissional responsável ou por quem o autor compartilhar. Ser dono ou administrador não abre as anotações dos outros. A mudança de perfil vale na hora.</p></div>`);
}

function linha(u) {
  const gerencia = !u.dono && !u.eu && podeGerenciar(u);
  const nome = u.eu ? `${u.nome} (você)` : u.nome;
  return html`<li class="linha ${u.ativo ? '' : 'inativa'}" data-id="${u.id}">
    <div class="corpo">${gerencia ? html`<button type="button" class="tit tit-btn" data-editar="${u.id}">${nome}</button>` : html`<span class="tit">${nome}</span>`}
      <span class="sub">${u.email}${u.ativo && !u.pendente && u.ultimoAcesso ? ` · último acesso em ${quando(u.ultimoAcesso)}` : ''}</span></div>
    <span class="dir">${selo(u.papelRotulo, TOM[u.papel] || 'neutro')}${u.doisFatores ? selo('2FA ativo', 'ok') : ''}${u.pendente && u.ativo ? selo('Convite pendente', 'aten') : ''}${!u.ativo ? selo('Desativado', 'neutro') : ''}</span></li>`;
}
/* o dono mexe em qualquer pessoa (menos nele mesmo); o administrador só em quem não é administrador (o servidor confere de novo) */
const podeGerenciar = (u) => App.eu.usuario.papel === 'dono' || u.papel !== 'administrador';

function opcoesPerfil(atual) {
  return html`<fieldset class="ch-tipos"><legend>Perfil de acesso</legend>${dados.papeis.map((p) => html`<label class="ch-tipo"><input type="radio" name="papel" value="${p.chave}" ${p.chave === atual ? raw('checked') : ''}><span><strong>${p.rotulo}</strong><small>${p.descricao}</small></span></label>`)}</fieldset>`;
}
const erroEm = (f, msg) => { const e = $('.erro-form', f); e.textContent = msg; e.hidden = false; e.scrollIntoView({ block: 'nearest' }); };

function convidar() {
  const m = abrirModal({ titulo: 'Convidar pessoa', largo: true, corpo: html`<div><p class="erro-form" role="alert" hidden></p>
      <p class="suave peq" style="margin-top:0">A pessoa recebe um e-mail com um link para criar a própria senha. O link vale por 7 dias.</p>
      ${campo({ id: 'nome', rotulo: 'Nome', obrig: true, extra: 'maxlength="120" autocomplete="off"' })}
      ${campo({ id: 'email', rotulo: 'E-mail', tipo: 'email', obrig: true, extra: 'maxlength="160" autocomplete="off"' })}
      ${opcoesPerfil('secretaria')}</div>`,
    acoes: [{ id: 'fechar', rotulo: 'Cancelar' }, { id: 'enviar', rotulo: 'Enviar convite', classe: 'btn-pri' }] });
  const f = $('form', m.el);
  m.el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-acao]'); if (!b) return; if (b.dataset.acao === 'fechar') return m.fechar();
    const d = dadosForm(f); b.disabled = true; $('.erro-form', f).hidden = true;
    try {
      const r = await api.post('usuarios', { nome: d.nome, email: d.email, papel: d.papel });
      m.fechar(); await carregar(); mostrarConvite(r, d.nome, d.email);
    } catch (er) { erroEm(f, er.message); b.disabled = false; }
  });
}

/* Depois de convidar (ou reenviar): diz se o e-mail saiu e deixa o link à mão, para mandar pelo WhatsApp se o e-mail não chegar.
   O link é pessoal: quem o abrir cria a senha desse acesso. Por isso ele só aparece aqui, para quem convidou, e vale 7 dias. */
function mostrarConvite(r, nome, email) {
  const msg = `Olá, ${String(nome).split(' ')[0]}! Você foi convidado(a) para o Áxis. Crie a sua senha por este link (vale por 7 dias): ${r.conviteLink}`;
  const m = abrirModal({ titulo: 'Convite criado', largo: true, corpo: html`<div>
      <p style="margin-top:0">${r.emailEnviado ? html`Enviamos o convite para <strong>${email}</strong>. Se a pessoa não achar o e-mail, peça para olhar o spam ou mande o link abaixo.` : html`<strong>Não conseguimos enviar o e-mail agora.</strong> Sem problema: copie o link abaixo e mande para ${nome} pelo WhatsApp.`}</p>
      <label class="campo"><span class="rot">Link do convite de ${nome}</span><input type="text" readonly value="${r.conviteLink}" data-link style="font-size:.85rem"></label>
      <p class="suave peq" style="margin:8px 0 0">Este link é pessoal: quem abrir cria a senha deste acesso. Envie só para ${nome}. Vale por 7 dias.</p></div>`,
    acoes: [{ id: 'fechar', rotulo: 'Fechar' }, { id: 'whats', rotulo: 'Enviar pelo WhatsApp' }, { id: 'copiar', rotulo: 'Copiar link', classe: 'btn-pri' }] });
  m.el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-acao]'); if (!b) return; const ac = b.dataset.acao;
    if (ac === 'fechar') return m.fechar();
    if (ac === 'copiar') { const ok = await copiarTexto(r.conviteLink); if (!ok) $('[data-link]', m.el).select(); aviso(ok ? 'Link copiado.' : 'Não consegui copiar sozinho: o link está selecionado, use Ctrl+C.', ok ? 'ok' : 'aviso'); }
    if (ac === 'whats') window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener');
  });
}

function editar(id) {
  const u = dados.itens.find((x) => x.id === id); if (!u) return;
  const acoes = [{ id: 'fechar', rotulo: 'Cancelar' }];
  if (u.ativo && u.pendente) acoes.push({ id: 'convite', rotulo: 'Reenviar convite' });
  if (u.ativo && !u.pendente) acoes.push({ id: 'senha', rotulo: 'Enviar link de nova senha' });
  if (u.doisFatores) acoes.push({ id: 'zerar2fa', rotulo: 'Zerar verificação em 2 etapas' });
  acoes.push({ id: u.ativo ? 'desativar' : 'reativar', rotulo: u.ativo ? 'Desativar acesso' : 'Reativar acesso', classe: u.ativo ? 'btn-ghost' : '' });
  acoes.push({ id: 'salvar', rotulo: 'Salvar', classe: 'btn-pri' });
  const m = abrirModal({ titulo: `Acesso de ${u.nome}`, largo: true, corpo: html`<div><p class="erro-form" role="alert" hidden></p>
      <p class="suave peq" style="margin-top:0">${u.email}${u.pendente ? ' · convite ainda não aceito' : ''}${!u.ativo ? ' · acesso desativado (não entra e não ocupa vaga)' : ''}</p>
      ${campo({ id: 'nome', rotulo: 'Nome', valor: u.nome, obrig: true, extra: 'maxlength="120"' })}
      ${opcoesPerfil(u.papel)}</div>`, acoes });
  const f = $('form', m.el);
  m.el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-acao]'); if (!b) return; const ac = b.dataset.acao; if (ac === 'fechar') return m.fechar();
    const d = dadosForm(f); $('.erro-form', f).hidden = true;
    try {
      if (ac === 'desativar' && !(await confirmar(`Desativar o acesso de ${u.nome}? A pessoa sai do sistema na hora e a vaga fica livre. Você pode reativar depois.`, { titulo: 'Desativar acesso', ok: 'Desativar', perigo: true }))) return;
      if (ac === 'zerar2fa' && !(await confirmar(`Zerar a verificação em duas etapas de ${u.nome}? Use quando a pessoa perdeu o celular e os códigos de recuperação. Ela sai do sistema na hora e poderá ativar de novo ao entrar.`, { titulo: 'Zerar verificação em duas etapas', ok: 'Zerar' }))) return;
      b.disabled = true;
      if (ac === 'zerar2fa') { await api.post(`usuarios/${id}/2fa/resetar`); aviso('Verificação zerada. A pessoa foi desconectada.'); }
      else if (ac === 'salvar') { await api.put('usuarios/' + id, { nome: d.nome, papel: d.papel }); aviso('Acesso atualizado.'); }
      else if (ac === 'desativar' || ac === 'reativar') { await api.put('usuarios/' + id, { ativo: ac === 'reativar' }); aviso(ac === 'reativar' ? 'Acesso reativado.' : 'Acesso desativado.'); }
      else if (ac === 'convite') { const r = await api.post(`usuarios/${id}/convite`); m.fechar(); await carregar(); mostrarConvite(r, u.nome, u.email); return; }
      else if (ac === 'senha') { const r = await api.post(`usuarios/${id}/senha`); aviso(r.emailEnviado ? 'Enviamos o link de nova senha para a pessoa.' : 'Não foi possível enviar o e-mail agora.', r.emailEnviado ? 'ok' : 'aviso'); }
      m.fechar(); await carregar();
    } catch (er) { erroEm(f, er.message); b.disabled = false; }
  });
}

async function clique(e) {
  if (e.target.id === 'exigir-2fa') {
    const caixa = e.target;
    if (caixa.checked && !dados.seguranca.eu2fa) { caixa.checked = false; return aviso('Ative a sua própria verificação em duas etapas antes de exigi-la da equipe.', 'aviso', 6000); }
    try { await api.put('conta/seguranca', { exigir2fa: caixa.checked }); aviso(caixa.checked ? 'Agora a equipe precisa usar a verificação em duas etapas.' : 'A exigência foi desligada.'); await carregar(); }
    catch (er) { caixa.checked = !caixa.checked; aviso(er.message, 'erro'); }
    return;
  }
  if (e.target.closest('[data-convidar]')) return convidar();
  const ed = e.target.closest('[data-editar]'); if (ed) editar(Number(ed.dataset.editar));
}
