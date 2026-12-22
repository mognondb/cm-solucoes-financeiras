<?php
/**
 * Equipe do consultório: papéis (o que cada pessoa da conta pode fazer) e limite de acessos.
 *
 * Cada pessoa tem o próprio login e um PAPEL. O papel define um conjunto de "capacidades"; o roteador confere a capacidade
 * exigida por cada rota ANTES de chamar a função da rota (veja PsiRoteador::guardar), então uma rota nova nunca fica aberta por
 * esquecimento: rota sem regra cai no "só o dono".
 *
 * Capacidades:
 *   agenda / ler_agenda        ver e alterar a agenda  /  só ver
 *   pacientes / ler_pacientes  cadastro de pacientes   /  só ver
 *   anotacoes                  anotações das sessões (dado de saúde: só quem atende, e cada anotação só o autor lê, salvo compartilhada; ver anotacoes.php)
 *   receber                    cobranças, recebimentos, pacotes e recibos
 *   financeiro                 contas a pagar, caixa, extrato, fornecedores, relatórios, importações
 *   config                     dados do consultório, profissionais, serviços, preferências
 *   acessos                    convidar e gerenciar a equipe
 *   conta                      exportar e excluir a conta (só o dono)
 */
declare(strict_types=1);

const PSI_ACESSOS_INCLUIDOS_PADRAO = 2;   // o dono conta como um acesso
const PSI_ACESSOS_EXTRAS_MAX = 50;

const PSI_PAPEIS = [
  'dono' => [
    'rotulo' => 'Dono(a)', 'ordem' => 0,
    'descricao' => 'Acesso total, inclusive exportar e excluir a conta e gerenciar a equipe.',
    'caps' => ['agenda', 'pacientes', 'anotacoes', 'receber', 'financeiro', 'config', 'acessos', 'conta'],
  ],
  'administrador' => [
    'rotulo' => 'Administrador(a)', 'ordem' => 1,
    'descricao' => 'Acesso a tudo, inclusive à equipe, ao histórico de atividades e às anotações que ela mesma escreve. Não lê as anotações de outros profissionais, a não ser as compartilhadas. Só não exporta nem exclui a conta. Indicado para uma sócia.',
    'caps' => ['agenda', 'pacientes', 'anotacoes', 'receber', 'financeiro', 'config', 'acessos'],
  ],
  'profissional' => [
    'rotulo' => 'Profissional', 'ordem' => 2,
    'descricao' => 'Agenda, pacientes, as próprias anotações das sessões e cobranças. Não vê contas a pagar, extrato nem configurações.',
    'caps' => ['agenda', 'pacientes', 'anotacoes', 'receber'],
  ],
  'secretaria' => [
    'rotulo' => 'Secretária', 'ordem' => 3,
    'descricao' => 'Agenda, cadastro de pacientes, cobranças e recibos. Não vê as anotações das sessões, contas a pagar nem configurações.',
    'caps' => ['agenda', 'pacientes', 'receber'],
  ],
  'financeiro' => [
    'rotulo' => 'Financeiro', 'ordem' => 4,
    'descricao' => 'Contas a pagar e a receber, caixa, extrato, recibos e relatórios. Só consulta a agenda e os pacientes e não vê as anotações.',
    'caps' => ['receber', 'financeiro', 'ler_agenda', 'ler_pacientes'],
  ],
];

/** O papel "assistente" (anterior a esta versão) vale como secretária. */
function psi_papel_normalizar(string $papel): string {
  return $papel === 'assistente' ? 'secretaria' : $papel;
}
function psi_papel_rotulo(string $papel): string {
  return PSI_PAPEIS[psi_papel_normalizar($papel)]['rotulo'] ?? 'Sem papel';
}
function psi_caps_do_papel(string $papel): array {
  return PSI_PAPEIS[psi_papel_normalizar($papel)]['caps'] ?? [];
}
/** A pessoa logada tem ALGUMA das capacidades? */
function psi_pode(string ...$caps): bool {
  $u = PsiSessao::$usuario;
  if (!$u) return false;
  $minhas = psi_caps_do_papel((string)$u['papel']);
  foreach ($caps as $c) if (in_array($c, $minhas, true)) return true;
  return false;
}
/** O papel informado tem alguma destas capacidades? (para listas, sem depender de quem está logado) */
function psi_pode_papel(string $papel, string ...$caps): bool {
  $tem = psi_caps_do_papel($papel);
  foreach ($caps as $c) if (in_array($c, $tem, true)) return true;
  return false;
}
function psi_exigir_pode(string ...$caps): void {
  if (!psi_pode(...$caps)) psi_erro('Você não tem permissão para fazer isso. Fale com quem administra a conta.', 403, ['permissao' => true]);
}
function psi_sou_dono(): bool { return (PsiSessao::$usuario['papel'] ?? '') === 'dono'; }

/** Papéis que a pessoa logada pode dar a outra: o dono dá qualquer um (menos "dono"); o administrador não cria outro administrador. */
function psi_papeis_atribuiveis(): array {
  $res = [];
  foreach (PSI_PAPEIS as $chave => $p) {
    if ($chave === 'dono') continue;
    if ($chave === 'administrador' && !psi_sou_dono()) continue;
    $res[] = ['chave' => $chave, 'rotulo' => $p['rotulo'], 'descricao' => $p['descricao'], 'veAnotacoes' => in_array('anotacoes', $p['caps'], true)];
  }
  return $res;
}

/**
 * Capacidade(s) que a rota exige (basta UMA delas). null = qualquer pessoa logada.
 * Rota que não está na lista cai em ['conta'] (só o dono): o padrão é fechado.
 */
function psi_caps_da_rota(string $metodo, string $caminho, array $params): ?array {
  $seg = explode('/', trim($caminho, '/')); $r = $seg[0]; $leitura = $metodo === 'GET'; $sub = $seg[2] ?? '';
  switch ($r) {
    case 'auth': case 'estado': case 'restrito': case 'admin': case 'inicio': case 'chamados':
      return null;
    case 'agenda':
      if ($sub === 'anotacao') return ['anotacoes'];
      return $leitura ? ['agenda', 'ler_agenda'] : ['agenda'];
    case 'anotacoes':
      return ['anotacoes'];
    case 'pacientes':
      if ($sub === 'anotacoes') return ['anotacoes'];
      if ($sub === 'anonimizar') return ['acessos'];   // eliminação de dados pessoais: só dono e administrador
      if ($sub === 'cobrancas') return ['receber'];
      return $leitura ? ['pacientes', 'ler_pacientes'] : ['pacientes'];
    case 'confirmacoes':
      return $leitura ? ['agenda', 'ler_agenda'] : ['agenda'];
    case 'pacotes': case 'recibos':
      return ['receber'];
    case 'receber': case 'baixas':
      return ['receber', 'financeiro'];
    case 'fechamento':
      return ['financeiro'];
    case 'pagar': case 'recorrentes': case 'caixa': case 'transferencias': case 'movimentacoes': case 'extratos': case 'extrato-itens': case 'fornecedores':
      return ['financeiro'];
    case 'relatorios':
      return ($seg[1] ?? '') === 'agenda' ? ['agenda', 'ler_agenda'] : ['financeiro'];
    case 'contas-fin':
      return $leitura ? ['receber', 'financeiro'] : ['financeiro'];
    case 'categorias':
      return $leitura ? null : ['financeiro', 'config'];
    case 'servicos': case 'profissionais':
      return $leitura ? null : ['config'];
    case 'conta': {
      $s1 = $seg[1] ?? '';
      if ($s1 === 'exportar' || $s1 === 'excluir' || $s1 === 'seguranca') return ['conta'];
      if ($s1 === 'config') return ['config'];
      return $leitura ? null : ['config'];
    }
    case 'importar':
      $tipo = (string)($params['tipo'] ?? '');
      return $tipo === 'pacientes' ? ['pacientes'] : ['financeiro'];
    case 'lancamentos': {
      // a receber × a pagar: quem só cuida de cobranças não mexe em despesas
      $tipo = 'receber';
      if ($leitura && !isset($params['id'])) $tipo = ($_GET['tipo'] ?? 'receber') === 'pagar' ? 'pagar' : 'receber';
      elseif (isset($params['id'])) {
        $s = psi_db()->prepare('SELECT tipo FROM psi_lancamentos WHERE id = ? AND conta_id = ?'); $s->execute([(int)$params['id'], psi_conta_id()]);
        $t = $s->fetchColumn(); $tipo = $t === 'pagar' ? 'pagar' : 'receber';
      } elseif ($metodo === 'POST') { $d = psi_corpo(); $tipo = ($d['tipo'] ?? 'receber') === 'pagar' ? 'pagar' : 'receber'; }
      return $tipo === 'pagar' ? ['financeiro'] : ['receber', 'financeiro'];
    }
    case 'usuarios': case 'atividades':
      return ['acessos'];
    default:
      return ['conta'];
  }
}

/* ------------------------------------------------------------------ limite de acessos */
/** Quantos acessos a conta pode ter: os incluídos no plano (2, contando o dono) + os extras liberados pela CM (cobrados à parte). */
function psi_acessos_info(?int $contaId = null): array {
  $contaId = $contaId ?? psi_conta_id();
  $c = psi_db()->prepare('SELECT acessos_extras FROM psi_contas WHERE id = ?'); $c->execute([$contaId]);
  $extras = (int)$c->fetchColumn();
  $incl = max(1, (int)psi_ajuste('acessos_incluidos', (string)PSI_ACESSOS_INCLUIDOS_PADRAO));
  $u = psi_db()->prepare('SELECT COUNT(*) FROM psi_usuarios WHERE conta_id = ? AND ativo = 1'); $u->execute([$contaId]);
  $usados = (int)$u->fetchColumn(); $limite = $incl + $extras;
  $preco = psi_ajuste('acesso_extra_centavos', null);
  return ['incluidos' => $incl, 'extras' => $extras, 'limite' => $limite, 'usados' => $usados, 'livres' => max(0, $limite - $usados),
    'precoExtraCentavos' => $preco === null || $preco === '' ? null : (int)$preco];
}
