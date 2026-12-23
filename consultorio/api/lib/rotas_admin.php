<?php
/** Rotas do painel administrativo da CM (HTTP Basic): estado da plataforma, abrir/restringir o acesso, contas e testes grátis. */
declare(strict_types=1);

function psi_exigir_admin(): array {
  $a = psi_basic_admin();
  if (!$a) psi_erro('Acesso negado.', 403);
  return $a;
}

function psi_registrar_rotas_admin(PsiRoteador $r): void {
  $r->add('GET', 'admin/resumo', function () {
    psi_exigir_admin(); $db = psi_db();
    $planos = $db->query("SELECT plano, COUNT(*) n FROM psi_contas GROUP BY plano")->fetchAll(PDO::FETCH_KEY_PAIR);
    return [
      'acesso' => psi_acesso_aberto() ? 'aberto' : 'restrito', 'trialDias' => (int)psi_ajuste('trial_dias', (string)PSI_TRIAL_DIAS_PADRAO),
      'contas' => ['total' => array_sum($planos), 'teste' => (int)($planos['teste'] ?? 0), 'ativo' => (int)($planos['ativo'] ?? 0), 'expirado' => (int)($planos['expirado'] ?? 0), 'suspenso' => (int)($planos['suspenso'] ?? 0)],
      'pacientes' => (int)$db->query("SELECT COUNT(*) FROM psi_pacientes WHERE status <> 'arquivado'")->fetchColumn(),
      'acessos' => ['incluidos' => max(1, (int)psi_ajuste('acessos_incluidos', (string)PSI_ACESSOS_INCLUIDOS_PADRAO)), 'precoExtraCentavos' => ($pe = psi_ajuste('acesso_extra_centavos', null)) === null || $pe === '' ? null : (int)$pe],
    ];
  }, 'admin');

  $r->add('POST', 'admin/acesso', function () {
    $a = psi_exigir_admin(); $d = psi_corpo();
    $novo = psi_opcao($d['acesso'] ?? null, ['aberto', 'restrito'], '');
    if ($novo === '') psi_erro('Valor inválido.', 422);
    psi_definir_ajuste('acesso', $novo);
    error_log('[consultorio] acesso alterado para ' . $novo . ' por ' . $a['username']);
    return ['ok' => true, 'acesso' => $novo];
  }, 'admin');

  $r->add('POST', 'admin/trial', function () {
    psi_exigir_admin(); $d = psi_corpo();
    psi_definir_ajuste('trial_dias', (string)psi_int($d['dias'] ?? null, 1, 365, 'dias do teste grátis', true));
    return ['ok' => true];
  }, 'admin');

  /** Quantos acessos o plano inclui (o dono conta como um) e o valor de cada acesso extra (só para mostrar ao cliente; a cobrança é feita pela CM). */
  $r->add('POST', 'admin/acessos', function () {
    $a = psi_exigir_admin(); $d = psi_corpo();
    psi_definir_ajuste('acessos_incluidos', (string)psi_int($d['incluidos'] ?? null, 1, 20, 'acessos incluídos', true));
    if (array_key_exists('precoExtraCentavos', $d)) {
      $v = $d['precoExtraCentavos'];
      if ($v === null || $v === '') psi_db()->prepare("DELETE FROM psi_ajustes WHERE chave = 'acesso_extra_centavos'")->execute();
      else psi_definir_ajuste('acesso_extra_centavos', (string)psi_cent($v, 'valor do acesso extra', true));
    }
    error_log('[consultorio] acessos incluidos alterados por ' . $a['username']);
    return ['ok' => true];
  }, 'admin');

  /** Acessos extras liberados para UMA conta (além dos incluídos). A CM libera depois de combinar o valor com o cliente. */
  $r->add('POST', 'admin/contas/{id}/acessos', function ($p) {
    $a = psi_exigir_admin(); $d = psi_corpo();
    $extras = psi_int($d['extras'] ?? null, 0, PSI_ACESSOS_EXTRAS_MAX, 'acessos extras', true);
    $u = psi_db()->prepare('UPDATE psi_contas SET acessos_extras = ?, atualizado_em = ? WHERE id = ?'); $u->execute([$extras, psi_agora(), (int)$p['id']]);
    if ($u->rowCount() === 0) { $e = psi_db()->prepare('SELECT 1 FROM psi_contas WHERE id = ?'); $e->execute([(int)$p['id']]); if (!$e->fetchColumn()) psi_erro('Conta não encontrada.', 404); }
    error_log('[consultorio] acessos extras da conta ' . (int)$p['id'] . ' = ' . $extras . ' por ' . $a['username']);
    return ['ok' => true, 'acessos' => psi_acessos_info((int)$p['id'])];
  }, 'admin');

  $r->add('GET', 'admin/contas', function () {
    psi_exigir_admin();
    $s = psi_db()->query("SELECT c.id, c.nome, c.plano, c.trial_ate, c.criado_em, u.email, u.ultimo_acesso,
        c.acessos_extras, (SELECT COUNT(*) FROM psi_usuarios x WHERE x.conta_id = c.id AND x.ativo = 1) AS usuarios_ativos,
        (SELECT COUNT(*) FROM psi_pacientes p WHERE p.conta_id = c.id AND p.status <> 'arquivado') AS pacientes,
        (SELECT COUNT(*) FROM psi_agendamentos a WHERE a.conta_id = c.id) AS agendamentos,
        (SELECT MAX(x.ultimo_acesso) FROM psi_usuarios x WHERE x.conta_id = c.id) AS ultimo_acesso_equipe,
        (SELECT COUNT(*) FROM psi_agendamentos a WHERE a.conta_id = c.id AND a.tipo = 'sessao' AND a.status = 'realizada' AND a.inicio >= DATE_SUB(NOW(), INTERVAL 30 DAY)) AS sessoes_30d,
        (SELECT COUNT(*) FROM psi_baixas b WHERE b.conta_id = c.id AND b.data >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)) AS pagamentos_30d,
        (SELECT COUNT(*) FROM psi_chamados h WHERE h.conta_id = c.id AND h.status IN ('aberto','em_analise','em_andamento')) AS chamados_abertos
      FROM psi_contas c LEFT JOIN psi_usuarios u ON u.conta_id = c.id AND u.papel = 'dono' ORDER BY c.criado_em DESC LIMIT 200");
    // adoção: quanto a conta usa o sistema (só números, nunca conteúdo). "situacao" resume o que a CM deve fazer.
    // "hoje" na data de Brasília, a mesma em que o fim do teste é gravado (rotas_auth.php); em UTC, das 21h à meia-noite o painel mostrava um dia a menos
    $hoje = (new DateTimeImmutable('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d'); $itens = [];
    foreach ($s->fetchAll() as $c) {
      $ult = $c['ultimo_acesso_equipe']; $diasSem = $ult ? (int)floor((time() - strtotime($ult . ' UTC')) / 86400) : null;
      $diasTrial = $c['plano'] === 'teste' && $c['trial_ate'] ? (int)round((strtotime($c['trial_ate']) - strtotime($hoje)) / 86400) : null;
      $usa = (int)$c['sessoes_30d'] > 0 || (int)$c['pagamentos_30d'] > 0;
      $sit = 'ativa';
      if ($c['plano'] === 'teste' && $diasTrial !== null && $diasTrial >= 0 && $diasTrial <= 7) $sit = $usa ? 'trial_acabando_usando' : 'trial_acabando_parada';
      elseif ($diasSem === null || ((int)$c['pacientes'] === 0 && $diasSem >= 3)) $sit = 'nao_comecou';
      elseif ($diasSem >= 14) $sit = 'parada';
      $itens[] = $c + ['dias_sem_acesso' => $diasSem, 'dias_trial' => $diasTrial, 'situacao' => $sit];
    }
    return ['itens' => $itens];
  }, 'admin');

  $r->add('POST', 'admin/contas/{id}', function ($p) {
    psi_exigir_admin(); $d = psi_corpo();
    $plano = psi_opcao($d['plano'] ?? null, ['teste', 'ativo', 'expirado', 'suspenso'], '');
    if ($plano === '') psi_erro('Plano inválido.', 422);
    psi_db()->prepare('UPDATE psi_contas SET plano = ?, trial_ate = COALESCE(?, trial_ate), atualizado_em = ? WHERE id = ?')->execute([$plano, psi_data($d['trialAte'] ?? null), psi_agora(), (int)$p['id']]);
    return ['ok' => true];
  }, 'admin');
}
