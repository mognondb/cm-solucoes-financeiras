<?php
// TEMPORÁRIO: mostra só os cabeçalhos de IP da própria requisição, para descobrir qual traz o IP real atrás do CDN. Será removido.
header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store');
$o = ['REMOTE_ADDR' => $_SERVER['REMOTE_ADDR'] ?? null, 'cabecalhos' => []];
foreach ($_SERVER as $k => $v) { if (strpos($k, 'HTTP_') === 0 && preg_match('/IP|FORWARD|CLIENT|REAL|VIA|CDN|HOST|PROTO/i', $k)) $o['cabecalhos'][$k] = $v; }
echo json_encode($o);
