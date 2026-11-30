<?php
/**
 * Imagem de um post para compartilhar no Instagram.
 *
 * O Instagram não tem endereço de compartilhamento para o navegador (como wa.me ou o do LinkedIn) e não aceita link
 * pronto numa publicação. O que dá para fazer é entregar a imagem do post, no tamanho certo, e deixar a pessoa
 * publicá-la (compartilhando pelo celular, ou baixando) e colar o link no adesivo "Link" dos Stories.
 *
 * Dois formatos, ambos com a marca, a categoria e o título (mesmo desenho da capa automática de conteudos/_capa.php):
 *   story  1080x1920 (9:16)  texto dentro da área segura, longe do topo e do rodapé que o Instagram cobre com a interface
 *   feed   1080x1350 (4:5)   o maior formato vertical que o feed aceita sem cortar
 * Usa GD + FreeType e as fontes em assets/fonts. Se o servidor não conseguir desenhar, devolve null.
 */
declare(strict_types=1);

require_once __DIR__ . '/_capa.php'; // cmCapaTexto, cmCapaLargura, cmCapaQuebrar

const CM_IG_VERSAO = 1; // mudou o desenho? aumente: as imagens guardadas no navegador/CDN são renovadas

/** Medidas de cada formato (px): tamanho, logo, faixa vertical do título, rodapé e anéis decorativos. */
const CM_IG_FORMATOS = [
  'story' => ['w' => 1080, 'h' => 1920, 'logo' => [90, 270, 170], 'faixa' => [520, 1400], 'pxMax' => 108, 'pxMin' => 56, 'etiqueta' => 28,
              'linha' => 1480, 'rodape' => 1546, 'aneis' => [[930, 150, 540, 380], [110, 1810, 430]]],
  'feed'  => ['w' => 1080, 'h' => 1350, 'logo' => [90, 100, 150], 'faixa' => [330, 1060], 'pxMax' => 100, 'pxMin' => 54, 'etiqueta' => 26,
              'linha' => 1172, 'rodape' => 1240, 'aneis' => [[960, 110, 450, 320], [90, 1370, 300]]],
];

/** O servidor consegue desenhar? (GD com FreeType, PNG e as fontes). Sem isso, o botão do Instagram nem aparece na página. */
function cmInstagramDisponivel(): bool {
  $raiz = dirname(__DIR__);
  return function_exists('imagettftext') && function_exists('imagecreatetruecolor') && function_exists('imagepng')
    && is_file($raiz . '/assets/fonts/Fraunces-Capa.ttf') && is_file($raiz . '/assets/fonts/Inter-Medium-Capa.otf');
}

/** Endereço da imagem. O ?v= muda sozinho quando o título ou a categoria mudam (a prévia e o CDN não mostram imagem velha). */
function cmInstagramUrl(array $r, string $formato): string {
  $v = substr(md5(CM_IG_VERSAO . '|' . $formato . '|' . ($r['titulo'] ?? '') . '|' . ($r['categoria'] ?? '')), 0, 8);
  return '/conteudos/instagram/' . $formato . '/' . $r['slug'] . '.png?v=' . $v;
}

/** Memória que o PHP deixa usar, em bytes (-1 = sem limite). */
function cmInstagramMemoria(): int {
  $m = trim((string)ini_get('memory_limit'));
  if ($m === '' || $m === '-1') return -1;
  $n = (int)$m;
  switch (strtolower(substr($m, -1))) { case 'g': return $n * 1073741824; case 'm': return $n * 1048576; case 'k': return $n * 1024; default: return $n; }
}

/** Maior tamanho de letra (de $max a $min) em que o título cabe em $largura x $altura. Título gigante é cortado com reticências. [px, linhas] */
function cmInstagramTitulo(string $fonte, string $titulo, float $largura, float $altura, int $max, int $min): array {
  for ($px = $max; $px >= $min; $px -= 2) {
    $linhas = cmCapaQuebrar($fonte, $px, $titulo, $largura);
    $cabe = count($linhas) * $px * 1.16 <= $altura;
    foreach ($linhas as $l) if (cmCapaLargura($fonte, $px, $l) > $largura) $cabe = false; // uma palavra maior que a linha
    if ($cabe) return [$px, $linhas];
  }
  $px = $min; $lh = $px * 1.16;
  $linhas = cmCapaQuebrar($fonte, $px, $titulo, $largura);
  $maxLinhas = max(1, (int)floor($altura / $lh));
  if (count($linhas) > $maxLinhas) {
    $linhas = array_slice($linhas, 0, $maxLinhas);
    $ult = rtrim($linhas[$maxLinhas - 1], " .,;:") . '…';
    while (cmCapaLargura($fonte, $px, $ult) > $largura && mb_strlen($ult) > 2) $ult = rtrim(mb_substr($ult, 0, -2), " .,;:") . '…';
    $linhas[$maxLinhas - 1] = $ult;
  }
  foreach ($linhas as $i => $l) { // uma palavra maior que a linha inteira: corta com reticências em vez de sair da imagem
    if (cmCapaLargura($fonte, $px, $l) <= $largura) continue;
    $l = rtrim($l, " .,;:") . '…';
    while (cmCapaLargura($fonte, $px, $l) > $largura && mb_strlen($l) > 2) $l = rtrim(mb_substr($l, 0, -2), " .,;:") . '…';
    $linhas[$i] = $l;
  }
  return [$px, $linhas];
}

/** Devolve o PNG (texto binário) ou null se o servidor não consegue desenhar. */
function cmInstagramDesenhar(string $titulo, string $rotulo, string $formato): ?string {
  $f = CM_IG_FORMATOS[$formato] ?? null;
  if (!$f || !function_exists('imagettftext') || !function_exists('imagecreatetruecolor') || !function_exists('imagepng')) return null;
  $raiz = dirname(__DIR__);
  $fTit = $raiz . '/assets/fonts/Fraunces-Capa.ttf';
  $fTxt = $raiz . '/assets/fonts/Inter-Medium-Capa.otf';
  $logo = $raiz . '/assets/img/logo-cm-branco.png';
  if (!is_file($fTit) || !is_file($fTxt)) return null;

  $titulo = cmCapaTexto($titulo);
  if ($titulo === '') $titulo = 'CM Soluções Financeiras';
  $rotulo = mb_strtoupper(cmCapaTexto($rotulo));

  $W = $f['w']; $H = $f['h'];
  // desenha em dobro e reduz no fim (bordas suaves); com pouca memória no servidor, desenha no tamanho final
  $mem = cmInstagramMemoria();
  $S = ($mem < 0 || $mem >= 192 * 1048576) ? 2 : 1;
  $im = @imagecreatetruecolor($W * $S, $H * $S);
  if (!$im) return null;
  imagealphablending($im, true);

  // fundo: degradê verde-oliva
  [$r1, $g1, $b1, $r2, $g2, $b2] = [0x4a, 0x5a, 0x42, 0x34, 0x40, 0x2e];
  for ($y = 0; $y < $H * $S; $y++) {
    $t = $y / ($H * $S);
    imageline($im, 0, $y, $W * $S, $y, imagecolorallocate($im, (int)round($r1 * (1 - $t) + $r2 * $t), (int)round($g1 * (1 - $t) + $g2 * $t), (int)round($b1 * (1 - $t) + $b2 * $t)));
  }

  // anéis decorativos (iguais aos da capa e da página inicial)
  $anel = function (int $cx, int $cy, int $r, int $cor) use ($im, $S): void {
    for ($k = 0; $k < 3 * $S; $k++) imageellipse($im, $cx * $S, $cy * $S, 2 * ($r * $S + $k), 2 * ($r * $S + $k), $cor);
  };
  $ouroAnel = imagecolorallocatealpha($im, 205, 182, 140, 67);
  $brancoAnel = imagecolorallocatealpha($im, 255, 255, 255, 107);
  $suaveAnel = imagecolorallocatealpha($im, 199, 205, 186, 98);
  [$a1, $a2] = $f['aneis'];
  $anel($a1[0], $a1[1], $a1[2], $ouroAnel); $anel($a1[0], $a1[1], $a1[3], $brancoAnel); $anel($a2[0], $a2[1], $a2[2], $suaveAnel);

  // marca
  [$lx, $ly, $lw] = $f['logo'];
  if (is_file($logo) && ($lg = @imagecreatefrompng($logo))) {
    $ow = imagesx($lg); $oh = imagesy($lg);
    imagecopyresampled($im, $lg, $lx * $S, $ly * $S, 0, 0, $lw * $S, (int)round($oh * $lw * $S / $ow), $ow, $oh);
  }

  $branco = imagecolorallocate($im, 255, 255, 255);
  $ouro = imagecolorallocate($im, 205, 182, 140);
  $suave = imagecolorallocate($im, 199, 205, 186);

  // título: bloco (etiqueta + título) centralizado na faixa do formato
  [$topoFaixa, $fimFaixa] = $f['faixa'];
  $margem = 90; $larguraMax = $W - 2 * $margem;
  $etiquetaAltura = $rotulo !== '' ? 72 : 0;
  [$px, $linhas] = cmInstagramTitulo($fTit, $titulo, $larguraMax, ($fimFaixa - $topoFaixa) - $etiquetaAltura, $f['pxMax'], $f['pxMin']);
  $lh = $px * 1.16;
  $bloco = $etiquetaAltura + count($linhas) * $lh;
  $topo = $topoFaixa + (($fimFaixa - $topoFaixa) - $bloco) / 2;

  if ($rotulo !== '') { // etiqueta em letras espaçadas
    $x = (float)$margem; $tam = (float)$f['etiqueta'];
    foreach (mb_str_split(mb_substr($rotulo, 0, 34)) as $ch) {
      imagettftext($im, $tam * 0.75 * $S, 0, (int)round($x * $S), (int)round(($topo + $tam) * $S), $ouro, $fTxt, $ch);
      $x += ($ch === ' ' ? $tam * 0.3 : cmCapaLargura($fTxt, $tam, $ch)) + $tam * 0.16;
    }
  }
  foreach ($linhas as $i => $l) {
    imagettftext($im, $px * 0.75 * $S, 0, $margem * $S, (int)round(($topo + $etiquetaAltura + $px * 0.92 + $i * $lh) * $S), $branco, $fTit, $l);
  }

  // rodapé: traço, o site e o perfil
  imagesetthickness($im, 4 * $S);
  imageline($im, $margem * $S, $f['linha'] * $S, ($margem + 100) * $S, $f['linha'] * $S, $ouro);
  imagettftext($im, 30 * 0.75 * $S, 0, $margem * $S, $f['rodape'] * $S, $suave, $fTxt, 'cmfinanceiro.com');
  $perfil = '@cm.financeiro';
  imagettftext($im, 30 * 0.75 * $S, 0, (int)round(($W - $margem - cmCapaLargura($fTxt, 30, $perfil)) * $S), $f['rodape'] * $S, $branco, $fTxt, $perfil);

  $fim = imagecreatetruecolor($W, $H);
  imagecopyresampled($fim, $im, 0, 0, 0, 0, $W, $H, $W * $S, $H * $S);
  if (PHP_VERSION_ID < 80000) imagedestroy($im);
  ob_start();
  imagepng($fim, null, 6);
  $png = (string)ob_get_clean();
  if (PHP_VERSION_ID < 80000) imagedestroy($fim);
  return $png !== '' ? $png : null;
}
