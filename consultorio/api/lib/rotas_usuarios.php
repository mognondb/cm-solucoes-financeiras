<?php
/**
 * Equipe da conta: quem tem acesso, convites por e-mail, papéis e limite de acessos.
 * Quem pode: dono e administrador (capacidade "acessos"). O dono é único e não pode ser alterado por aqui.
 * O limite conta as pessoas ATIVAS (convites pendentes ocupam vaga). Acima do limite só a CM libera mais (acessos extras, cobrados à parte).
 */
declare(strict_types=1);

const PSI_CONVITE_VALIDADE = 7 * 86400;

function psi_usuario_item(array $u, int $meuId): array {
  return [
    'id' => (int)$u['id'], 'nome' => $u['nome'], 'email' => $u['email'], 'papel' => psi_papel_normalizar((string)$u['papel']), 'papelRotulo' => psi_papel_rotulo((string)$u['papel']),
    'doisFatores' => $u['totp_ativo_em'] !== null, 'ativo' => (bool)$u['ativo'], 'pendente' => $u['termos_aceitos_em'] === null && $u['papel'] !== 'dono', 'conviteEm' => $u['convite_em'], 'ultimoAcesso' => $u['ultimo_acesso'],
    'eu' => (int)$u['id'] === $meuId, 'dono' => $u['papel'] === 'dono',
  ];
}
function psi_usuarios_da_conta(): array {
  $s = psi_db()->prepare("SELECT id, nome, email, papel, ativo, termos_aceitos_em, convite_em, ultimo_acesso, totp_ativo_em FROM psi_usuarios WHERE conta_id = ? ORDER BY (papel = 'dono') DESC, ativo DESC, nome");
  $s->execute([psi_conta_id()]);
  return array_map(fn($u) => psi_usuario_item($u, (int)PsiSessao::$usuario['id']), $s->fetchAll());
}
function psi_usuario_da_conta(int $id): array {
  $s = psi_db()->prepare('SELECT * FROM psi_usuarios WHERE id = ? AND conta_id = ?'); $s->execute([$id, psi_conta_id()]);
  $u = $s->fetch();
  if (!$u) psi_erro('Pessoa não encontrada.', 404);
  return $u;
}
/** O dono mexe em qualquer pessoa da equipe; o administrador só em quem não é administrador nem dono. Ninguém altera o próprio papel. */
function psi_pode_gerenciar(array $alvo): void {
  if ($alvo['papel'] === 'dono') psi_erro('O acesso do dono da conta não pode ser alterado aqui.', 403);
  if ((int)$alvo['id'] === (int)PsiSessao::$usuario['id']) psi_erro('Você não pode alterar o seu próprio acesso. Peça a outra pessoa com permissão.', 403);
  if ($alvo['papel'] === 'administrador' && !psi_sou_dono()) psi_erro('Só o dono da conta altera um administrador.', 403);
}
function psi_exigir_vaga(): void {
  $a = psi_acessos_info();
  if ($a['usados'] >= $a['limite']) {
    $preco = $a['precoExtraCentavos'] !== null ? ' Cada acesso extra tem uma taxa mensal de R$ ' . number_format($a['precoExtraCentavos'] / 100, 2, ',', '.') . '.' : ' Cada acesso extra tem uma taxa mensal.';
    psi_erro('O limite de acessos da conta foi atingido (' . $a['usados'] . ' de ' . $a['limite'] . '). Para liberar mais acessos, fale com a CM pelo campo Ajuda e chamados.' . $preco, 409, ['limiteAcessos' => true]);
  }
}
/** Cria o link do convite e tenta mandá-lo por e-mail. Devolve se o e-mail saiu e o link (para quem convidou copiar e mandar pelo WhatsApp se precisar). */
function psi_enviar_convite(array $u, string $nomeQuem): array {
  $tok = psi_token_criar((int)$u['id'], 'convite', PSI_CONVITE_VALIDADE);
  $consultorio = (string)(PsiSessao::$conta['nome'] ?? 'consultório');
  $texto = 'Olá, ' . explode(' ', trim((string)$u['nome']))[0] . "!\n\n" . $nomeQuem . ' convidou você para acessar o Áxis do ' . $consultorio . ', com o perfil de ' . mb_strtolower(psi_papel_rotulo((string)$u['papel'])) . ".\n\nPara entrar, crie a sua senha pelo botão abaixo. O link vale por 7 dias.";
  $link = psi_url_base() . '#/convite/' . $tok;
  return ['enviado' => psi_enviar_email((string)$u['email'], 'Você foi convidado(a) para o Áxis', $texto, 'Criar minha senha', $link), 'link' => $link];
}

/* ------------------------------------------------------------------ histórico de atividades */
/** Frase de cada evento da trilha de auditoria. [verbo no passado, objeto, sensível?]. O que não está aqui aparece com o nome técnico. */
const PSI_EVENTOS = [
  'conta_criada|conta' => ['criou a conta', '', false], 'exportar|conta' => ['exportou todos os dados da conta', '', true], 'entrar|sessao' => ['entrou no sistema', '', false],
  'criar|paciente' => ['cadastrou o paciente', 'paciente', false], 'alterar|paciente' => ['alterou o cadastro de', 'paciente', false], 'apagar|paciente' => ['apagou o paciente', 'paciente', true], 'situacao|paciente' => ['mudou a situação de', 'paciente', false],
  'criar|anotacao' => ['escreveu uma anotação sobre', 'paciente', true], 'alterar|anotacao' => ['alterou uma anotação sobre', 'paciente', true], 'apagar|anotacao' => ['apagou uma anotação sobre', 'paciente', true],
  'compartilhar|anotacao' => ['compartilhou com a equipe uma anotação sobre', 'paciente', true], 'descompartilhar|anotacao' => ['deixou de compartilhar uma anotação sobre', 'paciente', true],
  'criar|sessao' => ['marcou uma sessão', '', false], 'alterar|sessao' => ['alterou uma sessão', '', false], 'apagar|sessao' => ['apagou uma sessão', '', false], 'situacao|sessao' => ['mudou a situação de uma sessão', '', false], 'declaracao|sessao' => ['emitiu uma declaração de comparecimento', '', false],
  'criar|serie' => ['criou sessões fixas', '', false], 'alterar|serie' => ['alterou sessões fixas', '', false],
  'criar|lancamento' => ['criou um lançamento financeiro', '', false], 'alterar|lancamento' => ['alterou um lançamento financeiro', '', false], 'cancelar|lancamento' => ['cancelou um lançamento financeiro', '', true],
  'baixa|lancamento' => ['registrou um pagamento', '', false], 'estorno|lancamento' => ['estornou um pagamento', '', true], 'reabrir|lancamento' => ['reabriu um lançamento', '', false],
  'emitir|recibo' => ['emitiu um recibo', '', false], 'cancelar|recibo' => ['cancelou um recibo', '', true],
  'criar|pacote' => ['criou um pacote de sessões', '', false], 'alterar|pacote' => ['alterou um pacote de sessões', '', false], 'apagar|pacote' => ['apagou um pacote de sessões', '', true], 'encerrar|pacote' => ['encerrou um pacote de sessões', '', false], 'reabrir|pacote' => ['reabriu um pacote de sessões', '', false],
  'criar|recorrente' => ['criou uma despesa fixa', '', false], 'alterar|recorrente' => ['alterou uma despesa fixa', '', false], 'apagar|recorrente' => ['apagou uma despesa fixa', '', true],
  'criar|fornecedor' => ['cadastrou um fornecedor', '', false], 'alterar|fornecedor' => ['alterou um fornecedor', '', false], 'apagar|fornecedor' => ['apagou um fornecedor', '', true],
  'criar|conta_fin' => ['criou uma conta bancária ou cartão', '', false], 'alterar|conta_fin' => ['alterou uma conta bancária ou cartão', '', false],
  'criar|transferencia' => ['registrou uma transferência', '', false], 'apagar|transferencia' => ['apagou uma transferência', '', true],
  'importar|extrato' => ['importou um extrato', '', false], 'apagar|extrato' => ['apagou um extrato importado', '', true], 'conciliar|extrato_item' => ['conciliou um item do extrato', '', false], 'lancar|extrato_item' => ['lançou um item do extrato', '', false],
  'importar|pacientes' => ['importou pacientes de uma planilha', '', true], 'importar|lancamentos' => ['importou lançamentos de uma planilha', '', false],
  'convidar|usuario' => ['convidou', 'usuario', true], 'reenviar_convite|usuario' => ['reenviou o convite de', 'usuario', false], 'convite_aceito|usuario' => ['aceitou o convite e criou o acesso', '', true],
  'alterar|usuario' => ['alterou o acesso de', 'usuario', true], 'desativar|usuario' => ['desativou o acesso de', 'usuario', true], 'reativar|usuario' => ['reativou o acesso de', 'usuario', true],
  'link_senha|usuario' => ['enviou um link de nova senha para', 'usuario', true], 'senha_alterada|usuario' => ['trocou a própria senha', '', true],
  '2fa_ativado|usuario' => ['ativou a verificação em duas etapas', '', true], '2fa_desativado|usuario' => ['desativou a verificação em duas etapas', '', true], '2fa_codigos_novos|usuario' => ['gerou novos códigos de recuperação', '', true],
  '2fa_codigo_recuperacao_usado|usuario' => ['entrou com um código de recuperação (2FA)', '', true], '2fa_resetado|usuario' => ['zerou a verificação em duas etapas de', 'usuario', true],
  '2fa_exigido|conta' => ['passou a exigir a verificação em duas etapas', '', true], '2fa_nao_exigido|conta' => ['deixou de exigir a verificação em duas etapas', '', true], 'encerrar_sessoes|usuario' => ['saiu dos outros dispositivos', '', false],
  'anonimizar|paciente' => ['anonimizou o paciente', 'paciente', true],
  'vincular_login|profissional' => ['ligou um profissional a um login', '', true],
  'criar|chamado' => ['abriu um chamado para a CM', '', false], 'responder|chamado' => ['respondeu um chamado', '', false],
];

function psi_atividade_item(array $a, array $pacientes, array $pessoas): array {
  $chave = $a['acao'] . '|' . $a['entidade']; $ev = PSI_EVENTOS[$chave] ?? null;
  $det = $a['detalhe_json'] ? (json_decode((string)$a['detalhe_json'], true) ?: []) : [];
  $texto = $ev ? $ev[0] : str_replace('_', ' ', (string)$a['acao']) . ' · ' . str_replace('_', ' ', (string)$a['entidade']);
  $alvo = '';
  if ($ev && $ev[1] === 'paciente') { $pid = $a['entidade'] === 'paciente' ? (int)$a['entidade_id'] : (int)($det['pacienteId'] ?? 0); $alvo = $pid ? ($pacientes[$pid] ?? 'um paciente (cadastro apagado)') : ''; }
  if ($ev && $ev[1] === 'usuario') { $alvo = $pessoas[(int)$a['entidade_id']] ?? 'uma pessoa'; }
  if ($a['entidade'] === 'usuario' && isset($det['papel']) && in_array($a['acao'], ['convidar', 'alterar'], true)) $alvo .= ' (perfil: ' . psi_papel_rotulo((string)$det['papel']) . ')';
  return ['id' => (int)$a['id'], 'quando' => str_replace(' ', 'T', (string)$a['criado_em']) . 'Z', 'usuarioId' => $a['usuario_id'] === null ? null : (int)$a['usuario_id'], 'quem' => $a['usuario_nome'] ?: 'Sistema',
    'texto' => $texto, 'alvo' => trim($alvo), 'sensivel' => $ev ? $ev[2] : false, 'acao' => $a['acao'], 'entidade' => $a['entidade']];
}

function psi_registrar_rotas_usuarios(PsiRoteador $r): void {
  /** Equipe, uso do limite e papéis que a pessoa logada pode atribuir. */
  $r->add('GET', 'usuarios', function () {
    $perfis = []; foreach (PSI_PAPEIS as $k => $pp) $perfis[] = ['chave' => $k, 'rotulo' => $pp['rotulo'], 'descricao' => $pp['descricao']];
    return ['itens' => psi_usuarios_da_conta(), 'acessos' => psi_acessos_info(), 'papeis' => psi_papeis_atribuiveis(), 'perfis' => $perfis,
      'seguranca' => ['exigir2fa' => !empty(PsiSessao::$conta['exigir_2fa']), 'eu2fa' => psi_2fa_estado()['ativo'], 'souDono' => psi_sou_dono()]];
  });

  /** Histórico de atividades da conta (trilha de auditoria): quem fez o quê e quando. Só dono e administrador. Nunca mostra o conteúdo de anotações. */
  $r->add('GET', 'atividades', function () {
    $db = psi_db(); $c = psi_conta_id();
    $limite = 40; $antes = psi_int($_GET['antes'] ?? null, 1, null, 'antes'); $pessoa = psi_int($_GET['pessoa'] ?? null, 1, null, 'pessoa'); $so = ($_GET['sensiveis'] ?? '') === '1';
    $onde = ['a.conta_id = ?']; $par = [$c];
    if ($antes !== null) { $onde[] = 'a.id < ?'; $par[] = $antes; }
    if ($pessoa !== null) { $onde[] = 'a.usuario_id = ?'; $par[] = $pessoa; }
    if ($so) {
      $chaves = array_keys(array_filter(PSI_EVENTOS, fn($e) => $e[2]));
      $onde[] = '(' . implode(' OR ', array_fill(0, count($chaves), '(a.acao = ? AND a.entidade = ?)')) . ')';
      foreach ($chaves as $k) { [$ac, $en] = explode('|', $k); $par[] = $ac; $par[] = $en; }
    }
    $s = $db->prepare('SELECT a.id, a.usuario_id, a.acao, a.entidade, a.entidade_id, a.detalhe_json, a.criado_em, u.nome AS usuario_nome FROM psi_auditoria a LEFT JOIN psi_usuarios u ON u.id = a.usuario_id WHERE '
      . implode(' AND ', $onde) . ' ORDER BY a.id DESC LIMIT ' . ($limite + 1));
    $s->execute($par); $linhas = $s->fetchAll(); $tem = count($linhas) > $limite; $linhas = array_slice($linhas, 0, $limite);
    // nomes de pacientes e pessoas citados nesta página (uma consulta cada)
    $pids = []; $uids = [];
    foreach ($linhas as $a) {
      $det = $a['detalhe_json'] ? (json_decode((string)$a['detalhe_json'], true) ?: []) : [];
      if ($a['entidade'] === 'paciente' && ctype_digit((string)$a['entidade_id'])) $pids[] = (int)$a['entidade_id'];
      if (isset($det['pacienteId'])) $pids[] = (int)$det['pacienteId'];
      if ($a['entidade'] === 'usuario' && ctype_digit((string)$a['entidade_id'])) $uids[] = (int)$a['entidade_id'];
    }
    $pacientes = []; $pessoas = [];
    if ($pids = array_values(array_unique($pids))) { $q = $db->prepare('SELECT id, nome FROM psi_pacientes WHERE conta_id = ? AND id IN (' . implode(',', array_fill(0, count($pids), '?')) . ')'); $q->execute(array_merge([$c], $pids)); foreach ($q->fetchAll() as $x) $pacientes[(int)$x['id']] = $x['nome']; }
    if ($uids = array_values(array_unique($uids))) { $q = $db->prepare('SELECT id, nome FROM psi_usuarios WHERE conta_id = ? AND id IN (' . implode(',', array_fill(0, count($uids), '?')) . ')'); $q->execute(array_merge([$c], $uids)); foreach ($q->fetchAll() as $x) $pessoas[(int)$x['id']] = $x['nome']; }
    $itens = array_map(fn($a) => psi_atividade_item($a, $pacientes, $pessoas), $linhas);
    return ['itens' => $itens, 'mais' => $tem, 'proximo' => $tem ? (int)end($itens)['id'] : null, 'pessoas' => array_map(fn($u) => ['id' => $u['id'], 'nome' => $u['nome']], psi_usuarios_da_conta())];
  });

  /** Convida uma pessoa: cria o acesso (sem senha) e manda o link para ela criar a própria senha. */
  $r->add('POST', 'usuarios', function () {
    $d = psi_corpo(); $db = psi_db(); $eu = PsiSessao::$usuario; $c = psi_conta_id();
    $nome = psi_txt($d['nome'] ?? null, 120, true, 'nome');
    $email = psi_email($d['email'] ?? null);
    $permitidos = array_column(psi_papeis_atribuiveis(), 'chave');
    $papel = psi_opcao($d['papel'] ?? null, $permitidos, '');
    if ($papel === '') psi_erro('Escolha o perfil de acesso da pessoa.', 422);
    if (psi_limite_excedido('convite', 'conv|' . $c, 20, 3600)) psi_erro('Muitos convites em pouco tempo. Tente de novo mais tarde.', 429);
    $ja = $db->prepare('SELECT conta_id, ativo FROM psi_usuarios WHERE email = ?'); $ja->execute([$email]);
    if ($x = $ja->fetch()) {
      psi_erro((int)$x['conta_id'] === $c ? ($x['ativo'] ? 'Esta pessoa já tem acesso à conta.' : 'Esta pessoa já foi convidada e o acesso está desativado. Reative-o na lista.') : 'Este e-mail já tem uma conta no Áxis. Use outro e-mail.', 409);
    }
    psi_exigir_vaga();
    psi_registrar_tentativa('convite', 'conv|' . $c);
    $agora = psi_agora();
    $db->prepare('INSERT INTO psi_usuarios (conta_id, nome, email, senha_hash, papel, convidado_por, convite_em, criado_em) VALUES (?,?,?,?,?,?,?,?)')
      ->execute([$c, $nome, $email, password_hash(bin2hex(random_bytes(24)), PASSWORD_DEFAULT), $papel, $eu['id'], $agora, $agora]);
    $id = (int)$db->lastInsertId();
    psi_auditar('convidar', 'usuario', $id, ['papel' => $papel]);
    $novo = psi_usuario_da_conta($id);
    $cv = psi_enviar_convite($novo, (string)$eu['nome']);
    return ['ok' => true, 'item' => psi_usuario_item($novo, (int)$eu['id']), 'emailEnviado' => $cv['enviado'], 'conviteLink' => $cv['link'], 'acessos' => psi_acessos_info()];
  });

  /** Muda nome, papel ou liga/desliga o acesso. Desligar encerra as sessões da pessoa na hora. */
  $r->add('PUT', 'usuarios/{id}', function ($p) {
    $d = psi_corpo(); $db = psi_db(); $alvo = psi_usuario_da_conta((int)$p['id']);
    psi_pode_gerenciar($alvo);
    $nome = array_key_exists('nome', $d) ? psi_txt($d['nome'], 120, true, 'nome') : $alvo['nome'];
    $papel = $alvo['papel'];
    if (array_key_exists('papel', $d)) {
      $papel = psi_opcao($d['papel'], array_column(psi_papeis_atribuiveis(), 'chave'), '');
      if ($papel === '') psi_erro('Perfil de acesso inválido.', 422);
    }
    $ativo = array_key_exists('ativo', $d) ? psi_bool($d['ativo']) : (int)$alvo['ativo'];
    if ($ativo && !$alvo['ativo']) psi_exigir_vaga();
    $db->prepare('UPDATE psi_usuarios SET nome = ?, papel = ?, ativo = ? WHERE id = ? AND conta_id = ?')->execute([$nome, $papel, $ativo, $alvo['id'], psi_conta_id()]);
    if (!$ativo) $db->prepare('DELETE FROM psi_sessoes WHERE usuario_id = ?')->execute([$alvo['id']]);
    // o papel vale na hora: ele é lido do banco a cada pedido, não fica na sessão
    psi_auditar($ativo ? ($alvo['ativo'] ? 'alterar' : 'reativar') : 'desativar', 'usuario', (int)$alvo['id'], ['papel' => $papel]);
    return ['ok' => true, 'item' => psi_usuario_item(psi_usuario_da_conta((int)$alvo['id']), (int)PsiSessao::$usuario['id']), 'acessos' => psi_acessos_info()];
  });

  /** Reenvia o convite (convite pendente). */
  $r->add('POST', 'usuarios/{id}/convite', function ($p) {
    $alvo = psi_usuario_da_conta((int)$p['id']); psi_pode_gerenciar($alvo);
    if ($alvo['termos_aceitos_em'] !== null) psi_erro('Esta pessoa já aceitou o convite.', 409);
    if (!$alvo['ativo']) psi_erro('Reative o acesso antes de reenviar o convite.', 409);
    if (psi_limite_excedido('convite', 'conv|' . psi_conta_id(), 20, 3600)) psi_erro('Muitos convites em pouco tempo. Tente de novo mais tarde.', 429);
    psi_registrar_tentativa('convite', 'conv|' . psi_conta_id());
    psi_db()->prepare('UPDATE psi_usuarios SET convite_em = ? WHERE id = ?')->execute([psi_agora(), $alvo['id']]);
    $cv = psi_enviar_convite($alvo, (string)PsiSessao::$usuario['nome']);
    psi_auditar('reenviar_convite', 'usuario', (int)$alvo['id']);
    return ['ok' => true, 'emailEnviado' => $cv['enviado'], 'conviteLink' => $cv['link']];
  });

  /** Zera a verificação em duas etapas de alguém da equipe (perdeu o celular e os códigos). Encerra as sessões da pessoa. */
  $r->add('POST', 'usuarios/{id}/2fa/resetar', function ($p) {
    $alvo = psi_usuario_da_conta((int)$p['id']); psi_pode_gerenciar($alvo);
    if ($alvo['totp_ativo_em'] === null) psi_erro('Esta pessoa não usa a verificação em duas etapas.', 409);
    psi_2fa_limpar((int)$alvo['id']);
    psi_db()->prepare('DELETE FROM psi_sessoes WHERE usuario_id = ?')->execute([$alvo['id']]);
    psi_auditar('2fa_resetado', 'usuario', (int)$alvo['id']);
    return ['ok' => true, 'item' => psi_usuario_item(psi_usuario_da_conta((int)$alvo['id']), (int)PsiSessao::$usuario['id'])];
  });

  /** Manda para a pessoa um link para criar uma nova senha (esqueceu a senha). */
  $r->add('POST', 'usuarios/{id}/senha', function ($p) {
    $alvo = psi_usuario_da_conta((int)$p['id']); psi_pode_gerenciar($alvo);
    if ($alvo['termos_aceitos_em'] === null) psi_erro('Esta pessoa ainda não aceitou o convite. Reenvie o convite.', 409);
    if (!$alvo['ativo']) psi_erro('O acesso desta pessoa está desativado.', 409);
    if (psi_limite_excedido('esqueci', 'esq|' . mb_strtolower((string)$alvo['email']), 3, 3600)) psi_erro('Aguarde um pouco antes de pedir de novo.', 429);
    psi_registrar_tentativa('esqueci', 'esq|' . mb_strtolower((string)$alvo['email']));
    $tok = psi_token_criar((int)$alvo['id'], 'redefinir', 3600);
    $ok = psi_enviar_email((string)$alvo['email'], 'Redefinir senha — Áxis', 'Olá, ' . explode(' ', trim((string)$alvo['nome']))[0] . "!\n\n" . PsiSessao::$usuario['nome'] . " pediu um link para você criar uma nova senha no Áxis. Use o botão abaixo. O link vale por 1 hora e só pode ser usado uma vez.", 'Criar nova senha', psi_url_base() . '#/redefinir/' . $tok);
    psi_auditar('link_senha', 'usuario', (int)$alvo['id']);
    return ['ok' => true, 'emailEnviado' => $ok];
  });
}
