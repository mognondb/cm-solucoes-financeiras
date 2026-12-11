<?php
/**
 * Anotações das sessões: observações do profissional sobre cada sessão, guardadas na ficha do paciente.
 *
 * Não é um prontuário (os termos dizem isso): é um espaço de apoio, de texto livre, uma anotação por sessão (ou avulsa, com data, na ficha).
 * Como o conteúdo é dado de saúde, o texto é CRIPTOGRAFADO antes de ir ao banco (AES-256-GCM) e só é aberto aqui, para a conta dona do registro:
 *  - quem lê uma cópia do banco (ou um backup) vê apenas texto cifrado;
 *  - o cabeçalho autenticado (conta + paciente) impede copiar o texto cifrado de um paciente para outro;
 *  - a chave NÃO está no banco: vem do config.php do servidor. Se existir "consultorio_chave" no config.php, ela é usada (versão v2);
 *    senão a chave é derivada dos dados do banco no config.php (versão v1). Anotações v1 continuam legíveis depois que a chave v2 for definida,
 *    desde que a senha do banco não mude. Perder a chave = perder o texto das anotações (os demais dados não são afetados).
 *  - a trilha de auditoria registra quem criou/alterou/apagou (nunca o conteúdo).
 * A tela de administração da CM não lista nem lê anotações.
 */
declare(strict_types=1);

const PSI_NOTA_MAX = 10000;   // caracteres por anotação

/* ------------------------------------------------------------------ criptografia */
function psi_chave_anotacoes(string $versao): ?string {
  $c = cmConfig();
  if ($versao === 'v2') { $k = (string)($c['consultorio_chave'] ?? ''); return $k === '' ? null : hash_hmac('sha256', 'psi-notas|v2', $k, true); }
  if ($versao === 'v1') return hash_hmac('sha256', 'psi-notas|v1', (string)($c['db_pass'] ?? '') . '|' . (string)($c['db_name'] ?? '') . '|' . (string)($c['db_user'] ?? ''), true);
  return null;
}
function psi_cifra_disponivel(): bool { return function_exists('openssl_encrypt') && in_array('aes-256-gcm', openssl_get_cipher_methods(), true); }

/** Texto → "v1:" ou "v2:" + base64(iv + etiqueta + cifrado). Nunca grava texto aberto: se a cifra não está disponível, recusa. */
function psi_cifrar_nota(string $texto, int $contaId, int $pacienteId): string {
  if (!psi_cifra_disponivel()) { error_log('[consultorio] criptografia (aes-256-gcm) indisponivel: anotacao recusada'); psi_erro('Não foi possível proteger a anotação neste servidor. Avise a CM.', 500); }
  $versao = psi_chave_anotacoes('v2') !== null ? 'v2' : 'v1'; $chave = (string)psi_chave_anotacoes($versao);
  $iv = random_bytes(12); $tag = '';
  $cifrado = openssl_encrypt($texto, 'aes-256-gcm', $chave, OPENSSL_RAW_DATA, $iv, $tag, "psi-nota|$contaId|$pacienteId", 16);
  if ($cifrado === false || strlen($tag) !== 16) { error_log('[consultorio] falha ao cifrar anotacao'); psi_erro('Não foi possível proteger a anotação. Tente de novo.', 500); }
  return $versao . ':' . base64_encode($iv . $tag . $cifrado);
}
/** O inverso; devolve null quando não dá para abrir (chave ausente ou trocada, dado alterado). */
function psi_abrir_nota(string $guardado, int $contaId, int $pacienteId): ?string {
  if (!psi_cifra_disponivel() || !preg_match('/^(v[12]):(.+)$/s', $guardado, $m)) return null;
  $chave = psi_chave_anotacoes($m[1]); if ($chave === null) return null;
  $bin = base64_decode($m[2], true); if ($bin === false || strlen($bin) < 29) return null;
  $texto = openssl_decrypt(substr($bin, 28), 'aes-256-gcm', $chave, OPENSSL_RAW_DATA, substr($bin, 0, 12), substr($bin, 12, 16), "psi-nota|$contaId|$pacienteId");
  return $texto === false ? null : $texto;
}

/* ------------------------------------------------------------------ apoio */
const PSI_SQL_NOTA = "SELECT n.id, n.conta_id, n.paciente_id, n.agendamento_id, n.texto, n.criado_em, n.atualizado_em, COALESCE(a.inicio, n.quando) AS quando, a.status AS sessao_status
  FROM psi_notas n LEFT JOIN psi_agendamentos a ON a.id = n.agendamento_id AND a.conta_id = n.conta_id";

function psi_nota_json(array $n): array {
  $texto = psi_abrir_nota((string)$n['texto'], (int)$n['conta_id'], (int)$n['paciente_id']);
  $avulsa = $n['agendamento_id'] === null;
  return [
    'id' => (int)$n['id'], 'pacienteId' => (int)$n['paciente_id'], 'agendamentoId' => $avulsa ? null : (int)$n['agendamento_id'], 'avulsa' => $avulsa,
    'quando' => $n['quando'], 'data' => substr((string)$n['quando'], 0, 10), 'hora' => $avulsa ? null : substr((string)$n['quando'], 11, 5), 'status' => $n['sessao_status'],
    'texto' => $texto, 'ilegivel' => $texto === null, 'criadoEm' => $n['criado_em'], 'atualizadoEm' => $n['atualizado_em'],
  ];
}
function psi_carregar_nota(int $id): array {
  $s = psi_db()->prepare(PSI_SQL_NOTA . ' WHERE n.id = ? AND n.conta_id = ?'); $s->execute([$id, psi_conta_id()]);
  $n = $s->fetch(); if (!$n) psi_erro('Anotação não encontrada.', 404);
  return $n;
}
function psi_ler_texto_nota(array $d, bool $obrig): ?string {
  return psi_txt($d['texto'] ?? null, PSI_NOTA_MAX, $obrig, 'anotação');
}

/** Antes de apagar sessões da agenda: as anotações delas ficam na ficha do paciente (guardam o dia e a hora da sessão e só perdem o vínculo).
 *  $onde é uma condição sobre psi_agendamentos com o apelido "a". */
function psi_notas_soltar(string $onde, array $par): void {
  psi_db()->prepare("UPDATE psi_notas n JOIN psi_agendamentos a ON a.id = n.agendamento_id AND a.conta_id = n.conta_id SET n.quando = a.inicio, n.agendamento_id = NULL WHERE $onde")->execute($par);
}

/** Anotações da conta já abertas, para a exportação (LGPD). */
function psi_notas_para_exportar(): array {
  $s = psi_db()->prepare('SELECT * FROM psi_notas WHERE conta_id = ? ORDER BY paciente_id, quando, id'); $s->execute([psi_conta_id()]);
  return array_map(function ($n) {
    $t = psi_abrir_nota((string)$n['texto'], (int)$n['conta_id'], (int)$n['paciente_id']);
    return ['id' => (int)$n['id'], 'paciente_id' => (int)$n['paciente_id'], 'agendamento_id' => $n['agendamento_id'] === null ? null : (int)$n['agendamento_id'], 'quando' => $n['quando'],
      'texto' => $t ?? '[não foi possível abrir esta anotação: a chave de proteção do servidor mudou]', 'criado_em' => $n['criado_em'], 'atualizado_em' => $n['atualizado_em']];
  }, $s->fetchAll());
}

/* ------------------------------------------------------------------ rotas */
function psi_registrar_rotas_anotacoes(PsiRoteador $r): void {
  /* todas as anotações de um paciente, da mais recente para a mais antiga */
  $r->add('GET', 'pacientes/{id}/anotacoes', function ($p) {
    $pid = psi_da_conta('psi_pacientes', $p['id'], 'Paciente', true);
    $s = psi_db()->prepare(PSI_SQL_NOTA . ' WHERE n.conta_id = ? AND n.paciente_id = ? ORDER BY quando DESC, n.id DESC LIMIT 500'); $s->execute([psi_conta_id(), $pid]);
    return ['itens' => array_map('psi_nota_json', $s->fetchAll()), 'cifraDisponivel' => psi_cifra_disponivel()];
  });

  /* a anotação de uma sessão (ou nada, se ainda não existe) */
  $r->add('GET', 'agenda/{id}/anotacao', function ($p) {
    $id = psi_da_conta('psi_agendamentos', $p['id'], 'Sessão', true);
    $a = psi_db()->prepare("SELECT id, tipo, paciente_id, inicio, status FROM psi_agendamentos WHERE id = ? AND conta_id = ?"); $a->execute([$id, psi_conta_id()]); $a = $a->fetch();
    if ($a['tipo'] !== 'sessao' || $a['paciente_id'] === null) psi_erro('Horário bloqueado não tem anotações.', 422);
    $s = psi_db()->prepare(PSI_SQL_NOTA . ' WHERE n.conta_id = ? AND n.agendamento_id = ?'); $s->execute([psi_conta_id(), $id]); $n = $s->fetch();
    return ['anotacao' => $n ? psi_nota_json($n) : null, 'cifraDisponivel' => psi_cifra_disponivel()];
  });

  /* criar, alterar ou (texto vazio) apagar a anotação de uma sessão. Vale para qualquer sessão, inclusive futura (para se preparar). */
  $r->add('PUT', 'agenda/{id}/anotacao', function ($p) {
    $id = psi_da_conta('psi_agendamentos', $p['id'], 'Sessão', true); $d = psi_corpo(); $db = psi_db(); $c = psi_conta_id();
    $s = $db->prepare('SELECT id, tipo, paciente_id, inicio FROM psi_agendamentos WHERE id = ? AND conta_id = ?'); $s->execute([$id, $c]); $a = $s->fetch();
    if ($a['tipo'] !== 'sessao' || $a['paciente_id'] === null) psi_erro('Horário bloqueado não tem anotações.', 422);
    $pid = (int)$a['paciente_id']; $texto = psi_ler_texto_nota($d, false);
    $ex = $db->prepare('SELECT id FROM psi_notas WHERE conta_id = ? AND agendamento_id = ?'); $ex->execute([$c, $id]); $existe = $ex->fetchColumn();
    if ($texto === null) {
      if ($existe !== false) { $db->prepare('DELETE FROM psi_notas WHERE id = ? AND conta_id = ?')->execute([(int)$existe, $c]); psi_auditar('apagar', 'anotacao', (int)$existe, ['pacienteId' => $pid, 'sessaoId' => $id]); }
      return ['anotacao' => null];
    }
    $agora = psi_agora(); $cif = psi_cifrar_nota($texto, $c, $pid);
    $db->prepare('INSERT INTO psi_notas (conta_id, paciente_id, agendamento_id, quando, texto, usuario_id, criado_em, atualizado_em) VALUES (?,?,?,?,?,?,?,?)
        ON DUPLICATE KEY UPDATE texto = VALUES(texto), quando = VALUES(quando), usuario_id = VALUES(usuario_id), atualizado_em = VALUES(atualizado_em)')
      ->execute([$c, $pid, $id, $a['inicio'], $cif, PsiSessao::$usuario['id'] ?? null, $agora, $agora]);
    $s = $db->prepare('SELECT id FROM psi_notas WHERE conta_id = ? AND agendamento_id = ?'); $s->execute([$c, $id]); $nid = (int)$s->fetchColumn();
    psi_auditar($existe === false ? 'criar' : 'alterar', 'anotacao', $nid, ['pacienteId' => $pid, 'sessaoId' => $id]);
    return ['anotacao' => psi_nota_json(psi_carregar_nota($nid))];
  });

  /* anotação avulsa na ficha (sem sessão ligada), com a data a que se refere */
  $r->add('POST', 'pacientes/{id}/anotacoes', function ($p) {
    $pid = psi_da_conta('psi_pacientes', $p['id'], 'Paciente', true); $d = psi_corpo(); $c = psi_conta_id(); $db = psi_db();
    $texto = psi_ler_texto_nota($d, true); $data = psi_data($d['data'] ?? psi_hoje(), true, 'data da anotação');
    if ($data > psi_hoje()) psi_erro('A data da anotação não pode ser no futuro. Para se preparar para uma sessão, anote na própria sessão, na agenda.', 422);
    if ($data < '2000-01-01') psi_erro('Data inválida.', 422);
    $agora = psi_agora();
    $db->prepare('INSERT INTO psi_notas (conta_id, paciente_id, agendamento_id, quando, texto, usuario_id, criado_em, atualizado_em) VALUES (?,?,NULL,?,?,?,?,?)')
      ->execute([$c, $pid, $data . ' 00:00:00', psi_cifrar_nota((string)$texto, $c, $pid), PsiSessao::$usuario['id'] ?? null, $agora, $agora]);
    $nid = (int)$db->lastInsertId(); psi_auditar('criar', 'anotacao', $nid, ['pacienteId' => $pid]);
    return ['anotacao' => psi_nota_json(psi_carregar_nota($nid))];
  });

  /* alterar o texto de uma anotação (e a data, se for avulsa) */
  $r->add('PUT', 'anotacoes/{id}', function ($p) {
    $n = psi_carregar_nota((int)$p['id']); $d = psi_corpo(); $c = psi_conta_id(); $pid = (int)$n['paciente_id'];
    $texto = psi_ler_texto_nota($d, true);
    $quando = $n['agendamento_id'] === null && array_key_exists('data', $d) ? psi_data($d['data'], true, 'data da anotação') : null;
    if ($quando !== null && ($quando > psi_hoje() || $quando < '2000-01-01')) psi_erro('A data da anotação não pode ser no futuro.', 422);
    psi_db()->prepare('UPDATE psi_notas SET texto = ?, quando = COALESCE(?, quando), usuario_id = ?, atualizado_em = ? WHERE id = ? AND conta_id = ?')
      ->execute([psi_cifrar_nota((string)$texto, $c, $pid), $quando === null ? null : $quando . ' 00:00:00', PsiSessao::$usuario['id'] ?? null, psi_agora(), (int)$n['id'], $c]);
    psi_auditar('alterar', 'anotacao', (int)$n['id'], ['pacienteId' => $pid]);
    return ['anotacao' => psi_nota_json(psi_carregar_nota((int)$n['id']))];
  });

  $r->add('DELETE', 'anotacoes/{id}', function ($p) {
    $n = psi_carregar_nota((int)$p['id']);
    psi_db()->prepare('DELETE FROM psi_notas WHERE id = ? AND conta_id = ?')->execute([(int)$n['id'], psi_conta_id()]);
    psi_auditar('apagar', 'anotacao', (int)$n['id'], ['pacienteId' => (int)$n['paciente_id']]);
    return ['ok' => true];
  });
}
