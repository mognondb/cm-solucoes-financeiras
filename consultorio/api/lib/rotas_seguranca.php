<?php
/**
 * Segurança do acesso:
 *  - Dispositivos conectados: ver as próprias sessões, encerrar uma ou todas as outras.
 *  - Verificação em duas etapas (TOTP, app autenticador no celular), opcional; a conta (só o dono) pode EXIGI-LA de quem lê anotações.
 *    Entrar com 2FA tem dois passos: senha (auth/entrar devolve um "desafio") + código (auth/entrar/2fa).
 *  - Códigos de recuperação (8, uso único) para quem perder o celular; o dono/administrador também pode zerar o 2FA de alguém (usuarios/{id}/2fa/resetar).
 */
declare(strict_types=1);

const PSI_2FA_DESAFIO_SEG = 300;

/** A conta exige a verificação em duas etapas e esta pessoa (que lê anotações) ainda não ativou. */
function psi_2fa_pendente(): bool {
  $c = PsiSessao::$conta; $u = PsiSessao::$usuario;
  if (!$c || !$u) return false;
  return !empty($c['exigir_2fa']) && empty($u['totp']) && psi_pode_papel((string)$u['papel'], 'anotacoes');
}
function psi_2fa_estado(): array {
  $u = PsiSessao::$usuario; $s = psi_db()->prepare('SELECT totp_ativo_em, totp_recuperacao FROM psi_usuarios WHERE id = ?'); $s->execute([$u['id']]); $r = $s->fetch();
  $ativo = $r && $r['totp_ativo_em'] !== null; $rec = $ativo ? (json_decode((string)$r['totp_recuperacao'], true) ?: []) : [];
  $exige = !empty(PsiSessao::$conta['exigir_2fa']) && psi_pode_papel((string)$u['papel'], 'anotacoes');
  return ['ativo' => $ativo, 'ativoEm' => $ativo ? str_replace(' ', 'T', (string)$r['totp_ativo_em']) . 'Z' : null, 'exigido' => $exige, 'pendente' => $exige && !$ativo, 'codigosRestantes' => count($rec)];
}

function psi_usuario_totp(int $id): array {
  $s = psi_db()->prepare('SELECT id, conta_id, email, senha_hash, totp_segredo, totp_pendente, totp_ativo_em, totp_ultimo_passo, totp_recuperacao FROM psi_usuarios WHERE id = ?'); $s->execute([$id]);
  return $s->fetch() ?: [];
}
function psi_exigir_senha_atual($senha): void {
  $s = psi_db()->prepare('SELECT senha_hash FROM psi_usuarios WHERE id = ?'); $s->execute([PsiSessao::$usuario['id']]);
  if (!is_string($senha) || !password_verify($senha, (string)$s->fetchColumn())) psi_erro('A senha está incorreta.', 422);
}
/** Confere um código do app OU um código de recuperação (que é gasto). Devolve ['tipo' => 'totp'|'recuperacao'] ou null. Atualiza o anti-reuso. */
function psi_2fa_conferir(array $u, string $codigo): ?array {
  $segredo = psi_dado_abrir($u['totp_segredo'], 'usuario|' . $u['id'], 'totp');
  if ($segredo !== null && $segredo !== '') {
    $p = psi_totp_verificar($segredo, $codigo, (int)$u['totp_ultimo_passo']);
    if ($p !== null) {
      $ok = psi_db()->prepare('UPDATE psi_usuarios SET totp_ultimo_passo = ? WHERE id = ? AND totp_ultimo_passo < ?'); $ok->execute([$p, $u['id'], $p]);
      if ($ok->rowCount() === 1) return ['tipo' => 'totp'];   // se dois pedidos usarem o mesmo código ao mesmo tempo, só um passa
      return null;
    }
  }
  $norm = psi_recuperacao_normalizar($codigo);
  if (strlen($norm) === 10) {
    $lista = json_decode((string)$u['totp_recuperacao'], true) ?: []; $h = psi_recuperacao_hash($norm);
    foreach ($lista as $i => $x) if (hash_equals((string)$x, $h)) {
      unset($lista[$i]);
      $up = psi_db()->prepare('UPDATE psi_usuarios SET totp_recuperacao = ? WHERE id = ? AND totp_recuperacao = ?');
      $up->execute([json_encode(array_values($lista)), $u['id'], $u['totp_recuperacao']]);
      return $up->rowCount() === 1 ? ['tipo' => 'recuperacao'] : null;
    }
  }
  return null;
}
function psi_2fa_novos_codigos(int $usuarioId): array {
  $cods = psi_totp_codigos_recuperacao();
  psi_db()->prepare('UPDATE psi_usuarios SET totp_recuperacao = ? WHERE id = ?')->execute([json_encode(array_map('psi_recuperacao_hash', $cods)), $usuarioId]);
  return $cods;
}
function psi_2fa_limpar(int $usuarioId): void {
  psi_db()->prepare('UPDATE psi_usuarios SET totp_segredo = NULL, totp_pendente = NULL, totp_ativo_em = NULL, totp_ultimo_passo = 0, totp_recuperacao = NULL WHERE id = ?')->execute([$usuarioId]);
}
/** Depois da senha (e do código, se houver): registra o acesso e abre a sessão. */
function psi_concluir_login(array $u): array {
  $db = psi_db();
  $db->prepare('UPDATE psi_usuarios SET ultimo_acesso = ? WHERE id = ?')->execute([psi_agora(), $u['id']]);
  $c = $db->prepare('SELECT * FROM psi_contas WHERE id = ?'); $c->execute([$u['conta_id']]);
  PsiSessao::$conta = $c->fetch();
  PsiSessao::$usuario = ['id' => (int)$u['id'], 'nome' => $u['nome'], 'email' => $u['email'], 'papel' => $u['papel'], 'verificado' => $u['email_verificado_em'] !== null, 'totp' => $u['totp_ativo_em'] !== null];
  psi_sessao_criar((int)$u['id'], (int)$u['conta_id']);
  psi_auditar('entrar', 'sessao');
  return psi_eu();
}

function psi_registrar_rotas_seguranca(PsiRoteador $r): void {
  /* ---------------------------------------------------------- dispositivos conectados */
  $r->add('GET', 'auth/sessoes', function () {
    $s = psi_db()->prepare('SELECT token_hash, agente, ip, criado_em, ultimo_uso FROM psi_sessoes WHERE usuario_id = ? AND expira_em > ? ORDER BY ultimo_uso DESC'); $s->execute([PsiSessao::$usuario['id'], psi_agora()]);
    return ['itens' => array_map(fn($x) => ['id' => substr($x['token_hash'], 0, 16), 'dispositivo' => $x['agente'] ?: 'Dispositivo sem identificação', 'ip' => $x['ip'] ?: null,
      'criadoEm' => str_replace(' ', 'T', (string)$x['criado_em']) . 'Z', 'ultimoUso' => str_replace(' ', 'T', (string)$x['ultimo_uso']) . 'Z', 'atual' => $x['token_hash'] === PsiSessao::$tokenHash], $s->fetchAll())];
  }, 'login_sempre');

  $r->add('POST', 'auth/sessoes/encerrar-outras', function () {
    $s = psi_db()->prepare('DELETE FROM psi_sessoes WHERE usuario_id = ? AND token_hash <> ?'); $s->execute([PsiSessao::$usuario['id'], PsiSessao::$tokenHash]);
    psi_auditar('encerrar_sessoes', 'usuario', PsiSessao::$usuario['id'], ['quantas' => $s->rowCount()]);
    return ['ok' => true, 'encerradas' => $s->rowCount()];
  }, 'login_sempre');

  $r->add('DELETE', 'auth/sessoes/{id}', function ($p) {
    if (!preg_match('/^[a-f0-9]{16}$/', (string)$p['id'])) psi_erro('Dispositivo não encontrado.', 404);
    $s = psi_db()->prepare('DELETE FROM psi_sessoes WHERE usuario_id = ? AND token_hash LIKE ? AND token_hash <> ?'); $s->execute([PsiSessao::$usuario['id'], $p['id'] . '%', PsiSessao::$tokenHash]);
    if ($s->rowCount() === 0) psi_erro('Dispositivo não encontrado (ou é este mesmo: para sair daqui, use "Sair").', 404);
    return ['ok' => true];
  }, 'login_sempre');

  /* ---------------------------------------------------------- verificação em duas etapas */
  $r->add('GET', 'auth/2fa', function () { return psi_2fa_estado(); }, 'login_sempre');

  /** Passo 1 da ativação: confirma a senha e gera o segredo (ainda não vale). O app mostra o QR e o texto do segredo. */
  $r->add('POST', 'auth/2fa/iniciar', function () {
    $d = psi_corpo(); $u = PsiSessao::$usuario;
    if (psi_limite_excedido('2fa', '2fa|' . $u['id'], 10, 900)) psi_erro('Muitas tentativas. Aguarde alguns minutos.', 429);
    psi_registrar_tentativa('2fa', '2fa|' . $u['id']);
    psi_exigir_senha_atual($d['senha'] ?? null);
    if (psi_2fa_estado()['ativo']) psi_erro('A verificação em duas etapas já está ativa. Para trocar de celular, desative e ative de novo.', 409);
    $seg = psi_totp_novo_segredo();
    psi_db()->prepare('UPDATE psi_usuarios SET totp_pendente = ? WHERE id = ?')->execute([psi_dado_cifrar($seg, 'usuario|' . $u['id'], 'totp'), $u['id']]);
    return ['segredo' => $seg, 'segredoAgrupado' => trim(chunk_split($seg, 4, ' ')), 'uri' => psi_totp_uri($seg, (string)$u['email'])];
  }, 'login_sempre');

  /** Passo 2: o código que o app mostra. Se bater, a verificação passa a valer e saem os códigos de recuperação (aparecem uma única vez). */
  $r->add('POST', 'auth/2fa/ativar', function () {
    $d = psi_corpo(); $u = PsiSessao::$usuario; $row = psi_usuario_totp((int)$u['id']);
    if (psi_limite_excedido('2fa', '2fa|' . $u['id'], 10, 900)) psi_erro('Muitas tentativas. Aguarde alguns minutos.', 429);
    psi_registrar_tentativa('2fa', '2fa|' . $u['id']);
    if ($row['totp_ativo_em'] !== null) psi_erro('A verificação em duas etapas já está ativa.', 409);
    $seg = psi_dado_abrir($row['totp_pendente'], 'usuario|' . $u['id'], 'totp');
    if ($seg === null || $seg === '') psi_erro('Comece pelo passo 1 para gerar o QR.', 409);
    $p = psi_totp_verificar($seg, (string)($d['codigo'] ?? ''), 0);
    if ($p === null) psi_erro('Esse código não confere. Confira a hora do celular e digite o código atual do app.', 422);
    psi_db()->prepare('UPDATE psi_usuarios SET totp_segredo = ?, totp_pendente = NULL, totp_ativo_em = ?, totp_ultimo_passo = ? WHERE id = ?')->execute([$row['totp_pendente'], psi_agora(), $p, $u['id']]);
    PsiSessao::$usuario['totp'] = true;
    $cods = psi_2fa_novos_codigos((int)$u['id']);
    psi_auditar('2fa_ativado', 'usuario', $u['id']);
    return ['ok' => true, 'codigos' => $cods, 'estado' => psi_2fa_estado()];
  }, 'login_sempre');

  /** Desativar: senha + um código atual (ou de recuperação). Quando a conta exige o 2FA, quem lê anotações não pode desativar. */
  $r->add('POST', 'auth/2fa/desativar', function () {
    $d = psi_corpo(); $u = PsiSessao::$usuario;
    if (psi_limite_excedido('2fa', '2fa|' . $u['id'], 10, 900)) psi_erro('Muitas tentativas. Aguarde alguns minutos.', 429);
    psi_registrar_tentativa('2fa', '2fa|' . $u['id']);
    psi_exigir_senha_atual($d['senha'] ?? null);
    $est = psi_2fa_estado(); if (!$est['ativo']) psi_erro('A verificação em duas etapas não está ativa.', 409);
    if ($est['exigido']) psi_erro('O titular da conta exige a verificação em duas etapas de quem acessa anotações. Peça a ele para desligar a exigência antes.', 403);
    if (!psi_2fa_conferir(psi_usuario_totp((int)$u['id']), (string)($d['codigo'] ?? ''))) psi_erro('Esse código não confere.', 422);
    psi_2fa_limpar((int)$u['id']); PsiSessao::$usuario['totp'] = false;
    psi_auditar('2fa_desativado', 'usuario', $u['id']);
    return ['ok' => true, 'estado' => psi_2fa_estado()];
  }, 'login_sempre');

  /** Gera 8 códigos de recuperação novos (os antigos deixam de valer). */
  $r->add('POST', 'auth/2fa/codigos', function () {
    $d = psi_corpo(); $u = PsiSessao::$usuario;
    if (psi_limite_excedido('2fa', '2fa|' . $u['id'], 10, 900)) psi_erro('Muitas tentativas. Aguarde alguns minutos.', 429);
    psi_registrar_tentativa('2fa', '2fa|' . $u['id']);
    psi_exigir_senha_atual($d['senha'] ?? null);
    if (!psi_2fa_estado()['ativo']) psi_erro('A verificação em duas etapas não está ativa.', 409);
    if (!psi_2fa_conferir(psi_usuario_totp((int)$u['id']), (string)($d['codigo'] ?? ''))) psi_erro('Esse código não confere.', 422);
    $cods = psi_2fa_novos_codigos((int)$u['id']);
    psi_auditar('2fa_codigos_novos', 'usuario', $u['id']);
    return ['ok' => true, 'codigos' => $cods, 'estado' => psi_2fa_estado()];
  }, 'login_sempre');

  /** Segundo passo do login: o desafio que o auth/entrar devolveu + o código do app (ou de recuperação). */
  $r->add('POST', 'auth/entrar/2fa', function () {
    $d = psi_corpo(); $db = psi_db(); $ip = 'l2ip|' . ($_SERVER['REMOTE_ADDR'] ?? '');
    if (psi_limite_excedido('login2fa', $ip, 30, 900)) psi_erro('Muitas tentativas. Aguarde alguns minutos e tente de novo.', 429);
    $tok = (string)($d['desafio'] ?? '');
    if (!preg_match('/^[a-f0-9]{64}$/', $tok)) psi_erro('Esta verificação expirou. Entre de novo com e-mail e senha.', 400);
    $s = $db->prepare("SELECT id, usuario_id FROM psi_tokens WHERE token_hash = ? AND tipo = 'login2fa' AND usado_em IS NULL AND expira_em > ?"); $s->execute([hash('sha256', $tok), psi_agora()]);
    $t = $s->fetch(); if (!$t) psi_erro('Esta verificação expirou. Entre de novo com e-mail e senha.', 400);
    $uid = (int)$t['usuario_id']; $chaveU = 'l2|' . $uid;
    if (psi_limite_excedido('login2fa', $chaveU, 6, 900)) psi_erro('Muitas tentativas de código. Aguarde alguns minutos e entre de novo.', 429);
    psi_registrar_tentativa('login2fa', $ip); psi_registrar_tentativa('login2fa', $chaveU);
    $u = $db->prepare('SELECT * FROM psi_usuarios WHERE id = ? AND ativo = 1'); $u->execute([$uid]); $u = $u->fetch();
    if (!$u || $u['totp_ativo_em'] === null) psi_erro('Esta verificação expirou. Entre de novo com e-mail e senha.', 400);
    $res = psi_2fa_conferir($u, (string)($d['codigo'] ?? ''));
    if (!$res) psi_erro('Esse código não confere. Use o código atual do app ou um código de recuperação.', 401);
    $x = $db->prepare("UPDATE psi_tokens SET usado_em = ? WHERE id = ? AND usado_em IS NULL"); $x->execute([psi_agora(), $t['id']]);
    if ($x->rowCount() !== 1) psi_erro('Esta verificação expirou. Entre de novo com e-mail e senha.', 400);
    $u = $db->prepare('SELECT * FROM psi_usuarios WHERE id = ?'); $u->execute([$uid]); $u = $u->fetch();
    $eu = psi_concluir_login($u);
    if ($res['tipo'] === 'recuperacao') psi_auditar('2fa_codigo_recuperacao_usado', 'usuario', $uid);
    return $eu;
  }, 'publica');

  /* ---------------------------------------------------------- política da conta (só o dono) */
  $r->add('PUT', 'conta/seguranca', function () {
    $d = psi_corpo(); $exigir = psi_bool($d['exigir2fa'] ?? false) ? 1 : 0;
    if ($exigir && !psi_2fa_estado()['ativo']) psi_erro('Ative a verificação em duas etapas na sua própria conta antes de exigi-la da equipe.', 422);
    psi_db()->prepare('UPDATE psi_contas SET exigir_2fa = ?, atualizado_em = ? WHERE id = ?')->execute([$exigir, psi_agora(), psi_conta_id()]);
    PsiSessao::$conta['exigir_2fa'] = $exigir;
    psi_auditar($exigir ? '2fa_exigido' : '2fa_nao_exigido', 'conta', psi_conta_id());
    return ['ok' => true, 'exigir2fa' => (bool)$exigir];
  });
}
