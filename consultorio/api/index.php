<?php
/**
 * API da plataforma do consultório (agenda + financeiro para psicólogos). Roteador único: /consultorio/api/<rota>.
 * Veja consultorio/README.md para a visão geral, o modelo de dados e a segurança.
 */
declare(strict_types=1);

require __DIR__ . '/lib/base.php';
require __DIR__ . '/lib/esquema.php';
require __DIR__ . '/lib/padroes.php';
require __DIR__ . '/lib/seguranca.php';
require __DIR__ . '/lib/cripto.php';
require __DIR__ . '/lib/totp.php';
require __DIR__ . '/lib/papeis.php';
require __DIR__ . '/lib/roteador.php';
require __DIR__ . '/lib/email.php';
require __DIR__ . '/lib/rotas_auth.php';
require __DIR__ . '/lib/rotas_seguranca.php';
require __DIR__ . '/lib/rotas_conta.php';
require __DIR__ . '/lib/rotas_usuarios.php';
require __DIR__ . '/lib/rotas_pacientes.php';
require __DIR__ . '/lib/rotas_agenda.php';
require __DIR__ . '/lib/rotas_confirmacoes.php';
require __DIR__ . '/lib/anotacoes.php';
require __DIR__ . '/lib/rotas_chamados.php';
require __DIR__ . '/lib/cobrancas.php';
require __DIR__ . '/lib/rotas_lancamentos.php';
require __DIR__ . '/lib/rotas_contas.php';
require __DIR__ . '/lib/rotas_extrato.php';
require __DIR__ . '/lib/sugestao.php';
require __DIR__ . '/lib/rotas_documentos.php';
require __DIR__ . '/lib/rotas_fechamento.php';
require __DIR__ . '/lib/rotas_fornecedores.php';
require __DIR__ . '/lib/rotas_pacotes.php';
require __DIR__ . '/lib/rotas_movimentacoes.php';
require __DIR__ . '/lib/rotas_importar.php';
require __DIR__ . '/lib/rotas_admin.php';
require __DIR__ . '/lib/rotas_saude.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('X-Frame-Options: DENY');
header('Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()');
header('Strict-Transport-Security: max-age=31536000');   // só vale em HTTPS; sem includeSubDomains
header_remove('X-Powered-By');

set_exception_handler(function (Throwable $e) {
  error_log('[consultorio] ' . get_class($e) . ': ' . $e->getMessage() . ' em ' . basename($e->getFile()) . ':' . $e->getLine());
  if (!headers_sent()) http_response_code(500);
  echo json_encode(['erro' => true, 'message' => 'Algo deu errado do nosso lado. Tente de novo em instantes.'], JSON_UNESCAPED_UNICODE);
  if (function_exists('psi_alertar_erro')) psi_alertar_erro($e, (string)($_SERVER['REQUEST_METHOD'] ?? ''), (string)parse_url((string)($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH));
});

$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($metodo === 'OPTIONS') { http_response_code(204); exit; }

$uri = (string)parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$base = '/consultorio/api/';
$caminho = strpos($uri, $base) === 0 ? substr($uri, strlen($base)) : '';

psi_migrar(psi_db());

$roteador = new PsiRoteador();
psi_registrar_rotas_auth($roteador);
psi_registrar_rotas_seguranca($roteador);
psi_registrar_rotas_conta($roteador);
psi_registrar_rotas_usuarios($roteador);
psi_registrar_rotas_pacientes($roteador);
psi_registrar_rotas_agenda($roteador);
psi_registrar_rotas_confirmacoes($roteador);
psi_registrar_rotas_anotacoes($roteador);
psi_registrar_rotas_chamados($roteador);
psi_registrar_rotas_lancamentos($roteador);
psi_registrar_rotas_contas($roteador);
psi_registrar_rotas_extrato($roteador);
psi_registrar_rotas_documentos($roteador);
psi_registrar_rotas_fechamento($roteador);
psi_registrar_rotas_fornecedores($roteador);
psi_registrar_rotas_pacotes($roteador);
psi_registrar_rotas_movimentacoes($roteador);
psi_registrar_rotas_importar($roteador);
psi_registrar_rotas_admin($roteador);
psi_registrar_rotas_saude($roteador);
$roteador->despachar($metodo, $caminho);
