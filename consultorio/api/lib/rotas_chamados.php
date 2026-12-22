<?php
/**
 * Chamados: o profissional relata um problema de funcionamento ou de estrutura, ou a falta de uma ferramenta, e a equipe da CM responde.
 *  - Lado do profissional (login): abrir chamado, ver os da própria conta, conversar, encerrar e reabrir. Funciona também com o teste grátis encerrado
 *    (quem não consegue usar a plataforma precisa justamente poder avisar).
 *  - Lado da CM (painel administrativo, HTTP Basic): ver os chamados de todas as contas, responder e mudar a situação.
 * Conteúdo é só o que a pessoa escreve (o aviso na tela pede para não colocar dados de pacientes); além disso guardamos a tela de onde veio e o navegador.
 */
declare(strict_types=1);

const PSI_CHAMADO_TIPOS = ['funcionamento', 'estrutura', 'ferramenta', 'outro'];
const PSI_CHAMADO_PRIORIDADES = ['baixa', 'normal', 'alta'];
const PSI_CHAMADO_STATUS = ['aberto', 'em_analise', 'em_andamento', 'resolvido', 'fechado'];
const PSI_CHAMADO_ENCERRADOS = ['resolvido', 'fechado'];
const PSI_CHAMADO_TIPO_ROTULO = ['funcionamento' => 'Problema de funcionamento', 'estrutura' => 'Problema de estrutura', 'ferramenta' => 'Falta de ferramenta', 'outro' => 'Outro assunto'];
const PSI_CHAMADO_PRIORIDADE_ROTULO = ['baixa' => 'Pode esperar', 'normal' => 'Atrapalha o trabalho', 'alta' => 'Não consigo trabalhar'];

/** "2026-12-13 14:05:00" (UTC) → "2026-12-13T14:05:00Z". */
function psi_chamado_iso($dt): ?string { return $dt === null || $dt === '' ? null : str_replace(' ', 'T', (string)$dt) . 'Z'; }

function psi_chamado_msg_json(array $m): array {
  return ['id' => (int)$m['id'], 'autor' => $m['autor'], 'autorNome' => $m['autor'] === 'cm' ? 'Equipe CM' : ($m['autor_nome'] ?: 'Você'), 'texto' => $m['texto'], 'criadoEm' => psi_chamado_iso($m['criado_em'])];
}
function psi_chamado_json(array $c, bool $admin = false): array {
  $o = [
    'id' => (int)$c['id'], 'tipo' => $c['tipo'], 'titulo' => $c['titulo'], 'descricao' => $c['descricao'], 'prioridade' => $c['prioridade'], 'status' => $c['status'], 'tela' => $c['tela'],
    'ultimaDe' => $c['ultima_de'], 'encerrado' => in_array($c['status'], PSI_CHAMADO_ENCERRADOS, true),
    'criadoEm' => psi_chamado_iso($c['criado_em']), 'atualizadoEm' => psi_chamado_iso($c['atualizado_em']), 'resolvidoEm' => psi_chamado_iso($c['resolvido_em']),
  ];
  if (isset($c['qtd_msgs'])) $o['respostas'] = (int)$c['qtd_msgs'];
  if ($admin) {
    $o['conta'] = ['id' => (int)$c['conta_id'], 'nome' => $c['conta_nome'] ?? ''];
    $o['usuario'] = ['nome' => $c['usuario_nome'] ?? '', 'email' => $c['usuario_email'] ?? ''];
    $o['navegador'] = $c['navegador'];
    $o['aguardandoCm'] = $c['ultima_de'] === 'cliente' && !in_array($c['status'], PSI_CHAMADO_ENCERRADOS, true);
  } else {
    $o['novaResposta'] = !(int)$c['cliente_ciente'];
  }
  return $o;
}
function psi_chamado_mensagens(int $id): array {
  $s = psi_db()->prepare('SELECT * FROM psi_chamado_msgs WHERE chamado_id = ? ORDER BY id'); $s->execute([$id]);
  return array_map('psi_chamado_msg_json', $s->fetchAll());
}
/** Chamado da conta logada (404 se for de outra conta). */
function psi_carregar_chamado(int $id): array {
  $s = psi_db()->prepare('SELECT * FROM psi_chamados WHERE id = ? AND conta_id = ?'); $s->execute([$id, psi_conta_id()]);
  $c = $s->fetch(); if (!$c) psi_erro('Chamado não encontrado.', 404);
  return $c;
}
const PSI_SQL_CHAMADO_ADMIN = "SELECT c.*, k.nome AS conta_nome, u.nome AS usuario_nome, u.email AS usuario_email,
    (SELECT COUNT(*) FROM psi_chamado_msgs m WHERE m.chamado_id = c.id) AS qtd_msgs
  FROM psi_chamados c LEFT JOIN psi_contas k ON k.id = c.conta_id LEFT JOIN psi_usuarios u ON u.id = c.usuario_id";

/* ------------------------------------------------------------------ e-mails */
/** Endereço que recebe os avisos da CM: o mesmo dos avisos do site (aviso_para do config.php ou o padrão definido em api/index.php). */
function psi_email_da_equipe(): string {
  require_once __DIR__ . '/../../../api/mailer.php';
  if (!defined('EMAIL_RESET_SENHA')) {
    // o endereço padrão dos avisos do site mora em api/index.php (que não é carregado aqui): lê de lá em vez de repeti-lo neste arquivo
    $fonte = @file_get_contents(__DIR__ . '/../../../api/index.php');
    define('EMAIL_RESET_SENHA', ($fonte !== false && preg_match("/const\s+EMAIL_RESET_SENHA\s*=\s*'([^']+)'/", $fonte, $m)) ? $m[1] : '');
  }
  return cmEmailAvisos();
}
function psi_chamado_limpo(string $v, int $max): string { return mb_substr(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/u', ' ', trim($v)), 0, $max); }

/** Aviso à CM (melhor esforço: o chamado já está guardado e aparece no painel). Texto simples. */
function psi_chamado_avisar_equipe(array $c, string $evento, string $texto = ''): void {
  try {
    $para = psi_email_da_equipe(); if ($para === '') return;
    $s = psi_db()->prepare('SELECT COUNT(*) FROM psi_chamados WHERE atualizado_em >= ?'); $s->execute([gmdate('Y-m-d H:i:s', time() - 3600)]);
    if ((int)$s->fetchColumn() > 20) return;   // o painel guarda tudo; a caixa de e-mail não enche
    $u = PsiSessao::$usuario; $conta = PsiSessao::$conta;
    $corpo = "$evento\n\n"
      . 'Chamado #' . (int)$c['id'] . ': ' . psi_chamado_limpo((string)$c['titulo'], 140) . "\n"
      . 'Tipo: ' . (PSI_CHAMADO_TIPO_ROTULO[$c['tipo']] ?? $c['tipo']) . ' · Prioridade: ' . (PSI_CHAMADO_PRIORIDADE_ROTULO[$c['prioridade']] ?? $c['prioridade']) . "\n"
      . 'Consultório: ' . psi_chamado_limpo((string)($conta['nome'] ?? ''), 120) . ' · ' . psi_chamado_limpo((string)($u['nome'] ?? ''), 80) . ' <' . psi_chamado_limpo((string)($u['email'] ?? ''), 120) . ">\n"
      . 'Tela: ' . ($c['tela'] ?: '-') . "\n\n"
      . ($texto !== '' ? psi_chamado_limpo($texto, 1500) . "\n\n" : '')
      . "Responda pelo painel administrativo, na seção Chamados: https://cmfinanceiro.com/admin/#chamados";
    // Nome do remetente e assunto com acento vão codificados (cabeçalho de e-mail só aceita ASCII puro).
    $enc = fn($v) => '=?UTF-8?B?' . base64_encode($v) . '?=';
    $headers = "From: {$enc('Áxis')} <nao-responda@cmfinanceiro.com>\r\nContent-Type: text/plain; charset=UTF-8";
    cmEnviarEmail($para, $enc('Chamado Áxis #' . (int)$c['id'] . ': ' . psi_chamado_limpo((string)$c['titulo'], 60)), $corpo, $headers);
  } catch (Throwable $e) { /* sem alarde */ }
}
/** Aviso ao profissional que abriu o chamado (sem o texto da resposta: ela só aparece dentro do portal, atrás do login). */
function psi_chamado_avisar_profissional(int $chamadoId, string $assunto, string $texto): void {
  try {
    $s = psi_db()->prepare('SELECT c.titulo, u.email FROM psi_chamados c LEFT JOIN psi_usuarios u ON u.id = c.usuario_id WHERE c.id = ?'); $s->execute([$chamadoId]); $r = $s->fetch();
    if (!$r || empty($r['email'])) return;
    psi_enviar_email((string)$r['email'], $assunto, str_replace('{titulo}', psi_chamado_limpo((string)$r['titulo'], 100), $texto), 'Abrir o chamado', psi_url_base() . '#/chamados/' . $chamadoId);
  } catch (Throwable $e) { /* sem alarde */ }
}

/** Quantos chamados têm resposta da CM que o profissional ainda não abriu (selo do menu). */
function psi_chamados_novos(): int {
  $s = psi_db()->prepare('SELECT COUNT(*) FROM psi_chamados WHERE conta_id = ? AND cliente_ciente = 0'); $s->execute([psi_conta_id()]);
  return (int)$s->fetchColumn();
}

function psi_registrar_rotas_chamados(PsiRoteador $r): void {
  /* ============================================================ profissional */
  $r->add('GET', 'chamados', function () {
    $filtro = psi_opcao($_GET['filtro'] ?? null, ['abertos', 'encerrados', 'todos'], 'abertos');
    $onde = ['conta_id = ?']; $par = [psi_conta_id()];
    if ($filtro === 'abertos') $onde[] = "status NOT IN ('resolvido','fechado')"; elseif ($filtro === 'encerrados') $onde[] = "status IN ('resolvido','fechado')";
    $s = psi_db()->prepare('SELECT *, (SELECT COUNT(*) FROM psi_chamado_msgs m WHERE m.chamado_id = psi_chamados.id) AS qtd_msgs FROM psi_chamados WHERE ' . implode(' AND ', $onde) . ' ORDER BY atualizado_em DESC, id DESC LIMIT 200');
    $s->execute($par);
    $cont = psi_db()->prepare("SELECT COALESCE(SUM(status NOT IN ('resolvido','fechado')), 0), COALESCE(SUM(status IN ('resolvido','fechado')), 0) FROM psi_chamados WHERE conta_id = ?"); $cont->execute([psi_conta_id()]); $n = $cont->fetch(PDO::FETCH_NUM);
    return ['itens' => array_map('psi_chamado_json', $s->fetchAll()), 'novasRespostas' => psi_chamados_novos(), 'contagem' => ['abertos' => (int)$n[0], 'encerrados' => (int)$n[1]]];
  });

  $r->add('GET', 'chamados/{id}', function ($p) {
    $c = psi_carregar_chamado((int)$p['id']);
    if (!(int)$c['cliente_ciente']) { psi_db()->prepare('UPDATE psi_chamados SET cliente_ciente = 1 WHERE id = ? AND conta_id = ?')->execute([(int)$c['id'], psi_conta_id()]); $c['cliente_ciente'] = 1; }
    return ['item' => psi_chamado_json($c) + ['mensagens' => psi_chamado_mensagens((int)$c['id'])], 'novasRespostas' => psi_chamados_novos()];
  });

  /* abrir chamado: vale também com o teste grátis encerrado ("login_sempre") */
  $r->add('POST', 'chamados', function () {
    $d = psi_corpo(); $db = psi_db(); $conta = psi_conta_id(); $chave = 'chamado|' . $conta;
    if (psi_limite_excedido('chamado', $chave, 8, 3600) || psi_limite_excedido('chamado_dia', $chave, 25, 86400))
      psi_erro('Você abriu muitos chamados em pouco tempo. Aguarde um pouco ou acrescente informações a um chamado que já está aberto.', 429);
    $tipo = psi_opcao($d['tipo'] ?? null, PSI_CHAMADO_TIPOS, ''); if ($tipo === '') psi_erro('Escolha o tipo do chamado.', 422);
    $titulo = (string)psi_txt($d['titulo'] ?? null, 140, true, 'resumo do chamado'); if (mb_strlen($titulo) < 5) psi_erro('Dê um resumo um pouco mais claro (pelo menos 5 letras).', 422);
    $descricao = (string)psi_txt($d['descricao'] ?? null, 5000, true, 'descrição'); if (mb_strlen($descricao) < 10) psi_erro('Conte um pouco mais: descreva o que aconteceu ou o que falta (pelo menos 10 letras).', 422);
    $prio = psi_opcao($d['prioridade'] ?? null, PSI_CHAMADO_PRIORIDADES, 'normal');
    $tela = isset($d['tela']) && is_string($d['tela']) && preg_match('/^[a-z]{2,30}$/', $d['tela']) ? $d['tela'] : null;   // só o nome da tela, nunca ids de pacientes
    $nav = psi_chamado_limpo((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 200) ?: null;
    $agora = psi_agora();
    $db->prepare('INSERT INTO psi_chamados (conta_id, usuario_id, tipo, titulo, descricao, prioridade, status, tela, navegador, ultima_de, cliente_ciente, criado_em, atualizado_em) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
      ->execute([$conta, PsiSessao::$usuario['id'] ?? null, $tipo, $titulo, $descricao, $prio, 'aberto', $tela, $nav, 'cliente', 1, $agora, $agora]);
    $id = (int)$db->lastInsertId();
    psi_registrar_tentativa('chamado', $chave); psi_registrar_tentativa('chamado_dia', $chave);
    psi_auditar('criar', 'chamado', $id, ['tipo' => $tipo]);
    $c = psi_carregar_chamado($id);
    psi_chamado_avisar_equipe($c, 'Novo chamado aberto no Áxis.', $descricao);
    return ['item' => psi_chamado_json($c) + ['mensagens' => []]];
  }, 'login_sempre');

  /* responder (e, se o chamado estava encerrado, reabrir) */
  $r->add('POST', 'chamados/{id}/mensagens', function ($p) {
    $c = psi_carregar_chamado((int)$p['id']); $d = psi_corpo(); $db = psi_db(); $chave = 'chamado_msg|' . psi_conta_id();
    if (psi_limite_excedido('chamado_msg', $chave, 40, 3600)) psi_erro('Muitas mensagens em pouco tempo. Aguarde um pouco.', 429);
    $texto = (string)psi_txt($d['texto'] ?? null, 5000, true, 'mensagem');
    $agora = psi_agora(); $reabre = in_array($c['status'], PSI_CHAMADO_ENCERRADOS, true);
    $db->beginTransaction();
    try {
      $db->prepare('INSERT INTO psi_chamado_msgs (chamado_id, conta_id, autor, autor_nome, texto, criado_em) VALUES (?,?,?,?,?,?)')->execute([(int)$c['id'], psi_conta_id(), 'cliente', PsiSessao::$usuario['nome'] ?? null, $texto, $agora]);
      // (no MySQL as atribuições valem da esquerda para a direita: resolvido_em precisa vir antes de status, que muda a condição)
      $db->prepare("UPDATE psi_chamados SET resolvido_em = IF(status IN ('resolvido','fechado'), NULL, resolvido_em), status = IF(status IN ('resolvido','fechado'), 'aberto', status), ultima_de = 'cliente', cliente_ciente = 1, atualizado_em = ? WHERE id = ? AND conta_id = ?")
        ->execute([$agora, (int)$c['id'], psi_conta_id()]);
      $db->commit();
    } catch (Throwable $e) { if ($db->inTransaction()) $db->rollBack(); throw $e; }
    psi_registrar_tentativa('chamado_msg', $chave);
    psi_auditar('responder', 'chamado', (int)$c['id']);
    $c = psi_carregar_chamado((int)$c['id']);
    psi_chamado_avisar_equipe($c, $reabre ? 'O profissional respondeu e REABRIU um chamado encerrado.' : 'Nova mensagem do profissional em um chamado.', $texto);
    return ['item' => psi_chamado_json($c) + ['mensagens' => psi_chamado_mensagens((int)$c['id'])]];
  }, 'login_sempre');

  $r->add('POST', 'chamados/{id}/encerrar', function ($p) {
    $c = psi_carregar_chamado((int)$p['id']);
    if (!in_array($c['status'], PSI_CHAMADO_ENCERRADOS, true)) {
      $agora = psi_agora();
      psi_db()->prepare("UPDATE psi_chamados SET status = 'fechado', resolvido_em = COALESCE(resolvido_em, ?), atualizado_em = ?, cliente_ciente = 1 WHERE id = ? AND conta_id = ?")->execute([$agora, $agora, (int)$c['id'], psi_conta_id()]);
      psi_auditar('encerrar', 'chamado', (int)$c['id']);
    }
    return ['item' => psi_chamado_json(psi_carregar_chamado((int)$c['id'])) + ['mensagens' => psi_chamado_mensagens((int)$c['id'])]];
  }, 'login_sempre');

  $r->add('POST', 'chamados/{id}/reabrir', function ($p) {
    $c = psi_carregar_chamado((int)$p['id']);
    if (in_array($c['status'], PSI_CHAMADO_ENCERRADOS, true)) {
      psi_db()->prepare("UPDATE psi_chamados SET status = 'aberto', ultima_de = 'cliente', resolvido_em = NULL, atualizado_em = ?, cliente_ciente = 1 WHERE id = ? AND conta_id = ?")->execute([psi_agora(), (int)$c['id'], psi_conta_id()]);
      psi_auditar('reabrir', 'chamado', (int)$c['id']);
      psi_chamado_avisar_equipe(psi_carregar_chamado((int)$c['id']), 'O profissional REABRIU um chamado que estava encerrado.');
    }
    return ['item' => psi_chamado_json(psi_carregar_chamado((int)$c['id'])) + ['mensagens' => psi_chamado_mensagens((int)$c['id'])]];
  }, 'login_sempre');

  /* ============================================================ equipe da CM (painel administrativo) */
  $r->add('GET', 'admin/chamados', function () {
    psi_exigir_admin(); $db = psi_db();
    $filtro = psi_opcao($_GET['filtro'] ?? null, ['aguardando', 'abertos', 'encerrados', 'todos'], 'aguardando');
    $onde = ['1 = 1']; $par = [];
    if ($filtro === 'aguardando') $onde[] = "c.status NOT IN ('resolvido','fechado') AND c.ultima_de = 'cliente'";
    elseif ($filtro === 'abertos') $onde[] = "c.status NOT IN ('resolvido','fechado')";
    elseif ($filtro === 'encerrados') $onde[] = "c.status IN ('resolvido','fechado')";
    $busca = trim((string)($_GET['busca'] ?? ''));
    if ($busca !== '') { $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], mb_substr($busca, 0, 60)) . '%'; $onde[] = '(c.titulo LIKE ? OR k.nome LIKE ? OR u.nome LIKE ? OR u.email LIKE ?)'; array_push($par, $like, $like, $like, $like); }
    $s = $db->prepare(PSI_SQL_CHAMADO_ADMIN . ' WHERE ' . implode(' AND ', $onde) . " ORDER BY (c.prioridade = 'alta') DESC, c.atualizado_em DESC, c.id DESC LIMIT 300"); $s->execute($par);
    $n = $db->query("SELECT COALESCE(SUM(status NOT IN ('resolvido','fechado') AND ultima_de = 'cliente'), 0), COALESCE(SUM(status NOT IN ('resolvido','fechado')), 0), COALESCE(SUM(status IN ('resolvido','fechado')), 0), COUNT(*) FROM psi_chamados")->fetch(PDO::FETCH_NUM);
    return ['itens' => array_map(fn($c) => psi_chamado_json($c, true), $s->fetchAll()), 'contagem' => ['aguardando' => (int)$n[0], 'abertos' => (int)$n[1], 'encerrados' => (int)$n[2], 'todos' => (int)$n[3]]];
  }, 'admin');

  $r->add('GET', 'admin/chamados/{id}', function ($p) {
    psi_exigir_admin();
    $s = psi_db()->prepare(PSI_SQL_CHAMADO_ADMIN . ' WHERE c.id = ?'); $s->execute([(int)$p['id']]); $c = $s->fetch();
    if (!$c) psi_erro('Chamado não encontrado.', 404);
    return ['item' => psi_chamado_json($c, true) + ['mensagens' => psi_chamado_mensagens((int)$c['id'])]];
  }, 'admin');

  /* resposta da CM: texto e/ou nova situação. Sem situação, um chamado "aberto" passa a "em análise". */
  $r->add('POST', 'admin/chamados/{id}/mensagens', function ($p) {
    psi_exigir_admin(); $d = psi_corpo(); $db = psi_db(); $id = (int)$p['id'];
    $s = $db->prepare('SELECT * FROM psi_chamados WHERE id = ?'); $s->execute([$id]); $c = $s->fetch(); if (!$c) psi_erro('Chamado não encontrado.', 404);
    $texto = psi_txt($d['texto'] ?? null, 5000, false, 'resposta');
    $status = null;
    if (isset($d['status']) && $d['status'] !== '') { $status = psi_opcao($d['status'], PSI_CHAMADO_STATUS, ''); if ($status === '') psi_erro('Situação inválida.', 422); }
    if ($texto === null && $status === null) psi_erro('Escreva a resposta ou escolha a nova situação.', 422);
    $novo = $status ?? ($c['status'] === 'aberto' ? 'em_analise' : $c['status']); $agora = psi_agora();
    $db->beginTransaction();
    try {
      if ($texto !== null) $db->prepare('INSERT INTO psi_chamado_msgs (chamado_id, conta_id, autor, autor_nome, texto, criado_em) VALUES (?,?,?,?,?,?)')->execute([$id, (int)$c['conta_id'], 'cm', 'Equipe CM', $texto, $agora]);
      $db->prepare('UPDATE psi_chamados SET status = ?, ultima_de = ?, cliente_ciente = 0, atualizado_em = ?, resolvido_em = ? WHERE id = ?')
        ->execute([$novo, 'cm', $agora, in_array($novo, PSI_CHAMADO_ENCERRADOS, true) ? ($c['resolvido_em'] ?: $agora) : null, $id]);
      $db->commit();
    } catch (Throwable $e) { if ($db->inTransaction()) $db->rollBack(); throw $e; }
    if ($novo === 'resolvido' && $c['status'] !== 'resolvido') psi_chamado_avisar_profissional($id, 'Áxis: seu chamado foi marcado como resolvido', "A CM marcou o chamado «{titulo}» como resolvido.\n\nAbra o chamado para ler a resposta. Se ainda não resolveu, é só responder ali que ele é reaberto.");
    elseif ($texto !== null) psi_chamado_avisar_profissional($id, 'Áxis: a CM respondeu ao seu chamado', "A CM respondeu ao chamado «{titulo}».\n\nPor segurança, a resposta aparece só dentro do portal, depois do login.");
    $q = $db->prepare(PSI_SQL_CHAMADO_ADMIN . ' WHERE c.id = ?'); $q->execute([$id]); $c = $q->fetch();
    return ['item' => psi_chamado_json($c, true) + ['mensagens' => psi_chamado_mensagens($id)]];
  }, 'admin');

  $r->add('POST', 'admin/chamados/{id}/status', function ($p) {
    psi_exigir_admin(); $d = psi_corpo(); $db = psi_db(); $id = (int)$p['id'];
    $status = psi_opcao($d['status'] ?? null, PSI_CHAMADO_STATUS, ''); if ($status === '') psi_erro('Situação inválida.', 422);
    $s = $db->prepare('SELECT status, resolvido_em FROM psi_chamados WHERE id = ?'); $s->execute([$id]); $c = $s->fetch(); if (!$c) psi_erro('Chamado não encontrado.', 404);
    if ($c['status'] !== $status) {
      $agora = psi_agora();
      $db->prepare('UPDATE psi_chamados SET status = ?, cliente_ciente = 0, atualizado_em = ?, resolvido_em = ? WHERE id = ?')->execute([$status, $agora, in_array($status, PSI_CHAMADO_ENCERRADOS, true) ? ($c['resolvido_em'] ?: $agora) : null, $id]);
      if ($status === 'resolvido') psi_chamado_avisar_profissional($id, 'Áxis: seu chamado foi marcado como resolvido', "A CM marcou o chamado «{titulo}» como resolvido.\n\nSe ainda não resolveu, é só responder no chamado que ele é reaberto.");
    }
    $q = $db->prepare(PSI_SQL_CHAMADO_ADMIN . ' WHERE c.id = ?'); $q->execute([$id]);
    return ['item' => psi_chamado_json($q->fetch(), true) + ['mensagens' => psi_chamado_mensagens($id)]];
  }, 'admin');
}
