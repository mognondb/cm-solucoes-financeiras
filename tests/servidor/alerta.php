<?php
// Dispara o aviso de erro 500 duas vezes seguidas (a segunda deve ser barrada pelo limite de 1 por hora). Usado por tests/api/email_api.mjs.
$_SERVER['HTTP_HOST'] = '127.0.0.1';
$R = dirname(__DIR__, 2);
define('EMAIL_RESET_SENHA', 'padrao@teste.local');
require $R . '/consultorio/api/lib/base.php';
require $R . '/consultorio/api/lib/roteador.php';
require $R . '/consultorio/api/lib/rotas_saude.php';
$e = new RuntimeException('Falha com maria@exemplo.com e CPF 123.456.789-00');
psi_alertar_erro($e, 'GET', 'pacientes/123/cobrar');
psi_alertar_erro($e, 'GET', 'pacientes/123/cobrar');
echo "feito\n";
