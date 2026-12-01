<?php
/**
 * Vitrine pública dos infoprodutos (planilhas, e-books, cursos): lista as páginas de venda publicadas.
 * Dá ao Google e aos visitantes um caminho direto até cada material, sem depender da vitrine da página inicial (que é montada por JavaScript).
 */
declare(strict_types=1);
require __DIR__ . '/../conteudos/_layout.php';

$db = cmDb();
blogMigrar($db);
$res = blogPublicados($db, 50, 1, null, 'infoproduto');
$itens = $res['posts'];
$o = cmOrigem();

$lista = [];
foreach ($itens as $i => $p) $lista[] = ['@type' => 'ListItem', 'position' => $i + 1, 'url' => $o . $p['url'], 'name' => $p['titulo']];

cmAbrir([
  'titulo' => 'Planilhas e materiais financeiros',
  'descricao' => 'Planilhas de controle financeiro, precificação e gestão para empresas e profissionais, criadas pela CM Soluções Financeiras. Veja o que cada material inclui e como funciona.',
  'caminho' => '/infoprodutos/',
  'ativo' => 'infoprodutos',
  'noindex' => !$itens, // sem nenhum material publicado a página fica fora da busca
  'jsonld' => [
    ['@context' => 'https://schema.org', '@type' => 'CollectionPage', 'name' => 'Planilhas e materiais financeiros | ' . CM_SITE_NOME, 'url' => $o . '/infoprodutos/', 'inLanguage' => 'pt-BR',
     'mainEntity' => ['@type' => 'ItemList', 'itemListElement' => $lista]],
    ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => [
      ['@type' => 'ListItem', 'position' => 1, 'name' => 'Início', 'item' => $o . '/'],
      ['@type' => 'ListItem', 'position' => 2, 'name' => 'Infoprodutos', 'item' => $o . '/infoprodutos/']]],
  ],
]);
?>
<section class="c-topo">
  <div class="container">
    <p class="eyebrow">Loja de Infoprodutos</p>
    <h1>Planilhas e materiais para organizar o financeiro do seu negócio</h1>
    <p class="c-topo-sub">Planilhas prontas e materiais criados a partir da rotina da CM com empresas e profissionais. Gratuitos e pagos, com a explicação do que cada um inclui e imagens de como funcionam.</p>
  </div>
</section>

<section class="c-lista">
  <div class="container">
    <?php if (!$itens): ?>
      <div class="c-vazio"><p>Em breve, novos materiais por aqui.</p></div>
    <?php else: ?>
      <div class="c-grid"><?php foreach ($itens as $p) echo cmCard($p); ?></div>
      <p class="venda-nota" style="text-align:center;margin-top:28px">Os materiais pagos são processados por uma plataforma de pagamento externa, em ambiente seguro.</p>
    <?php endif; ?>
  </div>
</section>

<aside class="art-convite container">
  <div>
    <h2>Prefere que a CM cuide do financeiro por você?</h2>
    <p>Conheça o BPO financeiro ou comece com o diagnóstico gratuito para descobrir por onde começar.</p>
  </div>
  <a class="btn btn-primary" href="/diagnostico/">Fazer o diagnóstico gratuito</a>
</aside>
<?php cmFechar(); ?>
