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
    'ativo' => (bool)$u['ativo'], 'pendente' => $u['termos_aceitos_em'] === null && $u['papel'] !== 'dono', 'conviteEm' => $u['convite_em'], 'ultimoAcesso' => $u['ultimo_acesso'],
    'eu' => (int)$u['id'] === $meuId, 'dono' => $u['papel'] === 'dono',
  ];
}
function psi_usuarios_da_conta(): array {
  $s = psi_db()->prepare("SELECT id, nome, email, papel, ativo, termos_aceitos_em, convite_em, ultimo_acesso FROM psi_usuarios WHERE conta_id = ? ORDER BY (papel = 'dono') DESC, ativo DESC, nome");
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

function psi_registrar_rotas_usuarios(PsiRoteador $r): void {
  /** Equipe, uso do limite e papéis que a pessoa logada pode atribuir. */
  $r->add('GET', 'usuarios', function () {
    $perfis = []; foreach (PSI_PAPEIS as $k => $pp) $perfis[] = ['chave' => $k, 'rotulo' => $pp['rotulo'], 'descricao' => $pp['descricao']];
    return ['itens' => psi_usuarios_da_conta(), 'acessos' => psi_acessos_info(), 'papeis' => psi_papeis_atribuiveis(), 'perfis' => $perfis];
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
