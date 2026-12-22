<?php
/**
 * Proteção de dados sensíveis guardados no banco (CPF dos pacientes e dos pagadores, segredo da verificação em duas etapas).
 *
 * Mesma ideia das anotações (anotacoes.php): AES-256-GCM, com a conta como dado autenticado, e a chave FORA do banco:
 *  - "consultorio_chave" no api/config.php do servidor (versão 2); sem ela, a chave é derivada dos dados do banco no config.php (versão 1).
 *  - Cada finalidade usa uma subchave própria (HMAC), então uma chave nunca serve para duas coisas.
 *  - O valor guardado começa com "e1:" ou "e2:" (versão da chave). Valor sem esse prefixo é dado antigo, ainda em texto aberto: continua sendo lido e é cifrado na próxima gravação.
 *  - Para localizar um CPF sem abrir todos os registros existe um ÍNDICE CEGO (HMAC do CPF com a conta): permite achar "este CPF exato" mas não revela o CPF.
 * Perder a chave = perder o que foi cifrado com ela. Guarde "consultorio_chave" em um cofre de senhas depois de criá-la.
 */
declare(strict_types=1);

function psi_material_chave(string $versao): ?string {
  $c = cmConfig();
  if ($versao === 'v2') { $k = (string)($c['consultorio_chave'] ?? ''); return $k === '' ? null : $k; }
  if ($versao === 'v1') return (string)($c['db_pass'] ?? '') . '|' . (string)($c['db_name'] ?? '') . '|' . (string)($c['db_user'] ?? '');
  return null;
}
function psi_chave_dado(string $versao, string $finalidade): ?string {
  $m = psi_material_chave($versao);
  return $m === null ? null : hash_hmac('sha256', "psi-$finalidade|$versao", $m, true);
}
/** Versão da chave usada para gravar agora: a 2 se existir consultorio_chave, senão a 1. */
function psi_versao_chave_atual(): string { return psi_material_chave('v2') !== null ? 'v2' : 'v1'; }

function psi_dado_cifrar(string $texto, string $contexto, string $finalidade): string {
  if (!function_exists('openssl_encrypt') || !in_array('aes-256-gcm', openssl_get_cipher_methods(), true)) {
    error_log('[consultorio] criptografia (aes-256-gcm) indisponivel: dado recusado');
    psi_erro('Não foi possível proteger o dado neste servidor. Avise a CM.', 500);
  }
  $v = psi_versao_chave_atual(); $chave = (string)psi_chave_dado($v, $finalidade);
  $iv = random_bytes(12); $tag = '';
  $cif = openssl_encrypt($texto, 'aes-256-gcm', $chave, OPENSSL_RAW_DATA, $iv, $tag, "psi-$finalidade|$contexto", 16);
  if ($cif === false || strlen($tag) !== 16) { error_log('[consultorio] falha ao cifrar dado'); psi_erro('Não foi possível proteger o dado. Tente de novo.', 500); }
  return 'e' . ($v === 'v2' ? '2' : '1') . ':' . base64_encode($iv . $tag . $cif);
}
/** Abre um valor guardado. Texto antigo (sem prefixo) volta como está. Devolve null se não foi possível abrir (chave trocada ou dado alterado). */
function psi_dado_abrir(?string $guardado, string $contexto, string $finalidade): ?string {
  if ($guardado === null || $guardado === '') return $guardado;
  if (!preg_match('/^e([12]):(.+)$/s', $guardado, $m)) return $guardado;
  $chave = psi_chave_dado($m[1] === '2' ? 'v2' : 'v1', $finalidade); if ($chave === null) return null;
  $bin = base64_decode($m[2], true); if ($bin === false || strlen($bin) < 29) return null;
  $t = openssl_decrypt(substr($bin, 28), 'aes-256-gcm', $chave, OPENSSL_RAW_DATA, substr($bin, 0, 12), substr($bin, 12, 16), "psi-$finalidade|$contexto");
  return $t === false ? null : $t;
}
function psi_dado_protegido(?string $guardado): bool { return $guardado !== null && (bool)preg_match('/^e[12]:/', $guardado); }

/** Índice cego de um valor: "1:" ou "2:" + parte do HMAC. Com $todasVersoes devolve os índices de todas as chaves disponíveis (para procurar registros antigos e novos). */
function psi_indice_cego(string $valor, int $contaId, string $finalidade, bool $todasVersoes = false): array {
  $saida = [];
  foreach (['v2', 'v1'] as $v) {
    if (!$todasVersoes && $v !== psi_versao_chave_atual()) continue;
    $k = psi_chave_dado($v, $finalidade . '-indice'); if ($k === null) continue;
    $saida[] = ($v === 'v2' ? '2:' : '1:') . substr(hash_hmac('sha256', $contaId . '|' . $valor, $k), 0, 40);
  }
  return $saida;
}

/* ------------------------------------------------------------------ CPF / CNPJ (pacientes, responsáveis, pagadores de recibo) */
const PSI_CPF_CAMPOS = ['cpf', 'resp_cpf', 'pagador_cpf'];
function psi_cpf_proteger(?string $cpf, int $contaId, string $campo): ?string {
  if ($cpf === null || $cpf === '') return null;
  return psi_dado_cifrar($cpf, "$contaId|$campo", 'cpf');
}
function psi_cpf_abrir(?string $guardado, int $contaId, string $campo): ?string {
  $t = psi_dado_abrir($guardado, "$contaId|$campo", 'cpf');
  if ($t === null && $guardado !== null && $guardado !== '') error_log('[consultorio] nao foi possivel abrir um CPF protegido (chave trocada?)');
  return $t;
}
/** Índice para busca exata (o CPF já normalizado, só dígitos). */
function psi_cpf_indice(?string $cpf, int $contaId): ?string {
  if ($cpf === null || $cpf === '') return null;
  return psi_indice_cego($cpf, $contaId, 'cpf')[0] ?? null;
}
function psi_cpf_indices_busca(string $cpf, int $contaId): array { return psi_indice_cego($cpf, $contaId, 'cpf', true); }

/** Migração v15: cifra os CPFs que ainda estão em texto aberto (pacientes: cpf e resp_cpf, com índice; recibos: pagador_cpf). Tolerante: nunca derruba a migração. */
function psi_cifrar_cpfs_existentes(PDO $db): void {
  if (!function_exists('openssl_encrypt') || !in_array('aes-256-gcm', openssl_get_cipher_methods(), true)) { error_log('[consultorio] migracao v15: cifra indisponivel, CPFs ficam em texto aberto por enquanto'); return; }
  $pac = $db->prepare('UPDATE psi_pacientes SET cpf = ?, resp_cpf = ?, cpf_idx = ?, resp_cpf_idx = ? WHERE id = ?');
  $ultimo = 0;
  while (true) {
    $s = $db->prepare("SELECT id, conta_id, cpf, resp_cpf FROM psi_pacientes WHERE id > ? AND ((cpf IS NOT NULL AND cpf NOT LIKE 'e_:%') OR (resp_cpf IS NOT NULL AND resp_cpf NOT LIKE 'e_:%')) ORDER BY id LIMIT 500");
    $s->execute([$ultimo]); $lote = $s->fetchAll(); if (!$lote) break;
    foreach ($lote as $r) {
      $ultimo = (int)$r['id'];
      try {
        $c = (int)$r['conta_id']; $novo = [];
        foreach (['cpf', 'resp_cpf'] as $k) { $v = $r[$k]; $novo[$k] = ($v === null || $v === '' || psi_dado_protegido($v)) ? $v : psi_cpf_proteger($v, $c, $k); $novo[$k . '_idx'] = ($v === null || $v === '' || psi_dado_protegido($v)) ? null : psi_cpf_indice($v, $c); }
        $pac->execute([$novo['cpf'], $novo['resp_cpf'], $novo['cpf_idx'], $novo['resp_cpf_idx'], $r['id']]);
      } catch (Throwable $e) { error_log('[consultorio] migracao v15: paciente ' . $r['id'] . ' ficou como estava'); }
    }
  }
  $rec = $db->prepare('UPDATE psi_recibos SET pagador_cpf = ? WHERE id = ?'); $ultimo = 0;
  while (true) {
    $s = $db->prepare("SELECT id, conta_id, pagador_cpf FROM psi_recibos WHERE id > ? AND pagador_cpf IS NOT NULL AND pagador_cpf NOT LIKE 'e_:%' ORDER BY id LIMIT 500");
    $s->execute([$ultimo]); $lote = $s->fetchAll(); if (!$lote) break;
    foreach ($lote as $r) { $ultimo = (int)$r['id']; try { $rec->execute([psi_cpf_proteger($r['pagador_cpf'], (int)$r['conta_id'], 'pagador_cpf'), $r['id']]); } catch (Throwable $e) { error_log('[consultorio] migracao v15: recibo ' . $r['id'] . ' ficou como estava'); } }
  }
}
/** Abre cpf e resp_cpf de uma linha de psi_pacientes (para as telas, os recibos e a exportação). */
function psi_paciente_abrir_cpfs(array $p): array {
  foreach (['cpf', 'resp_cpf'] as $k) if (array_key_exists($k, $p)) $p[$k] = psi_cpf_abrir($p[$k], (int)$p['conta_id'], $k);
  return $p;
}
