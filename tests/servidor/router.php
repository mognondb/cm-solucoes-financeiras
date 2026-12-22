<?php
// Roteador de teste para o servidor embutido do PHP (php -S): API do site (/api/) e API do consultório (/consultorio/api/).
// O resto (telas, imagens, scripts) é servido como arquivo comum.
$u = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$R = dirname(__DIR__, 2);
if (strpos($u, '/consultorio/api/') === 0) { chdir($R . '/consultorio/api'); require $R . '/consultorio/api/index.php'; return true; }
if (strpos($u, '/api/') === 0) { chdir($R . '/api'); require $R . '/api/index.php'; return true; }
return false;
