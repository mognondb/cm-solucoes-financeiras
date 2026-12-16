document.getElementById('ano').textContent = new Date().getFullYear();

// Mobile nav toggle
const header = document.querySelector('.site-header');
const navToggle = document.getElementById('navToggle');
navToggle.addEventListener('click', () => {
  const isOpen = header.classList.toggle('open');
  navToggle.setAttribute('aria-expanded', String(isOpen));
});
document.getElementById('nav').addEventListener('click', (e) => {
  if (e.target.tagName === 'A') header.classList.remove('open');
});

// "Quero esse produto/serviço" (cards) e CTAs avulsos -> scroll ao form e preselect do interesse
function preencherInteresse(interesse) {
  const select = document.getElementById('interesse');
  if (interesse && select) {
    const option = Array.from(select.options).find((o) => o.value === interesse);
    if (option) select.value = interesse;
  }
  document.getElementById('contato').scrollIntoView({ behavior: 'smooth' });
  document.getElementById('nome')?.focus({ preventScroll: true });
}

function ativarInteresseCards() {
  document.querySelectorAll('.card-btn:not(.btn-comprar)').forEach((btn) => {
    if (btn.tagName !== 'BUTTON') return;
    if (btn.dataset.interesseBound) return;
    btn.dataset.interesseBound = 'true';
    btn.addEventListener('click', () => {
      const card = btn.closest('.card');
      preencherInteresse(card?.dataset.interesse);
    });
  });
}

document.querySelectorAll('[data-interesse]:not(.card)').forEach((el) => {
  el.addEventListener('click', (e) => {
    e.preventDefault();
    preencherInteresse(el.dataset.interesse);
  });
});

ativarInteresseCards();

// Escapa texto vindo dos arquivos de dados antes de inserir via innerHTML
// (também troca as aspas: vários usos são dentro de atributos, como alt="..." e href="...")
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// API própria do site (PHP + MySQL na Hostinger, mesma origem). O site busca
// os dados mais recentes ali (infoprodutos e o formulário de Diagnóstico
// Financeiro); se a chamada de infoprodutos falhar, cai de volta para o
// arquivo estático em assets/data/. Veja admin/README-servidor.md.
const ADMIN_API_URL = '';

async function buscarDados(tipo, caminhoLocal) {
  try {
    const res = await fetch(`${ADMIN_API_URL}/api/file?path=${tipo}`, { cache: 'no-store' });
    if (res.ok) return res.json();
  } catch {
    // segue para o fallback local
  }
  const res = await fetch(caminhoLocal, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Falha ao buscar ${caminhoLocal}`);
  return res.json();
}

// Páginas publicadas pelo painel (conteúdos e páginas de venda de infoprodutos).
// Falha em silêncio: se a API não responder, o site segue sem essas partes.
async function buscarPosts(tipo, limite) {
  try {
    const res = await fetch(`${ADMIN_API_URL}/api/posts?tipo=${tipo}&limite=${limite}`, { cache: 'no-store' });
    if (!res.ok) return [];
    const dados = await res.json();
    return Array.isArray(dados.posts) ? dados.posts : [];
  } catch {
    return [];
  }
}

function dataLonga(iso) {
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' });
}

// Cartão do conteúdo mais recente (mesmo visual da lista em /conteudos/)
// Sem imagem de capa o cartão fica só com texto (a categoria já aparece acima do título): nada de bloco decorativo vazio.
function cartaoConteudo(p) {
  const capa = p.capa
    ? `<span class="c-capa"><img src="${escapeHtml(p.capa)}" alt="${escapeHtml(p.capaAlt || p.titulo)}" loading="lazy" decoding="async"></span>`
    : '';
  const meta = [
    p.categoria ? `<span class="c-categoria">${escapeHtml(p.categoria)}</span>` : '',
    p.publicadoEm ? `<span>${escapeHtml(dataLonga(p.publicadoEm))}</span>` : '',
    `<span>${Number(p.tempoLeitura) || 1} min de leitura</span>`,
  ].join('');
  return `
    <a class="c-card c-destaque${p.capa ? '' : ' sem-capa'}" href="${escapeHtml(p.url)}">
      ${capa}
      <span class="c-corpo">
        <span class="c-meta">${meta}</span>
        <strong class="c-titulo">${escapeHtml(p.titulo)}</strong>
        ${p.resumo ? `<span class="c-resumo">${escapeHtml(p.resumo)}</span>` : ''}
        <span class="c-ler">Ler conteúdo <span aria-hidden="true">→</span></span>
      </span>
    </a>`;
}

async function carregarUltimoConteudo() {
  const secao = document.getElementById('conteudos');
  if (!secao) return;
  const [ultimo] = await buscarPosts('blog', 1);
  if (!ultimo) return; // sem publicações: a seção e os links ficam escondidos
  document.getElementById('conteudoDestaque').innerHTML = cartaoConteudo(ultimo);
  secao.hidden = false;
  document.querySelectorAll('[data-conteudos-link]').forEach((a) => { a.hidden = false; });
}

carregarUltimoConteudo();

// Instagram: capas das últimas publicações (cadastradas na aba "Instagram" do painel). Sem capas, a seção fica escondida.
// Só mostra imagens do próprio site e links para o Instagram: nenhum script de terceiros é carregado aqui.
const ICONE_INSTAGRAM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".9" fill="currentColor" stroke="none"/></svg>';

async function carregarInstagram() {
  const secao = document.getElementById('instagram');
  const grade = document.getElementById('igGrade');
  if (!secao || !grade) return;
  try {
    const res = await fetch(`${ADMIN_API_URL}/api/instagram?limite=4`, { cache: 'no-store' });
    if (!res.ok) return;
    const dados = await res.json();
    const itens = Array.isArray(dados.itens) ? dados.itens : [];
    if (!itens.length) return;
    const perfil = /^https:\/\/(www\.)?instagram\.com\//i.test(dados.perfil || '') ? dados.perfil : 'https://www.instagram.com/cm.financeiro';
    // montado pela API do DOM (sem HTML em texto): o que vem do servidor nunca é interpretado como código
    const fragmento = document.createDocumentFragment();
    itens.forEach((it) => {
      const link = /^https:\/\/(www\.)?instagram\.com\//i.test(it.link || '') ? it.link : perfil; // sem link próprio, abre o perfil
      const a = document.createElement('a');
      a.className = 'ig-item'; a.href = link; a.target = '_blank'; a.rel = 'noopener';
      a.setAttribute('aria-label', 'Ver publicação no Instagram'); a.dataset.ig = 'publicacao';
      const img = document.createElement('img');
      img.src = it.imagem; img.alt = it.alt || 'Publicação da CM no Instagram'; img.width = 720; img.height = 900; img.loading = 'lazy'; img.decoding = 'async';
      const selo = document.createElement('span');
      selo.className = 'ig-i'; selo.innerHTML = ICONE_INSTAGRAM; // constante do próprio site
      a.append(img, selo); fragmento.append(a);
    });
    grade.replaceChildren(fragmento);
    secao.hidden = false;
  } catch {
    // sem resposta da API: o site segue sem o mural
  }
}

carregarInstagram();

// Medição (só depois do aceite de cookies, via analytics.js): cliques que levam ao Instagram.
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[data-ig]');
  if (a && window.cmTrack) window.cmTrack('instagram_click', { local: a.dataset.ig });
});

// Infoprodutos: os cadastrados direto no painel (lista simples) e, logo depois,
// as páginas de venda criadas no editor de Conteúdos com o tipo "Infoproduto".
// Rodapé do cartão: o preço (ou "Grátis") bem visível ao lado do botão. Sem preço cadastrado, fica só o botão.
function linhaAcao(preco, gratis, botao) {
  const valor = String(preco || '').trim();
  return `<div class="card-acao">${valor ? `<span class="card-valor${gratis ? ' gratis' : ''}">${escapeHtml(valor)}</span>` : ''}${botao}</div>`;
}

async function carregarInfoprodutos() {
  const grid = document.getElementById('infoprodutosGrid');
  if (!grid) return;
  try {
    const [dados, paginas] = await Promise.all([
      buscarDados('infoprodutos', 'assets/data/infoprodutos.json'),
      buscarPosts('infoproduto', 50),
    ]);
    const itens = dados.filter((item) => item.ativo !== false);

    if (itens.length === 0 && paginas.length === 0) {
      grid.innerHTML = '<p class="loading-placeholder">Nenhum produto disponível no momento.</p>';
      return;
    }

    const cartoesLista = itens.map((item) => {
      const gratis = item.tipo === 'gratis';
      const botao = gratis
        ? `<a href="${escapeHtml(item.link)}" class="btn btn-outline card-btn" download>Baixar grátis</a>`
        : `<a href="${escapeHtml(item.link)}" class="btn btn-primary card-btn" target="_blank" rel="noopener">Comprar agora</a>`;

      return `
        <div class="card card-info">
          <h3>${escapeHtml(item.nome)}</h3>
          <p>${escapeHtml(item.descricao)}</p>
          ${linhaAcao(gratis ? 'Grátis' : item.precoLabel, gratis, botao)}
        </div>`;
    });

    const cartoesPagina = paginas.map((p) => {
      const capa = p.capa ? `<a class="card-capa" href="${escapeHtml(p.url)}" tabindex="-1" aria-hidden="true"><img src="${escapeHtml(p.capa)}" alt="" loading="lazy" decoding="async"></a>` : '';
      return `
        <div class="card ${p.capa ? 'card-pagina' : 'card-info'}">
          ${capa}
          <div class="${p.capa ? 'card-corpo' : 'card-corpo-simples'}">
            <h3>${escapeHtml(p.titulo)}</h3>
            <p>${escapeHtml(p.resumo)}</p>
            ${linhaAcao(p.gratuito ? 'Grátis' : p.precoLabel, p.gratuito, `<a href="${escapeHtml(p.url)}" class="btn ${p.gratuito ? 'btn-outline' : 'btn-primary'} card-btn">Ver detalhes</a>`)}
          </div>
        </div>`;
    });

    grid.innerHTML = [...cartoesLista, ...cartoesPagina].join('');
  } catch (err) {
    grid.innerHTML = '<p class="loading-placeholder">Não foi possível carregar os produtos agora.</p>';
  }
}

carregarInfoprodutos();

// O envio do formulário de contato ('#formRelatorio') é tratado por assets/js/contato.js (grava no painel e avisa a CM por e-mail).
