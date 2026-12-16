<?php
/**
 * Cabeçalhos de segurança das respostas em PHP (API e páginas do site). Para páginas estáticas (.html), os mesmos cabeçalhos
 * vêm dos .htaccess de cada pasta (admin/, portal/, consultorio/). Só inclui o que não quebra nada em páginas que usam
 * Google Analytics, YouTube, Power BI etc.: uma CSP completa precisaria de testes página a página, então aqui a CSP só limita
 * quem pode embutir o site (frame-ancestors), o <base> e plugins. A CSP do servidor ("upgrade-insecure-requests") continua valendo junto.
 */
declare(strict_types=1);

function cmCabecalhosSeguranca(): void {
  if (headers_sent()) return;
  header_remove('X-Powered-By');                                       // não mostra a versão do PHP
  header('X-Content-Type-Options: nosniff');                           // o navegador não "adivinha" o tipo do arquivo
  header('X-Frame-Options: SAMEORIGIN');                               // outro site não pode embutir estas páginas (clickjacking)
  header("Content-Security-Policy: frame-ancestors 'self'; base-uri 'self'; object-src 'none'");
  header('Referrer-Policy: strict-origin-when-cross-origin');
  header('Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  header('Strict-Transport-Security: max-age=31536000');               // só vale em HTTPS (o navegador ignora em HTTP); sem includeSubDomains
}

/** IP do visitante para limites de uso. Atrás do CDN, o IP real é a ÚLTIMA entrada de X-Forwarded-For (a primeira pode ser inventada pelo próprio visitante). */
function cmIpDoCliente(): string {
  $xff = (string)($_SERVER['HTTP_X_FORWARDED_FOR'] ?? '');
  if ($xff !== '') {
    $partes = array_values(array_filter(array_map('trim', explode(',', $xff)), 'strlen'));
    if ($partes) { $ip = end($partes); if (filter_var($ip, FILTER_VALIDATE_IP)) return $ip; }
  }
  return (string)($_SERVER['REMOTE_ADDR'] ?? '');
}
