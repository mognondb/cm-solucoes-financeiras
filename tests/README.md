# Testes do Áxis

Estes testes **não vão para a hospedagem** (o deploy ignora `tests/**`). Eles rodam sozinhos no GitHub a cada envio para o `master`
(workflow `Testar e publicar na Hostinger`): se algum falhar, o site **não é publicado**.

## O que roda

| Onde | O quê |
|------|-------|
| `tests/lint.sh` | Sintaxe de todos os arquivos PHP e JavaScript |
| `tests/api/*.mjs` | API do portal: permissões por perfil, convites, anotações, chamados, e-mail/SMTP, saúde e avisos de erro |
| `tests/ui/*.mjs` | Telas no Chromium (Playwright): fluxos principais, celular e acessibilidade (axe-core, WCAG A/AA) |
| `tests/verificar-no-ar.sh` | Confere o site publicado (usado depois do deploy e pelo monitor de 30 em 30 minutos) |

## Rodar na sua máquina

Precisa de PHP 8.x, Node 22, um MariaDB/MySQL e o cliente `mariadb` (ou `mysql`, com `AXIS_SQL_BIN=mysql`).

```bash
# 1) banco de teste (porta 3307, usuário/senha/banco "cm"; troque com AXIS_BD_*)
docker run -d --name axis-bd -p 3307:3306 -e MARIADB_ROOT_PASSWORD=root -e MARIADB_DATABASE=cm -e MARIADB_USER=cm -e MARIADB_PASSWORD=cm mariadb:10.11
mariadb --no-defaults --skip-ssl -h127.0.0.1 -P3307 -ucm -pcm cm < db/schema.sql

# 2) configuração de teste (o arquivo api/config.php nunca vai para o GitHub)
cat > api/config.php <<'PHP'
<?php
return ['db_host' => '127.0.0.1;port=3307', 'db_name' => 'cm', 'db_user' => 'cm', 'db_pass' => 'cm'];
PHP

# 3) servidor PHP de teste
php -S 127.0.0.1:8128 -t . tests/servidor/router.php &

# 4) testes
cd tests && npm ci && npx playwright install chromium
./lint.sh
node executar.mjs          # tudo; ou: node executar.mjs api | ui | acessos
```

Variáveis: `AXIS_PORTA` (8128), `AXIS_BD_HOST`, `AXIS_BD_PORTA` (3307), `AXIS_BD_USUARIO`, `AXIS_BD_SENHA`, `AXIS_BD_NOME` (todas "cm" por padrão), `AXIS_SQL_BIN` (mariadb).

## Regras ao mexer no sistema

- Funcionalidade nova → teste novo (API para regras e permissões, tela para o fluxo e a acessibilidade).
- Cada suíte cria as próprias contas pelo cadastro público, então o banco de teste não precisa de dados prévios.
- Nunca aponte os testes para o banco de produção: eles criam e apagam contas.
