<?php
/**
 * Semente (uma única vez): publica o post "Como sair do vermelho: por onde começar a identificar o problema do seu negócio".
 * Tom combinado com a CM: SEM fórmula mágica e SEM promessa de resultado. O texto diz que cada caso é um caso, que não existe caminho fácil,
 * oferece um caminho para identificar os problemas e apresenta a CM (diagnóstico gratuito e acompanhamento) como apoio. Não mude para um tom de "receita".
 * O exemplo da loja é fictício e as contas foram conferidas: (50.000 − 30.000) ÷ 50.000 = 40%; 24.000 ÷ 0,40 = 60.000 (20% acima de 50.000);
 * +5% de preço: 52.500 − 30.000 − 24.000 = −1.500; fixas −10% (21.600): +900; custos variáveis −3% (29.100): +1.800;
 * ponto de equilíbrio final: 21.600 ÷ (23.400 ÷ 52.500) ≈ 48.462.
 * Aplicada por api/index.php (garantirPostsIniciais). Depois de criado, o post é editado normalmente no painel;
 * se for apagado lá, ele não volta (o marcador "seed:<nome do arquivo>" fica na tabela "migracoes").
 * REVISÃO 2 (tom do texto): o post já estava no ar com a primeira versão; api/seeds/revisoes.php manda aplicar este conteúdo UMA vez
 * por cima dele, mas só se ninguém tiver editado o post no painel (aplicarRevisoesDePosts em api/index.php).
 */
return [
  'arquivos' => [],
  'post' => json_decode(<<<'JSON'
{
 "tipo": "blog",
 "titulo": "Como sair do vermelho: por onde começar a identificar o problema do seu negócio",
 "slug": "como-sair-do-vermelho-passo-a-passo-para-o-seu-negocio",
 "resumo": "Não existe fórmula mágica nem caminho fácil para sair do vermelho: cada negócio é um caso. Mas há um caminho que ajuda muito a identificar os problemas: separar prejuízo de falta de caixa, olhar os números certos e testar as medidas com cuidado. Veja por onde começar e quando pedir ajuda.",
 "seoDescricao": "Como sair do vermelho: não há fórmula mágica, cada caso é um caso. Veja um caminho para identificar os problemas do negócio e decidir o que fazer, com exemplo.",
 "categoria": "Gestão",
 "tags": "como sair do vermelho, empresa no vermelho, prejuízo, falta de caixa, fluxo de caixa, dívidas, ponto de equilíbrio, margem de contribuição, gestão financeira, pequenas empresas",
 "autor": "CM Soluções Financeiras",
 "status": "publicado",
 "publicadoEm": "2026-12-11T11:00:00-03:00",
 "blocos": [
  {
   "t": "texto",
   "html": "<p>Ficar no vermelho é uma das situações mais difíceis para quem tem um negócio: as contas chegam, o dinheiro não, e a sensação é de que, por mais que se trabalhe, no fim do mês falta. Nessa hora, é natural procurar uma resposta rápida: um corte, uma promoção, um empréstimo.</p><p>A verdade é que <strong>não existe fórmula mágica nem caminho fácil</strong>. Cada negócio tem uma história, um mercado, uma estrutura de custos e dívidas diferentes, e o que resolveu o problema de uma empresa pode piorar o de outra. O que existe é um caminho que ajuda muito a <strong>identificar onde estão os problemas</strong> antes de decidir o que fazer. É sobre ele que falamos neste post.</p>"
  },
  {
   "t": "destaque",
   "variante": "atencao",
   "titulo": "Cada caso é um caso",
   "html": "<p>Este guia não é uma receita e não promete resultado. Ele mostra como olhar para os números e para a rotina do negócio para entender o que está acontecendo. As medidas, os prazos e o esforço necessários mudam de negócio para negócio, e algumas situações pedem o apoio de um contador, de um advogado ou de um consultor financeiro.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>Primeiro, descubra qual é o seu vermelho</h2><p>“Estar no vermelho” pode significar coisas diferentes, e cada uma pede um caminho diferente:</p>"
  },
  {
   "t": "tabela",
   "cab": true,
   "linhas": [
    [
     "Situação",
     "Como aparece",
     "Onde olhar primeiro"
    ],
    [
     "Prejuízo",
     "O negócio gasta mais do que fatura no mês, mesmo que consiga pagar as contas por um tempo.",
     "Preço, custos e despesas fixas: a causa tende a ser estrutural."
    ],
    [
     "Falta de caixa",
     "Há resultado positivo no papel, mas o dinheiro entra depois de ter que sair: as contas vencem antes de os clientes pagarem.",
     "Prazos, cobrança e fluxo de caixa: a causa tende a ser de tempo."
    ],
    [
     "Dívidas pesadas",
     "Boa parte do dinheiro que entra vai para parcelas e juros.",
     "O custo e o prazo de cada dívida, e o que cabe no caixa."
    ],
    [
     "Contas misturadas",
     "O dinheiro do negócio e o pessoal se confundem, e ninguém sabe o resultado real.",
     "A separação das contas, antes de qualquer outra medida."
    ]
   ],
   "legenda": "Muitos negócios têm mais de uma dessas situações ao mesmo tempo, e as causas variam de caso para caso."
  },
  {
   "t": "destaque",
   "variante": "dica",
   "titulo": "Olhe sempre os dois números",
   "html": "<p>Um negócio pode ter lucro e ficar sem caixa (vende a prazo e paga à vista) ou ter caixa e dar prejuízo (por exemplo, quando o dinheiro de um empréstimo paga as contas do dia a dia). Por isso, acompanhe o <strong>resultado</strong> e o <strong>caixa</strong> ao mesmo tempo.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>Por que cada caso é um caso</h2><p>Dois negócios podem ter o mesmo prejuízo no fim do mês por razões completamente diferentes, e por isso pedem respostas diferentes:</p>"
  },
  {
   "t": "lista",
   "titulo": "Algumas causas possíveis",
   "estilo": "bullets",
   "itens": [
    "O preço está baixo demais para cobrir os custos: o foco é precificação e margem.",
    "As despesas fixas cresceram mais do que as vendas: o foco é a estrutura.",
    "As vendas vão bem, mas os clientes pagam tarde ou não pagam: o problema é prazo e cobrança.",
    "O dono retira mais do que o negócio gera: é preciso reorganizar a retirada.",
    "Dívidas antigas consomem o caixa: a prioridade é entender e renegociar.",
    "Vários desses ao mesmo tempo, em proporções diferentes."
   ]
  },
  {
   "t": "texto",
   "html": "<p>Por isso, antes de cortar, vender mais ou pedir um empréstimo, vale primeiro <strong>diagnosticar</strong>. Quem age sem saber a causa corre o risco de gastar energia (e dinheiro) no problema errado.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>Um caminho para identificar os problemas</h2><p>Não é um atalho: é uma sequência de perguntas que ajuda a entender o seu caso antes de agir. Fazer ao contrário, cortando ou vendendo no escuro, costuma piorar a situação.</p>"
  },
  {
   "t": "passos",
   "itens": [
    {
     "titulo": "Faça a fotografia dos últimos 3 meses",
     "html": "<p>Liste tudo o que entrou e saiu, separando o dinheiro da empresa do pessoal. Some o que está vencido, o que vence nos próximos 30 dias e o saldo de cada conta. Use o extrato do banco, não a memória.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Calcule o resultado e o ponto de equilíbrio",
     "html": "<p>Resultado é o que entra, menos os custos variáveis, menos as despesas fixas. Com a margem de contribuição, calcule o faturamento mínimo para empatar (veja o post sobre <a href=\"/conteudos/ponto-de-equilibrio-quanto-vender-para-nao-ter-prejuizo\">ponto de equilíbrio</a>). Esse número mostra a distância entre onde você está e onde precisaria chegar.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Projete o caixa das próximas semanas",
     "html": "<p>Monte um fluxo de caixa semanal para as próximas 8 a 13 semanas, com o que deve entrar (só o que é provável) e o que vai sair. Ele ajuda a ver em que semana o dinheiro aperta, e ainda dá tempo de agir antes.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Defina prioridades, começando pelo que custa mais",
     "html": "<p>Priorize o que mantém o negócio funcionando e os compromissos de maior consequência, como equipe, tributos e fornecedores essenciais. Entre as dívidas, observe as mais caras: juros de cartão de crédito rotativo e de cheque especial costumam estar entre os mais altos. A ordem certa depende do seu caso.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Avalie a margem antes de buscar mais volume",
     "html": "<p>Analise preços, descontos e custos variáveis. Vender mais com uma margem pequena (ou negativa) pode aumentar o buraco: cada venda a mais precisa deixar sobra suficiente para ajudar a cobrir as despesas fixas.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Examine as despesas fixas com critério",
     "html": "<p>Classifique cada despesa como essencial, útil ou dispensável e veja o que pode ser renegociado. Cuidado com cortes que derrubam a receita: o que traz clientes deve ser medido antes de ser reduzido.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Avalie as dívidas e o que tem a receber",
     "html": "<p>Procure os credores antes que o atraso cresça e compare as propostas pelo custo total, não só pela parcela: nem toda renegociação compensa. Cobre os clientes em atraso e veja se há espaço para combinar prazos de pagamento mais curtos com os clientes ou mais longos com fornecedores.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Crie a rotina de acompanhamento",
     "html": "<p>Faça um fechamento mensal, acompanhe o ponto de equilíbrio e a margem de segurança, mantenha as contas separadas, defina um pró-labore e, quando possível, monte uma reserva. O vermelho costuma voltar quando ninguém olha os números.</p>",
     "url": "",
     "alt": ""
    }
   ]
  },
  {
   "t": "texto",
   "html": "<h2>Um exemplo ilustrativo de como as medidas se combinam</h2><p>Este é só um exemplo fictício para mostrar a lógica: no seu negócio, as medidas possíveis, os valores e os efeitos serão outros.</p><p>Considere uma loja que fatura R$ 50.000 por mês, com custos variáveis (mercadoria, comissões, taxa de cartão e impostos sobre a venda) de R$ 30.000 e despesas fixas de R$ 24.000. A conta: R$ 50.000 − R$ 30.000 − R$ 24.000 = <strong>prejuízo de R$ 4.000 por mês</strong>.</p><p>A margem de contribuição é de 40% (R$ 20.000 sobre R$ 50.000), então o ponto de equilíbrio é R$ 24.000 ÷ 0,40 = <strong>R$ 60.000 por mês</strong>: 20% a mais do que ela vende hoje. Apostar só em vender mais seria um salto grande. Em vez disso, ela testa três medidas moderadas:</p>"
  },
  {
   "t": "tabela",
   "cab": true,
   "linhas": [
    [
     "Medida (acumuladas)",
     "Faturamento",
     "Custos variáveis",
     "Despesas fixas",
     "Resultado do mês"
    ],
    [
     "Situação de hoje",
     "R$ 50.000",
     "R$ 30.000",
     "R$ 24.000",
     "−R$ 4.000"
    ],
    [
     "1. Reajuste de 5% nos preços, com o mesmo volume",
     "R$ 52.500",
     "R$ 30.000",
     "R$ 24.000",
     "−R$ 1.500"
    ],
    [
     "2. Corte de 10% nas despesas fixas",
     "R$ 52.500",
     "R$ 30.000",
     "R$ 21.600",
     "R$ 900"
    ],
    [
     "3. Renegociação com fornecedores: −3% nos custos variáveis",
     "R$ 52.500",
     "R$ 29.100",
     "R$ 21.600",
     "R$ 1.800"
    ]
   ],
   "legenda": "Números fictícios, só para ilustrar. As medidas são acumuladas e supõem que o volume de vendas se mantém depois do reajuste."
  },
  {
   "t": "texto",
   "html": "<p>Combinadas, as três medidas levam o resultado de −R$ 4.000 para <strong>+R$ 1.800 por mês</strong>, e o ponto de equilíbrio cai de R$ 60.000 para cerca de <strong>R$ 48.500</strong>. Mas a vida real é menos limpa que a tabela: o reajuste pode reduzir as vendas, a renegociação com fornecedores pode não sair e o corte de despesas pode demorar. O importante, portanto, não é copiar as medidas, e sim aprender a medir o efeito de cada uma no seu caso.</p>"
  },
  {
   "t": "destaque",
   "variante": "atencao",
   "titulo": "Armadilhas que atrasam a saída do vermelho",
   "html": "<ul><li><strong>Misturar o dinheiro da empresa com o pessoal:</strong> sem separação, não dá para saber o resultado real.</li><li><strong>Pegar empréstimo caro para pagar a rotina,</strong> sem um plano para o negócio gerar mais caixa.</li><li><strong>Dar descontos grandes só para “fazer caixa”,</strong> vendendo abaixo do que o produto ou serviço custa.</li><li><strong>Cortar tudo por igual,</strong> inclusive o que traz clientes, sem medir o efeito.</li><li><strong>Esperar o mês acabar para olhar os números:</strong> o vermelho cresce nas semanas em que ninguém acompanha.</li><li><strong>Atrasar tributos sem avisar o contador:</strong> multas e juros pesam. Converse com ele antes e veja as opções.</li></ul>"
  },
  {
   "t": "texto",
   "html": "<h2>Um roteiro para os primeiros 30 dias</h2><p>Se você não sabe por onde começar, use este roteiro. Ele não resolve tudo em um mês: o objetivo é entender o que está acontecendo e decidir com mais segurança o que fazer em seguida.</p>"
  },
  {
   "t": "lista",
   "titulo": "Primeira semana: entender",
   "estilo": "check",
   "itens": [
    "Separar a conta da empresa da conta pessoal, se ainda não estiverem separadas",
    "Baixar os extratos dos últimos 3 meses",
    "Listar o que está vencido e o que vence nos próximos 30 dias, com juros e prazos",
    "Calcular o resultado do último mês e o ponto de equilíbrio",
    "Montar o fluxo de caixa semanal das próximas 8 semanas",
    "Definir quem acompanha os números e em que dia da semana"
   ]
  },
  {
   "t": "lista",
   "titulo": "Semanas 2 a 4: testar e acompanhar",
   "estilo": "numeros",
   "itens": [
    "Semana 2: conversar com os credores e avaliar as propostas pelo custo total",
    "Semana 2: revisar contratos, assinaturas e despesas fixas",
    "Semana 3: avaliar preços, descontos e custos variáveis, começando pelo que mais vende",
    "Semana 4: fazer o primeiro fechamento e comparar com o mês anterior",
    "Semana 4: atualizar o fluxo de caixa e decidir os próximos passos"
   ]
  },
  {
   "t": "texto",
   "html": "<h2>Quando vale pedir ajuda</h2><p>Fazer esse levantamento sozinho é possível, mas nem sempre é fácil: faltam registros, os números estão misturados ou o tempo do dono já está todo na operação. Vale buscar apoio quando:</p>"
  },
  {
   "t": "lista",
   "titulo": "",
   "estilo": "bullets",
   "itens": [
    "Você não consegue separar o dinheiro do negócio do pessoal",
    "Os extratos e os registros estão incompletos ou desorganizados",
    "Há dívidas em várias frentes e não está claro o que priorizar",
    "O ponto de equilíbrio parece fora do alcance, mesmo com ajustes",
    "Falta tempo para acompanhar os números todos os meses"
   ]
  },
  {
   "t": "texto",
   "html": "<h2>Como a CM pode ajudar</h2><p>A CM Soluções Financeiras trabalha com pequenas empresas e profissionais para organizar o financeiro e dar clareza sobre onde está o problema. O primeiro passo é o <a href=\"/diagnostico/\">CM Diagnóstico</a>, gratuito: você escolhe a versão rápida (cerca de 6 a 8 minutos, com valores aproximados), a intermediária ou a completa, e recebe um relatório com o resultado estimado do mês, o ponto de equilíbrio estimado, por quanto tempo o caixa aguenta e as prioridades de melhoria, adaptadas ao seu segmento. O relatório é um ponto de partida para conversar e decidir, não um veredito.</p>"
  },
  {
   "t": "imagem",
   "url": "/assets/img/diagnostico-painel.png",
   "alt": "Painel gerado pelo CM Diagnóstico, com vendas por mês, resultado, ponto de equilíbrio e o gráfico da venda até o que sobra",
   "legenda": "Painel gerado pelo CM Diagnóstico (exemplo ilustrativo, com dados fictícios).",
   "largura": "normal",
   "w": 912,
   "h": 887
  },
  {
   "t": "texto",
   "html": "<p>Se você quiser ir além, a CM atua na organização e na implantação do financeiro, no acompanhamento mensal dos números e, quando faz sentido, na rotina financeira completa (BPO financeiro). Cada caso começa com uma conversa e com os seus números reais, sem promessa de resultado. <a href=\"/#servicos\">Conheça os serviços</a> ou <a href=\"/#contato\">fale com a gente</a>.</p><p>Para continuar, veja também o post sobre <a href=\"/conteudos/ponto-de-equilibrio-quanto-vender-para-nao-ter-prejuizo\">ponto de equilíbrio</a> e o <a href=\"/conteudos/planejamento-financeiro-2027-checklist-para-fazer-em-dezembro\">checklist de planejamento financeiro para 2027</a>.</p><p><em>Este conteúdo é educativo e não substitui a orientação de um contador, advogado ou consultor financeiro, principalmente em renegociação de tributos e dívidas.</em></p>"
  },
  {
   "t": "faq",
   "titulo": "Perguntas frequentes",
   "itens": [
    {
     "p": "Existe um jeito rápido ou garantido de sair do vermelho?",
     "r": "<p>Não. Desconfie de quem promete uma solução rápida e garantida sem conhecer os seus números: cada negócio tem causas e limites diferentes. O que existe é um processo: identificar as causas, testar medidas com cuidado e acompanhar os resultados todo mês.</p>"
    },
    {
     "p": "Estar no vermelho é a mesma coisa que ter prejuízo?",
     "r": "<p>Não necessariamente. Prejuízo é quando o resultado do período é negativo. “No vermelho” também é usado para saldo de conta negativo ou contas vencidas, o que pode acontecer mesmo com lucro, por falta de caixa.</p>"
    },
    {
     "p": "Quanto tempo leva para sair do vermelho?",
     "r": "<p>Não há um prazo único: depende do tamanho do buraco, de quanto dá para mexer em preço, custos e despesas e do prazo das dívidas. O mais importante é acompanhar o resultado e o caixa todo mês, para ver se a distância até o ponto de equilíbrio está diminuindo.</p>"
    },
    {
     "p": "Devo pegar um empréstimo para sair do vermelho?",
     "r": "<p>Só depois de entender a causa. Se o problema é prejuízo recorrente, o empréstimo apenas adia e aumenta o custo. Pode fazer sentido para trocar dívidas caras por uma mais barata, desde que o custo total caia e a parcela caiba no fluxo de caixa. Avalie com cuidado e converse com o contador ou um consultor.</p>"
    },
    {
     "p": "Sou MEI ou autônomo: o caminho vale para mim?",
     "r": "<p>Vale. O ponto de partida é separar o dinheiro pessoal do da atividade e saber quanto sobra de cada serviço ou venda, depois dos custos e impostos. Com a margem em mãos, o ponto de equilíbrio e o fluxo de caixa funcionam do mesmo jeito, na escala do seu negócio.</p>"
    },
    {
     "p": "E se, mesmo com os ajustes, o ponto de equilíbrio continuar fora do alcance?",
     "r": "<p>Nesse caso o problema pode estar no modelo do negócio: preço, mix de produtos, estrutura ou mercado. Vale rever a estratégia com um contador ou consultor financeiro antes de acumular mais dívidas, inclusive avaliando reduzir a operação.</p>"
    }
   ]
  },
  {
   "t": "cta",
   "titulo": "Comece entendendo o seu caso",
   "texto": "Faça o CM Diagnóstico gratuito: com a versão rápida (6 a 8 minutos) você recebe um primeiro retrato do negócio, com pontos de atenção e prioridades. É um ponto de partida para decidir o que fazer, não uma receita.",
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
