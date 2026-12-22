<?php
/**
 * Confirmações de sessão: a fila do dia seguinte (ou de outro dia) para a secretária ou o profissional avisar cada paciente pelo WhatsApp.
 * O envio é manual (o sistema só prepara a mensagem e o link); aqui fica o registro de quem já foi avisado.
 *   GET  confirmacoes?data=AAAA-MM-DD   sessões do dia (sem canceladas) com o resumo; sem "data" = amanhã
 *   POST confirmacoes/{id}/avisado      marca que o aviso foi mandado ({"desfazer": true} tira a marca)
 */
declare(strict_types=1);

function psi_registrar_rotas_confirmacoes(PsiRoteador $r): void {
  $r->add('GET', 'confirmacoes', function () {
    $dia = isset($_GET['data']) && $_GET['data'] !== '' ? psi_data($_GET['data'], true, 'data') : psi_somar_dias(psi_hoje(), 1);
    psi_estender_series($dia);
    $s = psi_db()->prepare(PSI_SQL_AGENDAMENTO . " WHERE a.conta_id = ? AND a.tipo = 'sessao' AND a.paciente_id IS NOT NULL AND a.status <> 'cancelada' AND a.inicio >= ? AND a.inicio < ? ORDER BY a.inicio, a.id LIMIT 500");
    $s->execute([psi_conta_id(), $dia . ' 00:00:00', psi_somar_dias($dia, 1) . ' 00:00:00']);
    $itens = array_map('psi_agendamento_json', $s->fetchAll());
    $abertas = array_filter($itens, fn($a) => in_array($a['status'], ['agendada', 'confirmada'], true));
    $resumo = [
      'total' => count($abertas),
      'confirmadas' => count(array_filter($abertas, fn($a) => $a['status'] === 'confirmada')),
      'avisadas' => count(array_filter($abertas, fn($a) => $a['status'] === 'agendada' && $a['avisadoEm'] !== null)),
      'semAviso' => count(array_filter($abertas, fn($a) => $a['status'] === 'agendada' && $a['avisadoEm'] === null)),
    ];
    return ['data' => $dia, 'amanha' => psi_somar_dias(psi_hoje(), 1), 'itens' => $itens, 'resumo' => $resumo];
  });

  $r->add('POST', 'confirmacoes/{id}/avisado', function ($p) {
    $id = psi_da_conta('psi_agendamentos', $p['id'], 'Sessão', true); $d = psi_corpo();
    $a = psi_carregar_agendamento($id);
    if ($a['tipo'] !== 'sessao') psi_erro('Só sessões têm confirmação.', 422);
    $desfazer = isset($d['desfazer']) && psi_bool($d['desfazer']);
    psi_db()->prepare('UPDATE psi_agendamentos SET confirmacao_enviada_em = ? WHERE id = ? AND conta_id = ?')->execute([$desfazer ? null : psi_agora(), $id, psi_conta_id()]);
    return ['item' => psi_agendamento_json(psi_carregar_agendamento($id))];
  });
}
