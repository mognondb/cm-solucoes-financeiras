<?php
/**
 * Modelo de configuração do banco de dados MySQL da Hostinger.
 *
 * Copie este arquivo para "config.php" (mesma pasta) e preencha com os dados
 * reais do banco criado em hPanel → Bancos de Dados MySQL. Suba o config.php
 * direto pelo Gerenciador de Arquivos da Hostinger — ele NÃO deve ir pro
 * GitHub (já está listado no .gitignore).
 */
return [
  'db_host' => 'localhost',
  'db_name' => 'SEU_BANCO_AQUI',
  'db_user' => 'SEU_USUARIO_AQUI',
  'db_pass' => 'SUA_SENHA_AQUI',

  // E-mail dos avisos do site (novo contato, novo diagnóstico, relatório em PDF, redefinição de senha).
  // Recomendado: enviar por uma caixa de e-mail do domínio, por SMTP. Sem isto, o site usa o mail() do PHP,
  // que costuma não chegar (cai no spam ou é descartado). Hostinger: smtp.hostinger.com, porta 465 (ssl) ou 587 (tls).
  // 'smtp_host'   => 'smtp.hostinger.com',
  // 'smtp_port'   => 465,
  // 'smtp_secure' => 'ssl',                       // 'ssl' (465), 'tls' (587) ou 'none'
  // 'smtp_user'   => 'contato@seudominio.com.br',  // a caixa de e-mail completa
  // 'smtp_pass'   => 'SENHA_DA_CAIXA_DE_EMAIL',
  // 'smtp_from'   => 'contato@seudominio.com.br',  // remetente; normalmente é a própria caixa
  // 'aviso_para'  => 'quem.recebe@exemplo.com',    // opcional: quem recebe os avisos do site (padrão: o e-mail de avisos do site)
];
