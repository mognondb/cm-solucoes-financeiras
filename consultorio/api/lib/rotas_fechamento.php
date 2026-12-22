<?php
/**
 * Fechamento do mês: uma lista de conferência com o que ainda está pendente antes de fechar o mês (sessões sem registro, cobranças e contas em aberto,
 * pagamentos sem recibo, extrato por conciliar, pacientes sem CPF no carnê-leão) e os números do mês. A tela monta o pacote para o contador.
 *   GET fechamento?mes=AAAA-MM   (perfil com acesso ao financeiro)
 */
declare(strict_types=1);

function psi_registrar_rotas_fechamento(PsiRoteador $r): void {
  $r->add('GET', 'fechamento', function () {
    $mes = (string)($_GET['mes'] ?? substr(psi_somar_dias(psi_hoje(), -15), 0, 7));   // padrão: o mês que acabou de terminar (até meados do mês seguinte)
    [$ini, $fim] = psi_intervalo_mes($mes); $c = psi_conta_id(); $db = psi_db(); $agora = psi_agora_local();
    $um = function (string $sql, array $par) use ($db): array { $s = $db->prepare($sql); $s->execute($par); $r = $s->fetch(PDO::FETCH_NUM); return [(int)$r[0], (int)($r[1] ?? 0)]; };

    [$semRegistro] = $um("SELECT COUNT(*), 0 FROM psi_agendamentos WHERE conta_id = ? AND tipo = 'sessao' AND paciente_id IS NOT NULL AND status IN ('agendada','confirmada') AND inicio >= ? AND inicio <= ? AND inicio < ?",
      [$c, $ini . ' 00:00:00', $fim . ' 23:59:59', $agora]);
    [$qtdReceber, $totReceber] = $um("SELECT COUNT(*), COALESCE(SUM(l.valor - COALESCE(b.pago, 0)), 0) FROM psi_lancamentos l LEFT JOIN (SELECT lancamento_id, SUM(valor) AS pago FROM psi_baixas WHERE conta_id = ? GROUP BY lancamento_id) b ON b.lancamento_id = l.id
      WHERE l.conta_id = ? AND l.tipo = 'receber' AND l.situacao = 'aberto' AND l.vencimento <= ?", [$c, $c, $fim]);
    [$qtdPagar, $totPagar] = $um("SELECT COUNT(*), COALESCE(SUM(l.valor - COALESCE(b.pago, 0)), 0) FROM psi_lancamentos l LEFT JOIN (SELECT lancamento_id, SUM(valor) AS pago FROM psi_baixas WHERE conta_id = ? GROUP BY lancamento_id) b ON b.lancamento_id = l.id
      WHERE l.conta_id = ? AND l.tipo = 'pagar' AND l.situacao = 'aberto' AND l.vencimento <= ?", [$c, $c, $fim]);
    [$semRecibo, $totSemRecibo] = $um("SELECT COUNT(*), COALESCE(SUM(b.valor), 0) FROM psi_baixas b JOIN psi_lancamentos l ON l.id = b.lancamento_id LEFT JOIN psi_recibo_baixas rb ON rb.baixa_id = b.id
      WHERE b.conta_id = ? AND l.tipo = 'receber' AND l.paciente_id IS NOT NULL AND b.data >= ? AND b.data <= ? AND rb.baixa_id IS NULL", [$c, $ini, $fim]);
    [$extrato] = $um("SELECT COUNT(*), 0 FROM psi_extrato_itens WHERE conta_id = ? AND situacao = 'pendente' AND data >= ? AND data <= ?", [$c, $ini, $fim]);
    // pagamentos do mês de pacientes (ou responsáveis) sem CPF: o carnê-leão precisa do CPF de quem paga. O CPF é cifrado, mas "vazio ou não" se vê sem abrir.
    [$pacSemCpf, $valSemCpf] = $um("SELECT COUNT(DISTINCT p.id), COALESCE(SUM(b.valor), 0) FROM psi_baixas b JOIN psi_lancamentos l ON l.id = b.lancamento_id JOIN psi_pacientes p ON p.id = l.paciente_id AND p.conta_id = l.conta_id
      WHERE b.conta_id = ? AND l.tipo = 'receber' AND l.origem <> 'convenio' AND p.modalidade_cobranca <> 'convenio' AND b.data >= ? AND b.data <= ?
        AND NOT (p.resp_nome IS NOT NULL AND p.resp_nome <> '' AND p.resp_cpf IS NOT NULL AND p.resp_cpf <> '') AND (p.cpf IS NULL OR p.cpf = '')", [$c, $ini, $fim]);

    $rec = array_sum(array_column(psi_somas_por_categoria('receber', $ini, $fim), 'valor')); $desp = array_sum(array_column(psi_somas_por_categoria('pagar', $ini, $fim), 'valor'));
    [$realizadas] = $um("SELECT COUNT(*), 0 FROM psi_agendamentos WHERE conta_id = ? AND tipo = 'sessao' AND status = 'realizada' AND inicio >= ? AND inicio <= ?", [$c, $ini . ' 00:00:00', $fim . ' 23:59:59']);
    [$faltas] = $um("SELECT COUNT(*), 0 FROM psi_agendamentos WHERE conta_id = ? AND tipo = 'sessao' AND status IN ('falta','falta_justificada') AND inicio >= ? AND inicio <= ?", [$c, $ini . ' 00:00:00', $fim . ' 23:59:59']);

    $item = fn(string $id, string $titulo, int $qtd, ?int $valor, string $ok, string $pendente, string $link, string $acao) =>
      ['id' => $id, 'titulo' => $titulo, 'ok' => $qtd === 0, 'qtd' => $qtd, 'valor' => $valor, 'texto' => $qtd === 0 ? $ok : $pendente, 'link' => $link, 'acao' => $acao];
    $plural = fn(int $n, string $um1, string $varios) => $n === 1 ? $um1 : $varios;
    $itens = [
      $item('sessoes', 'Sessões registradas', $semRegistro, null, 'Todas as sessões do mês já foram registradas (realizada, falta ou cancelada).',
        "$semRegistro " . $plural($semRegistro, 'sessão do mês ainda está como "agendada"', 'sessões do mês ainda estão como "agendada"') . ': sem registrar, a cobrança não nasce.', '#/inicio', 'Registrar sessões'),
      $item('receber', 'Cobranças recebidas', $qtdReceber, $totReceber, 'Nada vencido em aberto até o fim do mês.',
        "$qtdReceber " . $plural($qtdReceber, 'cobrança vencida', 'cobranças vencidas') . ' em aberto.', '#/receber?aba=devedores', 'Ver quem deve'),
      $item('pagar', 'Contas pagas', $qtdPagar, $totPagar, 'Nenhuma conta a pagar vencida em aberto até o fim do mês.',
        "$qtdPagar " . $plural($qtdPagar, 'conta a pagar vencida', 'contas a pagar vencidas') . ' em aberto.', '#/pagar', 'Ver contas a pagar'),
      $item('recibos', 'Recibos emitidos', $semRecibo, $totSemRecibo, 'Todo pagamento recebido no mês tem recibo.',
        "$semRecibo " . $plural($semRecibo, 'pagamento recebido no mês ainda sem recibo', 'pagamentos recebidos no mês ainda sem recibo') . '.', '#/recibos', 'Emitir recibos'),
      $item('extrato', 'Extrato bancário conciliado', $extrato, null, 'Nenhuma linha do extrato do mês por conciliar.',
        "$extrato " . $plural($extrato, 'linha do extrato do mês', 'linhas do extrato do mês') . ' ainda sem conciliar.', '#/extrato', 'Conciliar extrato'),
      $item('cpf', 'CPF de quem pagou', $pacSemCpf, $valSemCpf, 'Todos os pacientes que pagaram no mês têm CPF (ou responsável com CPF).',
        "$pacSemCpf " . $plural($pacSemCpf, 'paciente que pagou no mês está sem CPF', 'pacientes que pagaram no mês estão sem CPF') . ': o carnê-leão e o recibo precisam dele.', '#/pacientes', 'Completar cadastros'),
    ];
    return ['mes' => $mes, 'de' => $ini, 'ate' => $fim, 'resumo' => ['receitas' => (int)$rec, 'despesas' => (int)$desp, 'resultado' => (int)$rec - (int)$desp, 'sessoesRealizadas' => $realizadas, 'faltas' => $faltas],
      'itens' => $itens, 'pendentes' => count(array_filter($itens, fn($i) => !$i['ok'])), 'mesAtual' => $mes === substr(psi_hoje(), 0, 7)];
  });
}
