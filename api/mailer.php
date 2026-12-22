<?php
/**
 * Envio de e-mail do site.
 *
 * Se o config.php tiver os dados de uma caixa de e-mail (smtp_host, smtp_user, smtp_pass), o envio é feito por SMTP
 * autenticado, o que chega muito mais do que o mail() do PHP (que as hospedagens costumam descartar ou mandar para o spam).
 * Sem esses dados, cai no mail() como antes. Todos os e-mails do site passam por cmEnviarEmail().
 *
 * config.php (não vai para o GitHub), exemplo com a Hostinger:
 *   'smtp_host' => 'smtp.hostinger.com', 'smtp_port' => 465, 'smtp_secure' => 'ssl',
 *   'smtp_user' => 'contato@seudominio.com.br', 'smtp_pass' => '...', 'smtp_from' => 'contato@seudominio.com.br',
 *   'aviso_para' => 'quem@recebe.os.avisos.com'   // opcional; o padrão é o e-mail de avisos do site
 */

/** Dados do SMTP vindos do config.php (vazios se não configurado). */
function cmEmailConfig(): array {
  $c = cmConfig();
  $porta = (int)($c['smtp_port'] ?? 465);
  $seg = strtolower((string)($c['smtp_secure'] ?? ($porta === 587 ? 'tls' : 'ssl')));
  return [
    'host' => trim((string)($c['smtp_host'] ?? '')), 'porta' => $porta, 'seguranca' => in_array($seg, ['ssl', 'tls', 'none'], true) ? $seg : 'ssl',
    'usuario' => trim((string)($c['smtp_user'] ?? '')), 'senha' => (string)($c['smtp_pass'] ?? ''),
    'de' => trim((string)($c['smtp_from'] ?? ($c['smtp_user'] ?? ''))),
    'verificar' => ($c['smtp_verify_cert'] ?? true) !== false,   // só desligue em teste local
    'avisoPara' => trim((string)($c['aviso_para'] ?? '')),
  ];
}

/** Para quem vão os avisos do site (novo contato, novo diagnóstico): aviso_para do config.php ou o e-mail padrão. */
function cmEmailAvisos(): string {
  try { $e = cmEmailConfig(); if ($e['avisoPara'] !== '' && filter_var($e['avisoPara'], FILTER_VALIDATE_EMAIL)) return $e['avisoPara']; } catch (Throwable $x) { /* usa o padrão */ }
  return EMAIL_RESET_SENHA;
}

function cmSmtpConfigurado(array $e): bool {
  return $e['host'] !== '' && $e['usuario'] !== '' && $e['senha'] !== '' && filter_var($e['de'], FILTER_VALIDATE_EMAIL);
}

/**
 * Envia por SMTP autenticado. Devolve true se o servidor aceitou a mensagem; em caso de falha, $erro explica (nunca inclui a senha).
 * $cabecalhos são cabeçalhos extras no formato do mail() (From/To/Subject daqui são ignorados e refeitos).
 */
function cmEmailPorSmtp(array $e, string $para, string $assunto, string $corpo, string $cabecalhos, &$erro, ?string $nomeDe = null): bool {
  $erro = '';
  $ctx = stream_context_create(['ssl' => ['verify_peer' => $e['verificar'], 'verify_peer_name' => $e['verificar'], 'peer_name' => $e['host']]]);
  $alvo = ($e['seguranca'] === 'ssl' ? 'ssl://' : 'tcp://') . $e['host'] . ':' . $e['porta'];
  $fp = @stream_socket_client($alvo, $no, $str, 12, STREAM_CLIENT_CONNECT, $ctx);
  if (!$fp) { $erro = 'Não foi possível conectar ao servidor de e-mail (' . ($str ?: 'sem resposta') . ')'; return false; }
  stream_set_timeout($fp, 15);
  $ler = function () use ($fp): array {                       // lê uma resposta SMTP (várias linhas "250-..." até "250 ...")
    $txt = ''; $cod = 0;
    while (($l = fgets($fp, 2048)) !== false) {
      $txt .= $l;
      if (strlen($l) >= 4 && $l[3] === ' ') { $cod = (int)substr($l, 0, 3); break; }
      if (strlen($l) < 4) break;
    }
    return [$cod, trim($txt)];
  };
  $cmd = function (string $linha, array $ok) use ($fp, $ler, &$erro): bool {
    fwrite($fp, $linha . "\r\n");
    [$cod, $txt] = $ler();
    if (!in_array($cod, $ok, true)) { $erro = 'O servidor de e-mail respondeu: ' . mb_substr($txt !== '' ? $txt : 'sem resposta', 0, 220); return false; }
    return true;
  };
  $fim = function (bool $ok) use ($fp): bool { @fwrite($fp, "QUIT\r\n"); @fclose($fp); return $ok; };

  try {
    [$cod, $txt] = $ler();
    if ($cod !== 220) { $erro = 'O servidor de e-mail não aceitou a conexão: ' . mb_substr($txt, 0, 160); return $fim(false); }
    $nome = preg_replace('/[^A-Za-z0-9.-]+/', '', (string)($_SERVER['SERVER_NAME'] ?? 'localhost')) ?: 'localhost';
    if (!$cmd('EHLO ' . $nome, [250])) return $fim(false);
    if ($e['seguranca'] === 'tls') {
      if (!$cmd('STARTTLS', [220])) return $fim(false);
      if (!@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) { $erro = 'Não foi possível abrir a conexão segura (TLS) com o servidor de e-mail'; return $fim(false); }
      if (!$cmd('EHLO ' . $nome, [250])) return $fim(false);
    }
    if (!$cmd('AUTH LOGIN', [334]) || !$cmd(base64_encode($e['usuario']), [334])) return $fim(false);
    if (!$cmd(base64_encode($e['senha']), [235])) { $erro = 'Usuário ou senha do e-mail não foram aceitos (' . $erro . ')'; return $fim(false); }
    if (!$cmd('MAIL FROM:<' . $e['de'] . '>', [250]) || !$cmd('RCPT TO:<' . $para . '>', [250, 251]) || !$cmd('DATA', [354])) return $fim(false);

    // cabeçalhos: refaz From/To/Subject/Date/Message-ID e mantém os demais (incluindo linhas de continuação, como o boundary do multipart)
    $mantidos = []; $anteriorMantido = false;
    foreach (preg_split('/\r\n|\n|\r/', $cabecalhos) as $l) {
      if ($l === '') continue;
      if ($l[0] === ' ' || $l[0] === "\t") { if ($anteriorMantido) $mantidos[] = $l; continue; }
      $anteriorMantido = !preg_match('/^(From|To|Subject|Date|Message-ID):/i', $l);
      if ($anteriorMantido) $mantidos[] = $l;
    }
    $todos = implode("\r\n", $mantidos);
    $multipart = (bool)preg_match('/^Content-Type:\s*multipart\//im', $todos);
    $temCte = (bool)preg_match('/^Content-Transfer-Encoding:/im', $todos);
    $temCt = (bool)preg_match('/^Content-Type:/im', $todos);
    if (!$multipart && !$temCte && preg_match('/[^\x00-\x7F]/', $corpo)) { $corpo = chunk_split(base64_encode($corpo), 76, "\r\n"); $mantidos[] = 'Content-Transfer-Encoding: base64'; }
    if (!$temCt) $mantidos[] = 'Content-Type: text/plain; charset=UTF-8';
    if (!preg_match('/^MIME-Version:/im', $todos)) $mantidos[] = 'MIME-Version: 1.0';
    $assuntoHdr = preg_match('/[^\x20-\x7E]/', $assunto) ? '=?UTF-8?B?' . base64_encode($assunto) . '?=' : $assunto;
    $dominio = substr(strrchr($e['de'], '@') ?: '@localhost', 1);
    $cab = ['Date: ' . date('r'), 'From: =?UTF-8?B?' . base64_encode($nomeDe !== null && $nomeDe !== '' ? $nomeDe : 'CM Soluções Financeiras') . '?= <' . $e['de'] . '>', 'To: <' . $para . '>',
            'Subject: ' . $assuntoHdr, 'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . $dominio . '>'];
    $msg = implode("\r\n", array_merge($cab, $mantidos)) . "\r\n\r\n" . preg_replace('/\r\n|\n|\r/', "\r\n", $corpo);
    $msg = preg_replace('/^\./m', '..', $msg);                // "dot-stuffing": linha que começa com ponto
    fwrite($fp, rtrim($msg, "\r\n") . "\r\n.\r\n");
    [$cod, $txt] = $ler();
    if ($cod !== 250) { $erro = 'O servidor de e-mail recusou a mensagem: ' . mb_substr($txt, 0, 220); return $fim(false); }
    return $fim(true);
  } catch (Throwable $x) {
    $erro = 'Falha no envio por SMTP';
    return $fim(false);
  }
}

/**
 * Envia um e-mail (mesma ideia do mail() do PHP). Usa SMTP autenticado quando configurado; senão, mail().
 * Devolve true se o servidor aceitou a mensagem (isso não garante a entrega na caixa do destinatário).
 * $detalhe diz qual caminho foi usado e, em caso de falha, o motivo (para o botão de teste do painel).
 */
function cmEnviarEmail(string $para, string $assunto, string $corpo, string $cabecalhos = '', ?string &$detalhe = null, ?string $nomeDe = null): bool {
  $detalhe = '';
  $e = null;
  try { $e = cmEmailConfig(); } catch (Throwable $x) { $e = null; }
  if ($e && cmSmtpConfigurado($e)) {
    $erro = '';
    $ok = cmEmailPorSmtp($e, $para, $assunto, $corpo, $cabecalhos, $erro, $nomeDe);
    $detalhe = $ok ? 'SMTP (' . $e['host'] . '): aceito pelo servidor de e-mail' : 'SMTP (' . $e['host'] . '): ' . $erro;
    return $ok;
  }
  error_clear_last();   // para que o motivo mostrado seja deste envio e não de um aviso antigo
  $ok = @mail($para, $assunto, $corpo, $cabecalhos);
  $detalhe = $ok ? 'mail() do PHP: aceito pelo servidor, mas sem garantia de entrega (configure o SMTP no config.php)'
                 : 'mail() do PHP: o servidor recusou o envio' . (($u = error_get_last()) && !empty($u['message']) ? ' (' . $u['message'] . ')' : '');
  return $ok;
}
