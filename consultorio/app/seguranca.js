/* Segurança da conta (Configurações → Minha conta): verificação em duas etapas (app autenticador) e dispositivos conectados.
   O QR é desenhado aqui no navegador (vendor/qrcode.js): o segredo não passa por nenhum serviço de terceiros. */
import { api } from './api.js';
import { App, defineEu, carregarBase } from './estado.js';
import { html, raw, montar, $, abrirModal, confirmar, aviso, campo, dadosForm, selo, copiarTexto } from './ui.js';

const quando = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const erroEm = (f, msg) => { const e = $('.erro-form', f); e.textContent = msg; e.hidden = false; e.scrollIntoView({ block: 'nearest' }); };

/** Monta os dois cartões dentro de `alvo` (um elemento vazio). */
export async function montarSeguranca(alvo) {
  montar(alvo, html`<div id="seg-2fa"></div><div id="seg-disp"></div>`);
  await Promise.all([desenhar2fa($('#seg-2fa', alvo)), desenharDispositivos($('#seg-disp', alvo))]);
}

/* ------------------------------------------------------------------ verificação em duas etapas */
async function desenhar2fa(el) {
  let e; try { e = await api.get('auth/2fa'); } catch (er) { montar(el, html`<div class="cartao"><h2>Verificação em duas etapas</h2><p class="ruim">${er.message}</p></div>`); return; }
  montar(el, html`<div class="cartao" id="cartao-2fa"><div class="cartao-t"><h2>Verificação em duas etapas</h2>${e.ativo ? selo('Ativa', 'ok') : selo('Desativada', 'neutro')}</div>
    ${e.pendente ? html`<p class="aviso-clinico" role="alert"><strong>O titular da conta exige a verificação em duas etapas</strong> de quem acessa anotações de pacientes. Ative-a abaixo para continuar usando o Áxis.</p>` : ''}
    <p class="suave" style="margin-top:0">Além da senha, o login pede um código de 6 dígitos de um app no seu celular (Google Authenticator, Microsoft Authenticator, 1Password, Authy…). Protege seus pacientes mesmo que alguém descubra a sua senha.</p>
    ${e.ativo ? html`<p style="margin:0 0 12px">Ativa desde ${quando(e.ativoEm)}. Códigos de recuperação restantes: <strong>${e.codigosRestantes}</strong> de 8.${e.codigosRestantes <= 2 ? html` <span class="ruim">Gere novos códigos.</span>` : ''}</p>
      <div class="pac-acoes" style="margin:0"><button type="button" class="btn btn-sec" data-novos>Gerar novos códigos de recuperação</button>
        <button type="button" class="btn btn-ghost" data-desativar ${e.exigido ? raw('disabled aria-describedby="nota-2fa"') : ''}>Desativar</button></div>
      ${e.exigido ? html`<p class="suave peq" id="nota-2fa" style="margin:10px 0 0">O titular da conta exige a verificação de quem acessa anotações, então ela não pode ser desativada por você.</p>` : ''}`
      : html`<button type="button" class="btn btn-pri" data-ativar>Ativar verificação em duas etapas</button>`}</div>`);
  const r = $('#cartao-2fa', el);
  const a = $('[data-ativar]', r); if (a) a.onclick = () => passoSenha(() => desenhar2fa(el));
  const n = $('[data-novos]', r); if (n) n.onclick = () => passoCodigo('codigos', el);
  const d = $('[data-desativar]', r); if (d) d.onclick = () => passoCodigo('desativar', el);
}

/** Janela 1: confirmar a senha. */
function passoSenha(depois) {
  const m = abrirModal({ titulo: 'Ativar verificação em duas etapas', corpo: html`<div><p class="erro-form" role="alert" hidden></p>
      <p class="suave" style="margin-top:0">Passo 1 de 3. Confirme a sua senha para continuar.</p>${campo({ id: 'senha', rotulo: 'Sua senha', tipo: 'password', obrig: true, extra: 'autocomplete="current-password"' })}</div>`,
    acoes: [{ id: 'cancelar', rotulo: 'Cancelar' }, { id: 'ok', rotulo: 'Continuar', classe: 'btn-pri' }] });
  const f = $('form', m.el);
  m.el.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-acao]'); if (!b) return; if (b.dataset.acao === 'cancelar') return m.fechar();
    b.disabled = true; $('.erro-form', f).hidden = true;
    try { const r = await api.post('auth/2fa/iniciar', { senha: dadosForm(f).senha }); m.fechar(); passoQr(r, depois); } catch (er) { erroEm(f, er.message); b.disabled = false; }
  });
}

/** Janela 2: QR + código do app. */
function passoQr(seg, depois) {
  const m = abrirModal({ titulo: 'Ativar verificação em duas etapas', largo: true, corpo: html`<div><p class="erro-form" role="alert" hidden></p>
      <p class="suave" style="margin-top:0">Passo 2 de 3. No app autenticador do celular, escolha <strong>adicionar conta</strong> e aponte a câmera para o QR. Depois digite o código de 6 dígitos que o app mostrar.</p>
      <div class="qr-caixa"><div class="qr" id="qr" role="img" aria-label="QR code para o app autenticador"></div>
        <div><p class="suave peq" style="margin:0 0 4px">Não consegue ler o QR? Digite este código no app (chave de configuração):</p>
          <p class="chave-2fa" id="chave-2fa">${seg.segredoAgrupado}</p><button type="button" class="btn btn-ghost btn-peq" data-copiar-chave>Copiar chave</button></div></div>
      ${campo({ id: 'codigo', rotulo: 'Código de 6 dígitos do app', obrig: true, extra: 'inputmode="numeric" autocomplete="one-time-code" maxlength="7" style="max-width:200px;font-size:1.2rem;letter-spacing:.15em"' })}</div>`,
    acoes: [{ id: 'cancelar', rotulo: 'Cancelar' }, { id: 'ok', rotulo: 'Ativar', classe: 'btn-pri' }] });
  desenharQr($('#qr', m.el), seg.uri);
  const f = $('form', m.el);
  m.el.addEventListener('click', async (ev) => {
    if (ev.target.closest('[data-copiar-chave]')) { const ok = await copiarTexto(seg.segredo); return aviso(ok ? 'Chave copiada.' : 'Não consegui copiar: selecione e copie o texto.', ok ? 'ok' : 'aviso'); }
    const b = ev.target.closest('[data-acao]'); if (!b) return; if (b.dataset.acao === 'cancelar') return m.fechar();
    b.disabled = true; $('.erro-form', f).hidden = true;
    try {
      const r = await api.post('auth/2fa/ativar', { codigo: dadosForm(f).codigo }); m.fechar();
      const estavaPendente = !!App.eu.doisFatores?.pendente;
      defineEu(await api.get('auth/eu')); if (estavaPendente) await carregarBase();
      passoCodigosNovos(r.codigos, () => { depois(); if (estavaPendente) location.hash = '#/inicio'; });
    } catch (er) { erroEm(f, er.message); b.disabled = false; }
  });
}
async function desenharQr(el, uri) {
  try { const qr = (await import('./vendor/qrcode.js')).default; const q = qr(0, 'M'); q.addData(uri); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); }   // SVG gerado aqui, a partir do nosso próprio endereço
  catch { el.textContent = 'Não foi possível desenhar o QR. Use a chave ao lado.'; }
}

/** Janela 3: os códigos de recuperação (aparecem uma única vez). */
export function passoCodigosNovos(codigos, depois) {
  const texto = `Códigos de recuperação do Áxis (${App.eu.usuario.email})\nCada código vale uma vez. Guarde em local seguro.\n\n${codigos.join('\n')}\n`;
  const m = abrirModal({ titulo: 'Guarde seus códigos de recuperação', largo: true, aoFechar: () => depois && depois(), corpo: html`<div>
      <p style="margin-top:0">Passo 3 de 3. <strong>A verificação está ativa.</strong> Se você perder o celular, estes códigos são a única forma de entrar sem o app. Cada um vale uma vez e <strong>não serão mostrados de novo</strong>.</p>
      <ul class="codigos-2fa" aria-label="Códigos de recuperação">${codigos.map((c) => html`<li>${c}</li>`)}</ul>
      <div class="pac-acoes" style="margin:12px 0"><button type="button" class="btn btn-sec btn-peq" data-copiar>Copiar todos</button><button type="button" class="btn btn-sec btn-peq" data-baixar>Baixar arquivo (.txt)</button></div>
      <label class="marca"><input type="checkbox" id="guardei"><span>Guardei os códigos em um lugar seguro (gerenciador de senhas ou papel guardado).</span></label></div>`,
    acoes: [{ id: 'fechar', rotulo: 'Concluir', classe: 'btn-pri', desligado: true }] });
  const concluir = $('[data-acao=fechar]', m.el); concluir.disabled = true;
  m.el.addEventListener('change', (ev) => { if (ev.target.id === 'guardei') concluir.disabled = !ev.target.checked; });
  m.el.addEventListener('click', async (ev) => {
    if (ev.target.closest('[data-copiar]')) { const ok = await copiarTexto(texto); return aviso(ok ? 'Códigos copiados.' : 'Não consegui copiar: selecione os códigos e use Ctrl+C.', ok ? 'ok' : 'aviso'); }
    if (ev.target.closest('[data-baixar]')) { const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = 'axis-codigos-de-recuperacao.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); return; }
    if (ev.target.closest('[data-acao=fechar]') && !concluir.disabled) m.fechar();
  });
}

/** Desativar ou gerar novos códigos: senha + um código atual (ou de recuperação). */
function passoCodigo(acao, el) {
  const desativar = acao === 'desativar';
  const m = abrirModal({ titulo: desativar ? 'Desativar verificação em duas etapas' : 'Gerar novos códigos de recuperação', corpo: html`<div><p class="erro-form" role="alert" hidden></p>
      <p class="suave" style="margin-top:0">${desativar ? 'Sua conta voltará a pedir só a senha. ' : 'Os códigos antigos deixam de valer. '}Confirme com a sua senha e um código atual do app (ou um código de recuperação).</p>
      ${campo({ id: 'senha', rotulo: 'Sua senha', tipo: 'password', obrig: true, extra: 'autocomplete="current-password"' })}
      ${campo({ id: 'codigo', rotulo: 'Código do app ou de recuperação', obrig: true, extra: 'autocomplete="one-time-code" maxlength="14" autocapitalize="characters"' })}</div>`,
    acoes: [{ id: 'cancelar', rotulo: 'Cancelar' }, { id: 'ok', rotulo: desativar ? 'Desativar' : 'Gerar códigos', classe: desativar ? 'btn-perigo' : 'btn-pri' }] });
  const f = $('form', m.el);
  m.el.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-acao]'); if (!b) return; if (b.dataset.acao === 'cancelar') return m.fechar();
    const d = dadosForm(f); b.disabled = true; $('.erro-form', f).hidden = true;
    try {
      const r = await api.post(desativar ? 'auth/2fa/desativar' : 'auth/2fa/codigos', { senha: d.senha, codigo: d.codigo }); m.fechar();
      defineEu(await api.get('auth/eu'));
      if (desativar) { aviso('Verificação em duas etapas desativada.'); desenhar2fa(el); } else passoCodigosNovos(r.codigos, () => desenhar2fa(el));
    } catch (er) { erroEm(f, er.message); b.disabled = false; }
  });
}

/* ------------------------------------------------------------------ dispositivos conectados */
async function desenharDispositivos(el) {
  let r; try { r = await api.get('auth/sessoes'); } catch (er) { montar(el, html`<div class="cartao"><h2>Dispositivos conectados</h2><p class="ruim">${er.message}</p></div>`); return; }
  const outros = r.itens.filter((x) => !x.atual).length;
  montar(el, html`<div class="cartao"><div class="cartao-t"><h2>Dispositivos conectados</h2>${outros ? html`<button type="button" class="btn btn-sec btn-peq" data-encerrar-todos>Sair de todos os outros</button>` : ''}</div>
    <p class="suave peq" style="margin-top:0">Onde a sua conta está aberta agora. Se algum não for seu, saia dele e troque a sua senha.</p>
    <ul class="lista">${r.itens.map((x) => html`<li class="linha"><div class="corpo"><span class="tit">${x.dispositivo}${x.atual ? html` ${selo('Este dispositivo', 'ok')}` : ''}</span><span class="sub">Último uso em ${quando(x.ultimoUso)}${x.ip ? ` · IP ${x.ip}` : ''}</span></div>
      ${x.atual ? '' : html`<button type="button" class="btn btn-ghost btn-peq" data-encerrar-um="${x.id}">Sair deste</button>`}</li>`)}</ul></div>`);
  el.onclick = async (ev) => {
    const s = ev.target.closest('[data-encerrar-um]'); const t = ev.target.closest('[data-encerrar-todos]'); if (!s && !t) return;
    const b = s || t;
    if (t && !(await confirmar('Sair de todos os outros dispositivos? Quem estiver usando a sua conta neles será desconectado.', { titulo: 'Sair dos outros dispositivos', ok: 'Sair de todos' }))) return;
    b.disabled = true;
    try { if (s) await api.del('auth/sessoes/' + s.dataset.encerrarUm); else await api.post('auth/sessoes/encerrar-outras'); aviso(s ? 'Dispositivo desconectado.' : 'Os outros dispositivos foram desconectados.'); await desenharDispositivos(el); }
    catch (er) { aviso(er.message, 'erro'); b.disabled = false; }
  };
}
