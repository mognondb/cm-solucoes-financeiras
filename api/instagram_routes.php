<?php
/**
 * Mural "Instagram" da página inicial (incluído por api/index.php só quando o endereço é dele).
 *
 * São capas (imagens guardadas no próprio site) com o link da publicação no Instagram. O site NÃO carrega nenhum script do Instagram:
 * nada de cookie novo e nada de chave de API. A equipe cadastra as capas na aba "Instagram" do painel.
 *
 * Público:
 *   GET    /api/instagram?limite=4        as publicações mais recentes: { perfil, itens: [{ id, imagem, link, alt }] }
 * Só administrador:
 *   GET    /api/admin/instagram           todas (até 24), da mais recente para a mais antiga
 *   PUT    /api/admin/instagram           cria (sem id) ou atualiza (com id): { id?, imagem, link?, alt? }
 *   DELETE /api/admin/instagram?id=
 * A imagem sobe antes por POST /api/admin/upload (o painel reduz a foto no navegador) e entra aqui só como caminho.
 */
declare(strict_types=1);

const INSTAGRAM_PERFIL = 'https://www.instagram.com/cm.financeiro';
const INSTAGRAM_MAX_ITENS = 24;

function instagramMigrar(PDO $db): void {
  static $feito = false;
  if ($feito) return;
  $existia = $db->query("SHOW TABLES LIKE 'instagram_posts'")->fetch() !== false;
  $db->exec('CREATE TABLE IF NOT EXISTS instagram_posts (
    id VARCHAR(20) PRIMARY KEY,
    imagem VARCHAR(500) NOT NULL,
    link VARCHAR(500) NULL,
    alt VARCHAR(200) NULL,
    criado_em VARCHAR(19) NOT NULL,
    INDEX idx_instagram_criado (criado_em)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
  if (!$existia) { // só na criação da tabela: as capas das últimas publicações já postadas (sem link próprio, abrem o perfil). Se a equipe apagar tudo, não voltam.
    $sementes = [
      ['igsemente0001', '/assets/img/instagram/como-sair-do-vermelho.jpg', 'Capa da publicação "Como sair do vermelho?", da CM no Instagram', '2026-12-11 14:00:00'],
      ['igsemente0002', '/assets/img/instagram/ponto-de-equilibrio.jpg', 'Capa da publicação "Quanto você precisa vender para não ter prejuízo?", da CM no Instagram', '2026-12-08 09:00:00'],
      ['igsemente0003', '/assets/img/instagram/planejamento-2027.jpg', 'Capa da publicação "Planejamento financeiro 2027", da CM no Instagram', '2026-12-04 12:00:00'],
    ];
    $ins = $db->prepare('INSERT IGNORE INTO instagram_posts (id, imagem, link, alt, criado_em) VALUES (?, ?, ?, ?, ?)');
    foreach ($sementes as [$id, $img, $alt, $quando]) $ins->execute([$id, $img, '', $alt, $quando]);
  }
  $feito = true;
}

/** A imagem só pode ser um arquivo do próprio site (envio do painel ou imagem do repositório): nada de endereço de fora. */
function instagramImagemValida(string $u): bool {
  return strlen($u) <= 500 && strpos($u, '..') === false
    && (bool)preg_match('~^/(uploads/midia/|assets/img/instagram/)[A-Za-z0-9_./-]+\.(jpe?g|png|webp)$~i', $u);
}

/** Vazio (abre o perfil) ou um endereço do Instagram. Qualquer outro site é recusado. */
function instagramLinkValido(string $u): bool {
  return $u === '' || (strlen($u) <= 500 && (bool)preg_match('~^https://(www\.)?instagram\.com/[A-Za-z0-9_./?=&%+-]*$~i', $u));
}

function instagramTexto($s, int $max): string {
  $s = preg_replace('/[\x00-\x1f\x7f]+/u', ' ', trim((string)($s ?? ''))) ?? '';
  $s = trim(preg_replace('/\s+/u', ' ', $s) ?? '');
  return mb_strlen($s) > $max ? mb_substr($s, 0, $max) : $s;
}

function instagramItemJson(array $r): array {
  return ['id' => $r['id'], 'imagem' => $r['imagem'], 'link' => (string)($r['link'] ?? ''), 'alt' => (string)($r['alt'] ?? ''), 'criadoEm' => $r['criado_em']];
}

function instagramRotas(string $path, string $method, PDO $db): void {
  instagramMigrar($db);

  if ($path === '/api/instagram') {
    if ($method !== 'GET') jsonResponse(['message' => 'Método não suportado'], 405);
    $limite = max(1, min(12, (int)($_GET['limite'] ?? 4)));
    $linhas = $db->query('SELECT * FROM instagram_posts ORDER BY criado_em DESC, id DESC LIMIT ' . $limite)->fetchAll();
    jsonResponse(['perfil' => INSTAGRAM_PERFIL, 'itens' => array_map(function ($r) { $j = instagramItemJson($r); unset($j['criadoEm']); return $j; }, $linhas)]);
  }

  // ---------------------------------------------------------------- administrador
  $s = autenticarSessao();
  if (!$s) jsonResponse(['message' => 'Usuário ou senha inválidos'], 401);
  if ($s['papel'] !== 'admin') jsonResponse(['message' => 'Acesso negado'], 403);

  if ($path === '/api/admin/instagram') {
    if ($method === 'GET') {
      $linhas = $db->query('SELECT * FROM instagram_posts ORDER BY criado_em DESC, id DESC LIMIT ' . INSTAGRAM_MAX_ITENS)->fetchAll();
      jsonResponse(['perfil' => INSTAGRAM_PERFIL, 'maximo' => INSTAGRAM_MAX_ITENS, 'itens' => array_map('instagramItemJson', $linhas)]);
    }
    if ($method === 'PUT') {
      $d = bodyJson();
      $imagem = trim((string)($d['imagem'] ?? ''));
      $link = trim((string)($d['link'] ?? ''));
      if (!instagramImagemValida($imagem)) jsonResponse(['message' => 'Envie a imagem da capa (jpg, png ou webp).'], 400);
      if (!instagramLinkValido($link)) jsonResponse(['message' => 'O link precisa ser do Instagram (https://www.instagram.com/p/...). Se deixar em branco, a capa abre o perfil.'], 400);
      $alt = instagramTexto($d['alt'] ?? '', 200);
      $id = trim((string)($d['id'] ?? ''));
      if ($id !== '') {
        $st = $db->prepare('UPDATE instagram_posts SET imagem = ?, link = ?, alt = ? WHERE id = ?');
        $st->execute([$imagem, $link, $alt, $id]);
        $q = $db->prepare('SELECT * FROM instagram_posts WHERE id = ?'); $q->execute([$id]);
        $r = $q->fetch();
        if (!$r) jsonResponse(['message' => 'Publicação não encontrada.'], 404);
        jsonResponse(instagramItemJson($r));
      }
      if ((int)$db->query('SELECT COUNT(*) FROM instagram_posts')->fetchColumn() >= INSTAGRAM_MAX_ITENS) {
        jsonResponse(['message' => 'Já são ' . INSTAGRAM_MAX_ITENS . ' publicações. Remova alguma antiga para adicionar outra.'], 400);
      }
      $novo = 'ig' . bin2hex(random_bytes(6));
      $db->prepare('INSERT INTO instagram_posts (id, imagem, link, alt, criado_em) VALUES (?, ?, ?, ?, ?)')->execute([$novo, $imagem, $link, $alt, gmdate('Y-m-d H:i:s')]);
      $q = $db->prepare('SELECT * FROM instagram_posts WHERE id = ?'); $q->execute([$novo]);
      jsonResponse(instagramItemJson($q->fetch()));
    }
    if ($method === 'DELETE') {
      $db->prepare('DELETE FROM instagram_posts WHERE id = ?')->execute([(string)($_GET['id'] ?? '')]);
      jsonResponse(['ok' => true]);
    }
    jsonResponse(['message' => 'Método não suportado'], 405);
  }

  jsonResponse(['message' => 'Não encontrado'], 404);
}
