# Áxis (plataforma do consultório)

Plataforma integrada de gestão para pequenos consultórios de saúde (uma ou poucas pessoas, poucas contas bancárias e um cartão; começou pela psicologia):
**pacientes, agenda, contas a receber (com inadimplência), contas a pagar, fluxo de caixa, extrato bancário, recibos e relatórios.**
Pense em um "Conta Azul" feito para essa rotina, com a agenda no centro: o que acontece na agenda gera o que há para receber.

> **Nome:** o produto se chama **Áxis** desde dezembro de 2026 (antes, "Portal CLINCM"). A troca valeu para o que a pessoa vê (telas, termos,
> política de privacidade, e-mails, recibo em PDF, aba do painel). **Ficaram com o nome antigo, de propósito:** a chave do navegador `clincm_menu_recolhido`
> (`app/main.js`, trocar apagaria a preferência de cada usuário), a palavra `CLINCM` na lista de fornecedores de software da sugestão de categoria do extrato
> (`api/lib/sugestao.php`, serve para reconhecer lançamentos antigos) e o endereço `/consultorio/`. O arquivo de exportação LGPD agora é `axis-dados-AAAA-MM-DD.json`.

- Endereço: `/consultorio/` (aplicativo) e `/consultorio/api/` (API). O nome do produto é **Áxis** (antes "Portal CLINCM"), mas o endereço continua `/consultorio/` por enquanto
  (o cookie de sessão, a API e o deploy dependem dele); trocar o endereço só faz sentido quando a plataforma for aberta ao público, com redirecionamento.
- **Não é linkada em lugar nenhum do site público** (nem menu, rodapé, sitemap ou robots). Enquanto estiver em desenvolvimento só se entra
  pela aba **Áxis** do painel administrativo (`/admin/`), que libera o acesso. Quando estiver pronta, a mesma aba abre ao público.
- Administrativo e financeiro, mais um espaço de **anotações das sessões** (G7): observações de apoio do profissional na ficha do paciente, **criptografadas**. **Não é prontuário**
  (os termos e a tela dizem isso) e os campos do cadastro continuam administrativos.
- **Ajuda e chamados** (G8): o profissional relata problema de funcionamento, de estrutura ou falta de ferramenta e acompanha a resposta da CM dentro do portal.
- Este arquivo é bloqueado na web pelo `.htaccess` da pasta.

## Estado

| Fase | Conteúdo | Situação |
|---|---|---|
| F0 | Base: API, segurança, acesso restrito, cadastro/login/teste grátis, configurações, painel admin | feito |
| F1 | Pacientes e tipos de atendimento | feito |
| F1 | Agenda (dia/semana/mês, sessões fixas, conflitos, bloqueios, status, confirmação por WhatsApp) | feito |
| F1 | Contas a receber, pagamentos parciais e estorno, inadimplência, cobrança por WhatsApp, painel do dia | feito |
| F2 | Contas a pagar, contas bancárias, cartão e fatura, despesas fixas, fluxo de caixa | feito |
| F3 | Importar extrato (OFX/CSV/Excel) e conciliar | feito |
| F4 | Recibos em PDF, relatórios, apoio ao carnê-leão, exportar dados, excluir conta (LGPD) | feito |
| G1 | Portal (então "CLINCM"): novo nome, fornecedores, importação de pacientes, fornecedores e categorias por planilha | feito |
| G2 | Extrato: sugestão de categoria pela descrição (fornecedor, paciente, histórico, dicionário) e lançamento em lote | feito |
| G3 | Preço social: marca no paciente, na sessão e na cobrança, valor social por atendimento e desconto concedido nos relatórios | feito |
| G4 | Extrato: apagar importação errada, sugestões v2 (categoria, fornecedor, grupos), edição em massa, conciliação manual com busca e seletor de categoria/fornecedor com busca | feito |
| G5 | Pacotes de sessões pagos antecipadamente: vender, marcar todas as sessões ligadas ao pacote sem nova cobrança, saldo, validade e encerramento | feito |
| G6 | Movimentações bancárias: o que entrou e saiu das contas dia a dia (dias expansíveis), saldo, não conciliado por dia, uma conta ou todas | feito |
| G7 | Anotações das sessões: texto de apoio por sessão (agenda) ou avulso, reunido na ficha do paciente, criptografado | feito |
| G8 | Chamados: o profissional relata problema de funcionamento/estrutura ou falta de ferramenta; a CM responde pelo painel administrativo | feito |
| H1 | Acessibilidade e clareza das telas (axe-core com zero achados), fontes próprias, Início com números primeiro, menu com Ajuda e Configurações fixas, paciente com busca na nova sessão, gráfico do caixa com valores | feito |
| H2 | Relatório "Agenda e pacientes": faltas, horas, ticket médio, dias da semana, previsão do mês e perfil dos pacientes | feito |
| H3 | Declaração de comparecimento em PDF (sem dado clínico) e avisos do Receita Saúde (tela Recibos e janela de pagamento) | feito |

Rotas do aplicativo que ainda não têm tela aparecem como "Em construção" (lista `PRONTAS` em `app/main.js`: ao criar uma tela, acrescente-a ali).
O hash aceita parâmetros (`#/agenda?paciente=12`): a tela recebe `abrir(el, resto, consulta)`.

## Arquitetura

- **Sem framework e sem etapa de build.** Front-end em JavaScript puro (módulos ES), PHP 8.0+ e MySQL. Mesma hospedagem do site (Hostinger).
- A conexão com o banco e as configurações vêm do mesmo `api/db.php` / `api/config.php` do site (`cmDb()`, `cmConfig()`).
- **Multi-inquilino:** toda linha tem `conta_id`; toda consulta filtra por ele. Os ajudantes `psi_da_conta()` e `psi_categoria_id()`
  conferem que um id recebido pertence à conta antes de usá-lo.
- **Dinheiro em centavos inteiros.** Datas da agenda como data e hora locais sem fuso (o consultório é um só lugar).
- **Migrações versionadas e idempotentes** (`lib/esquema.php`, `psi_ajustes.schema_versao`, protegidas por `GET_LOCK`). Só se acrescenta:
  nunca se apaga nem se renomeia coluna em produção. Cada fase nova é uma versão nova.
- **Roteador próprio** (`lib/roteador.php`). Cada rota declara o nível de acesso: `livre`, `admin`, `publica`, `login`, `login_sempre`.

```
consultorio/
  index.html, termos.html, privacidade.html   páginas (noindex)
  .htaccess                                    noindex, sem cache nos estáticos, bloqueia *.md
  app/                                         aplicativo
    main.js      rotas por hash (#/inicio), casca (menu lateral / barra inferior no celular), faixas de aviso
    ui.js        html`` com escape automático, modais, formulários, datas, dinheiro, WhatsApp
    api.js       fetch com CSRF, erros e eventos de sessão
    estado.js    estado do app e cache (serviços, categorias, contas)
    app.css      sistema de design
    telas/       uma tela por rota (acesso, inicio, config, ...)
  api/
    index.php    ponto de entrada, migrações, rotas
    lib/         base, esquema, padroes, seguranca, roteador, email, rotas_auth, rotas_conta, rotas_admin (negado pela web)
```

### Interface

- `html` é uma *tagged template* que escapa tudo por padrão (proteção contra XSS); só `raw()` deixa passar HTML cru e só é usado com texto fixo.
- Listeners em elementos que sobrevivem à re-renderização usam `elemento.onclick = ...` (não `addEventListener`), para não acumular
  a cada recarga da lista (isso já causou janelas duplicadas).
- Telas são carregadas sob demanda (`import()`); uma tela listada em `PRONTAS` que falhar mostra o erro de verdade.

#### Acessibilidade e desempenho (dezembro de 2026)

A varredura com axe-core 4.10 (WCAG 2.2 AA e boas práticas) nas 17 telas, no computador e no celular, estava com achados de contraste, listas, títulos e regiões; hoje fecha com **zero**. O que sustenta isso:

- **Identidade visual (paleta Petróleo e ouro):** petróleo `--oliva-esc` #17474c (títulos, botão principal, barra lateral escura), apoio `--oliva` #3f7f80, ouro `--ouro` #c29a3d e `--ouro-claro` #d4ad55 (só detalhes e fundo escuro, sem texto), bronze `--ouro-txt` #8a641c (texto dourado, passa 4,5:1), creme `--papel` #f5f4ee e suave `--salvia` #e4efee. O verde da CM só aparece em valores positivos (`--ok`). Ao mudar a paleta, confira o contraste (mínimo 4,5:1 para texto).
- **Marca:** só o monograma AX (X colado ao A; a perna fina do X vem de uma curva por baixo das letras), sem a palavra “Áxis” ao lado: ou é a marca ou é o nome. Fica em `app/img/`: `marca.svg` (fundo claro), `marca-escura.svg`/`marca-escura.png` (sobre petróleo; o PNG é usado no cabeçalho dos e-mails), `icone.svg`/`icone-192.png`/`icone-512.png`, `apple-touch-icon.png`, `favicon.svg` e `favicon.ico` (sem a curva de baixo, para ficar legível pequeno). Os PNGs e o `.ico` são gerados dos SVGs.
- **Linhas clicáveis de lista:** a linha (`li`) não tem papel nem `tabindex`. O nome dentro dela é um `<button class="tit tit-btn">` (abre o detalhe) ou um `<a href>` (navega, como em Pacientes). O clique no resto da linha continua funcionando para quem usa o mouse. Não volte a pôr `role="button"` em `li`.
- **Janelas:** `abrirModal` usa `<dialog>` nativo (foco preso dentro, Esc fecha) e liga o título com `aria-labelledby`.
- **Títulos:** o título da página é `h1` e os dos cartões são `h2`. Faixas de aviso ficam numa região (`role="region"` rotulada) e há o link "Pular para o conteúdo".
- **Toque:** em telas de toque (`pointer: coarse`) botões e links têm pelo menos 44 px. Texto nunca abaixo de 12 px.
- **Fontes:** Fraunces e Inter são servidas de `app/fonts/` (`app/fontes.css`), sem chamar o Google. Licença OFL ao lado dos arquivos.
- **Carregamento:** `index.html` pré-carrega os módulos da entrada e as fontes. A pasta continua sendo revalidada a cada visita (`.htaccess`), de propósito, para cada publicação chegar na hora.
- **Aviso de e-mail:** pode ser dispensado na visita (`sessionStorage`, chave `ax_verif_off`).
- **Menu lateral:** seções rolam sozinhas; Ajuda e Configurações ficam sempre à vista, embaixo.
- O roteador dá a **cada navegação um `#conteudo` novo** (`rotear` em `app/main.js`). Uma tela que ainda esperava a API quando a pessoa foi para outra página termina escrevendo num elemento que já saiu da página,
  em vez de sobrescrever a tela atual; e a função de limpeza que ela devolver é executada na hora, não registrada. Telas novas devem escrever sempre no `el` que recebem (`$('…', el)`), não em consultas globais por id.
- O leitor de planilhas/extratos (`assets/js/diagnostico-importar.js`) é compartilhado com o CM Diagnóstico e o site manda o navegador guardar `assets/` por 7 dias. **Sempre que esse arquivo ganhar função nova, suba o `?v=` em `app/planilha.js`** (`LEITOR`) e em `diagnostico/index.php`; `carregarLeitor()` também refaz o pedido com parâmetro novo se achar uma cópia antiga (sem `lerMatriz`) em vez de falhar.

## Acesso restrito

Configuração `acesso` em `psi_ajustes`: `restrito` (padrão) ou `aberto`.

1. Em `restrito`, toda rota que não seja `livre` ou `admin` exige o cookie `psi_adm` (assinado com HMAC, validade de 8 h).
2. O cookie é emitido por `POST restrito/entrar`, que exige autenticação HTTP Basic de um **administrador** da tabela `usuarios` do site.
3. A aba **Áxis** do painel: "Abrir a plataforma" faz essa chamada com a credencial que o painel já guarda e abre `/consultorio/`.
   Também alterna `restrito`/`aberto` (com confirmação), define os dias de teste grátis e lista as contas, podendo mudar o plano de cada uma.
4. Visitante sem o cookie vê apenas "Plataforma em desenvolvimento".

**Para abrir ao público:** terminar as fases, ter os termos e a política revisados por advogado (hoje são rascunho, versão `2026-11`),
validar a entrega de e-mail (SPF/DKIM do domínio) e então usar "Abrir ao público…" na aba. Só então considerar link no site.

## Segurança e LGPD

- Sessão em cookie `psi_sess`: `HttpOnly`, `SameSite=Lax`, `Secure` em HTTPS, restrito a `/consultorio/`. O banco guarda só o `sha256` do token.
- **CSRF:** cabeçalho `X-CSRF-Token` em toda escrita, além de checagem de `Origin`.
- **Senhas** com `password_hash` (bcrypt); mensagens de erro de login genéricas e de tempo constante (inclusive para e-mail inexistente).
- **Limite de tentativas** (`psi_tentativas`): login por e-mail e por IP; cadastro e recuperação de senha por IP (a recuperação também por e-mail); reenvio da confirmação por usuário.
- O segredo que assina o cookie `psi_adm` é derivado da configuração do servidor (não está no repositório nem no banco).
- **Tokens de uso único** (confirmação de e-mail, redefinição de senha), guardados só como hash, com validade curta.
- **Isolamento entre contas** em todas as consultas; **trilha de auditoria** (`psi_auditoria`) das operações financeiras.
- Cabeçalhos de segurança e `noindex` nas páginas e na API.
- Teste grátis (`trial_dias`, padrão 30): contas `teste`, `ativo`, `expirado`, `suspenso`. Conta expirada ou suspensa fica **somente leitura**
  (escritas respondem 402), e o profissional continua vendo e exportando os dados.
- Papéis na LGPD: o profissional é o controlador dos dados dos pacientes; a CM é operadora. Para o cadastro do profissional a CM é controladora.
- **Seus dados** (Configurações → Minha conta): exportação completa em JSON (`GET conta/exportar`, sem senhas nem tokens) e exclusão definitiva da conta
  (`POST conta/excluir`, exige a senha e a palavra EXCLUIR; apaga todas as tabelas `psi_*` da conta, lista em `PSI_TABELAS_DA_CONTA`). Ambas funcionam também com o teste expirado.
- **Anotações das sessões (dado de saúde):** texto cifrado com AES-256-GCM antes de ir ao banco (`api/lib/anotacoes.php`), com a conta e o paciente como dado autenticado (não dá para copiar um texto cifrado para outro paciente). A chave **não está no banco**: vem de `consultorio_chave` no `api/config.php` do servidor (versão `v2`) ou, sem ela, é derivada dos dados do banco desse arquivo (versão `v1`). Anotações `v1` seguem legíveis depois que a chave `v2` for definida, desde que a senha do banco não mude. **Perder a chave = perder o texto das anotações**: guarde uma cópia da `consultorio_chave` fora do servidor. A auditoria registra quem criou, alterou ou apagou (nunca o conteúdo). A aba da CM no painel e `admin/*` não listam nem leem anotações. Sem OpenSSL/AES-GCM no servidor a gravação é recusada (nunca grava texto aberto).
- Pendente antes de abrir ao público: criptografia de campo para CPF, revisão jurídica dos textos (agora também sobre dado sensível de saúde e o papel de operadora da CM) e verificação de SPF/DKIM do e-mail.

## Modelo de dados (prefixo `psi_`)

| Tabela | Para quê |
|---|---|
| `psi_ajustes` | Chave/valor da plataforma: `schema_versao`, `acesso`, `trial_dias` |
| `psi_contas` | O consultório: nome, CPF/CNPJ, CRP, endereço, plano, fim do teste, configurações (`config_json`) |
| `psi_usuarios`, `psi_sessoes`, `psi_tokens`, `psi_tentativas` | Acesso, sessões, tokens de uso único e limite de tentativas |
| `psi_profissionais` | Quem atende (cor própria na agenda) |
| `psi_servicos` | Tipos de atendimento com duração e valor padrão |
| `psi_pacientes` | Cadastro administrativo: contato, responsável financeiro, como paga (`sessao`/`mensal`/`convenio`), valores, vencimento |
| `psi_series`, `psi_agendamentos` | Recorrência semanal/quinzenal e as ocorrências materializadas; estados: agendada, confirmada, realizada, falta, falta justificada, cancelada; bloqueios |
| `psi_lancamentos` | A receber e a pagar (valor, vencimento, competência, situação, origem, parcelas). `chave_unica` torna a geração automática idempotente |
| `psi_baixas` | Pagamentos e recebimentos, inclusive parciais; estorno |
| `psi_cobrancas` | Registro de cobranças feitas (WhatsApp, e-mail...) e promessas de pagamento |
| `psi_contas_fin` | Bancos, carteira, cartão de crédito e plataformas (quantidade livre) |
| `psi_categorias` | 13 de receita e 22 de despesa já sugeridas (fixa/variável; "pode entrar no livro-caixa"), editáveis |
| `psi_extratos`, `psi_extrato_itens` | Extratos importados e suas linhas (pendente, conciliada, lançada, transferência, ignorada) |
| `psi_fornecedores` | Quem o consultório paga (nome, CPF/CNPJ, contato, categoria padrão da despesa). A ligação com as despesas é pelo nome (`contraparte`) |
| `psi_recibos`, `psi_recibo_baixas` | Recibos numerados (com cópia dos dados do emitente e do pagador no momento da emissão) e os pagamentos que cada um cobre |
| `psi_notas` | Anotações das sessões: uma por sessão (`agendamento_id`, índice único) ou avulsa (`agendamento_id` nulo); `texto` **cifrado**; `quando` = dia e hora da sessão (ou data da anotação avulsa) |
| `psi_chamados`, `psi_chamado_msgs` | Chamados de suporte (tipo, resumo, descrição, prioridade, situação, tela de origem, navegador) e a conversa de cada um (mensagens do profissional e da "Equipe CM") |
| `psi_auditoria` | Quem fez o quê |

Migrações: v1 base · v2 agenda (índice único das séries) · v3 `psi_transferencias` e `psi_recorrentes`. · v4 `psi_extratos` e `psi_extrato_itens` · v5 `psi_recibos` e `psi_recibo_baixas` · v6 `psi_fornecedores` · v7 colunas do preço social · v8 pacotes de sessões · v9 `psi_notas` (anotações das sessões) · v10 `psi_chamados` e `psi_chamado_msgs` (chamados).

### Agenda (F1)

- Cada sessão é uma linha em `psi_agendamentos`; o "horário fixo" é uma linha em `psi_series` (semanal ou quinzenal). As ocorrências são **geradas de verdade**
  (180 dias ao criar, estendidas sob demanda quando a agenda é consultada, no máximo 800 dias à frente). Assim cada uma pode ser remarcada, faltar ou ser cancelada sozinha.
- O cursor `psi_series.gerado_ate` só anda para frente: sessão remarcada ou apagada **não volta** quando a série é estendida. O índice único `(serie_id, inicio)`
  (migração v2) e o `INSERT IGNORE` tornam a geração idempotente mesmo com consultas simultâneas.
- **Conflitos:** sobreposição na agenda da mesma profissional (sessões e bloqueios, menos canceladas) → 409 com a lista; `ignorarConflitos: true` (booleano) marca mesmo assim.
- **"Esta e as próximas":** remarcar desloca a série (dia da semana e horário) e as sessões futuras ainda não realizadas; cancelar/apagar encerra a série na data.
  Sessões realizadas ou com falta nunca são deslocadas nem apagadas (cancele em vez de apagar).
- Marcar realizada/falta só vale para hoje ou dias anteriores. Valor e "cobrar" nascem do paciente (mensalista: valor 0 e não cobra; convênio: valor do convênio).

### Cobranças (F1)

Um lançamento (`psi_lancamentos`) é uma conta a receber ou a pagar; `psi_baixas` guarda cada pagamento (parcial ou total). O saldo é sempre `valor − Σ baixas`, nunca um campo.

- **Por sessão:** a sessão marcada como *realizada* gera um lançamento (vencimento = data + prazo do paciente). `chave_unica = "sessao:ID"`: marcar de novo atualiza, não duplica.
  Voltar a sessão para "agendada/cancelada" cancela a cobrança (se ainda não houve pagamento); depois de pago, a cobrança é **mantida** e o aviso diz isso.
- **Falta:** só gera cobrança se `cobrar_falta` estiver ligado, no percentual `falta_percentual`; falta justificada nunca cobra. Sessão sem valor definido avisa e não gera nada.
- **Mensalidade:** um lançamento por mês (atual e próximo) para mensalistas ativos, `chave_unica = "mensal:PACIENTE:AAAA-MM"`. Cancelada, não volta. Quem começou depois do
  vencimento daquele mês não nasce devendo: a primeira mensalidade é a do mês seguinte. Dia 31 vira o último dia de meses curtos.
- **Convênio:** cobrança por sessão, com a operadora como contraparte e o prazo do convênio (padrão 30 dias).
- **Manual:** à vista, já recebido (nasce quitado, com a baixa) ou parcelado em até 60 meses (divisão exata em centavos; a diferença vai para a última parcela).
- **Pagamento:** não pode passar do saldo nem ser futuro; a linha do lançamento é travada (`FOR UPDATE`) para dois cliques não pagarem duas vezes. Estornar reabre a cobrança.
- **Inadimplência:** lançamento aberto com vencimento anterior a hoje, agrupado por paciente, com faixas de atraso (≤7, ≤30, ≤60, >60 dias), último contato e promessa de pagamento.
  "Cobrar no WhatsApp" abre a mensagem pronta (editável em Configurações) e já registra o contato.
- **Início:** painel da rotina (`GET inicio`): sessões de hoje e dos últimos 30 dias ainda por registrar (com botões Realizada/Faltou), indicadores e quem deve.

### Contas, cartão e fluxo de caixa (F2)

- **Saldo é calculado**, nunca guardado: saldo inicial + recebimentos − pagamentos ± transferências **desde a data do saldo inicial** (movimentos anteriores são ignorados).
- **Cartão de crédito** é uma conta cujo saldo é a dívida (negativo). Compra no cartão = pagamento (baixa) naquela conta, no dia da compra (aparece no resultado e em "Pagas");
  a saída de caixa só acontece quando a fatura é paga (transferência da conta para o cartão). A fatura é aproximada: aberta = compras do ciclo atual (pelo dia de fechamento); fechada = o resto da dívida.
- **Despesas fixas** (`psi_recorrentes`, mensais ou anuais) geram a conta a pagar do mês atual e do próximo (`chave_unica = "rec:ID:AAAA-MM"`); cancelada, não volta; a que começou depois do vencimento do mês não nasce atrasada.
- **Fluxo de caixa** (`GET caixa?mes=AAAA-MM`): realizado do mês (só contas que não são cartão), previsto (em aberto, no vencimento), projeção de 60 dias (atrasadas a pagar entram hoje; atrasadas a receber ficam fora)
  e menor saldo previsto. Faturas de cartão entram como saída no vencimento.

### Extrato bancário (F3)

- O arquivo (OFX, CSV ou Excel) é **lido no navegador** com o mesmo leitor do CM Diagnóstico (`assets/js/diagnostico-importar.js`, `CMDiag.importar.lerArquivo`); o servidor recebe só as linhas
  (`data`, `valor` em centavos inteiros, `descricao`, `id` do banco) em `POST extratos` (até 5.000 por pedido; a tela divide arquivos maiores sem separar um mesmo dia).
- **Sem duplicar:** cada linha tem um hash (data, valor, descrição normalizada, id do banco, nº da ocorrência no arquivo) e há índice único por conta + conta financeira. Importar o mesmo arquivo de novo, ou
  períodos que se sobrepõem, só traz o que é novo; duas linhas idênticas no mesmo arquivo continuam sendo dois lançamentos.
- **Conciliar** com uma cobrança/conta em aberto (do mesmo sinal: entrada com a receber, saída com a pagar) cria a baixa **na data do extrato e na conta do extrato**, total ou parcial (nunca acima do saldo).
  **Lançar** cria um lançamento já pago (origem "importação") para o que não estava previsto. **Transferência** registra a movimentação entre contas próprias (pagamento de fatura de cartão incluído).
  **Ignorar** descarta. **Desfazer** remove o que foi criado e devolve a linha a "pendente". Cada linha só vira um movimento, então o dinheiro nunca é contado duas vezes.
- **Sugestões:** valor igual ao restante (+50), nome do paciente/fornecedor na descrição (+20 por palavra, até 40) e vencimento próximo (+20/+10/+3). Só aparece sugestão com valor igual ou nome batendo.
  "Conciliar todas" aplica só as de valor exato e pontuação ≥ 70.

### Recibos e relatórios (F4)

- **Recibo:** emitido a partir de pagamentos já registrados (um ou vários do mesmo paciente) ou **avulso** (valor, referência e pagador livres, inclusive empresa com CNPJ).
  Numeração sequencial por consultório (`0001`, `0002`...), que **nunca se repete**: cancelar mantém o número como "cancelado" (o PDF sai com a marca CANCELADO) e libera os pagamentos para um novo recibo.
  Cada pagamento tem no máximo **um recibo ativo** (índice único). Criança ou paciente com responsável financeiro: o recibo sai no nome e CPF do responsável.
  Os dados do emitente (nome, CPF/CNPJ, CRP, cidade) e do pagador são **copiados na emissão**; editar o cadastro depois não altera recibos antigos.
- **PDF** montado no navegador com o jsPDF do site (`/assets/vendor/jspdf.umd.min.js`, texto vetorial; `app/recibo-pdf.js`), com o valor por extenso. Nada além do download sai do computador.
  No detalhe de um pagamento aparece "Recibo nº ..." (baixa o PDF existente) ou "Emitir recibo".
- **Resultado do mês:** regime de caixa (o que foi recebido e pago no mês; compra no cartão conta no dia da compra), por categoria, fixas × variáveis, ticket médio, quem mais pagou e comparação com o mês anterior. Exporta CSV (`;`, vírgula decimal, BOM) e imprime.
- **Apoio ao carnê-leão:** rendimentos de pessoas físicas por pagador (com CPF), recebidos sem paciente, pagadores sem CPF, despesas de categorias marcadas como "livro-caixa" e uma base estimada (rendimentos − despesas).
  Convênios e empresas (retenção na fonte) ficam de fora. **Não calcula imposto**: é um apoio à organização, e a tela avisa que o contador confirma.

### Fornecedores e importação de cadastros (G1)

- **Fornecedores** (`#/fornecedores`): cadastro de quem se paga, com a categoria padrão da despesa. A ligação com "A pagar" é pelo **nome** do fornecedor (campo `contraparte` do lançamento), então o que já tinha sido
  lançado antes aparece na ficha (total, pago e em aberto), e **renomear** o fornecedor renomeia a contraparte das despesas e das despesas fixas dele. Só se apaga quem nunca teve despesa; os demais são arquivados.
  No formulário de despesa o campo Fornecedor sugere os cadastrados e, ao escolher um, preenche a categoria padrão.
- **Importar planilha** (`#/importar?tipo=pacientes|fornecedores|categorias`): o arquivo (Excel .xlsx ou CSV, com autodetecção de separador e de codificação) é **lido no navegador** (`app/planilha.js` +
  `CMDiag.importar.lerMatriz` em `assets/js/diagnostico-importar.js`); o servidor só recebe as linhas já ligadas aos campos. Fluxo: escolher o arquivo → ligar as colunas (reconhecidas pelo nome do cabeçalho, com
  detecção da linha do cabeçalho e escolha da aba) → **conferir** (nada é gravado) → importar. Há modelo de planilha para baixar em cada tipo; o catálogo de campos vem do servidor (`GET importar/campos/{tipo}`). **Planilha do modelo não passa pela ligação de colunas** (`ehModelo` em `app/planilha.js`): cabeçalho na 1ª linha, cada título exatamente o nome de um campo, sem coluna desconhecida e com os obrigatórios → vai direto para a conferência ("Planilha modelo reconhecida"), onde também se escolhe ignorar/atualizar cadastrados (refaz a conferência na hora) e aparece aviso se as linhas de exemplo do modelo ainda estiverem na planilha. Qualquer outra planilha segue para a ligação manual ("Ligar as colunas à mão" volta a ela).
- O servidor (`rotas_importar.php`) entende formatos de planilha (datas dd/mm/aaaa ou serial do Excel, "R$ 1.234,56", CPF/CNPJ que perdeu o zero à esquerda, sim/não, sinônimos de opções) e **reusa as validações do
  cadastro manual** (`psi_tentar` captura o erro de cada linha em vez de encerrar a requisição). Cada linha termina como novo, atualizar, ignorado (já cadastrado, repetido no arquivo ou vazio) ou problema (com a mensagem).
  Duplicados: por CPF/CNPJ ou, se faltar, pelo nome (duas pessoas com o mesmo nome e CPFs diferentes são pessoas diferentes). Modo "atualizar" só altera os campos preenchidos na planilha. Limite de 2.000 linhas por vez.
  Regras que evitam "repetido" falso: documento sem nenhum dígito ("-", "n/a", "não tem") vale como em branco; CPF/CNPJ mal formado é erro **daquela linha** (com o valor da planilha) e a linha com erro nunca "ocupa" o nome ou o CPF das seguintes;
  CPF/CNPJ de **enchimento** (todos os dígitos iguais: 000.000.000-00, 111.111.111-11) vale como em branco, com aviso na linha; CPF mal formado de verdade é erro daquela linha (diz o campo e a coluna da planilha) e a conferência oferece "importar mesmo assim, sem gravar os CPFs inválidos" (`semCpfInvalido`);
  o mesmo CPF/CNPJ com **nome diferente** (na planilha ou já cadastrado) é erro explicado, não "ignorado" em silêncio (e nem o modo "atualizar" mexe no cadastro de outra pessoa); só o mesmo nome (+ mesmo CPF) é "repetido", e a mensagem diz o motivo e a linha.
  Categoria padrão desconhecida num fornecedor vira aviso (entra sem categoria). A importação grava na trilha de auditoria.

### Sugestão de categoria no extrato (G2)

- Cada linha **pendente** do extrato vem com `categoriaSugerida` (categoria, origem, confiança e o **motivo em português**), calculada em `api/lib/sugestao.php` lendo a descrição do banco. Fontes, da mais confiável para a menos:
  1. **fornecedor cadastrado** cujo nome aparece na descrição (categoria padrão dele; sem categoria padrão, a que você mais usou nas despesas dele) → 90/80;
  2. **paciente** identificado pelo nome, nas entradas (categoria que ele já usa, a do atendimento dele ou convênio/particular) → 85/75;
  3. **histórico da conta**: palavras da descrição que você já classificou antes (linhas de extrato já lançadas valem o dobro de lançamentos) → até 89, nunca acima do fornecedor com categoria padrão
     (uma exceção pontual não desfaz o que a pessoa configurou). Um exemplo só dá confiança **média**; a partir de dois, **alta**;
  4. **dicionário** de palavras comuns de extrato (energia, água, internet, impostos, tarifas, softwares, supervisão, curso, convênio...) resolvido contra os **nomes das categorias da conta** → 66 (média).
  Confiança: alta ≥ 85, média ≥ 65, baixa abaixo. Nunca sugere categoria inativa nem de outro tipo (receita só com receita), e ruído como PIX/TED/nome do banco é ignorado.
- Na tela: selo com a sugestão e o motivo, botão **"Lançar como {categoria}"** (um clique; só quando não há par em aberto para conciliar, para não duplicar a despesa), formulário "Lançar" já preenchido (categoria,
  fornecedor, aviso) e o cartão **"Lançar N"** em lote, só para confiança **alta** e com confirmação. O lote (`POST extrato-itens/lancar-sugeridas`) **recalcula a sugestão no servidor** (o navegador só manda os ids),
  pula linhas sem categoria, de confiança menor ou com par exato em aberto, e grava na trilha de auditoria. A sugestão nunca grava nada sozinha.

### Preço social (G3)

- Para atender com valor reduzido pessoas em vulnerabilidade socioeconômica. Guarda **só a marca e os valores** (`social`, `valor_cheio`): **nunca o motivo nem documentos** (a situação socioeconômica é informação delicada;
  os termos e a política pedem que não se registre nada disso, e a tela repete o aviso).
- **Valor social** por tipo de atendimento (`psi_servicos.valor_social`, opcional). Sem ele, vale o **desconto padrão da conta** (`config.social_percentual`, padrão 50%) sobre o valor de tabela. Mesmo cálculo no servidor
  (`psi_valor_social`) e na tela.
- **Paciente** com preço social (`psi_pacientes.social`): as sessões dele já nascem sociais, com o valor próprio do paciente (se houver) ou o valor social do atendimento, e guardam o **valor de tabela** (`valor_cheio`).
  **Sessão** avulsa ou série pode ser marcada/desmarcada (na agenda: caixa "Preço social"; marcar troca o valor sugerido, dá para ajustar). "Esta e as seguintes" propaga a marca às sessões futuras da série.
  Preço social nunca fica acima do valor de tabela (422). Bloqueios e despesas ignoram a marca.
- **Cobrança**: a sessão realizada (ou a falta cobrada, na mesma proporção) gera o lançamento com `social` e `valor_cheio`; mensalidade de paciente social recebe a marca (valor de tabela desconhecido); cobrança manual também
  aceita a marca e o valor de tabela (parcelas dividem os dois igualmente).
- **Relatório do mês** (`social` em `GET relatorios/resultado`): sessões realizadas com preço social (e % do total), **desconto concedido** (valor de tabela − valor cobrado, só onde o valor de tabela é conhecido), cobrado e recebido
  dessas cobranças. O desconto **não é despesa** e não entra no resultado. Importação de pacientes aceita a coluna "Preço social" (sim/não).

### Extrato em volume e seletor com busca (G4)

- **Apagar uma importação** (`DELETE extratos/{id}`; `GET extratos` traz arquivo, período e quantas linhas estão pendentes/conciliadas/ignoradas): desfaz tudo o que foi conciliado a partir dela (a baixa; o lançamento
  **se foi criado pela importação**, senão só reabre a conta; a transferência) e apaga as linhas, numa transação. Recusa (409, com o número) se houver **recibo emitido** para algum pagamento: cancele o recibo antes.
  O mesmo arquivo pode ser importado de novo (as linhas voltam como novas). Fica na trilha de auditoria. Na tela: cartão "Importações desta conta" com "Apagar importação" e confirmação que conta o que será desfeito.
- **Sugestões v2** (`api/lib/sugestao.php`, `psi_sugerir_extrato`): primeiro tira o ruído do banco (PIX, TED, compra no débito, datas, CPF mascarado, "internet banking") e fica com o **favorecido**. Sugere **categoria**
  (fornecedor cadastrado, paciente, histórico, **nome das suas categorias** na descrição, dicionário bem maior de termos de extrato, e palpite de confiança baixa para entradas de pessoa física),
  **fornecedor** (cadastrado, tolerante a nome cortado pelo banco e exigindo 2+ palavras em comum quando o nome tem várias; já usado antes; ou **novo**, com o nome extraído e cadastrado ao lançar),
  a **ação** (`transferencia` para fatura de cartão, aplicação, entre contas; rendimento não conta) e o **grupo** (`grupo.chave`) para classificar linhas do mesmo favorecido de uma vez.
  Numa conta nova, sem histórico, ~77% das linhas de um extrato realista já recebem categoria (antes ~1%): ver o teste de cobertura.
- **Edição em massa** (`POST extrato-itens/lote`, até 500 linhas, cada linha tratada à parte com os motivos das puladas): `lancar` (categoria, fornecedor, paciente em comum; `usarSugestoes` completa o que ficou
  em branco; `criarFornecedor` cadastra o fornecedor **uma vez**), `ignorar`, `desfazer` (pula as com recibo) e `alterar` (categoria, fornecedor ou paciente do que já foi lançado; categoria de outro tipo é recusada).
  Na tela: busca (descrição, valor, categoria, fornecedor), caixas de seleção, "selecionar todas as encontradas", **agrupar por favorecido** com "Classificar o grupo…", barra de ações fixa, e no formulário de uma
  linha "fazer o mesmo com as N parecidas". Conciliadas mostram como foram lançadas e têm "Mudar categoria".
- **Conciliar não depende de existir conta lançada**: o diálogo "Conciliar esta linha" tem duas abas. **"Lançar como novo"** cria o lançamento já pago na data do extrato escolhendo categoria e fornecedor (ou paciente, nas entradas), sem nada lançado antes; **"Conta em aberto"** busca nas cobranças/contas a pagar por nome, descrição ou valor (as de saldo menor que a linha não aparecem) e concilia com a escolhida. Sem conta em aberto, a aba explica e leva ao lançamento novo; com uma de valor igual, o diálogo abre nela, mas "lançar como novo" continua a um clique.
- **Seletor com busca** (`app/combo.js`): digitar filtra sem diferenciar acento, ↑ ↓ Enter/Esc/Tab, lista aberta ao focar, "Criar categoria «…»" que grava e já escolhe. Dois modos: lista (valor em campo oculto, `dadosForm`
  continua valendo) e livre (fornecedor: o texto é o valor). Usado no lançamento do extrato, em lote, na cobrança/conta a pagar, na despesa fixa e no cadastro de fornecedor. A lista usa posição fixa para não ser cortada pelo diálogo.

### Pacotes de sessões (G5)

Para o paciente que paga N sessões de uma vez. O pacote (`psi_pacotes`: paciente, tipo de atendimento, nome, `qtd_sessoes`, `valor_total` em centavos, `validade`, `encerrado`) é só o **vínculo e o saldo**;
o dinheiro continua sendo lançamento comum, então o **caixa não muda**: a receita entra quando o valor é recebido, nunca por sessão realizada.

- **Vender** (`POST pacotes`): `qtdSessoes` (1 a 60), `valorTotal`, `servicoId`, `nome`, `validade`, `obs` e **uma** forma de pagamento: `recebido: {data, forma, contaFinId}` (cria o lançamento já quitado, com a baixa na conta)
  ou `vencimento` + `parcelas` (até 12, lançamentos em aberto que aparecem em "A receber" e na inadimplência). Os lançamentos levam `pacote_id` e `origem = manual` (a coluna `origem` é um ENUM do esquema).
  Na tela: **Pacotes de sessões** no menu ou "Vender pacote" na ficha do paciente; o valor sugerido é a quantidade × o valor do paciente/atendimento e o diálogo mostra o valor por sessão e o desconto.
- **Marcar as sessões**: na agenda, "Usar o pacote de sessões" (aparece quando o paciente tem pacote com vaga). A sessão fica com `pacote_id`, `cobrar = 0` e o valor de referência do pacote (total ÷ quantidade): **não gera cobrança nova**.
  Com "Repetir" semanal/quinzenal e "Quantas sessões marcar" (padrão: as que restam), o servidor cria o horário fixo e **todas as sessões de uma vez** (a série termina na última). Depois de vender, o sistema oferece "Marcar as N sessões".
- **Saldo calculado, nunca guardado** (`psi_pacote_contagens`): *usadas* = realizadas (e faltas, só se a política "cobrar falta" estiver ligada); *agendadas* = agendada/confirmada; *livres* = quantidade − usadas − agendadas.
  Cancelar ou desmarcar **devolve a vaga**. Situação: `ativo`, `concluido` (nada livre nem agendado), `encerrado` ou `vencido` (passou da validade). `adiantado` = o que foi recebido menos as sessões já usadas.
- **Regras**: validade impede marcar sessões depois da data; reativar sessão cancelada exige vaga; a série deve caber em 800 dias (`PSI_HORIZONTE_SERIE_DIAS`); `PUT pacotes/{id}` não baixa a quantidade abaixo de usadas + agendadas.
  **Encerrar** (`POST pacotes/{id}/encerrar`) solta as sessões futuras, que voltam à cobrança normal do paciente; `reabrir` desfaz. **Apagar** só sem sessões nem baixas (409 com o motivo); devolução de dinheiro é estorno em "A receber".
- Sessão avulsa ligada ou desligada do pacote na edição (`pacoteId` ou `null`, sempre só "esta sessão"). O backup/exportação inclui `pacotes_de_sessoes`.

### Movimentações bancárias (G6)

Aba parecida com o extrato, mais compacta: **um dia por linha** (entradas, saídas, saldo ao fim do dia e o que não foi conciliado), cada dia se abre para os movimentos. `GET movimentacoes?mes=AAAA-MM&conta=todas|ID`
(`api/lib/rotas_movimentacoes.php`, tela `app/telas/movimentacoes.js`; aceita `#/movimentacoes?conta=ID&mes=AAAA-MM`).

- **Movimento** = pagamento/recebimento (baixa) ou transferência registrados no sistema. **Todos aparecem**, inclusive os de antes da data do saldo inicial da conta: o saldo só conta o que veio a partir dessa data (regra de "Contas e cartões"),
  então os anteriores saem com `foraDoSaldo: true` (selo "Fora do saldo", esmaecidos) e não mexem no saldo. Isso importa porque a conta nasce com a data do saldo = dia do cadastro: quem importa um extrato ou lança pagamentos de dias passados
  teria tudo escondido. `foraDoSaldo` na resposta resume quantos e de qual conta/data, e a tela avisa como contá-los (ajustar a data do saldo inicial e o saldo daquele dia em Contas e cartões).
- **Saldo ao fim do dia** é calculado de trás para frente, conta a conta, a partir do saldo de hoje. Antes da data do saldo inicial a conta ainda não tem saldo: fica de fora da soma, `saldoFim` é `null` se nenhuma conta do escopo tinha (a tela mostra "—")
  e `saldoParcial` marca o dia em que falta uma conta relevante (com saldo inicial ou movimento até ali; uma carteira vazia não conta). No dia em que uma conta passa a ter saldo entra a linha **Saldo inicial** (`saldoInicial`), que não é entrada nem saída.
  `saldoAbertura` é o saldo no início do mês das contas que já existiam no dia 1. Entradas e saídas do mês contam todos os movimentos (atividade real), inclusive os "fora do saldo".
- **Escopo**: uma conta (qualquer tipo, inclusive cartão, cujo saldo negativo é a dívida) ou **todas** = contas de caixa ativas (banco, carteira, plataforma). **Cartão de crédito não entra no total**, como no fluxo de caixa: a dívida vem em `dividaCartoes`
  e a compra só sai do caixa quando a fatura é paga. **Transferência entre duas contas do escopo** aparece no dia (`interna`) mas não conta como entrada nem saída; pagar fatura (conta → cartão) é saída.
- **Não conciliado** = linhas do extrato importado ainda `pendente` (nem ligadas a um pagamento, nem ignoradas), na data da linha: por dia (`naoConciliado`: qtd, entradas, saídas, total, e as linhas em `pendentes`), no mês, e no total com a lista por mês (`pendentes.porMes`)
  para avisar do que está em outros meses. Movimentos ligados a uma linha do extrato levam `conciliado: true`. "Conciliar" leva ao extrato já na conta da linha (`#/extrato?conta=ID`).
- A resposta traz `contas` (id, nome, tipo, saldo e pendências de cada uma) para o seletor. Mês muito movimentado é cortado em 3.000 registros e a resposta avisa (`truncado`).
- Na tela: seletor de conta, mês anterior/seguinte, "Só dias com pendência", "Abrir todos/Fechar todos", clicar num movimento abre o detalhe do lançamento. Cada dia é um botão com `aria-expanded` (teclado: Enter/Espaço).

### Anotações das sessões (G7)

Para o profissional registrar, sessão a sessão, observações que o ajudem a conduzir o acompanhamento (como chegou, o que foi trabalhado, combinados, pontos para retomar) e vê-las reunidas na **ficha do paciente**. Texto livre, até 10.000 caracteres.

- **Uma anotação por sessão** (`PUT agenda/{id}/anotacao`, texto vazio apaga; `GET agenda/{id}/anotacao`). Vale para qualquer sessão, inclusive futura (para se preparar) e cancelada. Bloqueio de horário não tem.
  Na agenda, a janela da sessão tem o bloco **Anotações da sessão** (prévia + "Anotar esta sessão" / "Abrir / editar anotação").
- **Anotação avulsa** na ficha, com a data a que se refere (nunca no futuro): `POST pacientes/{id}/anotacoes`, `PUT`/`DELETE anotacoes/{id}`.
- **Ficha do paciente**: cartão **Anotações das sessões** (da mais recente para a mais antiga, com prévia e a situação da sessão) e o botão **Anotar** / **Anotação** (com ponto dourado quando já existe) em cada sessão de "Próximas sessões" e "Histórico" (`GET pacientes/{id}/anotacoes`; as sessões vêm com `temAnotacao`).
- **A anotação acompanha a pessoa, não o horário**: remarcar a sessão leva a anotação junto (o vínculo é pelo id da sessão e a data exibida é a da sessão). Se a sessão for **apagada** da agenda (só as que ainda não aconteceram), `psi_notas_soltar` guarda o dia e a hora da sessão na anotação e desfaz só o vínculo: ela continua na ficha como anotação avulsa.
  Paciente com anotações **não pode ser apagado** (arquive).
- **Proteção da janela**: com texto digitado e não salvo, ESC, clique fora e × pedem confirmação (`guarda` em `abrirModal`).
- **LGPD**: a exportação (`conta/exportar`) traz `anotacoes_das_sessoes` já abertas (a cópia crua do banco só teria o texto cifrado); excluir a conta apaga `psi_notas`. Conta com teste expirado continua lendo e exportando as anotações, mas não escreve.
- Termos e política (versão `2026-12`) foram atualizados para permitir o espaço de anotações como apoio, sem substituir o prontuário. **Rascunho: precisa de revisão jurídica antes de abrir ao público.**

### Chamados (G8)

Canal para o profissional dizer **o que está errado ou faltando** sem sair do portal: **Ajuda e chamados** no menu (e "Relatar um problema" no rodapé do menu e na folha "Mais" do celular).

- **Tipos**: problema de funcionamento (algo não faz o que deveria), problema de estrutura (organização da plataforma: campo ou etapa que falta, tela confusa) e falta de ferramenta (função de que precisa e a plataforma não tem), mais "outro assunto". Resumo (5 a 140 caracteres) e descrição (10 a 5.000), mais **quanto atrapalha** (pode esperar · atrapalha o trabalho · não consigo trabalhar).
- **Contexto automático**: "Relatar um problema" já abre o formulário sabendo de que tela o profissional veio (`#/chamados?novo=1&de=agenda`; só letras minúsculas são aceitas) e o navegador (cabeçalho `User-Agent`, 200 caracteres) fica gravado para ajudar a reproduzir o erro.
- **Conversa**: cada chamado tem a mensagem inicial e as respostas (`POST chamados/{id}/mensagens`). Responder a um chamado resolvido ou encerrado o **reabre**; o profissional também pode **encerrar** e **reabrir**. Situações: aberto · em análise · em andamento · resolvido · encerrado.
- **Aviso de resposta**: quando a CM responde, o chamado ganha o selo "Resposta nova" (contador no menu do portal, ponto no botão "Mais" do celular; `auth/eu` devolve `chamadosNovos`) até o profissional abri-lo. O e-mail enviado ao profissional só avisa que há resposta, com o link para o portal: **o texto da resposta não vai por e-mail**.
- **Aviso à CM**: cada chamado novo ou resposta do profissional envia um e-mail ao endereço de alerta da CM (o mesmo `EMAIL_RESET_SENHA` de `api/index.php` / `aviso_para` usado pelo formulário de contato; precisa do SMTP configurado em `api/config.php`, como os demais avisos). Falha de e-mail nunca impede o chamado de ser criado.
- **Funciona com o teste expirado**: as rotas de escrita usam o nível `login_sempre` (só CSRF, sem exigir plano ativo), para que quem não consegue usar o portal ainda consiga pedir ajuda.
- **Limites**: 8 chamados por hora e 25 por dia por conta (`429` com mensagem amigável); respostas do profissional limitadas a 40 por hora por conta.
- **Atendimento pelo painel da CM**: seção **Chamados** (grupo Plataforma, `admin/chamados.js`): filtros "Aguardando a CM" (padrão, com selo no menu e no título da aba), "Em aberto", "Encerrados" e "Todos", busca por título, consultório ou e-mail, e janela com os dados do chamado, a conversa e o campo de resposta com a nova situação (se ficar em "Manter" um chamado aberto passa a "Em análise"). Usa as rotas `admin/chamados*` (HTTP Basic com a mesma senha do painel). O painel confere novos chamados a cada 3 minutos com a aba visível.
- **Privacidade**: o formulário e o campo de resposta avisam para **não escrever dados de pacientes**; a CM atende o chamado e pode ver o que o profissional escreveu. O texto fica em claro no banco (diferente das anotações das sessões). Entra na exportação (`conta/exportar`: `chamados` e `mensagens_dos_chamados`) e é apagado com a conta. Termos e política mencionam o canal. **Rascunho: precisa de revisão jurídica antes de abrir ao público.**
- **Fora do escopo por enquanto**: anexos e capturas de tela (o profissional descreve o problema em texto).

### Agenda e pacientes (H2) e declaração de comparecimento (H3)

- `GET relatorios/agenda?mes=AAAA-MM` (`rotas_documentos.php`): conta só sessões (não bloqueios). **Taxa de falta** = faltas (com ou sem justificativa) ÷ (realizadas + faltas). **Ticket médio** = valor das sessões realizadas *cobradas por sessão* ÷ quantidade (quem paga mensalidade tem `cobrar = 0` e não entra). Horas = soma de `fim − inicio` das realizadas. A previsão usa `psi_agora_local()` (a agenda guarda horário local). Aba "Agenda e pacientes" em `app/telas/relatorios.js`.
- `GET agenda/{id}/declaracao`: só para sessão **realizada** (422 nas demais). Devolve quem compareceu, quando e quem declara; **nenhum** valor, observação ou dado clínico. O PDF é montado no navegador (`montarDeclaracaoPdf` em `app/recibo-pdf.js`), com opção de mostrar horário, CPF e finalidade. O botão está no detalhe da sessão realizada (`telas/agenda.js`). A rota grava uma linha de auditoria (`declaracao`, `sessao`).
- **Receita Saúde:** a tela Recibos e a janela "Registrar pagamento" avisam que o recibo do Áxis não substitui o do Receita Saúde (profissionais de saúde que atendem como pessoa física). O texto aponta para as perguntas e respostas da Receita; confirmar regras vigentes com o contador.

### Equipe e acessos (I1)
Uma conta pode ter várias pessoas, cada uma com login e **perfil**. Perfis (`api/lib/papeis.php`): dono (tudo, único), administrador (tudo, menos exportar/excluir a conta; só o dono cria ou altera administradores), profissional (agenda, pacientes, anotações e cobranças), secretária (agenda, pacientes e cobranças, sem anotações), financeiro (contas a pagar e a receber, caixa, extrato, relatórios; só consulta agenda e pacientes).
- **Permissões no roteador:** cada rota exige uma capacidade (`psi_caps_da_rota`); rota sem regra cai em "só o dono". O perfil é lido do banco a cada pedido: mudar o perfil ou desativar vale na hora (desativar encerra as sessões). O menu e as telas também escondem o que o perfil não acessa, mas quem decide é o servidor.
- **Convite:** `POST usuarios` cria o acesso sem senha e manda um link (token `convite`, 7 dias). A pessoa abre `#/convite/<token>`, cria a senha, aceita os termos e já entra. Convite pendente ocupa vaga e não usa "esqueci a senha". Também há reenviar convite e enviar link de nova senha.
- **Limite:** o plano inclui 2 acessos (ajuste `acessos_incluidos`, o dono conta como um) + `psi_contas.acessos_extras`, que a CM libera na aba Áxis do painel depois de combinar a taxa. O valor do acesso extra (ajuste `acesso_extra_centavos`) é só informativo: aparece na tela Equipe e acessos. Não há cobrança automática.
- **Cortesia de 3 acessos:** na aba Áxis do painel, em "Acessos extras" da conta, coloque 1.
- **Auditoria:** convidar, aceitar, alterar, desativar e reativar entram na trilha (`psi_auditoria`).
- **Link do convite:** `POST usuarios` e `POST usuarios/{id}/convite` devolvem `conviteLink` a quem convida (só convite pendente, nunca link de nova senha). A tela mostra "Copiar link" e "Enviar pelo WhatsApp" se o e-mail não sair. Cada reenvio invalida o link anterior.
- Testes (agora em `tests/`, rodam no GitHub antes de cada deploy): `api/acessos_api.mjs` (140), `ui/acessos_ui.mjs` (69).

### Anonimização de paciente, edição simultânea e isolamento (v16)
- **Anonimizar paciente** (LGPD, art. 18): `POST pacientes/{id}/anonimizar {confirmacao: "ANONIMIZAR"}`, só dono e administrador (botão "Anonimizar (LGPD)" na ficha). Apaga nome, apelido, CPF (e índice), nascimento, telefone, e-mail, responsável, observações e **todas as anotações**; limpa observações de sessões e de contatos de cobrança e troca o nome do paciente que tenha sido digitado à mão nas cobranças. **Fica** a agenda e o financeiro (datas, valores, pagamentos), sem o nome, e os **recibos já emitidos não mudam** (documento fiscal). Cadastro anonimizado não pode ser editado, reativado nem anonimizado de novo (`psi_pacientes.anonimizado_em`). Entra no histórico como evento sensível.
- **Edição simultânea**: paciente e sessão trazem `versao` (hora da última alteração). Quem salva mandando uma `versao` antiga recebe 409 `{conflito: true}` e a tela oferece recarregar, em vez de sobrescrever o trabalho de outra pessoa (`psi_exigir_versao`). Pedido sem `versao` (importação, rotinas) não é conferido.
- **Lista de pacientes**: devolve até 1.000 por vez; passando disso a API manda `limitado: true` e a tela avisa para usar a busca.
- **Isolamento entre contas**: `tests/api/isolamento_api.mjs` faz a conta B tentar usar os ids da conta A em todas as rotas com `{id}` (ler, alterar, apagar, pagar, cancelar, vincular...) e confere que nada vazou nem mudou. Rodou limpo; os únicos achados foram três rotas (`profissionais`, `categorias`, `servicos`) que respondiam "ok" sem fazer nada para id alheio e agora respondem erro.
- Testes: `tests/api/anonimizar_api.mjs` (37), `tests/ui/anonimizar_ui.mjs` (16), `tests/api/isolamento_api.mjs` (110).
- **Cabeçalhos HTTP no site (fora do Áxis):** o repositório não tem `.htaccess` na raiz (o do servidor pode ter regras de HTTPS/www criadas pelo painel da Hostinger, que um envio sobrescreveria). Para reforçar as páginas do site, acrescente ao final do `.htaccess` da raiz **no servidor**: `Header always set X-Content-Type-Options "nosniff"`, `Header always set Referrer-Policy "strict-origin-when-cross-origin"`, `Header always set X-Frame-Options "SAMEORIGIN"`, `Header always set Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()"` e `Header always set Strict-Transport-Security "max-age=31536000"` (dentro de `<IfModule mod_headers.c>`). Não use Content-Security-Policy de bloqueio sem testar: o site carrega GA4, Google Ads e Meta Pixel.

### Fechamento do mês, aplicativo instalável e painel de adoção
- **Fechamento do mês** (`#/fechamento/AAAA-MM`, `GET fechamento?mes=`, perfil com financeiro): lista de conferência com 6 itens calculados no servidor (sessões do mês ainda "agendadas", cobranças vencidas em aberto, contas a pagar vencidas em aberto, pagamentos sem recibo, linhas de extrato pendentes, pacientes que pagaram sem CPF) + 2 marcas manuais (banco conferido, enviado ao contador, guardadas no navegador) e os números do mês. O **pacote do contador** é um `.zip` montado no navegador (`app/arquivos.js`, sem servidor): `resumo-AAAA-MM.txt` (com as pendências), `resultado-…csv`, `carne-leao-…csv` e `recibos-…csv`. O CPF cifrado não atrapalha: "tem ou não tem CPF" se vê sem abrir; os CSV saem com o CPF aberto.
- **Aplicativo instalável (PWA)**: `manifest.webmanifest` (ícones 192/512 e maskable), `sw.js` (service worker) e cartão "Instalar o Áxis no celular" em Minha conta. O service worker tenta a rede primeiro e guarda cópia do aplicativo para abrir sem internet (avisa "Sem conexão"); **nunca intercepta nem guarda `/consultorio/api/`**, então dado de paciente não fica no cache do aparelho. Para mudar o aplicativo basta publicar: a rede tem prioridade. Se um dia precisar descartar o cache de todos, troque `CACHE` em `sw.js`.
- **Painel de adoção (área da CM, aba Áxis)**: `admin/contas` agora traz último acesso da equipe, sessões realizadas e pagamentos nos últimos 30 dias e chamados abertos, mais uma `situacao` (`trial_acabando_usando` = boa hora para propor a assinatura; `trial_acabando_parada` = entrar em contato; `nao_comecou`; `parada` = 14+ dias sem acesso). Contas que pedem ação vêm primeiro. **Só números de uso, nunca conteúdo.**
- Testes: `tests/api/fechamento_api.mjs` (29), `tests/ui/fechamento_ui.mjs` (25, valida o .zip com Python), `tests/ui/pwa_ui.mjs` (18, inclui abrir sem internet) e `tests/api/adocao_api.mjs` (11).

### Segurança do acesso e CPF protegido (v14 e v15)
- **Dispositivos conectados** (`GET auth/sessoes`, `DELETE auth/sessoes/{id}`, `POST auth/sessoes/encerrar-outras`): cada sessão guarda "Chrome em Windows" e o IP sem o último número. Trocar a senha desconecta os outros aparelhos. Em Configurações → Minha conta.
- **Verificação em duas etapas (TOTP, RFC 6238)**, opcional, em Minha conta: ativar = senha → QR (desenhado no navegador por `app/vendor/qrcode.js`, MIT) + código do app → 8 **códigos de recuperação** (aparecem uma vez; só o hash fica no banco). O segredo fica **cifrado**. Login em dois passos: `auth/entrar` devolve `{doisFatores, desafio}` (vale 5 min) e `auth/entrar/2fa` conclui com o código (aceita ±30 s, não reaproveita código já usado, 6 tentativas por 15 min). Desativar/gerar códigos pedem senha + código. Quem perdeu celular e códigos: dono/administrador **zera** em Equipe e acessos (`usuarios/{id}/2fa/resetar`, derruba as sessões da pessoa).
- **Exigir da equipe** (só o dono, e só depois de ativar o próprio): `PUT conta/seguranca {exigir2fa}`. Quem lê anotações (dono, administrador, profissional) sem 2FA fica restrito às rotas `auth/*` e é levado a Minha conta até ativar; secretária e financeiro não são afetados. Com a exigência ligada, quem lê anotações não consegue desativar o 2FA.
- **CPF/CNPJ cifrado** (`api/lib/cripto.php`): `psi_pacientes.cpf`, `resp_cpf` e `psi_recibos.pagador_cpf` ficam em AES-256-GCM (prefixo `e1:` = chave derivada do banco no config.php, `e2:` = `consultorio_chave`). A conta entra como dado autenticado (texto copiado para outra conta não abre). **Índice cego** (`cpf_idx`, `resp_cpf_idx`, HMAC com a conta): permite buscar o CPF **completo**; busca por pedaço de CPF deixou de existir. Valor sem prefixo (dado antigo) continua legível e é cifrado na próxima gravação; a migração v15 cifra os existentes em lotes. API e telas devolvem o CPF aberto; a exportação traz aberto e sem os índices.
- **ATENÇÃO — chave:** defina `consultorio_chave` no `api/config.php` do servidor **antes de ter muitos dados** e guarde uma cópia em um cofre de senhas. Perder a chave = perder o texto das anotações, o CPF e os segredos de 2FA cifrados com ela (o restante do sistema segue funcionando). Mudar a senha do banco com a chave v1 em uso tem o mesmo efeito. Gravações novas passam a usar a v2; o que está em v1 continua legível enquanto os dados do banco no config.php não mudarem.
- Testes: `tests/api/seguranca_api.mjs` (73), `tests/ui/seguranca_ui.mjs` (39) e `tests/api/cpf_api.mjs` (60).

### Confirmações de sessão e chave Pix (v13)
- **Confirmações** (`#/confirmacoes`, `GET confirmacoes?data=`): fila de um dia (padrão: amanhã) com as sessões ativas (sem canceladas nem bloqueios). Cada linha tem **Avisar no WhatsApp** (abre o link com a mensagem de Configurações → Agenda e cobrança e marca `psi_agendamentos.confirmacao_enviada_em`), **Confirmou** (situação → confirmada), **Desfazer aviso** e **Avisar o próximo** (pula quem não tem telefone). O envio é manual; o Áxis só prepara a mensagem. **Remarcar** a sessão (mudar o horário) zera o aviso. O Início mostra o cartão "Confirmações de amanhã". Secretária e profissional marcam; o financeiro só consulta (`ler_agenda`).
- **Chave Pix**: Configurações → Agenda e cobrança → "Sua chave Pix" (`pix_chave`, até 140 caracteres). O marcador `{pix}` das mensagens vira "Chave Pix: ... " (vazio se não houver chave). A mensagem de cobrança padrão já traz `{pix}`; quem salvou uma mensagem própria adiciona o marcador onde quiser.
- Testes: `tests/api/confirmacoes_api.mjs` (30) e `tests/ui/confirmacoes_ui.mjs` (25).

### Sigilo das anotações entre profissionais (v12) e histórico de atividades
- **Quem lê cada anotação:** o **autor** (`psi_notas.autor_id`), o **profissional responsável** (quem tem o login ligado, em Configurações → Profissionais, ao profissional da sessão ou do paciente: `psi_profissionais.usuario_id`) e, se o autor marcar **"Compartilhar com a equipe clínica"** (`compartilhada`), todos os perfis que têm anotações. **Dono e administrador não leem as anotações dos outros** só por serem dono/administrador. Anotação sem autor (muito antiga) continua visível a quem tem acesso às anotações.
- **Quem altera/apaga/compartilha:** só o autor. A sessão tem uma única anotação: se outra pessoa já escreveu e não compartilhou, a agenda avisa e a ficha do paciente permite a própria anotação avulsa.
- A ficha informa **quantas anotações de outros profissionais estão ocultas** (sem dizer o que são). A exportação da conta traz só as anotações que o dono pode ler, mais a contagem das demais (`anotacoes_de_outros_profissionais_nao_incluidas`).
- A dona é ligada, no cadastro, à primeira profissional. Para a sócia ver o que a dona escreve sobre os pacientes dela, crie o profissional da sócia, ligue ao login dela e atribua os pacientes a ele.
- **Histórico de atividades** (`GET atividades`, tela `#/atividades`, só dono e administrador): lê `psi_auditoria` com frases em português, nome do paciente/pessoa, filtro por pessoa e "só sensíveis" (apagar, exportar, anotações, acessos), 40 por página. **Nunca mostra o texto das anotações.** O login (`entrar`) também é registrado.
- Testes: `tests/api/sigilo_api.mjs` (58) e `tests/ui/sigilo_ui.mjs` (26).

## Testar localmente

Requer PHP 8 com `pdo_mysql` e MySQL/MariaDB.

1. Crie um banco e um `api/config.php` local apontando para ele (o arquivo é ignorado pelo git; **nunca** o publique).
2. Importe `db/schema.sql` (tabela `usuarios` do site, necessária ao login do admin) e crie um usuário `admin`.
3. Suba o servidor com um roteador que encaminhe `/consultorio/api/*` para `consultorio/api/index.php` e o resto para arquivos estáticos
   (`php -S 127.0.0.1:8099 router.php`). O envio de e-mail pode ser capturado com um `sendmail` falso.
4. Abra `/admin/`, entre, aba **Áxis**, "Abrir a plataforma".

Os testes de API e de interface usados no desenvolvimento ficam fora do repositório (cliente HTTP com cookies para a API e Playwright para a tela).
Cada fase nova deve ter os dois: API (isolamento entre contas, CSRF, limites, regras de cobrança) e navegador (desktop e celular de 390 px).
