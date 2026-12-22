<?php
/**
 * Esquema do banco da plataforma do consultório (tabelas psi_*), com migrações versionadas e idempotentes.
 * Cada versão só ADICIONA (tabelas/colunas); nunca remove nem renomeia, para poder rodar em produção sem risco.
 * A versão aplicada fica em psi_ajustes("schema_versao"). Duas requisições simultâneas não migram ao mesmo tempo (GET_LOCK).
 */
declare(strict_types=1);

const PSI_TABELAS_DA_CONTA = [ // tudo o que tem conta_id: usado ao excluir uma conta
  'psi_auditoria', 'psi_cobrancas', 'psi_transferencias', 'psi_recorrentes', 'psi_extrato_itens', 'psi_extratos', 'psi_recibo_baixas', 'psi_recibos', 'psi_baixas', 'psi_lancamentos', 'psi_agendamentos', 'psi_series', 'psi_pacotes', 'psi_notas', 'psi_chamado_msgs', 'psi_chamados', 'psi_pacientes', 'psi_servicos',
  'psi_contas_fin', 'psi_fornecedores', 'psi_categorias', 'psi_profissionais', 'psi_sessoes', 'psi_usuarios',
];

/** Adiciona uma coluna se ainda não existir (migrações idempotentes: rodar de novo não faz nada). */
function psi_add_indice(PDO $db, string $tabela, string $nome, string $colunas): void {
  $s = $db->prepare('SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?'); $s->execute([$tabela, $nome]);
  if ((int)$s->fetchColumn() === 0) $db->exec("ALTER TABLE $tabela ADD KEY $nome ($colunas)");
}
function psi_add_coluna(PDO $db, string $tabela, string $coluna, string $definicao): void {
  $s = $db->prepare('SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?'); $s->execute([$tabela, $coluna]);
  if ((int)$s->fetchColumn() === 0) $db->exec("ALTER TABLE $tabela ADD COLUMN $coluna $definicao");
}

function psi_migracoes(): array {
  $t = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
  return [
    1 => [
      "CREATE TABLE IF NOT EXISTS psi_ajustes (chave VARCHAR(60) PRIMARY KEY, valor TEXT NULL) $t",
      "CREATE TABLE IF NOT EXISTS psi_contas (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, nome VARCHAR(120) NOT NULL,
        documento VARCHAR(20) NULL, crp VARCHAR(30) NULL, telefone VARCHAR(30) NULL, cidade VARCHAR(80) NULL, uf CHAR(2) NULL, endereco VARCHAR(160) NULL,
        plano ENUM('teste','ativo','expirado','suspenso') NOT NULL DEFAULT 'teste', trial_ate DATE NULL,
        fuso VARCHAR(40) NOT NULL DEFAULT 'America/Sao_Paulo', config_json TEXT NULL,
        criado_em DATETIME NOT NULL, atualizado_em DATETIME NOT NULL
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_usuarios (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, nome VARCHAR(120) NOT NULL,
        email VARCHAR(160) NOT NULL, senha_hash VARCHAR(255) NOT NULL, papel ENUM('dono','assistente') NOT NULL DEFAULT 'dono',
        email_verificado_em DATETIME NULL, termos_aceitos_em DATETIME NULL, termos_versao VARCHAR(20) NULL,
        ultimo_acesso DATETIME NULL, ativo TINYINT(1) NOT NULL DEFAULT 1, criado_em DATETIME NOT NULL,
        UNIQUE KEY uq_email (email), KEY k_conta (conta_id)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_sessoes (
        token_hash CHAR(64) PRIMARY KEY, usuario_id BIGINT UNSIGNED NOT NULL, conta_id BIGINT UNSIGNED NOT NULL, csrf CHAR(32) NOT NULL,
        criado_em DATETIME NOT NULL, expira_em DATETIME NOT NULL, ultimo_uso DATETIME NOT NULL, KEY k_usuario (usuario_id), KEY k_exp (expira_em)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_tentativas (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, chave CHAR(64) NOT NULL, tipo VARCHAR(20) NOT NULL, criado_em DATETIME NOT NULL, KEY k_chave (chave, tipo, criado_em)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_tokens (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, usuario_id BIGINT UNSIGNED NOT NULL, tipo ENUM('redefinir','verificar') NOT NULL,
        token_hash CHAR(64) NOT NULL, expira_em DATETIME NOT NULL, usado_em DATETIME NULL, criado_em DATETIME NOT NULL, KEY k_hash (token_hash)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_profissionais (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, nome VARCHAR(120) NOT NULL, crp VARCHAR(30) NULL,
        cor CHAR(7) NOT NULL DEFAULT '#3f7f80', ativo TINYINT(1) NOT NULL DEFAULT 1, criado_em DATETIME NOT NULL, KEY k_conta (conta_id)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_categorias (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, tipo ENUM('receita','despesa') NOT NULL,
        nome VARCHAR(80) NOT NULL, grupo ENUM('fixa','variavel','receita') NOT NULL DEFAULT 'variavel', dedutivel TINYINT(1) NOT NULL DEFAULT 0,
        descricao VARCHAR(200) NULL, ativo TINYINT(1) NOT NULL DEFAULT 1, ordem SMALLINT NOT NULL DEFAULT 0,
        UNIQUE KEY uq_cat (conta_id, tipo, nome)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_contas_fin (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, tipo ENUM('banco','carteira','cartao','plataforma') NOT NULL DEFAULT 'banco',
        nome VARCHAR(80) NOT NULL, banco VARCHAR(60) NULL, saldo_inicial INT NOT NULL DEFAULT 0, data_saldo DATE NOT NULL,
        limite INT NULL, dia_fechamento TINYINT NULL, dia_vencimento TINYINT NULL, conta_pagamento_id BIGINT UNSIGNED NULL,
        ativo TINYINT(1) NOT NULL DEFAULT 1, ordem SMALLINT NOT NULL DEFAULT 0, criado_em DATETIME NOT NULL, KEY k_conta (conta_id)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_servicos (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, nome VARCHAR(80) NOT NULL,
        duracao_min SMALLINT NOT NULL DEFAULT 50, valor INT NOT NULL DEFAULT 0, categoria_id BIGINT UNSIGNED NULL,
        ativo TINYINT(1) NOT NULL DEFAULT 1, ordem SMALLINT NOT NULL DEFAULT 0, KEY k_conta (conta_id)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_pacientes (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, profissional_id BIGINT UNSIGNED NULL,
        nome VARCHAR(120) NOT NULL, apelido VARCHAR(60) NULL, cpf VARCHAR(14) NULL, nascimento DATE NULL,
        telefone VARCHAR(30) NULL, email VARCHAR(160) NULL, resp_nome VARCHAR(120) NULL, resp_cpf VARCHAR(14) NULL, resp_telefone VARCHAR(30) NULL,
        tipo ENUM('individual','casal','familia','infantil','grupo') NOT NULL DEFAULT 'individual', servico_id BIGINT UNSIGNED NULL,
        modalidade_cobranca ENUM('sessao','mensal','convenio') NOT NULL DEFAULT 'sessao',
        valor_sessao INT NOT NULL DEFAULT 0, valor_mensal INT NOT NULL DEFAULT 0, dia_vencimento TINYINT NULL, prazo_dias SMALLINT NOT NULL DEFAULT 0,
        forma_pagamento VARCHAR(30) NULL, convenio_nome VARCHAR(80) NULL, convenio_prazo_dias SMALLINT NULL,
        status ENUM('ativo','pausado','alta','arquivado') NOT NULL DEFAULT 'ativo', obs VARCHAR(500) NULL, desde DATE NULL,
        criado_em DATETIME NOT NULL, atualizado_em DATETIME NOT NULL, KEY k_status (conta_id, status), KEY k_nome (conta_id, nome)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_series (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, profissional_id BIGINT UNSIGNED NULL, paciente_id BIGINT UNSIGNED NULL,
        servico_id BIGINT UNSIGNED NULL, tipo ENUM('sessao','bloqueio') NOT NULL DEFAULT 'sessao', titulo VARCHAR(120) NULL,
        frequencia ENUM('semanal','quinzenal') NOT NULL DEFAULT 'semanal', dia_semana TINYINT NOT NULL, hora TIME NOT NULL, duracao_min SMALLINT NOT NULL,
        modalidade ENUM('presencial','online') NOT NULL DEFAULT 'presencial', valor INT NOT NULL DEFAULT 0, cobrar TINYINT(1) NOT NULL DEFAULT 1,
        inicio DATE NOT NULL, fim DATE NULL, gerado_ate DATE NULL, ativa TINYINT(1) NOT NULL DEFAULT 1, criado_em DATETIME NOT NULL, KEY k_conta (conta_id, ativa)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_agendamentos (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, profissional_id BIGINT UNSIGNED NULL, paciente_id BIGINT UNSIGNED NULL,
        servico_id BIGINT UNSIGNED NULL, tipo ENUM('sessao','bloqueio') NOT NULL DEFAULT 'sessao', titulo VARCHAR(120) NULL,
        inicio DATETIME NOT NULL, fim DATETIME NOT NULL,
        status ENUM('agendada','confirmada','realizada','falta','falta_justificada','cancelada') NOT NULL DEFAULT 'agendada',
        modalidade ENUM('presencial','online') NOT NULL DEFAULT 'presencial', valor INT NOT NULL DEFAULT 0, cobrar TINYINT(1) NOT NULL DEFAULT 1,
        serie_id BIGINT UNSIGNED NULL, obs VARCHAR(255) NULL, criado_em DATETIME NOT NULL, atualizado_em DATETIME NOT NULL,
        KEY k_periodo (conta_id, inicio), KEY k_paciente (conta_id, paciente_id), KEY k_serie (serie_id)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_lancamentos (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, tipo ENUM('receber','pagar') NOT NULL,
        descricao VARCHAR(160) NOT NULL, categoria_id BIGINT UNSIGNED NULL, paciente_id BIGINT UNSIGNED NULL, contraparte VARCHAR(120) NULL,
        valor INT NOT NULL, vencimento DATE NOT NULL, competencia DATE NOT NULL,
        situacao ENUM('aberto','quitado','cancelado') NOT NULL DEFAULT 'aberto', cancelado_motivo VARCHAR(160) NULL,
        forma VARCHAR(30) NULL, conta_fin_id BIGINT UNSIGNED NULL,
        origem ENUM('manual','sessao','mensalidade','convenio','recorrente','importacao') NOT NULL DEFAULT 'manual',
        agendamento_id BIGINT UNSIGNED NULL, grupo_id BIGINT UNSIGNED NULL, parcela TINYINT NULL, parcelas TINYINT NULL, recorrente_id BIGINT UNSIGNED NULL,
        chave_unica VARCHAR(80) NULL, obs VARCHAR(300) NULL, criado_em DATETIME NOT NULL, atualizado_em DATETIME NOT NULL,
        UNIQUE KEY uq_chave (conta_id, chave_unica), KEY k_lista (conta_id, tipo, situacao, vencimento), KEY k_paciente (conta_id, paciente_id), KEY k_comp (conta_id, competencia), KEY k_agenda (agendamento_id)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_baixas (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, lancamento_id BIGINT UNSIGNED NOT NULL, data DATE NOT NULL,
        valor INT NOT NULL, conta_fin_id BIGINT UNSIGNED NULL, forma VARCHAR(30) NULL, obs VARCHAR(200) NULL, criado_em DATETIME NOT NULL,
        KEY k_lanc (lancamento_id), KEY k_data (conta_id, data)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_cobrancas (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, paciente_id BIGINT UNSIGNED NOT NULL, lancamento_id BIGINT UNSIGNED NULL,
        canal ENUM('whatsapp','email','telefone','pessoalmente','outro') NOT NULL DEFAULT 'whatsapp', obs VARCHAR(300) NULL, promessa_em DATE NULL,
        usuario_id BIGINT UNSIGNED NULL, criado_em DATETIME NOT NULL, KEY k_paciente (conta_id, paciente_id), KEY k_lanc (lancamento_id)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_auditoria (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, usuario_id BIGINT UNSIGNED NULL, acao VARCHAR(40) NOT NULL,
        entidade VARCHAR(40) NOT NULL, entidade_id VARCHAR(40) NULL, detalhe_json TEXT NULL, criado_em DATETIME NOT NULL, KEY k_conta (conta_id, criado_em)
      ) $t",
    ],
    /* v2 (agenda): impede duas ocorrências da mesma série no mesmo horário (geração concorrente das sessões fixas). */
    2 => [
      function (PDO $db): void {
        $s = $db->query("SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'psi_agendamentos' AND INDEX_NAME = 'uq_serie_inicio'");
        if ((int)$s->fetchColumn() === 0) $db->exec('ALTER TABLE psi_agendamentos ADD UNIQUE KEY uq_serie_inicio (serie_id, inicio)');
      },
    ],
    /* v3 (financeiro): transferências entre contas (inclui pagamento de fatura do cartão) e despesas fixas que geram contas a pagar todo mês. */
    3 => [
      "CREATE TABLE IF NOT EXISTS psi_transferencias (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, origem_id BIGINT UNSIGNED NOT NULL, destino_id BIGINT UNSIGNED NOT NULL,
        valor INT NOT NULL, data DATE NOT NULL, obs VARCHAR(200) NULL, criado_em DATETIME NOT NULL, KEY k_conta (conta_id, data), KEY k_origem (origem_id), KEY k_destino (destino_id)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_recorrentes (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, descricao VARCHAR(150) NOT NULL, valor INT NOT NULL, categoria_id BIGINT UNSIGNED NULL,
        contraparte VARCHAR(120) NULL, frequencia ENUM('mensal','anual') NOT NULL DEFAULT 'mensal', dia TINYINT NOT NULL, mes TINYINT NULL, inicio DATE NOT NULL, fim DATE NULL,
        ativa TINYINT(1) NOT NULL DEFAULT 1, obs VARCHAR(200) NULL, criado_em DATETIME NOT NULL, KEY k_conta (conta_id, ativa)
      ) $t",
    ],
    /* v4 (extrato): lotes importados e as linhas do extrato, cada uma pendente, conciliada com um pagamento ou ignorada. O índice único impede importar a mesma linha duas vezes. */
    4 => [
      "CREATE TABLE IF NOT EXISTS psi_extratos (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, conta_fin_id BIGINT UNSIGNED NOT NULL, arquivo VARCHAR(120) NULL,
        periodo_ini DATE NULL, periodo_fim DATE NULL, qtd INT NOT NULL DEFAULT 0, novos INT NOT NULL DEFAULT 0, criado_em DATETIME NOT NULL, KEY k_conta (conta_id, conta_fin_id)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_extrato_itens (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, extrato_id BIGINT UNSIGNED NOT NULL, conta_fin_id BIGINT UNSIGNED NOT NULL,
        data DATE NOT NULL, valor INT NOT NULL, descricao VARCHAR(200) NOT NULL, hash CHAR(40) NOT NULL, situacao ENUM('pendente','conciliado','ignorado') NOT NULL DEFAULT 'pendente',
        baixa_id BIGINT UNSIGNED NULL, lancamento_id BIGINT UNSIGNED NULL, transferencia_id BIGINT UNSIGNED NULL, criado_em DATETIME NOT NULL,
        UNIQUE KEY uq_item (conta_id, conta_fin_id, hash), KEY k_sit (conta_id, conta_fin_id, situacao, data), KEY k_extrato (extrato_id)
      ) $t",
    ],
    /* v5 (documentos): recibos numerados por consultório (com os dados do emitente "congelados" no momento da emissão) e o vínculo de cada pagamento com no máximo um recibo ativo. */
    5 => [
      "CREATE TABLE IF NOT EXISTS psi_recibos (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, numero INT NOT NULL, paciente_id BIGINT UNSIGNED NULL, pagador_nome VARCHAR(120) NOT NULL, pagador_cpf VARCHAR(14) NULL,
        valor INT NOT NULL, data DATE NOT NULL, referencia VARCHAR(250) NOT NULL, forma VARCHAR(30) NULL, emitente_nome VARCHAR(120) NOT NULL, emitente_crp VARCHAR(30) NULL, emitente_doc VARCHAR(14) NULL,
        consultorio VARCHAR(120) NULL, local VARCHAR(120) NULL, cancelado TINYINT(1) NOT NULL DEFAULT 0, cancelado_motivo VARCHAR(160) NULL, criado_em DATETIME NOT NULL,
        UNIQUE KEY uq_num (conta_id, numero), KEY k_pac (conta_id, paciente_id), KEY k_data (conta_id, data)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_recibo_baixas (
        recibo_id BIGINT UNSIGNED NOT NULL, baixa_id BIGINT UNSIGNED NOT NULL, conta_id BIGINT UNSIGNED NOT NULL, PRIMARY KEY (recibo_id, baixa_id), UNIQUE KEY uq_baixa (baixa_id), KEY k_conta (conta_id)
      ) $t",
    ],
    /* v6 (cadastros): fornecedores. A ligação com as despesas é pelo nome (contraparte) do lançamento, então o que já foi lançado passa a aparecer no fornecedor sem migrar dados. */
    6 => [
      "CREATE TABLE IF NOT EXISTS psi_fornecedores (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, nome VARCHAR(120) NOT NULL, documento VARCHAR(14) NULL,
        email VARCHAR(160) NULL, telefone VARCHAR(30) NULL, categoria_id BIGINT UNSIGNED NULL, obs VARCHAR(300) NULL, ativo TINYINT(1) NOT NULL DEFAULT 1,
        criado_em DATETIME NOT NULL, atualizado_em DATETIME NOT NULL, UNIQUE KEY uq_forn (conta_id, nome), KEY k_doc (conta_id, documento)
      ) $t",
    ],
    /* v7 (preço social): valor social por tipo de atendimento e a MARCA no paciente, na sessão, na série e na cobrança, com o valor de tabela (valor_cheio) para medir o desconto concedido.
       Só a marca e os valores: nada sobre o motivo (a situação socioeconômica da pessoa é informação delicada e não é guardada). */
    7 => [
      fn(PDO $db) => psi_add_coluna($db, 'psi_servicos', 'valor_social', 'INT NULL'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_pacientes', 'social', 'TINYINT(1) NOT NULL DEFAULT 0'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_series', 'social', 'TINYINT(1) NOT NULL DEFAULT 0'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_series', 'valor_cheio', 'INT NOT NULL DEFAULT 0'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_agendamentos', 'social', 'TINYINT(1) NOT NULL DEFAULT 0'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_agendamentos', 'valor_cheio', 'INT NOT NULL DEFAULT 0'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_lancamentos', 'social', 'TINYINT(1) NOT NULL DEFAULT 0'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_lancamentos', 'valor_cheio', 'INT NOT NULL DEFAULT 0'),
    ],
    /* v8 (pacotes de sessões pré-pagas): o paciente paga N sessões de uma vez. O pagamento é um lançamento normal (a receber, com baixa) ligado ao pacote (psi_lancamentos.pacote_id);
       as sessões do pacote (psi_agendamentos.pacote_id, e a série que as repete) NÃO geram cobrança nova: usadas = realizadas (+ faltas, se a falta é cobrada), reservadas = agendadas/confirmadas. */
    8 => [
      "CREATE TABLE IF NOT EXISTS psi_pacotes (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, paciente_id BIGINT UNSIGNED NOT NULL, servico_id BIGINT UNSIGNED NULL,
        nome VARCHAR(120) NOT NULL, qtd_sessoes SMALLINT UNSIGNED NOT NULL, valor_total INT NOT NULL, validade DATE NULL, encerrado TINYINT(1) NOT NULL DEFAULT 0, encerrado_em DATETIME NULL,
        obs VARCHAR(300) NULL, criado_em DATETIME NOT NULL, atualizado_em DATETIME NOT NULL, KEY k_pac (conta_id, paciente_id), KEY k_enc (conta_id, encerrado)
      ) $t",
      fn(PDO $db) => psi_add_coluna($db, 'psi_agendamentos', 'pacote_id', 'BIGINT UNSIGNED NULL'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_series', 'pacote_id', 'BIGINT UNSIGNED NULL'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_lancamentos', 'pacote_id', 'BIGINT UNSIGNED NULL'),
      fn(PDO $db) => psi_add_indice($db, 'psi_agendamentos', 'k_pacote', 'conta_id, pacote_id'),
      fn(PDO $db) => psi_add_indice($db, 'psi_lancamentos', 'k_pacote', 'conta_id, pacote_id'),
    ],
    /* v9 (anotações das sessões): observações do profissional sobre cada sessão, guardadas na ficha do paciente. O texto fica CRIPTOGRAFADO (anotacoes.php).
       Uma anotação por sessão (índice único; várias linhas com agendamento_id nulo são permitidas = anotações avulsas na ficha). "quando" guarda a data e hora da sessão
       (ou a data da anotação avulsa), para a anotação continuar na ficha mesmo que a sessão seja apagada da agenda. */
    9 => [
      "CREATE TABLE IF NOT EXISTS psi_notas (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, paciente_id BIGINT UNSIGNED NOT NULL, agendamento_id BIGINT UNSIGNED NULL,
        quando DATETIME NOT NULL, texto MEDIUMTEXT NOT NULL, usuario_id BIGINT UNSIGNED NULL, criado_em DATETIME NOT NULL, atualizado_em DATETIME NOT NULL,
        UNIQUE KEY uq_sessao (conta_id, agendamento_id), KEY k_paciente (conta_id, paciente_id, quando)
      ) $t",
    ],
    /* v10 (chamados): o profissional relata um problema de funcionamento, de estrutura ou a falta de uma ferramenta; a equipe da CM responde pelo painel administrativo.
       A descrição é a primeira mensagem; as respostas (do profissional e da CM) ficam em psi_chamado_msgs. "ultima_de" diz de quem foi a última palavra (o que a CM ainda precisa responder) e
       "cliente_ciente" = 0 quando há resposta da CM que o profissional ainda não abriu (selo no menu). */
    10 => [
      "CREATE TABLE IF NOT EXISTS psi_chamados (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, usuario_id BIGINT UNSIGNED NULL,
        tipo ENUM('funcionamento','estrutura','ferramenta','outro') NOT NULL DEFAULT 'funcionamento', titulo VARCHAR(140) NOT NULL, descricao TEXT NOT NULL,
        prioridade ENUM('baixa','normal','alta') NOT NULL DEFAULT 'normal', status ENUM('aberto','em_analise','em_andamento','resolvido','fechado') NOT NULL DEFAULT 'aberto',
        tela VARCHAR(60) NULL, navegador VARCHAR(200) NULL, ultima_de ENUM('cliente','cm') NOT NULL DEFAULT 'cliente', cliente_ciente TINYINT(1) NOT NULL DEFAULT 1,
        resolvido_em DATETIME NULL, criado_em DATETIME NOT NULL, atualizado_em DATETIME NOT NULL,
        KEY k_conta (conta_id, status, atualizado_em), KEY k_status (status, ultima_de, atualizado_em)
      ) $t",
      "CREATE TABLE IF NOT EXISTS psi_chamado_msgs (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, chamado_id BIGINT UNSIGNED NOT NULL, conta_id BIGINT UNSIGNED NOT NULL, autor ENUM('cliente','cm') NOT NULL,
        autor_nome VARCHAR(120) NULL, texto TEXT NOT NULL, criado_em DATETIME NOT NULL, KEY k_chamado (chamado_id, id), KEY k_conta (conta_id)
      ) $t",
    ],
    /* v11 (equipe): várias pessoas por conta, cada uma com login e papel (papeis.php). "papel" vira texto (dono, administrador, profissional, secretaria, financeiro;
       "assistente" continua valendo como secretária). A conta ganha "acessos_extras" (acessos liberados além dos incluídos no plano, cobrados à parte pela CM).
       O usuário convidado guarda quem o convidou e quando; "termos_aceitos_em" vazio = convite ainda não aceito. O convite usa o token do tipo "convite". */
    11 => [
      "ALTER TABLE psi_usuarios MODIFY papel VARCHAR(20) NOT NULL DEFAULT 'dono'",
      "ALTER TABLE psi_tokens MODIFY tipo VARCHAR(20) NOT NULL",
      fn(PDO $db) => psi_add_coluna($db, 'psi_contas', 'acessos_extras', 'SMALLINT UNSIGNED NOT NULL DEFAULT 0'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_usuarios', 'convidado_por', 'BIGINT UNSIGNED NULL'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_usuarios', 'convite_em', 'DATETIME NULL'),
    ],
    /* v12 (sigilo das anotações): cada anotação tem AUTOR (quem a escreveu) e pode ser COMPARTILHADA com a equipe clínica. Quem não é o autor só lê se ela foi compartilhada
       ou se for o profissional responsável (a pessoa ligada ao profissional da sessão ou do paciente: psi_profissionais.usuario_id). Anotações antigas ficam do último a editá-las. */
    12 => [
      fn(PDO $db) => psi_add_coluna($db, 'psi_notas', 'autor_id', 'BIGINT UNSIGNED NULL'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_notas', 'compartilhada', 'TINYINT(1) NOT NULL DEFAULT 0'),
      "UPDATE psi_notas SET autor_id = usuario_id WHERE autor_id IS NULL AND usuario_id IS NOT NULL",
      fn(PDO $db) => psi_add_coluna($db, 'psi_profissionais', 'usuario_id', 'BIGINT UNSIGNED NULL'),
      // a primeira profissional de cada conta (criada no cadastro) é a própria dona
      "UPDATE psi_profissionais p JOIN (SELECT conta_id, MIN(id) AS pid FROM psi_profissionais GROUP BY conta_id) m ON m.pid = p.id
         JOIN psi_usuarios u ON u.conta_id = p.conta_id AND u.papel = 'dono' SET p.usuario_id = u.id WHERE p.usuario_id IS NULL",
    ],
    /* v13 (confirmações): quando o aviso de confirmação da sessão foi mandado (fila "Confirmações" do dia seguinte). Remarcar a sessão zera o aviso. */
    13 => [
      fn(PDO $db) => psi_add_coluna($db, 'psi_agendamentos', 'confirmacao_enviada_em', 'DATETIME NULL'),
    ],
    /* v14 (segurança do acesso): dispositivos conectados (a sessão guarda o navegador e o IP mascarado) e verificação em duas etapas (TOTP) opcional.
       O segredo do TOTP fica CIFRADO (cripto.php); os códigos de recuperação ficam só como hash. A conta pode exigir a verificação de quem lê anotações. */
    14 => [
      fn(PDO $db) => psi_add_coluna($db, 'psi_sessoes', 'agente', 'VARCHAR(120) NULL'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_sessoes', 'ip', 'VARCHAR(45) NULL'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_usuarios', 'totp_segredo', 'VARCHAR(255) NULL'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_usuarios', 'totp_pendente', 'VARCHAR(255) NULL'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_usuarios', 'totp_ativo_em', 'DATETIME NULL'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_usuarios', 'totp_ultimo_passo', 'BIGINT UNSIGNED NOT NULL DEFAULT 0'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_usuarios', 'totp_recuperacao', 'TEXT NULL'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_contas', 'exigir_2fa', 'TINYINT(1) NOT NULL DEFAULT 0'),
    ],
    /* v15 (CPF protegido): o CPF dos pacientes, dos responsáveis e dos pagadores de recibo passa a ser guardado CIFRADO (cripto.php). As colunas ganham espaço para o texto cifrado e os
       pacientes ganham um índice cego (cpf_idx, resp_cpf_idx) para achar "este CPF exato" sem abrir tudo. Os CPFs já cadastrados são cifrados aqui, em lotes; o que falhar continua
       legível (texto antigo é aceito) e é cifrado na próxima gravação. */
    15 => [
      "ALTER TABLE psi_pacientes MODIFY cpf VARCHAR(120) NULL, MODIFY resp_cpf VARCHAR(120) NULL",
      "ALTER TABLE psi_recibos MODIFY pagador_cpf VARCHAR(120) NULL",
      fn(PDO $db) => psi_add_coluna($db, 'psi_pacientes', 'cpf_idx', 'VARCHAR(48) NULL'),
      fn(PDO $db) => psi_add_coluna($db, 'psi_pacientes', 'resp_cpf_idx', 'VARCHAR(48) NULL'),
      function (PDO $db): void {
        $s = $db->query("SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'psi_pacientes' AND INDEX_NAME = 'k_cpf_idx'");
        if ((int)$s->fetchColumn() === 0) $db->exec('ALTER TABLE psi_pacientes ADD KEY k_cpf_idx (conta_id, cpf_idx), ADD KEY k_resp_cpf_idx (conta_id, resp_cpf_idx)');
      },
      function (PDO $db): void { psi_cifrar_cpfs_existentes($db); },
    ],
    /* v16 (anonimização, LGPD art. 18): paciente anonimizado perde os dados pessoais e as anotações; a agenda e o financeiro ficam (valores e datas), sem o nome. */
    16 => [
      fn(PDO $db) => psi_add_coluna($db, 'psi_pacientes', 'anonimizado_em', 'DATETIME NULL'),
    ],
  ];
}

/** Aplica as migrações pendentes. Barato quando já está tudo em dia (uma consulta). */
function psi_migrar(PDO $db): void {
  static $feito = false;
  if ($feito) return;
  $versaoAtual = 0;
  try {
    $v = $db->query("SELECT valor FROM psi_ajustes WHERE chave = 'schema_versao'")->fetchColumn();
    $versaoAtual = $v === false ? 0 : (int)$v;
  } catch (Throwable $e) { /* tabela ainda não existe: primeira execução */ }
  $migs = psi_migracoes();
  $ultima = max(array_keys($migs));
  if ($versaoAtual >= $ultima) { $feito = true; return; }

  $trava = (int)$db->query("SELECT GET_LOCK('psi_migracao', 20)")->fetchColumn();
  try {
    // depois de esperar a trava outra requisição pode ter migrado
    try { $v = $db->query("SELECT valor FROM psi_ajustes WHERE chave = 'schema_versao'")->fetchColumn(); $versaoAtual = $v === false ? 0 : (int)$v; } catch (Throwable $e) { $versaoAtual = 0; }
    foreach ($migs as $versao => $comandos) {
      if ($versao <= $versaoAtual) continue;
      foreach ($comandos as $sql) { if (is_callable($sql)) $sql($db); else $db->exec($sql); }
      $db->prepare("INSERT INTO psi_ajustes (chave, valor) VALUES ('schema_versao', ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)")->execute([(string)$versao]);
    }
  } finally {
    if ($trava === 1) { try { $db->query("SELECT RELEASE_LOCK('psi_migracao')"); } catch (Throwable $e) { /* ok */ } }
  }
  $feito = true;
}
