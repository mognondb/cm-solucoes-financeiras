<?php
/**
 * Semente (uma única vez): publica o post "Passei do limite do MEI: e agora? O que fazer em 2026 e o que muda em 2027".
 * Categoria "MEI" (antes "Empreender"; revisão r2 em api/seeds/revisoes.php). Tom igual ao dos outros posts da CM: educativo, sem promessa de resultado; os exemplos são fictícios.
 * REGRAS CONFERIDAS EM 14/12/2026 (fontes: Agência Brasil, Câmara, Senado, PGFN, Receita e gov.br, pela busca; as páginas oficiais não abriram no ambiente de trabalho):
 *   - 2026: teto de R$ 81.000 por ano (R$ 6.750 por mês de atividade no ano de abertura; fração de mês conta como mês inteiro); tolerância de 20% = R$ 97.200.
 *     Até 20%: paga o imposto sobre o excesso (calculado na DASN-SIMEI), desenquadra em 1º de janeiro do ano seguinte. Acima de 20%: desenquadramento
 *     retroativo a 1º de janeiro (ou à abertura do CNPJ); comunicar até o último dia útil do mês seguinte ao do excesso, no Portal do Simples Nacional.
 *   - Lei Complementar 238/2026 (sancionada em outubro de 2026): teto de R$ 110.000 em 2027 e R$ 140.000 a partir de 2028; até 2 empregados (hoje 1);
 *     perdão de dívidas federais do MEI com vencimento até 13/10/2026 (automático; não alcança ICMS e ISS; quem continua MEI paga em dia o DAS de jan a jun/2027).
 *   - NÃO confirmado nas fontes (por isso o texto manda conferir): como a tolerância de 20% se aplica ao novo teto.
 * Contas dos exemplos: 86.000 − 81.000 = 5.000 (6,2% de 81.000); 100.000 − 81.000 = 19.000 (23,5%); 100.000 − 97.200 = 2.800;
 *   abertura em agosto: 5 meses × 6.750 = 33.750; com 20%: 40.500.
 * ATENÇÃO: regra tributária muda. Se for reaproveitar este texto, confira de novo o Portal do Simples Nacional e o Portal do Empreendedor.
 * Aplicada por api/index.php (garantirPostsIniciais). Depois de criado, o post é editado normalmente no painel;
 * se for apagado lá, ele não volta (o marcador "seed:<nome do arquivo>" fica na tabela "migracoes").
 */
return [
  'arquivos' => [],
  'post' => json_decode(<<<'JSON'
{
 "tipo": "blog",
 "titulo": "Passei do limite do MEI: e agora? O que fazer em 2026 e o que muda em 2027",
 "slug": "passei-do-limite-do-mei-e-agora-o-que-fazer-e-o-que-muda-em-2027",
 "resumo": "Passar do limite do MEI é sinal de que o negócio cresceu, mas pede ação. Veja o que acontece com excesso de até 20% e acima disso em 2026, o que muda ao virar microempresa e o que a nova lei traz para 2027 e 2028: teto maior, dois empregados e perdão de dívidas.",
 "seoDescricao": "Passou do limite do MEI? Veja o que acontece com excesso de até 20% e acima, o que muda para microempresa e o novo teto do MEI em 2027 e 2028.",
 "categoria": "MEI",
 "tags": "MEI, limite do MEI, teto do MEI, desenquadramento do MEI, microempresa, Simples Nacional, DAS, Lei Complementar 238/2026, perdão de dívidas do MEI",
 "autor": "CM Soluções Financeiras",
 "status": "publicado",
 "publicadoEm": "2026-12-14T17:52:53-03:00",
 "blocos": [
  {
   "t": "texto",
   "html": "<p>Dezembro é a hora em que muito microempreendedor individual (MEI) soma o ano e leva um susto: o faturamento passou do limite. A primeira reação costuma ser de preocupação, mas passar do limite não é o fim do negócio. É sinal de que ele cresceu, e o que existe é um conjunto de regras sobre o que fazer a partir daí.</p><p>Neste post, explicamos o que acontece quando o MEI ultrapassa o teto em 2026, como se organizar, o que muda ao virar microempresa e o que a nova lei traz para 2027 e 2028. As regras são de dezembro de 2026 e podem mudar, então use este texto como guia e confirme os detalhes nos portais oficiais e com o seu contador.</p>"
  },
  {
   "t": "destaque",
   "variante": "info",
   "titulo": "Em resumo",
   "html": "<p>Em 2026, o limite do MEI é de <strong>R$ 81.000 por ano</strong>. Passando até 20% desse valor, você continua MEI até o fim do ano, paga imposto sobre o que excedeu e vira microempresa em janeiro. Passando de 20%, a mudança é retroativa ao início do ano. Para 2027, uma lei já sancionada eleva o teto para <strong>R$ 110.000</strong>, mas ela não muda o faturamento de 2026.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>Os números de 2026</h2><p>O limite considera a <strong>receita bruta</strong> do ano: tudo o que o negócio vendeu ou cobrou pelos serviços, com ou sem nota fiscal, e não só o que sobrou no fim. Estes são os valores para o faturamento de 2026:</p>"
  },
  {
   "t": "tabela",
   "cab": true,
   "linhas": [
    [
     "O quê",
     "Valor",
     "Como funciona"
    ],
    [
     "Limite anual",
     "R$ 81.000",
     "Equivale a uma média de R$ 6.750 por mês."
    ],
    [
     "Tolerância de 20%",
     "até R$ 97.200",
     "Excesso de até 20% sobre o limite (R$ 16.200) tem regra mais branda."
    ],
    [
     "Quem abriu o CNPJ em 2026",
     "R$ 6.750 × meses de atividade",
     "Conta o mês de abertura inteiro, mesmo que a empresa tenha aberto no meio dele."
    ]
   ],
   "legenda": "Valores de 2026. Confirme no Portal do Simples Nacional."
  },
  {
   "t": "texto",
   "html": "<p>Um exemplo: quem abriu o CNPJ em agosto tem 5 meses de atividade no ano (agosto a dezembro). O limite proporcional é de 5 × R$ 6.750, ou seja, <strong>R$ 33.750</strong>, e a tolerância de 20% leva esse valor a R$ 40.500.</p><h2>O que acontece quando passa do limite</h2><p>O efeito depende de quanto o faturamento passou:</p>"
  },
  {
   "t": "tabela",
   "cab": true,
   "linhas": [
    [
     "Faturamento no ano",
     "O que acontece"
    ],
    [
     "Até R$ 81.000",
     "Segue como MEI normalmente."
    ],
    [
     "De R$ 81.000,01 a R$ 97.200 (até 20% acima)",
     "Continua MEI até 31 de dezembro. Paga um imposto sobre a parte que passou do limite, calculado na declaração anual (DASN-SIMEI) com os percentuais do Simples Nacional, e é desenquadrado a partir de 1º de janeiro do ano seguinte, passando a microempresa."
    ],
    [
     "Acima de R$ 97.200 (mais de 20% acima)",
     "O desenquadramento é retroativo a 1º de janeiro do ano (ou à abertura do CNPJ, se o negócio abriu no próprio ano). Pode haver cobrança da diferença de tributos do período, com juros e, se for o caso, multa. É preciso comunicar até o último dia útil do mês seguinte ao do excesso."
    ]
   ],
   "legenda": "Regras de 2026, de forma resumida. A comunicação é feita no Portal do Simples Nacional."
  },
  {
   "t": "destaque",
   "variante": "info",
   "titulo": "Dois exemplos fictícios",
   "html": "<p><strong>Marina</strong> faturou R$ 86.000 em 2026: passou R$ 5.000 do limite, cerca de 6,2% acima dele. Está na faixa de até 20%. <strong>João</strong> faturou R$ 100.000: passou R$ 19.000 do limite, cerca de 23,5% acima, e ultrapassou também o teto de tolerância (R$ 97.200) por R$ 2.800. Os dois passaram do limite, mas em faixas diferentes, e por isso o que cada um precisa fazer não é o mesmo.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>O que fazer, passo a passo</h2><p>Se você passou do limite, ou está perto dele, estes passos ajudam a organizar a decisão:</p>"
  },
  {
   "t": "passos",
   "itens": [
    {
     "titulo": "Some o faturamento do ano com cuidado",
     "html": "<p>Use os extratos, as notas e os recebimentos por Pix e cartão para somar tudo o que o negócio vendeu em 2026. Separe o dinheiro pessoal do da empresa: um depósito seu ou um empréstimo não é faturamento, e uma venda sem nota continua sendo.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Veja em que faixa você está",
     "html": "<p>Compare o total com R$ 81.000 e com R$ 97.200 (ou com o limite proporcional, se abriu o CNPJ em 2026). Isso define o que vem a seguir.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Se passou de 20%, comunique o desenquadramento no prazo",
     "html": "<p>A comunicação é feita no Portal do Simples Nacional, na opção de comunicação de desenquadramento do SIMEI, até o último dia útil do mês seguinte ao do excesso. Não comunicar no prazo pode gerar multa. Nesse caso, vale falar com um contador antes.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Se passou até 20%, prepare a declaração anual",
     "html": "<p>A orientação oficial é fazer a declaração anual (DASN-SIMEI) em janeiro do ano seguinte e pagar a guia que o sistema gera, já com o imposto sobre o valor excedente. Confirme o prazo e o vencimento no portal.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Entenda como será a vida de microempresa",
     "html": "<p>Muda a forma de pagar imposto, as obrigações e, em geral, a necessidade de ter um contador (veja a tabela mais abaixo). Faça as contas do novo imposto antes de definir o preço dos próximos meses.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Reveja preços e caixa",
     "html": "<p>Como o imposto passa a ser um percentual do faturamento e não um valor fixo, a margem muda. Reveja os preços, o ponto de equilíbrio e o fluxo de caixa com o novo custo.</p>",
     "url": "",
     "alt": ""
    }
   ]
  },
  {
   "t": "destaque",
   "variante": "dica",
   "titulo": "Está perto do limite em dezembro?",
   "html": "<p>Some o que já faturou, projete o que ainda vai entrar até 31 de dezembro e converse com o contador antes de tomar qualquer decisão. Segurar vendas só para não passar do limite tem custo (você deixa de vender), e as regras de cada faixa são diferentes. Decida com os números na mão.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>O que muda quando você vira microempresa</h2><p>Na maioria dos casos, o MEI desenquadrado passa a ser microempresa (ME) no Simples Nacional e o CNPJ continua o mesmo. Veja as principais diferenças:</p>"
  },
  {
   "t": "tabela",
   "cab": true,
   "linhas": [
    [
     "",
     "MEI",
     "Microempresa no Simples Nacional"
    ],
    [
     "Imposto",
     "Valor fixo por mês (DAS-MEI).",
     "Percentual sobre o faturamento, conforme a atividade e a faixa. Varia de negócio para negócio."
    ],
    [
     "Faturamento anual",
     "Até R$ 81.000 em 2026 (R$ 110.000 em 2027 e R$ 140.000 a partir de 2028).",
     "Até R$ 360.000 para ser microempresa."
    ],
    [
     "Funcionários",
     "Até 1 empregado (até 2 a partir de 2027), com salário mínimo ou piso da categoria.",
     "Sem esse limite."
    ],
    [
     "Sócios e outras empresas",
     "Não pode ter sócio nem participar de outra empresa como sócio, titular ou administrador.",
     "Pode."
    ],
    [
     "Obrigações",
     "Declaração anual simplificada (DASN-SIMEI).",
     "Apuração mensal do imposto e outras obrigações do Simples Nacional."
    ],
    [
     "Contador",
     "Opcional.",
     "Muito recomendado."
    ]
   ],
   "legenda": "Resumo para orientação. O valor do imposto da microempresa depende da sua atividade: peça uma simulação ao contador."
  },
  {
   "t": "texto",
   "html": "<p>Passar do limite não é a única razão para deixar de ser MEI. Também levam ao desenquadramento: contratar mais empregados do que o permitido, pagar salário acima do mínimo ou do piso da categoria, ter sócio, participar de outra empresa, abrir filial ou exercer uma atividade que não é permitida ao MEI. Nesses casos, o prazo e o efeito da mudança seguem regras próprias.</p><h2>O que muda em 2027 e 2028: a nova lei</h2><p>Em outubro de 2026 foi sancionada a <strong>Lei Complementar 238/2026</strong>, com mudanças importantes para o MEI (o detalhe de cada uma, incluindo a guia mensal e a nota fiscal, está no nosso post <a href=\"/conteudos/mei-em-2027-o-que-muda-e-como-se-preparar\">MEI em 2027: o que muda e como se preparar</a>):</p>"
  },
  {
   "t": "lista",
   "titulo": "Principais pontos",
   "estilo": "bullets",
   "itens": [
    "O teto de faturamento sobe para R$ 110.000 em 2027 e R$ 140.000 a partir de 2028.",
    "O MEI poderá ter até dois empregados (hoje, um), com salário mínimo ou piso da categoria.",
    "Dívidas federais do MEI com vencimento até 13 de outubro de 2026 serão perdoadas. O perdão é automático, não exige pedido e não alcança ICMS e ISS, que são tributos de estados e municípios.",
    "Quem continuar como MEI precisa pagar em dia o DAS de janeiro a junho de 2027 para manter o perdão.",
    "A maior parte das mudanças vale a partir de 1º de janeiro de 2027. O teto de R$ 140.000 vale a partir de 2028."
   ]
  },
  {
   "t": "destaque",
   "variante": "atencao",
   "titulo": "A lei não muda o faturamento de 2026",
   "html": "<p>O novo teto vale para os anos seguintes. O faturamento de 2026 continua sendo medido pelo limite de R$ 81.000. Como a lei é recente, confirme no Portal do Empreendedor e no Portal do Simples Nacional como a tolerância de 20% e o desenquadramento serão aplicados ao novo teto, e se o seu caso tem alguma condição especial no perdão das dívidas (por exemplo, quando o desenquadramento tem efeito retroativo).</p>"
  },
  {
   "t": "destaque",
   "variante": "atencao",
   "titulo": "Armadilhas comuns",
   "html": "<ul><li><strong>Somar o faturamento só no fim do ano,</strong> quando já não dá tempo de se planejar.</li><li><strong>Achar que venda sem nota não conta:</strong> a receita bruta considera tudo o que foi vendido.</li><li><strong>Misturar o dinheiro pessoal com o da empresa,</strong> o que distorce a soma do faturamento.</li><li><strong>Não comunicar o desenquadramento no prazo,</strong> quando ele é obrigatório.</li><li><strong>Dividir as vendas em outro CNPJ ou no nome de outra pessoa só para &ldquo;caber&rdquo; no limite:</strong> isso pode trazer problemas com a Receita.</li><li><strong>Deixar de olhar o preço ao virar microempresa:</strong> o imposto muda e a margem também.</li></ul>"
  },
  {
   "t": "texto",
   "html": "<h2>Quando vale falar com o contador</h2><p>Esse é um tema em que a orientação profissional faz diferença, porque o resultado depende da atividade, do valor e da data de cada venda. Procure um contador quando:</p>"
  },
  {
   "t": "lista",
   "titulo": "",
   "estilo": "bullets",
   "itens": [
    "O faturamento passou de R$ 97.200 (ou do limite proporcional mais 20%)",
    "Você abriu o CNPJ em 2026 e não sabe qual é o seu limite proporcional",
    "Há dúvida sobre o prazo de comunicação ou sobre a guia do imposto sobre o excesso",
    "Você tem ou pretende ter sócio, mais funcionários ou outra empresa",
    "Quer saber quanto pagará de imposto como microempresa antes de decidir"
   ]
  },
  {
   "t": "texto",
   "html": "<h2>Como a CM pode ajudar</h2><p>A CM Soluções Financeiras organiza o financeiro do pequeno negócio: separa o dinheiro da empresa do pessoal, acompanha o faturamento mês a mês e ajuda a ver o impacto de um novo imposto no preço e no caixa. A parte tributária, como o desenquadramento e a escolha do enquadramento, deve ser feita com um contador. Se quiser entender onde o seu negócio está, o <a href=\"/diagnostico/\">CM Diagnóstico</a> gratuito é um bom ponto de partida, e o <a href=\"/bpo-financeiro/\">BPO financeiro</a> cuida da rotina de contas e relatórios.</p><p>Para continuar, veja também o <a href=\"/conteudos/planejamento-financeiro-2027-checklist-para-fazer-em-dezembro\">checklist de planejamento financeiro para 2027</a> e o post sobre <a href=\"/conteudos/contas-a-pagar-e-contas-a-receber-como-organizar-para-o-caixa-nao-apertar\">contas a pagar e a receber</a>. Se você quer entender tudo o que muda para o MEI em 2027, leia também <a href=\"/conteudos/mei-em-2027-o-que-muda-e-como-se-preparar\">MEI em 2027: o que muda e como se preparar</a>. Para conferir as regras oficiais, consulte o <a href=\"https://www.gov.br/empresas-e-negocios/pt-br/empreendedor/servicos-para-mei/quero-crescer-desenquadramento\">Portal do Empreendedor</a> e o <a href=\"https://www8.receita.fazenda.gov.br/SimplesNacional/\">Portal do Simples Nacional</a>.</p><p><em>Este conteúdo é educativo, reflete as regras vigentes em dezembro de 2026 e não substitui a orientação de um contador. As regras podem mudar: confirme sempre nos portais oficiais.</em></p>"
  },
  {
   "t": "faq",
   "titulo": "Perguntas frequentes",
   "itens": [
    {
     "p": "Passei do limite do MEI: perco o meu CNPJ?",
     "r": "<p>Não. Na maioria dos casos, o CNPJ continua o mesmo e o negócio passa a ser microempresa no Simples Nacional. Muda o enquadramento: a forma de pagar imposto e as obrigações.</p>"
    },
    {
     "p": "Qual é o limite do MEI em 2026?",
     "r": "<p>R$ 81.000 por ano, o que equivale a R$ 6.750 por mês em média. Quem abriu o CNPJ no ano tem um limite proporcional: R$ 6.750 multiplicados pelos meses de atividade, contando o mês de abertura inteiro.</p>"
    },
    {
     "p": "Qual será o novo teto do MEI?",
     "r": "<p>Pela Lei Complementar 238/2026, o teto será de R$ 110.000 em 2027 e de R$ 140.000 a partir de 2028. Ele não muda o limite de 2026, que continua em R$ 81.000.</p>"
    },
    {
     "p": "O novo teto vale para o que faturei em 2026?",
     "r": "<p>Não. O faturamento de 2026 é medido pelo limite de R$ 81.000. O novo teto vale a partir de 2027.</p>"
    },
    {
     "p": "O perdão de dívidas do MEI é automático?",
     "r": "<p>Para as dívidas federais com vencimento até 13 de outubro de 2026, sim: não é preciso pedir. O perdão não alcança ICMS e ISS, e quem continua MEI precisa pagar em dia o DAS de janeiro a junho de 2027. Em situações como desenquadramento com efeito retroativo, confirme as condições com a Receita, a PGFN ou o contador.</p>"
    },
    {
     "p": "Posso voltar a ser MEI depois de virar microempresa?",
     "r": "<p>Em alguns casos é possível pedir o retorno ao MEI no início do ano seguinte, desde que os requisitos sejam cumpridos. Confirme as condições no Portal do Simples Nacional ou com o contador.</p>"
    },
    {
     "p": "Preciso de contador para ser microempresa?",
     "r": "<p>Na prática, é muito recomendado: o imposto é calculado por faixa e por atividade, e há obrigações mensais. Um contador ajuda a escolher o enquadramento correto, a fazer a simulação do novo imposto e a evitar multas.</p>"
    }
   ]
  },
  {
   "t": "cta",
   "titulo": "Quer entender como está o seu negócio?",
   "texto": "Faça o CM Diagnóstico gratuito e receba um primeiro retrato do negócio, com pontos de atenção e prioridades. É um ponto de partida para decidir o que fazer, junto com o seu contador.",
   "rotulo": "Fazer o diagnóstico gratuito",
   "url": "/diagnostico/",
   "preco": false
  },
  {
   "t": "botao",
   "rotulo": "Quero conversar sobre o meu caso",
   "url": "/#contato",
   "estilo": "contorno"
  }
 ]
}
JSON
, true),
];
