<?php
/** Mapa do site para os buscadores: página inicial, listas (conteúdos e infoprodutos), diagnóstico, relatório de exemplo e cada publicação. */
declare(strict_types=1);
require __DIR__ . '/_layout.php';

$db = cmDb();
blogMigrar($db);
$o = cmOrigem();
$stmt = $db->prepare("SELECT slug, tipo, publicado_em, atualizado_em FROM posts WHERE status = 'publicado' AND publicado_em IS NOT NULL AND publicado_em <= ? ORDER BY publicado_em DESC");
$stmt->execute([nowIso()]);
$linhas = $stmt->fetchAll();
$ultima = ['blog' => '', 'infoproduto' => ''];  // data da publicação/atualização mais recente de cada lista
foreach ($linhas as $r) {
  $d = substr((string)($r['atualizado_em'] ?: $r['publicado_em']), 0, 10);
  $t = ($r['tipo'] ?? 'blog') === 'infoproduto' ? 'infoproduto' : 'blog';
  if ($d > $ultima[$t]) $ultima[$t] = $d;
}
$data = fn(string $d): string => $d !== '' ? '<lastmod>' . blogEsc($d) . '</lastmod>' : '';
header('Content-Type: application/xml; charset=utf-8');
echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc><?= blogEsc($o) ?>/</loc></url>
  <url><loc><?= blogEsc($o) ?>/conteudos/</loc><?= $data($ultima['blog']) ?></url>
<?php if ($ultima['infoproduto'] !== ''): ?>  <url><loc><?= blogEsc($o) ?>/infoprodutos/</loc><?= $data($ultima['infoproduto']) ?></url>
<?php endif; ?>  <url><loc><?= blogEsc($o) ?>/diagnostico/</loc></url>
  <url><loc><?= blogEsc($o) ?>/relatorio-exemplo/</loc></url>
  <url><loc><?= blogEsc($o) ?>/bpo-financeiro/</loc></url>
  <url><loc><?= blogEsc($o) ?>/servicos/</loc></url>
  <url><loc><?= blogEsc($o) ?>/clinicas/</loc></url>
<?php foreach ($linhas as $r): ?>
  <url><loc><?= blogEsc($o . blogUrlDoPost($r)) ?></loc><lastmod><?= blogEsc(substr((string)($r['atualizado_em'] ?: $r['publicado_em']), 0, 10)) ?></lastmod></url>
<?php endforeach; ?>
</urlset>
