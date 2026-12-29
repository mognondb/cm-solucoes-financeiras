# CM Soluções Financeiras — Site

Site estático (HTML/CSS/JS puro) para a CM Soluções Financeiras, publicado via GitHub Pages.

## Estrutura

```
index.html                 Página única com todas as seções
assets/css/style.css        Estilos
assets/js/main.js           Menu mobile, formulário de contato e renderização dinâmica
assets/data/infoprodutos.json  Dados dos infoprodutos (cadastrados via /admin/)
assets/downloads/           Planilhas gratuitas (CSV) disponíveis para download
assets/img/                 Logo e imagens
admin/                      Painel administrativo (escondido, não linkado no site)
admin/worker.js             Código do servidor (Cloudflare Worker) usado pelo painel
portal/                     Portal do cliente: login, escolha do relatório e relatórios personalizados (portal/relatorios/*.html)
portal/cliente.html         Só redireciona (endereço antigo da "pasta do cliente", que deixou de existir)
admin/construtor.html(.js/.css)  Construtor livre de dashboards (arrastar e soltar blocos)
admin/widgets.js(.css)      Motor de blocos (gráficos/tabela/KPI/texto) — compartilhado
                             entre o construtor e a apresentação
admin/relatorio.html(.js/.css)  Apresentação de um dashboard ao cliente
admin/README-servidor.md    Passo a passo para publicar o servidor
robots.txt                  Bloqueia indexação de /admin/ por buscadores
legacy-jekyll-boilerplate/  Arquivos antigos do scaffold padrão do GitHub Pages (não usados)
.nojekyll                   Desativa o processamento Jekyll para servir os arquivos como estão
```

## Seções da página

Página inicial **compacta**: a primeira tela é só a apresentação e, abaixo, cartões curtos que levam a uma página para cada ferramenta e serviço.
Ordem: Apresentação, Ferramentas, Serviços, Conteúdos, Sobre, Contato. (Saíram da página inicial: o painel interativo de demonstração, o mural do Instagram e os cartões da loja; o perfil do Instagram e a loja ficam no rodapé e em `/infoprodutos/`.)

1. **Apresentação** (`.hero-apresentacao`, ocupa a altura da janela) — título "Financeiro organizado para *pequenos empreendedores*" (a parte do público em itálico dourado, fonte Fraunces), a frase da marca
   "Transformamos números em decisões" na linha pequena acima, uma frase de apoio e dois botões: "Fazer o diagnóstico gratuito" e "Conhecer os serviços". O texto do `<title>` da aba continua com "BPO Financeiro" (é o que o Google mostra).
2. **Ferramentas** (`#ferramentas`, faixa escura) — quatro cartões: CM Diagnóstico (`/diagnostico/`), Raio-X para clínicas (`/clinicas/`), Planilhas e e-books (`/infoprodutos/`) e Relatório mensal de exemplo (`/relatorio-exemplo/`).
   Se o diagnóstico deixar de ser gratuito, altere o selo "Gratuito" do cartão, o botão do topo e a lista suspensa do menu. A imagem `assets/img/diagnostico-painel.png` segue usada em `/diagnostico/`.
3. **Serviços** (`#servicos`) — quatro cartões com nome, preço e uma frase (BPO Financeiro a partir de R$ 697/mês, Assistência Financeira a partir de R$ 297, Acompanhamento Estratégico a partir de R$ 397/mês, Emissão de notas fiscais a partir de R$ 397/mês),
   cada um levando ao detalhe: `/bpo-financeiro/` e `/servicos/` (âncoras `#assistencia`, `#acompanhamento`, `#notas-fiscais`). O que está incluso e as faixas de notas fiscais ficam em `servicos/index.php`;
   os botões "Pedir orçamento" de lá voltam à página inicial com o interesse marcado (`/?interesse=Nome#contato`, tratado no começo de `assets/js/main.js`). Um novo serviço entra como cartão aqui, bloco em `/servicos/`,
   item da lista suspensa "Serviços" (em `index.html` e em `conteudos/_layout.php`), opção "Área de interesse" do formulário (`index.html`) e lista `CONTATO_INTERESSES` de `api/index.php`.
4. **Conteúdos** — os **3 conteúdos mais recentes** (some enquanto nada foi publicado); a lista completa fica em `/conteudos/`.
5. **Sobre** — quem é a CM e como ela trabalha, em um parágrafo e os cinco passos (só o nome de cada um).
6. **Contato / Relatório** — formulário para o cliente interessado preencher, com e-mail, WhatsApp e horário ao lado.

**Menu do topo** (igual na página inicial e nas internas): listas suspensas **Serviços** (BPO Financeiro, Assistência, Acompanhamento, Notas fiscais, "Ver todos os serviços") e **Ferramentas** (CM Diagnóstico, Raio-X para clínicas,
Planilhas e e-books, Relatório de exemplo), mais Conteúdos, Sobre e Contato; "Portal do Cliente" como link discreto e "Diagnóstico gratuito" como botão. As listas abrem ao passar o mouse, ao clicar ou com Enter (Esc fecha)
e viram sanfona no celular (`assets/js/menu.js`); o menu recolhe em "hambúrguer" abaixo de 1100 px. O mesmo HTML está em `index.html` e em `conteudos/_layout.php`: ao mudar um, mude o outro.

## Painel administrativo (`/admin/`)

Página **escondida** (não aparece no menu, bloqueada em `robots.txt`) para cadastrar
infoprodutos **sem editar código**.

- Acesse `seusite.com/admin/`
- **Layout (`admin/index.html` + `admin.css` + `painel.css`, `admin.js`, `consultorio.js`):** no computador, menu lateral escuro com as seções agrupadas
  (Visão geral · Site: Infoprodutos e Conteúdos · Atendimento: Contatos e Diagnósticos · Clientes: Clientes e Usuários · Plataforma: Áxis e Chamados); no celular, barra do
  topo + abas de baixo (Início, Contatos, Diagnósticos, Conteúdos e "Mais", que abre uma folha com todas as seções). A seção aberta fica no endereço (`#contatos`),
  então atualizar a página, voltar ou compartilhar o link mantém o lugar. **Visão geral** resume o que chegou (contatos e diagnósticos novos, publicações, infoprodutos,
  clientes) e o selo de "novos" aparece no menu e no título da aba do navegador. Listas têm busca e filtros (Novos, situação, tipo), cada linha é clicável e as ações
  secundárias ficam no menu "⋯". Avisos de sucesso/erro aparecem como mensagens no canto (no topo, no celular); exclusões pedem confirmação em janela própria; no
  celular as janelas viram "folhas" que sobem do rodapé; **Infoprodutos** mostra uma barra "Alterações não salvas" (Salvar / Descartar) e avisa antes de perder o que foi
  digitado. Em **Diagnósticos**, a visão **Quem não terminou** (`admin/funil.js`) mostra o funil anônimo de quem começou e não terminou o CM Diagnóstico, e onde parou. A aba **Instagram** (`admin/instagram.js`) cadastra as capas do mural da página inicial. A seção **Chamados** (`admin/chamados.js`) é onde a CM responde aos chamados abertos pelos profissionais no Portal CLINCM (selo no menu = aguardando a CM). As chamadas à API do painel não mudaram. `admin.css` é compartilhado com o editor de publicações, o construtor e o portal do cliente (só tem o login e ajustes de
  telas pequenas); o visual do painel fica em `painel.css`, escopado em `body.admin-app`. Ao mudar CSS/JS, suba o `?v=` em `admin/index.html`.
- Login: **usuário e senha**, só isso — verificados por um servidor próprio
  (Cloudflare Worker, gratuito, sem token de GitHub nem de nada) — veja
  **`admin/README-servidor.md`** para o passo a passo de publicá-lo (uma vez só,
  leva uns 5 minutos).
- O servidor guarda o usuário/senha como segredo e os dados cadastrados num banco
  de dados próprio do Cloudflare (KV) — nada disso fica no código do site. O
  navegador só envia usuário/senha a cada chamada; é o servidor quem decide se
  autoriza.
- Depois de configurado, o navegador lembra o endereço do servidor; o login do dia a
  dia é só usuário e senha.
- Cada "Salvar alterações" grava direto no servidor — fica no ar na hora, sem
  precisar de novo deploy do site.
- **Infoprodutos grátis**: o campo "link" deve apontar para um arquivo já existente em
  `assets/downloads/`. Para adicionar um arquivo novo, é preciso subir ele no repositório
  (o painel ainda não faz upload de arquivo).
- **Infoprodutos pagos**: o campo "link" é a URL de checkout da Hotmart
  (ex: `https://pay.hotmart.com/XXXXXXX`).

O painel não aparece no menu do site e é bloqueado em `robots.txt`, mas isso é só para
não aparecer em buscas — quem de fato impede alguém de salvar algo é o usuário/senha
verificado pelo servidor.

### Clientes e relatórios personalizados

A seção **Clientes** do painel lista os clientes cadastrados (nome + observações; excluir um cliente apaga também os relatórios dele).
**Não existe mais a página "pasta do cliente"** (`portal/cliente.html`): o relatório personalizado de cada cliente
(`portal/relatorios/<cliente>.html`, cadastrado como relatório "nativo" apontando para esse arquivo) já reúne as funções
que ficavam nela, então o caminho é direto:

- **Painel → Clientes → clicar no cliente** abre o relatório personalizado dele (`portal/relatorio.html?id=<id>`, que leva à página do relatório).
  Só se o cliente tiver **mais de um relatório ativo** aparece uma lista de escolha (`portal/index.html?cliente=<id>`); sem nenhum, o painel avisa.
- **Quem entra com um usuário do tipo "Cliente"** (pelo portal) cai direto no relatório do cliente dele, com a mesma regra de escolha.
  O usuário do tipo "Dashboard" continua indo direto ao relatório específico.
- `portal/abrir-relatorio.js` (`CMRelatorios.destino`) é o ajudante usado pelo painel e pelo portal para decidir entre "abrir direto", "escolher" e "não há relatório".
- O endereço antigo `portal/cliente.html?id=<id>` só redireciona para `portal/index.html?cliente=<id>`, para links e favoritos antigos não quebrarem.
- Ficam **sem acesso pela tela** (porque só existiam nessa página): criar dashboard pelo construtor livre (`admin/construtor.html`) ou por link público (Power BI/Looker Studio),
  editar, desativar e remover um relatório isolado. Os arquivos do construtor continuam no repositório, mas nada mais leva até eles.
  Relatórios já cadastrados desses tipos continuam abrindo normalmente quando aparecem na lista de escolha ou pelo link do relatório.
- Cadastrar o relatório personalizado de um cliente novo continua sendo feito fora do painel (um registro "nativo" com o endereço do arquivo em `portal/relatorios/`).
- **Dados de cliente nunca são públicos**: leitura e gravação exigem login no servidor, e ficam só no banco do servidor (nunca no repositório Git) — por isso nenhum cliente real está versionado aqui.

### Conteúdos e páginas de venda de infoprodutos (aba "Conteúdos")

No painel, a aba **Conteúdos** lista as publicações; **+ Nova publicação** abre o editor
(`admin/conteudo.html`). Ao começar, escolha o tipo:

- **Conteúdo**: artigo, manual de uso de planilha, apresentação de painel, novidade. Vira a página
  `/conteudos/<endereço>`, aparece na lista `/conteudos/` e o mais recente aparece na página inicial.
- **Infoproduto**: página de venda (imagens com legenda, lista do que vem no produto, perguntas
  frequentes, preço e botão de compra). Vira `/infoprodutos/<endereço>` e aparece **junto dos cartões
  de infoprodutos** da página inicial.

Cada publicação é uma lista de **blocos**: texto formatado, foto, imagem ao lado do texto, galeria,
arquivo para baixar (planilha, PDF, .pbix), tabela (dá para colar do Excel), fórmula com botão "Copiar",
painel/vídeo incorporado (Power BI "Publicar na Web", Looker Studio, Google Planilhas, YouTube, Vimeo),
o painel interativo de demonstração da home, caixa de destaque, passo a passo, lista, perguntas
frequentes, botão e chamada para compra. Dá para salvar como rascunho, **agendar** (data futura) e ver
a **pré-visualização** (computador e celular) com o mesmo visual do site.

**Publicar por arquivo:** um post também pode entrar no ar sem passar pelo painel: o arquivo `api/seeds/<nome>.php`
(retorna `['arquivos' => [...imagens exigidas...], 'post' => [...]]`, no mesmo formato do editor) é aplicado uma única vez,
na primeira chamada da API depois do deploy. Depois de criado, o post é editado normalmente no painel e, se for
apagado lá, não volta. **Agendamento:** com `'publicadoEm' => '2026-12-08T09:00:00-03:00'` no post, ele entra no banco
na hora, mas só aparece (lista, página, sitemap e home) a partir dessa data e hora; antes disso a página dá 404. Para mudar
o dia ou cancelar, edite a data no painel.

**Mudar um post que já está no ar, sem o painel:** `api/seeds/revisoes.php` lista revisões que rodam **uma vez** (o marcador fica na tabela `migracoes`). Há dois tipos:
`seed` (reaplica o conteúdo de um arquivo de `api/seeds` por cima do post, só se ninguém o editou no painel) e `categoria_para` (troca **só a categoria** de um post pelo
endereço, mesmo de post criado no painel e mesmo se foi editado; só troca se a categoria atual estiver em `categoria_de`, então o que alguém mudou no painel não é
sobrescrito; não mexe no texto nem nas datas). Foi assim que os posts sobre MEI passaram para a categoria **MEI**.

**Capa provisória:** publicação sem foto de capa ganha, na prévia do link (WhatsApp, LinkedIn...), uma
capa 1200x630 desenhada pelo servidor com a marca, a categoria e o título (`conteudos/capa.php`, fontes em
`assets/fonts/`, infoprodutos mostram também o preço). Se o servidor não conseguir desenhar, usa a
imagem fixa `assets/img/capa-padrao.png`, que também é a imagem da página inicial e da lista de conteúdos.

**Seguir a CM no Instagram:** todo artigo do blog termina com o cartão **"Acompanhe a CM no Instagram"** (`<aside class="art-siga">` em
`conteudos/post.php`, logo abaixo do convite para o diagnóstico e antes de "Leia também"), com o `@cm.financeiro` e o botão "Seguir no Instagram", que abre o
perfil em outra aba. É automático: vale para os artigos atuais e futuros, não depende do editor e **não aparece nas páginas de venda de infoprodutos**. O endereço
do perfil e o `@` ficam nas constantes `CM_INSTAGRAM_URL` e `CM_INSTAGRAM_USER` de `conteudos/_layout.php` (usadas também no rodapé do site): para trocar de perfil, mude só ali.
O estilo está em `assets/css/conteudos.css` (suba `CM_V_CSS` ao mexer nele).

**Compartilhar no Instagram:** todo artigo do blog tem, no rodapé, ao lado de WhatsApp e LinkedIn, o botão
"Instagram". O Instagram não tem endereço de compartilhamento para o navegador e não aceita link pronto numa
publicação, então o botão abre uma janela com a imagem do artigo (marca, categoria e título, no mesmo desenho
da capa provisória) em dois formatos: **Stories** 1080x1920 e **Feed** 1080x1350. Nela a pessoa pode
"Compartilhar imagem" (só aparece onde o navegador consegue compartilhar arquivos, ou seja, no celular: abre a
lista de apps com o Instagram), "Baixar imagem", "Copiar link do artigo" e "Abrir o Instagram"; o link do artigo
também é copiado ao compartilhar ou baixar, para colar no adesivo "Link" dos Stories. As imagens são geradas por
`conteudos/instagram.php` (desenho em `conteudos/_instagram.php`; endereço
`/conteudos/instagram/story|feed/<endereço>.png`, só para artigos publicados do blog, `noindex`, cache de 7 dias
com `?v=` que muda quando o título ou a categoria mudam). Se o servidor não tiver GD com FreeType, o botão não
aparece. Mudou o desenho? Aumente `CM_IG_VERSAO` em `_instagram.php`. Páginas de venda de infoprodutos não têm o
botão.

Detalhes técnicos: tabela `posts` (criada sozinha na primeira chamada, sem passo manual); código em
`api/blog_lib.php` (sanitização e renderização) e `api/blog_routes.php` (rotas `/api/posts`,
`/api/post` públicas e `/api/admin/post*` e `/api/admin/upload` só para administrador); páginas em
`conteudos/` e `infoprodutos/` (PHP, com `.htaccess` para os endereços bonitos); fotos e arquivos
enviados ficam em `uploads/midia/` no servidor (não vão para o Git). Qualquer pessoa com o endereço
consegue baixar um arquivo enviado: para produtos pagos, entregue o arquivo pela plataforma de venda.

### Medição da página inicial (para onde as pessoas vão e até onde rolam)

`assets/js/home-eventos.js` (carregado depois do `analytics.js`) manda eventos pelo `window.cmTrack`. Como todo o resto da medição, **só chegam ao Google Analytics depois do
aceite de cookies** e não levam dado pessoal (só o nome do evento e o local). Para conferir sem os códigos, abra a página com `?cm_debug=1` e olhe o console. No GA4 eles aparecem em
**Relatórios > Engajamento > Eventos**, um por nome (não precisa cadastrar nada):

- `nav_<item>`: cliques no menu do topo (`nav_conteudos`, `nav_sobre`, `nav_contato`, `nav_diagnostico`, `nav_portal` e, nas listas suspensas, `nav_sub_*` (`bpo`, `assistencia`, `acompanhamento`, `notas`, `servicos_todos`, `diagnostico`, `clinicas`, `infoprodutos`, `relatorio`)).
- `cta_hero_diagnostico`, `cta_diag_fazer`, `cta_diag_exemplo`: botões do topo e do bloco do diagnóstico. `hero_perfil_empresa`, `hero_perfil_autonomo`, `hero_perfil_clinica`: os atalhos "Ou escolha o seu caso" da primeira tela.
- `conteudo_card` (com o `slug` do post), `conteudo_ver_todos`, `painel_interagiu` (primeira vez que mexem no painel de demonstração), `painel_ver_relatorio`,
  `servico_bpo_exemplo`, `servico_bpo_saiba_mais`, `quero_<servico>` ("Quero esse serviço"), `infoproduto_detalhes` / `_baixar` / `_comprar` / `_ver_todos`.
- `form_contato_iniciou`: primeira vez que a pessoa **digita** no formulário (só focar um campo não conta: os botões "Quero esse serviço" focam o formulário sozinhos).
- `vista_<secao>`: a seção chegou à metade da tela (`vista_plataformas`, `vista_conteudos`, `vista_sobre`, `vista_instagram`, `vista_painel`, `vista_servicos`, `vista_infoprodutos`, `vista_contato`).
- `rolagem_25`, `rolagem_50`, `rolagem_75`, `rolagem_90`: quanto da página foi rolado. `vista_*` e `rolagem_*` contam uma vez por visita.
- `instagram_click` (em `main.js`): qualquer clique que leva ao Instagram, com o local no parâmetro.

Para marcar um botão novo, basta `data-evt="nome_do_evento"` no link (nomes com letras minúsculas, números e `_`, até 40 caracteres). Os números do GA4 só incluem quem aceitou os cookies.

**Peso das imagens:** os cartões de infoprodutos da página inicial usam a miniatura `capa-card.png` (720 x 378, cerca de 25 KB) que fica ao lado de cada `capa.png` em `assets/img/produtos/<produto>/`;
a capa inteira (200 a 300 KB) continua sendo a da página do produto e a do compartilhamento. Ao trocar uma capa, gere a miniatura de novo (o cartão volta sozinho para a capa inteira se ela não existir).

### Instagram na página inicial (aba "Instagram" do painel)

**Atenção:** desde a reorganização da página inicial o mural de capas e o perfil **não aparecem mais na home** (o Instagram fica no rodapé e na página de conteúdos). A aba "Instagram" do painel continua funcionando e a API `/api/instagram` segue no ar, caso o mural volte. Como era: uma seção com o perfil, o botão "Seguir" e as **capas das 4 publicações mais
recentes**. Cada capa é uma imagem guardada no próprio site e abre a publicação no Instagram. **O site não carrega nenhum script do Instagram nem de
terceiros** (sem cookie novo, sem chave de API, sem mudar a política de privacidade): por isso o mural é cadastrado à mão, em um minuto por post.

- **Cadastrar:** painel → **Instagram** → **Nova publicação**. Envie a capa (o primeiro card do carrossel, proporção 4:5; o navegador reduz para 720 x 900 antes de
  subir), cole o link da publicação (no Instagram: três pontinhos → "Copiar link") e, se quiser, uma descrição da imagem. Sem link, a capa abre o perfil.
  Dá para editar e remover. A seção mostra as 4 mais recentes (a lista guarda até 24) e **some sozinha se não houver nenhuma**.
- **Como funciona:** `api/instagram_routes.php` (tabela `instagram_posts`, criada sozinha; na criação entram as capas de "Como sair do vermelho", "Ponto de equilíbrio" e
  "Planejamento 2027", em `assets/img/instagram/`, sem link próprio) responde `GET /api/instagram?limite=4` (público) e `GET/PUT/DELETE /api/admin/instagram` (só
  administrador; o envio da imagem usa `POST /api/admin/upload`). A imagem só pode ser um arquivo do próprio site (`/uploads/midia/...` ou `/assets/img/instagram/...`) e o link só
  pode ser `https://(www.)instagram.com/...`. A página monta os cartões pela API do DOM (nada do servidor vira HTML). Código: `assets/js/main.js` (`carregarInstagram`),
  `assets/css/style.css` (`.ig-*`), `admin/instagram.js`.
- **Medição:** cliques que levam ao Instagram disparam o evento `instagram_click` (com o local: `publicacao`, `perfil`, `todas`, `contato` ou `rodape`), só depois do aceite de cookies.
- Também ganharam o link/ícone do Instagram a linha "Instagram" da seção de contato (antes era texto sem link) e o rodapé.

### Aparecer no Google (SEO)

O que o site já entrega aos buscadores, e onde mexer:

- **Mapa do site:** `/sitemap.xml` (arquivo fixo na raiz, um índice) aponta para `/conteudos/sitemap.xml`, que é
  gerado na hora por `conteudos/sitemap.php` com a página inicial, as listas (`/conteudos/`, `/infoprodutos/`),
  o diagnóstico e cada publicação, com a data de atualização. `robots.txt` aponta para o `/sitemap.xml`.
  Não cadastre sitemap novo à mão: publicar ou editar no painel já atualiza.
- **Página inicial (`index.html`):** título e descrição com o que as pessoas pesquisam (BPO financeiro), `canonical`,
  Open Graph e Twitter, e dados estruturados `Organization` + `WebSite` (nome, logo, telefone, e-mail, horário,
  Instagram e a lista de serviços). Se mudar telefone, e-mail, horário ou serviços na página, ajuste também o bloco
  `<script type="application/ld+json">` no `<head>`. Os valores (R$) ficam de fora de propósito, para não ficarem
  desatualizados.
- **Demais páginas** (`conteudos/_layout.php`): `canonical`, Open Graph, `robots` com `max-image-preview:large`
  (imagem grande nos resultados e no Discover), `noindex` só em 404. Artigos têm `Article` + `BreadcrumbList`,
  páginas de venda têm `Product`, `/diagnostico/` tem `WebApplication` e `/infoprodutos/` tem `CollectionPage`.
- **Vitrine `/infoprodutos/`:** lista, no servidor, todas as páginas de venda publicadas (antes era um redirecionamento
  para a página inicial). É o caminho que o Google segue até cada material; se não houver nenhum publicado, fica
  `noindex`. A vitrine da página inicial continua como estava.
- **Portal, painel e Áxis** ficam com `noindex` (meta e cabeçalho) e fora do sitemap.
- **O que depende de você** (não está no código): cadastrar o domínio no Google Search Console (verificação por DNS),
  enviar o `https://cmfinanceiro.com/sitemap.xml`, pedir a indexação das páginas principais e criar o Perfil da
  Empresa no Google. Se verificar o Search Console por tag HTML, a tag vai no `<head>` de `index.html`.

### Relatório do cliente: telas e níveis de acesso (`portal/relatorios/premium.html`)

O relatório de caixa é uma página única (a aplicação inteira roda no navegador; os dados ficam em `/api/relatorio-dados`).
Ele tem **dois níveis de acesso**, definidos pelo papel do login do portal:

- **Cliente, "dashboard" e visitante do demonstrativo** enxergam só as oito telas de `TELAS_CLIENTE`: **Resumo** (caixa de hoje,
  o que entra e sai em 30 dias, **Próxima folha** com data, valor e caixa previsto no dia, dois blocos **A receber** e **A pagar**
  que alternam entre "Próximos 7 dias" e "Mês" com seta para trocar o mês, e o gráfico do caixa), **Receitas e gastos** (por categoria, em "Últimos 7 dias" ou "Mês", sempre contra o período anterior de mesmo tamanho; mês em andamento compara com os mesmos dias do mês anterior; só realizados), **Fechamento mensal**, **Caixa previsto** (30/60/90 dias, semana a semana),
  **Calendário** (o mês dia a dia, com o que entra, o que sai e o caixa previsto), **Contas a receber e a pagar** (no "A receber", o quadro **Quem paga em dia e quem atrasa**: média de dias entre o vencimento e o
  pagamento de cada cliente nos últimos 12 meses), **Obras** (cada obra é uma linha que abre na própria tela: progresso do contrato,
  recebimentos, custos por tipo, quem mais recebeu, evolução mês a mês e próximos pagamentos; no topo, **Quanto trabalho você tem
  garantido**, que soma contrato menos recebido, e **As obras pagam a empresa?**, a cascata do mês: recebido das obras, custo das obras,
  custos da empresa e resultado) e **Equipes de empreita** (somente leitura: combinado, já pago e falta pagar de cada empreita; usa os
  mesmos dados da tela técnica Empreitas, sem notas nem situação de conferência).
  A próxima folha usa as classes de folha "Salários", "Saldo salarial" e "Adiantamentos" (`payrollRules`); o que ainda não está lançado
  aparece como estimativa, repetindo o último pagamento no mesmo dia do mês seguinte. O valor dos contratos (`settings.obras`) é
  preenchido pela CM em Obras e contratos; sem ele a carteira mostra um aviso. Regra de ouro: cada tela responde a uma pergunta, com um resumo curto no topo e um gráfico ou tabela só
  (valores em reais inteiros). Linguagem simples, sem CNPJ de conta, conciliação nem "data-base". **Não há alertas, faixas de atenção nem
  conferência com extrato**: o extrato exportado do Conta Azul já vem conferido, então o saldo de cada conta é saldo inicial + movimentos
  realizados do próprio arquivo (campos antigos `openingBalances` e `conciliadoAte`, se existirem em configurações salvas, são ignorados).
  As listas abertas em janela e o detalhe de um lançamento são versões simples e só leitura.
- **Todo valor tem período.** Número sem período não entra em tela do cliente: o que é do período inteiro (falta receber, falta pagar, valor e custo das obras, contratos, equipes de empreita) diz **"Todo o período"** (função `per()`, etiqueta `.periodo`, ou no texto de apoio do número); os demais trazem a data, o intervalo ("de 29/12 a 05/01") ou o mês. O teste `relatorio_cliente_ui.mjs` confere os números do topo das telas Caixa, Contas, Obras e Equipes.
- **Expandir e recolher** é sempre igual: seta que gira. "Ver todos (N)" abre a lista na própria página (`collapsible()`), as obras
  usam `<details class="acc">` (com "Abrir todas" e "Fechar todas") e o estado aberto de cada obra é guardado em `S.ui.obrasAb`.
- **Visual:** menu grafite com acentos bronze/champanhe (variáveis em `:root`, com modo escuro); o demonstrativo troca a paleta por verde-oliva em `build_demo.py`.
- **Empreitas** (nomes, valores combinados e pagamentos fora do sistema) ficam na base protegida da CM (`settings.empreitas` em `/api/relatorio-dados`), não no código. Quando a base ainda não tem a lista, o primeiro acesso da CM grava a lista padrão uma vez (`loadState()`); cliente nunca grava.
- **Celular (até 900px):** o topo vira uma linha só (marca da empresa + seletor de CNPJ; o "Atualizado em" desce para logo abaixo), e o menu
  vira uma **barra de abas fixa no pé da tela** (Resumo, Fechamento, Contas, Obras e "Mais", que abre o menu completo em gaveta com fundo
  escurecido). Abas de seção rolam de lado, cartões de números ficam em duas colunas e o gráfico de cascata quebra os nomes em duas linhas.
  O topo e a barra são montados por `renderTabbar()` e pelo CSS do fim do `<style>`; no computador nada disso aparece.
- **A CM (admin)** vê as mesmas oito telas no topo do menu e, em seções separadas ("Análise detalhada" e "Dados e sistema",
  marcadas "só a CM vê"), tudo o que já existia: Painel técnico, Fluxo detalhado, A receber/A pagar (detalhe), Obras e contratos,
  Despesas, Folha e pessoal, Empreitas, Relatório executivo, Lançamentos, Importação e pendências, Configurações e Backup.
  O botão **Ver como cliente** (barra de cima) mostra o relatório exatamente como o cliente vê, com uma faixa de prévia.
- **A lista é permitida, não proibida**: `podeVer()` só libera ao cliente o que está em `TELAS_CLIENTE`. Uma tela técnica nova
  nunca aparece para o cliente por esquecimento, e digitar o endereço (`#importacao` etc.) volta ao Resumo.
- **O servidor também barra**: `PUT /api/relatorio-dados` só aceita o admin (cliente e dashboard recebem 403) e cada um só lê o
  relatório que lhe pertence. Esconder as telas é conforto; a segurança está na API.
- Para a CM (e só para ela), `S.ui.verComoCliente` troca o modo; `modoCliente()` é o que decide menu, controles do topo
  ("Data-base"/"Hoje"), colunas das listas e o detalhe de lançamento.
- O que mudou de lugar para o cliente: o antigo "Painel" (saldos conferidos, validações, resumo por CNPJ) virou **Painel técnico**,
  só da CM; o "Relatório executivo" (arquivo de entrega) também é só da CM, e o cliente exporta a apresentação no Fechamento mensal.
- Testes: `tests/ui/relatorio_cliente_ui.mjs` (menu e bloqueios por papel, prévia da CM, telas com dados, celular) e
  `tests/api/relatorio_dados_api.mjs` (leitura e gravação por papel e isolamento entre clientes).
- O demonstrativo (`demo.html`) é gerado deste arquivo: depois de mudar o `premium.html`, rode `python3 tools/demo/build_demo.py`.

### Relatório de exemplo público (`/relatorio-exemplo/`)

Para mostrar o produto a quem ainda não é cliente **sem expor nenhum cliente real**: a página `relatorio-exemplo/index.php`
apresenta o relatório mensal do BPO com imagens do demonstrativo (`assets/img/exemplo/`), a lista do que o relatório reúne e
um botão "Abrir o relatório interativo" que leva a `portal/relatorios/demo.html`.

- **O demonstrativo é 100% fictício** (Atlas Pinturas Prediais) e abre **sem login**, só leitura e só com as oito telas do
  cliente (veja "Relatório do cliente" abaixo), com uma faixa avisando que é um exemplo. Quem está logado no painel ou no
  portal continua com o papel de sempre (admin vê tudo, sem a faixa). Nada é gravado no servidor.
- `demo.html` é **gerado**: mudou o `premium.html` ou o comportamento do demonstrativo? Edite `tools/demo/build_demo.py` e
  rode `python3 tools/demo/build_demo.py` (nunca edite o `demo.html` à mão).
- O demonstrativo fica com `noindex`; quem aparece no Google é a página `/relatorio-exemplo/` (está no sitemap, com
  botões na home, no cartão do BPO Financeiro e no rodapé).
- As quatro imagens da galeria (`relatorio-resumo`, `-fechamento`, `-calendario` e `-obras`) são capturas do demonstrativo como o
  **cliente** vê (1400x926, WebP) e a de compartilhamento é `relatorio-exemplo-og.jpg` (1200x630, recorte do Resumo). A
  página `/bpo-financeiro/` usa `relatorio-resumo.webp`. Mudou o visual do relatório? Refaça as capturas e suba o `?v=` das
  imagens em `relatorio-exemplo/index.php`.
- **Relatórios de clientes reais nunca entram aqui**: ficam atrás do login do portal. Para mostrar um caso real, só com
  autorização por escrito do cliente e com nomes e valores ocultos.

**Cache de CSS/JS:** o navegador e o CDN da Hostinger guardam `arquivo?v=N` por 7 dias. Ao mudar `assets/css/conteudos.css`
(ou `conteudos.js`), aumente `CM_V_CSS` (ou `CM_V_JS`) em `conteudos/_layout.php` e o `?v=` do `conteudos.css` em `index.html`;
senão os visitantes continuam recebendo a versão antiga.

### Usuários com acesso limitado

Além do seu login (usuário/senha configurado como secret do Worker — sempre com
acesso total), a aba **"Usuários"** do painel (`admin/index.html`) permite criar
outros acessos, cada um com uma permissão:

- **Administrador** — acesso total ao painel, igual ao login mestre.
- **Cliente** — só enxerga o relatório de **um** cliente específico (o portal abre direto o
  relatório dele), em modo leitura — útil pra dar acesso só ao que já foi publicado daquele cliente.
- **Dashboard** — só enxerga **um** dashboard específico
  (`admin/relatorio.html?id=<id>`), em modo leitura — útil pra compartilhar o link de
  apresentação de um dashboard só com quem precisa ver aquele, sem dar acesso a mais
  nada.

Essas senhas ficam guardadas no Cloudflare KV com hash (PBKDF2), nunca em texto puro —
diferente do login mestre, que continua sendo um secret do Worker. Criar, editar e
excluir usuários exige estar logado como administrador.

### CM Diagnóstico (plataforma de análise e captação de leads qualificados)

O botão principal do topo da home e a seção "Plataformas digitais" levam a `/diagnostico/` (`diagnostico/index.php`).
Não é um questionário genérico: o percurso se adapta ao perfil de quem responde, uma pergunta por tela.

1. **Perfil** (segmento, tempo, porte, equipe, modelo) — com um resumo de como o percurso será adaptado
   (quem trabalha sozinho não responde sobre funcionários nem folha).
2. **Panorama financeiro** — faturamento, custos diretos, despesas fixas, dívidas, reserva de caixa e
   formas de recebimento, em faixas.
3. **Operação do segmento** — alimentação (estoque, desperdício, custo por item, compras), saúde,
   estética e beleza, comércio, serviços e "outro".
4. **Organização e gestão** — separação pessoal/negócio, registros, contas a pagar e a receber,
   retirada, lucro, planejamento e acompanhamento.
5. **Aprofundamento** — só aparece quando as respostas pedem (aplicativos, cartão, estoque, perdas, fichas
   técnicas, convênios, pacotes, recebíveis, dívidas).

No fim a pessoa informa os dados de contato (com aceite) e recebe o relatório. O resultado traz **três
análises separadas** (saúde financeira, maturidade de gestão e eficiência operacional), seis dimensões, uma
leitura integrada e recomendações por prioridade — nunca uma nota única. Há também uma **simulação** com um
negócio de alimentação (`/diagnostico/?exemplo=1`, ou o link "Ver um exemplo"); ela não envia nada.

**Três caminhos, escolhidos antes de começar.** A tela inicial mostra três cartões, cada um com o tempo estimado, o que a pessoa
precisa ter à mão e o que recebe (a escolha também pode ser trocada no resumo do perfil):

| Caminho (`r.modo`) | Como é | Tempo estimado* |
|---|---|---|
| **Rápida** (`rapido`) | tudo em faixas aproximadas | 6 a 8 minutos |
| **Intermediária** (`intermediario`) | só a **etapa 2** (os números do mês: faturamento, vendas, dias, custos, despesas fixas, folha, impostos, retirada e saldo) em valores reais; o resto em faixas | 10 a 12 minutos |
| **Completa** (`preciso`) | valores reais em todas as etapas, detalhes do segmento (ocupação da agenda, faltas, estoque, valor da hora), dívidas, prazos de receber e pagar | 12 a 15 minutos, mais o tempo de reunir os dados |

\* Estimativa para quem já tem as informações à mão: 12 a 15 s por pergunta de escolha e 30 a 40 s por número. A quantidade de
perguntas varia pouco por segmento (rápida 22 a 30, intermediária 26 a 34, completa 28 a 39). **Mudou a quantidade de perguntas?
Reveja os tempos em `CAMINHOS` (`assets/js/diagnostico.js`).** Para chegar a eles basta contar com `D.sequencia(respostas)`.

Nos caminhos com valores, as perguntas de faixa viram campos de valor (R$, %, dias, horas; quem não sabe o valor exato volta à
faixa) e é oferecida a **importação de extrato** (OFX, CSV ou Excel, lida no navegador). A regra de quando uma pergunta vira valor
está em `valorEm(r, etapa)` (`assets/js/diagnostico-dados.js`). O relatório dos caminhos intermediário e completo ganha um
**painel gráfico** (cascata da venda até a sobra do mês e indicadores-chave). Quem respondeu um caminho menor pode "Aprofundar" sem
repetir o que já respondeu. O link `/diagnostico/?caminho=rapida|intermediaria|completa` destaca ("Sugerido para você") o caminho
na tela inicial, útil em mensagens de prospecção; a pessoa ainda escolhe e clica. O e-mail de aviso e a aba Diagnósticos do painel
mostram o caminho (Rápido, Intermediário ou Completo).

**Quem começou e não terminou (funil anônimo).** O diagnóstico só pede nome e contato no fim, então quem desiste no meio é anônimo. Para saber **quantos
são e onde pararam**, a cada tela do percurso o navegador avisa `POST /api/diagnostico/progresso` (`registrarProgresso` em `assets/js/diagnostico.js`,
via `sendBeacon`; falha silenciosa, nunca atrapalha o percurso): código aleatório da visita (guardado junto com o rascunho local, então "Continuar de onde
parei" segue a mesma visita), caminho, segmento, tela (`q:<id da pergunta>`, `perfil`, `importar`, `importado`, `contato` ou `relatorio`), etapa, quantas
perguntas foram respondidas, total do percurso e aparelho (celular/computador). **Nunca** vão e-mail, telefone, valores nem o conteúdo das respostas; o
exemplo (simulação) não registra nada. **Nome da empresa (opcional):** o percurso começa pela tela "Conte qual é o seu negócio" (`telaEmpresa` em `assets/js/diagnostico.js`), com o campo do nome da
empresa **opcional**. O aceite ("a CM guarde o nome da empresa e o andamento do meu diagnóstico, mesmo que eu não chegue ao fim", com link para a política de privacidade) só aparece, e só é exigido, quando a pessoa digita um nome; sem nome, o percurso segue normalmente e o andamento continua sendo registrado de forma anônima.
O rascunho guarda `pe` (a pessoa já passou por essa tela), para quem pulou o nome não ser levado de volta a ela ao retomar. O nome só vai ao funil **com o aceite** (`empresa` + `aceite: 1`; sem aceite o servidor descarta, e um aviso sem nome nunca
apaga um nome já guardado), fica em `diagnostico_progresso.empresa` e aparece no painel em "Últimas pessoas que pararam". Também pré-preenche o campo "Empresa" do formulário final.
Rascunhos salvos antes dessa tela (sem nome) pedem o nome ao serem retomados e voltam à pergunta em que a pessoa parou; voltar ao início e recomeçar cria uma nova visita. A tabela `diagnostico_progresso` é criada sozinha (`garantirTabelaProgressoDiagnostico` em `api/index.php`); o IP vira um
hash que **muda todo dia** e só limita abuso (30 visitas novas por IP por hora, 600 no site, 400 avisos por visita; o excesso é descartado em silêncio);
registros com mais de 180 dias são apagados. "Concluiu" = chegou ao relatório (continua concluída se depois "aprofundar"); "não terminou" = não chegou ao
relatório e está parada há mais de 30 minutos (se a pessoa voltar pelo mesmo aparelho, deixa de contar como parada). Para ver: **painel → Diagnósticos →
"Quem não terminou"** (`admin/funil.js`, `GET /api/diagnostico/funil?dias=7|30|90`, só admin): cartões (começaram, chegaram ao relatório, não
terminaram, respondendo agora), **onde as pessoas pararam** (a pergunta ou tela, com etapa; "Formulário de contato" destacado: responderam tudo e
desistiram na hora de informar os dados), quebra por caminho, segmento e aparelho e as últimas visitas paradas (anônimas, com uma referência curta).
Os nomes das perguntas vêm do próprio percurso (`CMDiag.pergunta`); pergunta removida do percurso aparece com o código e um aviso. A política de privacidade
(`privacidade/index.php`) descreve esse registro. **Mudou o percurso (telas ou perguntas)?** O funil acompanha sozinho, pois usa os mesmos códigos.
Opcionalmente a pessoa **importa o extrato** (OFX, CSV ou Excel .xlsx; PDF não é aceito): o sistema identifica faturamento,
custos, despesas, impostos, retirada, dívidas, canais de venda e saldo, pede que ela confirme as maiores origens, mostra
"o que encontramos e o que vamos perguntar" (só pergunta o que o extrato não deu) e o painel passa a incluir entradas e
saídas mês a mês, os canais de venda e o saldo semana a semana.
- **Privacidade**: o arquivo é lido **no navegador** (`assets/js/diagnostico-importar.js` não faz requisição de rede) e nunca
  é enviado. Se a pessoa enviar o diagnóstico, só vão totais: por categoria, por mês e por semana, sem nomes, descrições nem
  o arquivo. Isso também é o que fica no banco e aparece no painel.
- **Regras de classificação** (palavras-chave de adquirentes, aplicativos, aluguel, energia, impostos, parcelas...): ficam
  em `RE_ENTRADA` e `RE_SAIDA` no importador. O que as regras não reconhecem (em geral transferências para pessoas) é
  perguntado à pessoa. Cada valor importado continua editável.
- **Modo preciso (código)**: perguntas com `tipo: 'valor'` e a função `par()` (cria o campo de valor a partir da faixa) em
  `diagnostico-dados.js`; indicadores e pontuações novos em `diagnostico-motor.js`; recomendações exclusivas em `diagnostico-recs.js`;
  gráficos (SVG, sem biblioteca) em `diagnostico-relatorio.js`.

- **Onde editar**: `assets/js/diagnostico-dados.js` (perguntas, opções, pontos de cada resposta e as
  referências de margem por segmento em `LIM_MARGEM`), `diagnostico-recs.js` (recomendações e quando
  aparecem), `diagnostico-motor.js` (cálculo dos indicadores, notas e leitura integrada),
  `diagnostico-relatorio.js` (o relatório e o painel gráfico) e `diagnostico-importar.js` (leitura de extratos). Para um novo segmento: incluir em `SEGMENTOS`, criar as
  perguntas da etapa 3 com `se`, e preencher `LIM_MARGEM`, `EFICIENCIA_DESC`, as opções de recebimento e as
  recomendações. Ao alterar qualquer arquivo, aumente o `?v=` dele em `diagnostico/index.php` e `admin/index.html`.
- **Calibragem**: os pesos, as notas e as referências de margem são regras práticas para pequenos negócios,
  não benchmarks validados — vale ajustá-los comparando com casos reais.
- **Indicadores**: vêm de faixas de valor (usa-se o ponto médio de cada faixa), por isso são estimativas e o
  relatório avisa disso. "Não sei informar" nos valores deixa o indicador de fora e vira a recomendação de
  levantar os números; nas perguntas de prática vale 0 ponto.
- **Dados**: cada envio vai para a tabela `diagnosticos` (colunas `segmento`, `versao`, `respostas_json` e
  `resultado_json` são criadas sozinhas na primeira chamada da API) e aparece na aba **"Diagnósticos"** do painel,
  com segmento, nível de cada análise, o relatório completo e as respostas pergunta a pergunta. Diagnósticos do
  formulário antigo continuam abrindo normalmente. A CM também recebe um e-mail de aviso (função `mail()` do PHP,
  melhor esforço; se falhar, o registro continua no painel).
- **Spam**: campo-armadilha invisível, validação de e-mail e consentimento no servidor e limite de tamanho do envio.

#### Relatório em PDF: baixar e receber por e-mail

Na tela do relatório há uma barra no topo e um botão no rodapé: **Baixar em PDF**. Logo depois do relatório aparecer, o PDF é
preparado e **enviado automaticamente para o e-mail informado**; a barra mostra o andamento (preparando, enviando, enviado, ou
erro com "tentar enviar de novo"). No exemplo (simulação) só há o download, nunca o envio.

- **Onde o PDF é gerado**: no navegador (`assets/js/diagnostico-pdf.js`, com jsPDF e html2canvas em `assets/vendor/`, licenças em
  `assets/vendor/LICENSES.md`, carregadas só na hora de gerar). As regras e os textos do relatório vivem no JavaScript, então o
  servidor não consegue regerá-lo; assim o PDF sai igual ao que a pessoa vê. É sempre desenhado em largura de computador, mesmo no
  celular, em páginas A4 com cabeçalho, rodapé e numeração, cortadas sem partir cartões nem separar título do conteúdo. O PDF é
  uma imagem das páginas (o texto não é selecionável) e não leva links.
- **Envio (`POST /api/diagnostico/pdf`)**: o cadastro do diagnóstico devolve `id` e `pdfToken` (só o hash fica no banco, colunas
  `pdf_token_hash`, `pdf_enviado_em`, `pdf_tentativas` criadas sozinhas pela migração). O navegador manda o PDF em base64 com esse
  token; o servidor valida, monta o e-mail (texto + HTML + PDF anexo, remetente `nao-responda@cmfinanceiro.com`) e descarta o PDF:
  **nada é gravado em disco nem no banco**.
- **Proteções** (o PDF vem do navegador, então o endpoint é tratado como público): token de uso único, válido por 2 horas, no máximo
  3 tentativas por diagnóstico; no máximo 3 envios por endereço em 24 horas e 40 por hora no site todo; PDF até 6 MB; só aceita o que
  parece exatamente com a saída do gerador do site (jsPDF, páginas com imagem), sem scripts, links, ações, formulários nem arquivos
  embutidos (`validarPdfDiagnostico` em `api/index.php`); só o endereço validado vai nos cabeçalhos do e-mail e o nome entra apenas
  no corpo, escapado. Ao passar de um limite, a pessoa vê a mensagem e continua podendo baixar o PDF.
- **Painel**: o detalhe do diagnóstico mostra se e quando o PDF foi enviado ao cliente.
- **Entrega do e-mail**: usa a função `mail()` do PHP (como os demais avisos). Para não cair em spam, o domínio precisa ter SPF e
  DKIM configurados no painel da hospedagem. "Enviado" significa que o servidor aceitou a mensagem, não que ela foi entregue;
  por isso a tela sugere olhar a caixa de spam. Se quiser que respostas ao e-mail cheguem à CM, acrescente um `Reply-To` em
  `enviarRelatorioPdfPorEmail`.
- **Testar localmente**: `php -S` com um `api/config.php` de teste e, no `php.ini`/linha de comando, `sendmail_path` apontando
  para um script que grave a mensagem em arquivo (a saída de `mail()` fica em um `.eml` com o PDF anexo).

## Segurança (resumo do que está em vigor)

- **Limite de tentativas de login (painel `/admin/` e API `/api/*`)**: depois de 20 erros do mesmo IP com o mesmo
  usuário, 60 erros do mesmo IP (qualquer usuário) ou 100 erros contra o mesmo usuário (qualquer IP) em 15 minutos,
  a API responde `429` com `Retry-After: 900`, **sem nem conferir a senha** (então senha certa também é recusada
  durante o bloqueio). Acertar a senha limpa as falhas daquele IP + usuário. Requisições sem credencial nunca contam.
  A tabela `tentativas_login` (criada sozinha) guarda só hashes truncados, sem usuário, senha nem IP em texto, e é
  limpa de tempos em tempos. Se o banco falhar, o limite deixa passar (falha aberta) para não derrubar o painel.
  O IP considerado é o **último** de `X-Forwarded-For` (o primeiro pode ser forjado por quem ataca; conferido em produção:
  o CDN da Hostinger acrescenta o IP real da conexão no fim). Vale também para os limites do formulário de contato e do
  funil do diagnóstico. Código em `api/index.php` (`autenticarSessao`) e `api/seguranca_http.php` (`cmIpDoCliente`).
- **Senhas**: mínimo de **10 caracteres** para usuários do painel e na redefinição por e-mail
  (o Áxis continua exigindo 8, com bcrypt e limite próprio).
- **Cabeçalhos HTTP**: `nosniff`, `X-Frame-Options`, `Content-Security-Policy` (só `frame-ancestors`, `base-uri` e
  `object-src`, para não quebrar scripts de terceiros), `Referrer-Policy`, `Permissions-Policy` e `HSTS` (1 ano,
  sem subdomínios); `X-Powered-By` removido. São enviados por `cmCabecalhosSeguranca()` (`api/seguranca_http.php`)
  na API e nas páginas PHP do blog/infoprodutos/diagnóstico, e por `.htaccess` (`mod_headers`) em `admin/`, `portal/`
  e `consultorio/`. **Páginas estáticas na raiz (`index.html` etc.) só recebem esses cabeçalhos se o `.htaccess` da
  raiz do servidor (que não fica no repositório) os definir.**
- **Arquivos internos não publicados**: o deploy (`.github/workflows/deploy-hostinger.yml`) não envia `*.md`,
  `admin/worker.js` nem `db/**` ao servidor, e os `.htaccess` de `admin/` e `portal/` negam acesso a `.md`, `.sql`,
  `.log` e `worker.js` caso apareçam por lá. O repositório no GitHub é público, então estes arquivos continuam
  legíveis lá; para evitar isso, torne o repositório privado.
- **Segredos**: `api/config.php` nunca vai para o Git (está no `.gitignore`) e fica só no servidor.

## Configurações pendentes (precisam dos seus dados reais)

### Raio-X financeiro para clínicas (`/clinicas/`)

Ferramenta gratuita para prospecção de clínicas: quem recebe o link preenche números **aproximados** (3 etapas) e recebe, na hora,
o ponto de equilíbrio (em R$ e em atendimentos por dia), margem de segurança, ocupação da agenda, custo de faltas e glosas, dinheiro
de convênio "a caminho", "para onde vai cada R$ 100", gráfico do ponto de equilíbrio, as alavancas ordenadas por ganho e um simulador.

- **Nada do que a pessoa digita é enviado ou guardado**: o cálculo roda no navegador. Os números só vão para a CM se a pessoa usar o
  formulário da página e deixar marcada a opção "Enviar junto o resultado do meu raio-X" (um resumo em texto entra na mensagem,
  limite de 1500 caracteres da API). A ferramenta não pede nem aceita dados de pacientes.
- Arquivos: `clinicas/index.php` (página, campos e FAQ), `assets/js/clinicas-calculo.js` (cálculos puros: `calcular`, `cenario`,
  `alavancas`, `achados`, `resumoTexto`; mudou uma premissa? ajuste só ali e rode um teste com `node`), `assets/js/clinicas.js` (tela)
  e `assets/css/clinicas.css` (inclui a impressão: "Salvar em PDF" usa `window.print()` e mostra só o resultado).
- Premissas: receita líquida = faturado menos a glosa; custos variáveis (repasse, insumos, impostos, taxas de cartão) são % da
  receita líquida; a agenda comporta salas x horas por dia x dias por mês ÷ duração; uma falta não é reposta. Os limites usados nos
  alertas (faltas acima de 10%, glosa acima de 5%, prazo de convênio acima de 45 dias, ocupação abaixo de 60% etc.) são referências
  gerais, não regras: ajuste em `achados()` se a CM tiver outra referência.
- Eventos de medição (`window.cmTrack`): `raiox_clinica_iniciado`, `raiox_clinica_concluido` (com a especialidade) e `raiox_clinica_pdf`.
  Nenhum valor financeiro vai para as ferramentas de medição. Os contatos chegam com origem `clinicas` na aba Contatos do painel.
- Para a prospecção, use links com UTM, por exemplo `https://cmfinanceiro.com/clinicas/?utm_source=whatsapp&utm_medium=prospeccao&utm_campaign=clinicas`.

### 1. Formulário de contato (já configurado: sem Formspree)
Os formulários de contato do site (`#formRelatorio` na página inicial e o da página `/bpo-financeiro/`) usam o
próprio servidor, não um serviço externo. O script `assets/js/contato.js` envia qualquer
`<form data-contato-form data-origem="...">` para `POST /api/contato`, que:
- valida nome, telefone/WhatsApp com DDD, e-mail (opcional, se vier tem de ser válido) e o aceite do contato;
- descarta robôs (campo-armadilha `website`) e limita 5 envios por hora por pessoa (guarda só um resumo do IP) e 80 por hora no site todo;
- grava na tabela `contatos` (criada sozinha no primeiro envio) junto com a origem da visita: `utm_source`, `utm_medium`,
  `utm_campaign`, `utm_term`, `utm_content`, `gclid` e `fbclid`. O script guarda essa origem durante a visita (sessionStorage),
  então vale mesmo se a pessoa abrir outra página do site antes de enviar;
- avisa a CM por e-mail (mesmo destino dos avisos do diagnóstico) com link direto para o WhatsApp da pessoa.

### E-mails do site (avisos, relatório em PDF, redefinição de senha)
Todos os e-mails passam por `api/mailer.php` (`cmEnviarEmail`). Se o `config.php` (que fica só no servidor, nunca no GitHub)
tiver `smtp_host`, `smtp_user` e `smtp_pass`, o envio é por **SMTP autenticado** com uma caixa de e-mail do domínio; sem isso,
cai no `mail()` do PHP, que em hospedagem compartilhada costuma ser descartado ou ir para o spam. Chaves (veja `api/config.sample.php`):
`smtp_host`, `smtp_port` (465 ou 587), `smtp_secure` (`ssl`, `tls` ou `none`), `smtp_user`, `smtp_pass`, `smtp_from` e,
opcional, `aviso_para` (quem recebe os avisos de novo contato e de novo diagnóstico). O botão **Testar aviso por e-mail**, na aba
Contatos do painel, envia uma mensagem de teste e mostra o caminho usado e o motivo, se falhar. A senha da caixa nunca aparece
em mensagens de erro.

Os contatos aparecem no painel, aba **Contatos** (ver, marcar como lido, remover, e de qual campanha veio). Para criar
outro formulário em qualquer página, basta o `<form>` com os campos `nome`, `telefone`, `email`, `empresa`, `interesse`,
`mensagem`, o campo-armadilha, a caixa `consentimento` e o script `contato.js`.

**Se você já tinha publicado o Worker antes:** toda vez que `admin/worker.js` for
atualizado (o arquivo ganhou rotas e validações novas várias vezes — clientes/
relatórios, usuários, Diagnóstico Financeiro, e agora o construtor de dashboards),
copie o conteúdo novo para o Worker no Cloudflare (Edit code → colar → Save and
Deploy). Nenhuma variável nova é obrigatória.

### 5. Site público já busca os dados em tempo real
`assets/js/main.js` (constante `ADMIN_API_URL`) já aponta pro Worker publicado — os
Infoprodutos do site mostram direto o que está cadastrado no painel (sem precisar de
novo deploy a cada alteração), com `assets/data/infoprodutos.json` só como reserva
caso o servidor esteja fora do ar. O CM Diagnóstico envia as respostas para o mesmo servidor
(`/api/diagnostico`).

## Publicação

O site já está pronto para o GitHub Pages: basta habilitar Pages apontando para a branch
publicada, usando a pasta raiz (`/`).
