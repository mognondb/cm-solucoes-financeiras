<?php
/**
 * Página de um conteúdo (artigo, manual, apresentação de painel...) ou, quando chamada por
 * infoprodutos/post.php, a página de venda de um infoproduto. Renderizada no servidor:
 * o buscador e a prévia do link (WhatsApp, Instagram, LinkedIn) leem o texto completo.
 */
declare(strict_types=1);
require __DIR__ . '/_layout.php';
require __DIR__ . '/_capa.php';
require_once __DIR__ . '/_instagram.php';

$tipo = defined('CM_TIPO') ? CM_TIPO : 'blog';
$slug = strtolower(trim((string)($_GET['slug'] ?? '')));
if (!preg_match('/^[a-z0-9-]{1,160}$/', $slug)) cmNaoEncontrada($tipo);

$db = cmDb();
blogMigrar($db);
$r = blogPostPorSlug($db, $slug);
if (!$r) cmNaoEncontrada($tipo);
if (($r['tipo'] ?? 'blog') !== $tipo) { // endereço do outro tipo: manda para o lugar certo
  header('Location: ' . blogUrlDoPost($r), true, 301);
  exit;
}

$venda = $tipo === 'infoproduto';
$blocos = blogBlocosDe($r);
$cta = $venda ? cmCtaVenda($r) : ['url' => '', 'rotulo' => '', 'preco' => '', 'gratuito' => false];
$resumoEscrito = trim((string)($r['resumo'] ?? '')); // só aparece no topo se a pessoa escreveu; o automático serve para busca e prévia do link
$resumo = $resumoEscrito ?: blogResumoAuto($blocos);
$descricao = trim((string)($r['seo_descricao'] ?? '')) ?: $resumo;
$autor = trim((string)($r['autor'] ?? '')) ?: CM_SITE_NOME;
$caminho = blogUrlDoPost($r);
$urlAbs = cmOrigem() . $caminho;
$capa = (string)($r['capa'] ?? '');
// Sem imagem de capa, a prévia do link usa uma capa desenhada com o título (conteudos/capa.php).
$imgOg = $capa !== '' ? $capa : cmCapaAutoUrl($r);
$ctxBlocos = ['cta' => ['url' => $cta['url'], 'rotulo' => $cta['rotulo'], 'preco' => $cta['preco']]];

/* ---- dados estruturados ---- */
if ($venda) {
  $prod = ['@context' => 'https://schema.org', '@type' => 'Product', 'name' => $r['titulo'], 'description' => $descricao, 'url' => $urlAbs, 'brand' => ['@type' => 'Brand', 'name' => CM_SITE_NOME]];
  $prod['image'] = cmAbs($imgOg);
  $preco = !empty($r['gratuito']) ? 0.0 : cmPrecoNumero((string)($r['preco_label'] ?? ''));
  if ($preco !== null) $prod['offers'] = ['@type' => 'Offer', 'price' => number_format($preco, 2, '.', ''), 'priceCurrency' => 'BRL', 'availability' => 'https://schema.org/InStock', 'url' => $cta['url']];
  $jsonld = [$prod];
} else {
  $art = ['@context' => 'https://schema.org', '@type' => 'Article', 'inLanguage' => 'pt-BR', 'headline' => $r['titulo'], 'description' => $descricao, 'mainEntityOfPage' => $urlAbs,
          'datePublished' => $r['publicado_em'], 'dateModified' => $r['atualizado_em'] ?: $r['publicado_em'],
          'author' => ['@type' => $autor === CM_SITE_NOME ? 'Organization' : 'Person', 'name' => $autor],
          'publisher' => ['@type' => 'Organization', 'name' => CM_SITE_NOME, 'logo' => ['@type' => 'ImageObject', 'url' => cmOrigem() . '/assets/img/logo-cm.png']]];
  $art['image'] = cmAbs($imgOg);
  $jsonld = [$art, ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => [
    ['@type' => 'ListItem', 'position' => 1, 'name' => 'Início', 'item' => cmOrigem() . '/'],
    ['@type' => 'ListItem', 'position' => 2, 'name' => BLOG_NOME_PUBLICO, 'item' => cmOrigem() . '/conteudos/'],
    ['@type' => 'ListItem', 'position' => 3, 'name' => $r['titulo'], 'item' => $urlAbs]]]];
}

/* ---- "leia também" / "outros materiais" ---- */
$stmt = $db->prepare("SELECT * FROM posts WHERE tipo = ? AND status = 'publicado' AND publicado_em IS NOT NULL AND publicado_em <= ? AND id <> ? ORDER BY publicado_em DESC LIMIT 3");
$stmt->execute([$tipo, nowIso(), $r['id']]);
$outros = array_map('blogResumoJson', $stmt->fetchAll());

cmAbrir([
  'titulo' => $r['titulo'], 'descricao' => $descricao, 'caminho' => $caminho, 'imagem' => $imgOg, 'imagemAuto' => $capa === '',
  'og' => $venda ? 'product' : 'article', 'jsonld' => $jsonld, 'painel' => blogPrecisaPainel($blocos),
  'ativo' => $venda ? 'infoprodutos' : 'conteudos', 'corpo' => $venda ? 'pg-venda' : 'pg-artigo',
]);

$compartilhar = rawurlencode($r['titulo'] . ' ' . $urlAbs);
$tempo = blogTempoLeitura($blocos);
$tags = array_values(array_filter(array_map('trim', explode(',', (string)($r['tags'] ?? '')))));
$externo = blogUrlExterna($cta['url']);
$igOk = !$venda && cmInstagramDisponivel(); // botão "Instagram" (imagem do artigo) só nos artigos do blog
?>
<?php if ($venda): ?>
<!-- =============================== PÁGINA DE VENDA =============================== -->
<section class="venda-hero" id="vendaTopo">
  <div class="container venda-grid">
    <div class="venda-txt">
      <p class="eyebrow"><?= blogEsc($r['categoria'] ?: 'Infoproduto') ?></p>
      <h1><?= blogEsc($r['titulo']) ?></h1>
      <?php if ($resumoEscrito !== ''): ?><p class="venda-resumo"><?= blogEsc($resumoEscrito) ?></p><?php endif; ?>
      <div class="venda-compra">
        <?php if ($cta['preco'] !== ''): ?><span class="venda-preco<?= $cta['gratuito'] ? ' gratis' : '' ?>"><?= blogEsc($cta['preco']) ?></span><?php endif; ?>
        <a class="btn btn-primary btn-grande" id="vendaBotao" href="<?= blogEsc($cta['url']) ?>"<?= $externo ? ' target="_blank" rel="noopener noreferrer"' : '' ?>><?= blogEsc($cta['rotulo']) ?></a>
      </div>
      <?php if (!$cta['gratuito'] && $externo): ?><p class="venda-nota">Pagamento processado por uma plataforma externa, em ambiente seguro.</p><?php endif; ?>
    </div>
    <?php if ($capa !== ''): ?>
    <figure class="venda-capa"><img src="<?= blogEsc($capa) ?>" alt="<?= blogEsc($r['capa_alt'] ?: $r['titulo']) ?>" decoding="async" fetchpriority="high" data-zoom></figure>
    <?php endif; ?>
  </div>
</section>

<article class="art-body venda-corpo" id="vendaCorpo">
  <?= blogRenderBlocos($blocos, $ctxBlocos) ?>
</article>

<?php if ($outros): ?>
<section class="c-lista c-outros">
  <div class="container">
    <h2>Outros materiais</h2>
    <div class="c-grid"><?php foreach ($outros as $p) echo cmCard($p); ?></div>
    <p class="c-todos"><a href="/infoprodutos/">Ver todos os materiais →</a></p>
  </div>
</section>
<?php endif; ?>

<div class="buybar" id="buybar" hidden>
  <div class="container buybar-in">
    <span class="buybar-nome"><?= blogEsc($r['titulo']) ?></span>
    <?php if ($cta['preco'] !== ''): ?><span class="buybar-preco"><?= blogEsc($cta['preco']) ?></span><?php endif; ?>
    <a class="btn btn-primary" href="<?= blogEsc($cta['url']) ?>"<?= $externo ? ' target="_blank" rel="noopener noreferrer"' : '' ?>><?= blogEsc($cta['rotulo']) ?></a>
  </div>
</div>

<?php else: ?>
<!-- =============================== CONTEÚDO =============================== -->
<article class="art">
  <header class="art-topo container">
    <nav class="art-trilha" aria-label="Onde você está">
      <a href="/">Início</a><i aria-hidden="true">›</i><a href="/conteudos/"><?= blogEsc(BLOG_NOME_PUBLICO) ?></a><?php if ($r['categoria']): ?><i aria-hidden="true">›</i><a href="/conteudos/?categoria=<?= rawurlencode($r['categoria']) ?>"><?= blogEsc($r['categoria']) ?></a><?php endif; ?>
    </nav>
    <h1><?= blogEsc($r['titulo']) ?></h1>
    <?php if ($resumoEscrito !== ''): ?><p class="art-resumo"><?= blogEsc($resumoEscrito) ?></p><?php endif; ?>
    <p class="art-meta">
      <span><?= blogEsc($autor) ?></span>
      <time datetime="<?= blogEsc(substr((string)$r['publicado_em'], 0, 10)) ?>"><?= blogEsc(blogData($r['publicado_em'])) ?></time>
      <span><?= $tempo ?> min de leitura</span>
    </p>
  </header>

  <?php if ($capa !== ''): ?>
  <figure class="art-capa container"><img src="<?= blogEsc($r['capa']) ?>" alt="<?= blogEsc($r['capa_alt'] ?: $r['titulo']) ?>" decoding="async" fetchpriority="high"></figure>
  <?php endif; ?>

  <div class="art-body">
    <?= blogRenderBlocos($blocos, $ctxBlocos) ?>
  </div>

  <footer class="art-rodape container">
    <?php if ($tags): ?><p class="art-tags"><?php foreach ($tags as $t): ?><span>#<?= blogEsc($t) ?></span><?php endforeach; ?></p><?php endif; ?>
    <div class="art-compartilhar">
      <span>Compartilhar</span>
      <a href="https://wa.me/?text=<?= $compartilhar ?>" target="_blank" rel="noopener noreferrer">WhatsApp</a>
      <a href="https://www.linkedin.com/sharing/share-offsite/?url=<?= rawurlencode($urlAbs) ?>" target="_blank" rel="noopener noreferrer">LinkedIn</a>
      <?php if ($igOk): ?><a href="<?= blogEsc(cmInstagramUrl($r, 'story')) ?>" target="_blank" rel="noopener noreferrer" data-instagram
         data-ig-story="<?= blogEsc(cmInstagramUrl($r, 'story')) ?>" data-ig-feed="<?= blogEsc(cmInstagramUrl($r, 'feed')) ?>"
         data-ig-link="<?= blogEsc($urlAbs) ?>" data-ig-titulo="<?= blogEsc($r['titulo']) ?>" data-ig-arquivo="<?= blogEsc('cm-' . $r['slug']) ?>">Instagram</a><?php endif; ?>
      <button type="button" data-copiar-link="<?= blogEsc($urlAbs) ?>">Copiar link</button>
    </div>
  </footer>

  <aside class="art-convite container">
    <div>
      <h2>Quer ver isso aplicado no financeiro da sua empresa?</h2>
      <p>Faça um diagnóstico gratuito e descubra por onde começar a organizar números, rotinas e decisões.</p>
    </div>
    <a class="btn btn-primary" href="/#contato">Solicitar diagnóstico gratuito</a>
  </aside>

  <aside class="art-siga container" aria-label="Instagram da CM">
    <span class="art-siga-icone" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".9" fill="currentColor" stroke="none"/></svg></span>
    <div class="art-siga-txt">
      <h2>Acompanhe a CM no Instagram</h2>
      <p>Conteúdos curtos sobre finanças para pequenos negócios em <a href="<?= CM_INSTAGRAM_URL ?>" target="_blank" rel="noopener noreferrer"><?= CM_INSTAGRAM_USER ?></a>.</p>
    </div>
    <a class="btn btn-outline" href="<?= CM_INSTAGRAM_URL ?>" target="_blank" rel="noopener noreferrer">Seguir no Instagram</a>
  </aside>
</article>

<?php if ($outros): ?>
<section class="c-lista c-outros">
  <div class="container">
    <h2>Leia também</h2>
    <div class="c-grid"><?php foreach ($outros as $p) echo cmCard($p); ?></div>
    <p class="c-todos"><a href="/conteudos/">Ver todos os conteúdos →</a></p>
  </div>
</section>
<?php endif; ?>
<?php if ($igOk): ?>
<dialog class="ig" id="igDialog" aria-labelledby="igTitulo">
  <div class="ig-cab">
    <h2 id="igTitulo">Compartilhar no Instagram</h2>
    <button type="button" class="ig-x" data-ig-fechar aria-label="Fechar">×</button>
  </div>
  <div class="ig-corpo">
    <div class="ig-previa carregando" data-formato="story"><img alt="" width="540" height="960"></div>
    <div class="ig-lado">
      <p class="ig-intro">O Instagram não aceita link pronto numa publicação. Por isso, geramos uma imagem deste artigo para você publicar e colocar o link junto.</p>
      <div class="ig-formatos" role="group" aria-label="Formato da imagem">
        <button type="button" data-ig-formato="story" aria-pressed="true"><b>Stories</b><small>1080 × 1920</small></button>
        <button type="button" data-ig-formato="feed" aria-pressed="false"><b>Feed</b><small>1080 × 1350</small></button>
      </div>
      <div class="ig-acoes">
        <button type="button" class="btn btn-primary" data-ig-compartilhar hidden>Compartilhar imagem</button>
        <a class="btn btn-outline" data-ig-baixar href="<?= blogEsc(cmInstagramUrl($r, 'story')) ?>" download>Baixar imagem</a>
        <button type="button" class="btn btn-outline" data-ig-copiar>Copiar link do artigo</button>
        <a class="btn btn-ghost" href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer">Abrir o Instagram</a>
      </div>
      <p class="ig-aviso" role="status" aria-live="polite"></p>
      <ol class="ig-passos">
        <li><strong>Stories:</strong> publique a imagem, toque em <em>Adesivos › Link</em> e cole o endereço do artigo.</li>
        <li><strong>Feed:</strong> publique a imagem e deixe o link na bio (ou na legenda, para quem copia).</li>
      </ol>
    </div>
  </div>
</dialog>
<?php endif; ?>
<?php endif; ?>
<?php cmFechar(['painel' => blogPrecisaPainel($blocos)]); ?>
