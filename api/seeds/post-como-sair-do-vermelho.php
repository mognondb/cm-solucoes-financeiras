<?php
/**
 * Semente (uma única vez): publica o post "Como sair do vermelho: passo a passo para o seu negócio voltar a ter caixa e lucro".
 * O exemplo da loja é fictício e as contas foram conferidas: (50.000 − 30.000) ÷ 50.000 = 40%; 24.000 ÷ 0,40 = 60.000 (20% acima de 50.000);
 * +5% de preço: 52.500 − 30.000 − 24.000 = −1.500; fixas −10% (21.600): +900; custos variáveis −3% (29.100): +1.800;
 * ponto de equilíbrio final: 21.600 ÷ (23.400 ÷ 52.500) ≈ 48.462.
 * Aplicada por api/index.php (garantirPostsIniciais). Depois de criado, o post é editado normalmente no painel;
 * se for apagado lá, ele não volta (o marcador "seed:<nome do arquivo>" fica na tabela "migracoes").
 */
return [
  'arquivos' => [],
  'post' => json_decode(<<<'JSON'
{
 "tipo": "blog",
 "titulo": "Como sair do vermelho: passo a passo para o seu negócio voltar a ter caixa e lucro",
 "slug": "como-sair-do-vermelho-passo-a-passo-para-o-seu-negocio",
 "resumo": "Empresa no vermelho? Descubra se o problema é prejuízo ou falta de caixa e siga um passo a passo com exemplo numérico: fotografia dos números, ponto de equilíbrio, fluxo de caixa, margem, despesas, dívidas e a rotina para não voltar.",
 "seoDescricao": "Como sair do vermelho: descubra se é prejuízo ou falta de caixa e siga um passo a passo com exemplo para equilibrar preço, custos, despesas e dívidas.",
 "categoria": "Gestão",
 "tags": "como sair do vermelho, empresa no vermelho, prejuízo, falta de caixa, fluxo de caixa, dívidas, ponto de equilíbrio, margem de contribuição, gestão financeira, pequenas empresas",
 "autor": "CM Soluções Financeiras",
 "status": "publicado",
 "publicadoEm": "2026-12-11T11:00:00-03:00",
 "blocos": [
  {
   "t": "texto",
   "html": "<p>Ficar no vermelho é uma das situações mais assustadoras para quem tem um negócio: as contas chegam, o dinheiro não, e a sensação é de que, por mais que se trabalhe, no fim do mês falta. A boa notícia é que, na maioria dos casos, existe um caminho organizado para sair dessa. Ele começa por entender o que, exatamente, está no vermelho.</p><p>Neste guia, mostramos como diferenciar prejuízo de falta de caixa, o passo a passo para voltar ao azul, um exemplo com números e os erros que mais atrasam a recuperação.</p>"
  },
  {
   "t": "destaque",
   "variante": "info",
   "titulo": "Em uma frase",
   "html": "<p>Sair do vermelho é fazer entrar mais do que sai, de forma sustentada: aumentando o que sobra de cada venda, reduzindo o que pesa todo mês e organizando o caixa para que as dívidas e os prazos caibam no que o negócio gera.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>Primeiro, descubra qual é o seu vermelho</h2><p>“Estar no vermelho” pode significar coisas diferentes, e cada uma pede um tratamento:</p>"
  },
  {
   "t": "tabela",
   "cab": true,
   "linhas": [
    [
     "Situação",
     "Como aparece",
     "Por onde começar"
    ],
    [
     "Prejuízo",
     "O negócio gasta mais do que fatura no mês, mesmo que consiga pagar as contas por um tempo.",
     "Rever preço, custos e despesas fixas: o problema é estrutural."
    ],
    [
     "Falta de caixa",
     "Há resultado positivo no papel, mas o dinheiro entra depois de ter que sair: as contas vencem antes de os clientes pagarem.",
     "Organizar prazos, cobrança e fluxo de caixa: o problema é de tempo."
    ],
    [
     "Dívidas pesadas",
     "Boa parte do dinheiro que entra vai para parcelas e juros.",
     "Renegociar e priorizar as dívidas mais caras."
    ],
    [
     "Contas misturadas",
     "O dinheiro do negócio e o pessoal se confundem, e ninguém sabe o resultado real.",
     "Separar as contas antes de qualquer outra medida."
    ]
   ],
   "legenda": "Muitos negócios têm mais de uma dessas situações ao mesmo tempo."
  },
  {
   "t": "destaque",
   "variante": "dica",
   "titulo": "Olhe sempre os dois números",
   "html": "<p>Um negócio pode ter lucro e ficar sem caixa (vende a prazo e paga à vista) ou ter caixa e dar prejuízo (por exemplo, quando o dinheiro de um empréstimo paga as contas do dia a dia). Por isso, acompanhe o <strong>resultado</strong> e o <strong>caixa</strong> ao mesmo tempo.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>O passo a passo para sair do vermelho</h2><p>A ordem importa: primeiro entender, depois proteger o caixa e só então mexer na estrutura. Fazer ao contrário, cortando ou vendendo no escuro, costuma piorar a situação.</p>"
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
     "html": "<p>Resultado é o que entra, menos os custos variáveis, menos as despesas fixas. Com a margem de contribuição, calcule o faturamento mínimo para empatar (veja o post sobre <a href=\"/conteudos/ponto-de-equilibrio-quanto-vender-para-nao-ter-prejuizo\">ponto de equilíbrio</a>). Esse número é a distância entre onde você está e onde precisa chegar.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Projete o caixa das próximas semanas",
     "html": "<p>Monte um fluxo de caixa semanal para as próximas 8 a 13 semanas, com o que deve entrar (só o que é provável) e o que vai sair. Ele mostra em que semana o dinheiro aperta, e ainda dá tempo de agir antes.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Proteja o essencial e comece pelo que custa mais",
     "html": "<p>Priorize o que mantém o negócio funcionando e os compromissos de maior consequência, como equipe, tributos e fornecedores essenciais. Entre as dívidas, atenção às mais caras: juros de cartão de crédito rotativo e de cheque especial costumam estar entre os mais altos.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Aumente a margem antes de buscar mais volume",
     "html": "<p>Reveja preços e descontos, negocie com fornecedores e corte desperdícios. Vender mais com uma margem pequena (ou negativa) só aumenta o buraco: cada venda a mais precisa deixar sobra suficiente para cobrir as despesas fixas.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Reduza as despesas fixas com critério",
     "html": "<p>Classifique cada despesa como essencial, útil ou dispensável. Renegocie aluguel, contratos e assinaturas e corte o que não dá retorno. Cuidado com cortes que derrubam a receita: o que traz clientes deve ser medido antes de ser reduzido.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Renegocie as dívidas e acelere o que tem a receber",
     "html": "<p>Procure os credores antes que o atraso cresça e proponha parcelas que caibam no fluxo de caixa. Cobre os clientes em atraso, combine prazos mais curtos de pagamento e, quando possível, negocie prazos maiores com fornecedores.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Crie a rotina para não voltar",
     "html": "<p>Faça um fechamento mensal, acompanhe o ponto de equilíbrio e a margem de segurança, mantenha as contas separadas, defina um pró-labore e monte uma reserva, mesmo que pequena. O vermelho costuma voltar quando ninguém olha os números.</p>",
     "url": "",
     "alt": ""
    }
   ]
  },
  {
   "t": "texto",
   "html": "<h2>Exemplo: pequenas medidas, grande diferença</h2><p>Considere uma loja fictícia que fatura R$ 50.000 por mês, com custos variáveis (mercadoria, comissões, taxa de cartão e impostos sobre a venda) de R$ 30.000 e despesas fixas de R$ 24.000. A conta: R$ 50.000 − R$ 30.000 − R$ 24.000 = <strong>prejuízo de R$ 4.000 por mês</strong>.</p><p>A margem de contribuição é de 40% (R$ 20.000 sobre R$ 50.000), então o ponto de equilíbrio é R$ 24.000 ÷ 0,40 = <strong>R$ 60.000 por mês</strong>: 20% a mais do que ela vende hoje, um salto grande para tentar só vendendo mais. Em vez disso, ela combina três medidas moderadas:</p>"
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
   "html": "<p>Com as três medidas, o resultado passa de −R$ 4.000 para <strong>+R$ 1.800 por mês</strong>, e o ponto de equilíbrio cai de R$ 60.000 para cerca de <strong>R$ 48.500</strong>, abaixo do que a loja já vende. Nenhuma medida resolveria sozinha, mas combinadas elas viram a conta. O reajuste de preço é a que pede mais cautela: acompanhe as vendas nas semanas seguintes e ajuste se o volume cair mais do que o previsto.</p>"
  },
  {
   "t": "destaque",
   "variante": "atencao",
   "titulo": "Erros que atrasam a saída do vermelho",
   "html": "<ul><li><strong>Misturar o dinheiro da empresa com o pessoal:</strong> sem separação, não dá para saber o resultado real.</li><li><strong>Pegar empréstimo caro para pagar a rotina,</strong> sem um plano para o negócio gerar mais caixa.</li><li><strong>Dar descontos grandes só para “fazer caixa”,</strong> vendendo abaixo do que o produto ou serviço custa.</li><li><strong>Cortar tudo por igual,</strong> inclusive o que traz clientes, sem medir o efeito.</li><li><strong>Esperar o mês acabar para olhar os números:</strong> o vermelho cresce nas semanas em que ninguém acompanha.</li><li><strong>Atrasar tributos sem avisar o contador:</strong> multas e juros pesam. Converse com ele antes e veja as opções.</li></ul>"
  },
  {
   "t": "texto",
   "html": "<h2>Plano para os primeiros 30 dias</h2><p>Na dúvida por onde começar, use este roteiro. Ele não resolve tudo em um mês, mas coloca o negócio em movimento e mostra se a distância até o ponto de equilíbrio está diminuindo.</p>"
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
   "titulo": "Semanas 2 a 4: agir e acompanhar",
   "estilo": "numeros",
   "itens": [
    "Semana 2: renegociar as dívidas mais caras e cobrar quem está em atraso",
    "Semana 2: revisar contratos, assinaturas e despesas fixas",
    "Semana 3: ajustar preços, descontos e custos variáveis, começando pelo que mais vende",
    "Semana 4: fazer o primeiro fechamento e comparar com o mês anterior",
    "Semana 4: atualizar o fluxo de caixa e decidir os próximos ajustes"
   ]
  },
  {
   "t": "texto",
   "html": "<h2>Como o CM Diagnóstico ajuda</h2><p>Se você não sabe por onde começar, o <a href=\"/diagnostico/\">CM Diagnóstico</a> é um primeiro passo gratuito. Você escolhe a versão rápida (cerca de 6 a 8 minutos, com valores aproximados), a intermediária ou a completa, e recebe um relatório com o resultado estimado do mês, o ponto de equilíbrio estimado, por quanto tempo o caixa aguenta e as prioridades de melhoria, adaptadas ao seu segmento.</p>"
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
   "html": "<p>Para continuar, veja também o post sobre <a href=\"/conteudos/ponto-de-equilibrio-quanto-vender-para-nao-ter-prejuizo\">ponto de equilíbrio</a> e o <a href=\"/conteudos/planejamento-financeiro-2027-checklist-para-fazer-em-dezembro\">checklist de planejamento financeiro para 2027</a>.</p><p><em>Este conteúdo é educativo e não substitui a orientação de um contador, advogado ou consultor financeiro, principalmente em renegociação de tributos e dívidas.</em></p>"
  },
  {
   "t": "faq",
   "titulo": "Perguntas frequentes",
   "itens": [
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
     "p": "Sou MEI ou autônomo: o passo a passo vale para mim?",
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
   "titulo": "Descubra onde o seu negócio está no vermelho",
   "texto": "Faça o CM Diagnóstico gratuito: escolha a versão rápida (6 a 8 minutos) ou aprofunde com os números do mês, e receba um relatório com os pontos de atenção e as prioridades.",
   "rotulo": "Fazer o diagnóstico gratuito",
   "url": "/diagnostico/",
   "preco": false
  },
  {
   "t": "botao",
   "rotulo": "Quero ajuda para organizar os meus números",
   "url": "/#contato",
   "estilo": "contorno"
  }
 ]
}
JSON
, true),
];
