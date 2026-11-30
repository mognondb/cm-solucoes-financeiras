<?php
/**
 * /conteudos/instagram/<story|feed>/<endereço>.png: imagem de um artigo do blog para publicar no Instagram
 * (story 1080x1920, feed 1080x1350). Só existe para artigos publicados; os outros endereços dão 404.
 * O desenho está em _instagram.php; quem pede é o botão "Instagram" da página do artigo (assets/js/conteudos.js).
 */
declare(strict_types=1);
require __DIR__ . '/_layout.php';
require_once __DIR__ . '/_instagram.php';

function cmInstagramFalha(int $codigo, string $mensagem): void {
  http_response_code($codigo);
  header('Content-Type: text/plain; charset=utf-8');
  header('Cache-Control: no-store');
  echo $mensagem;
  exit;
}

$formato = (string)($_GET['formato'] ?? '');
$slug = strtolower(trim((string)($_GET['slug'] ?? '')));
if (!isset(CM_IG_FORMATOS[$formato]) || !preg_match('/^[a-z0-9-]{1,160}$/', $slug)) cmInstagramFalha(404, 'Imagem não encontrada.');

$db = cmDb();
blogMigrar($db);
$r = blogPostPorSlug($db, $slug); // só publicados
if (!$r || ($r['tipo'] ?? 'blog') !== 'blog') cmInstagramFalha(404, 'Imagem não encontrada.');

$rotulo = trim((string)($r['categoria'] ?? '')) ?: BLOG_NOME_PUBLICO;
$png = cmInstagramDesenhar((string)$r['titulo'], $rotulo, $formato);
if ($png === null) cmInstagramFalha(503, 'Não foi possível gerar a imagem agora.');

header('Content-Type: image/png');
header('Cache-Control: public, max-age=604800'); // o endereço muda sozinho (?v=) quando o título ou a categoria mudam
header('Content-Length: ' . strlen($png));
header('Content-Disposition: inline; filename="cm-' . $slug . '-' . ($formato === 'story' ? 'stories' : 'feed') . '.png"');
header('X-Robots-Tag: noindex'); // imagem de compartilhamento: não precisa aparecer na busca de imagens
header('X-Content-Type-Options: nosniff');
echo $png;
