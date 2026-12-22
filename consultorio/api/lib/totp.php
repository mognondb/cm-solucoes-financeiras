<?php
/** Códigos de uso único (TOTP, RFC 6238) para a verificação em duas etapas: o app autenticador do celular gera um código de 6 dígitos a cada 30 segundos. */
declare(strict_types=1);

const PSI_TOTP_PERIODO = 30;
const PSI_B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function psi_base32_codificar(string $bin): string {
  $bits = ''; foreach (str_split($bin) as $c) $bits .= str_pad(decbin(ord($c)), 8, '0', STR_PAD_LEFT);
  $out = ''; foreach (str_split($bits, 5) as $g) $out .= PSI_B32[bindec(str_pad($g, 5, '0'))];
  return $out;
}
function psi_base32_decodificar(string $b32): string {
  $b32 = strtoupper(preg_replace('/[^A-Za-z2-7]/', '', $b32)); $bits = '';
  foreach (str_split($b32) as $c) $bits .= str_pad(decbin((int)strpos(PSI_B32, $c)), 5, '0', STR_PAD_LEFT);
  $out = ''; foreach (str_split($bits, 8) as $g) if (strlen($g) === 8) $out .= chr(bindec($g));
  return $out;
}
function psi_totp_novo_segredo(): string { return psi_base32_codificar(random_bytes(20)); }
function psi_totp_codigo(string $segredoB32, int $passo): string {
  $h = hash_hmac('sha1', pack('J', $passo), psi_base32_decodificar($segredoB32), true);
  $o = ord($h[19]) & 0x0F;
  $n = ((ord($h[$o]) & 0x7F) << 24) | (ord($h[$o + 1]) << 16) | (ord($h[$o + 2]) << 8) | ord($h[$o + 3]);
  return str_pad((string)($n % 1000000), 6, '0', STR_PAD_LEFT);
}
/** Confere o código aceitando 1 período para trás e para frente (relógios do celular e do servidor levemente diferentes).
 *  Devolve o passo aceito ou null. $ultimoPasso evita reaproveitar um código já usado. */
function psi_totp_verificar(string $segredoB32, string $codigo, int $ultimoPasso = 0, ?int $agora = null): ?int {
  $codigo = preg_replace('/\D/', '', $codigo);
  if (strlen((string)$codigo) !== 6) return null;
  $atual = intdiv($agora ?? time(), PSI_TOTP_PERIODO);
  foreach ([0, -1, 1] as $d) {
    $p = $atual + $d;
    if ($p > $ultimoPasso && hash_equals(psi_totp_codigo($segredoB32, $p), (string)$codigo)) return $p;
  }
  return null;
}
function psi_totp_uri(string $segredo, string $email, string $emissor = 'Áxis'): string {
  return 'otpauth://totp/' . rawurlencode($emissor) . ':' . rawurlencode($email) . '?secret=' . $segredo . '&issuer=' . rawurlencode($emissor) . '&algorithm=SHA1&digits=6&period=' . PSI_TOTP_PERIODO;
}
/** Códigos de recuperação: 8 códigos de 10 letras/números (sem 0/O/1/I), guardados só como hash. */
function psi_totp_codigos_recuperacao(): array {
  $alfa = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; $res = [];
  for ($i = 0; $i < 8; $i++) { $c = ''; for ($j = 0; $j < 10; $j++) $c .= $alfa[random_int(0, strlen($alfa) - 1)]; $res[] = substr($c, 0, 5) . '-' . substr($c, 5); }
  return $res;
}
function psi_recuperacao_normalizar(string $c): string { return strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $c)); }
function psi_recuperacao_hash(string $c): string { return hash('sha256', psi_recuperacao_normalizar($c)); }
