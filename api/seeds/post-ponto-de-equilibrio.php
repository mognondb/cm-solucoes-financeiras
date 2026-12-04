<?php
/**
 * Semente (uma única vez): publica o post "Ponto de equilíbrio: quanto você precisa vender para não ter prejuízo".
 * AGENDADO: "publicadoEm" = terça 08/12/2026 às 9h (horário de Brasília). Até lá o post não aparece na lista, na página, no
 * sitemap nem na home (todas as consultas filtram publicado_em <= agora). Para mudar o dia ou cancelar, edite a data no painel.
 * O exemplo da lanchonete é fictício e as contas foram conferidas: 18.000/40.000 = 45%; 16.500/0,55 = 30.000; (16.500+8.000)/0,55 = 44.545.
 * Aplicada por api/index.php (garantirPostsIniciais). Depois de criado, o post é editado normalmente no painel;
 * se for apagado lá, ele não volta (o marcador "seed:<nome do arquivo>" fica na tabela "migracoes").
 */
return [
  'arquivos' => [],
  'post' => json_decode(<<<'JSON'
{
 "tipo": "blog",
 "titulo": "Ponto de equilíbrio: quanto você precisa vender para não ter prejuízo",
 "slug": "ponto-de-equilibrio-quanto-vender-para-nao-ter-prejuizo",
 "resumo": "O ponto de equilíbrio é o faturamento mínimo para a empresa não ter prejuízo. Aprenda a calcular, passo a passo e com exemplo, como transformar o resultado em meta diária de vendas e o que fazer para baixá-lo.",
 "seoDescricao": "O que é ponto de equilíbrio, como calcular com fórmula e exemplo, como transformar em meta diária e o que fazer para diminuir o faturamento mínimo da sua empresa.",
 "categoria": "Gestão",
 "tags": "ponto de equilíbrio, margem de contribuição, custos fixos, custos variáveis, margem de segurança, meta de vendas, gestão financeira, pequenas empresas",
 "autor": "CM Soluções Financeiras",
 "status": "publicado",
 "publicadoEm": "2026-12-08T09:00:00-03:00",
 "blocos": [
  {
   "t": "texto",
   "html": "<p>Se alguém perguntasse agora quanto a sua empresa precisa faturar por mês para não ter prejuízo, você saberia responder? Esse número tem nome: <strong>ponto de equilíbrio</strong>. Ele é o faturamento mínimo em que a empresa paga todos os seus custos e despesas e fica no zero a zero: nem lucro, nem prejuízo.</p><p>Parece um conceito de contador, mas é uma das contas mais úteis para quem dirige o negócio. É ele que transforma o “preciso vender mais” em uma meta concreta, ajuda a decidir preço, contratação e desconto e mostra o tamanho da folga que você tem antes de entrar no vermelho.</p>"
  },
  {
   "t": "destaque",
   "variante": "info",
   "titulo": "Em uma frase",
   "html": "<p>Ponto de equilíbrio é o quanto a empresa precisa vender para cobrir tudo o que gasta. Abaixo dele, há prejuízo. Acima dele, cada venda adicional começa a virar lucro.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>Três coisas que entram na conta</h2><p>Para calcular o ponto de equilíbrio, comece separando os gastos da empresa em dois grupos e entendendo o que sobra de cada venda:</p>"
  },
  {
   "t": "passos",
   "itens": [
    {
     "titulo": "Despesas fixas",
     "html": "<p>São as que existem vendendo ou não: aluguel, salários fixos, pró-labore, contador, sistemas, internet e seguros. Mudam pouco de um mês para o outro.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Custos e despesas variáveis",
     "html": "<p>Crescem junto com as vendas: insumos e mercadorias, embalagens, comissões, taxas de cartão e os impostos que incidem sobre a venda. Quanto mais você vende, mais eles pesam.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Margem de contribuição",
     "html": "<p>É o que sobra de cada venda depois de pagar os custos variáveis. Ela é quem “contribui” para cobrir as despesas fixas e, depois delas, para formar o lucro.</p>",
     "url": "",
     "alt": ""
    }
   ]
  },
  {
   "t": "texto",
   "html": "<h2>A fórmula do ponto de equilíbrio</h2><p>Com a margem de contribuição em percentual, o cálculo cabe em duas linhas:</p>"
  },
  {
   "t": "formula",
   "rotulo": "Margem de contribuição (%)",
   "codigo": "Margem de contribuição = (Faturamento - Custos variáveis) ÷ Faturamento"
  },
  {
   "t": "formula",
   "rotulo": "Ponto de equilíbrio (R$ por mês)",
   "codigo": "Ponto de equilíbrio = Despesas fixas ÷ Margem de contribuição (%)"
  },
  {
   "t": "texto",
   "html": "<p>O resultado é o faturamento mensal mínimo. Para quem vende produtos de preço parecido, dá para calcular também em unidades: despesas fixas divididas pela margem de contribuição de cada unidade, que é o preço de venda menos o custo variável dela.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>Exemplo passo a passo</h2><p>Vamos usar uma lanchonete fictícia, com números redondos para facilitar. Em um mês médio, ela fatura R$ 40.000. Os custos variáveis (ingredientes, embalagens, taxa de cartão e impostos sobre a venda) somam R$ 18.000. As despesas fixas somam R$ 16.500: aluguel, salários fixos, contas de consumo, contador, sistemas e a retirada do dono. Por incluir a retirada do dono, este é o chamado ponto de equilíbrio “econômico”, explicado mais abaixo.</p>"
  },
  {
   "t": "tabela",
   "cab": true,
   "linhas": [
    [
     "Passo",
     "Conta",
     "Resultado"
    ],
    [
     "1. Custos variáveis em % do faturamento",
     "R$ 18.000 ÷ R$ 40.000",
     "45%"
    ],
    [
     "2. Margem de contribuição",
     "100% − 45%",
     "55%"
    ],
    [
     "3. Ponto de equilíbrio",
     "R$ 16.500 ÷ 0,55",
     "R$ 30.000 por mês"
    ],
    [
     "4. Margem de segurança",
     "(R$ 40.000 − R$ 30.000) ÷ R$ 40.000",
     "25%"
    ],
    [
     "5. Resultado atual",
     "55% de R$ 40.000 − R$ 16.500",
     "R$ 5.500 por mês"
    ]
   ],
   "legenda": "Números fictícios, só para ilustrar o cálculo."
  },
  {
   "t": "texto",
   "html": "<p>Como ler o resultado: a lanchonete só empata se faturar R$ 30.000 por mês. Como fatura R$ 40.000, tem uma folga de 25%, a chamada <strong>margem de segurança</strong>: as vendas podem cair até 25% antes de ela entrar no prejuízo. E cada real vendido acima do ponto de equilíbrio deixa 55 centavos de resultado.</p>"
  },
  {
   "t": "texto",
   "html": "<h3>Transforme o número em meta diária</h3><p>Dividir o ponto de equilíbrio pelos dias de funcionamento dá uma meta que a equipe enxerga todo dia. Se a lanchonete abre 26 dias por mês, o ponto de equilíbrio é de cerca de R$ 1.154 por dia (R$ 30.000 ÷ 26). Com ticket médio de R$ 50, são cerca de 23 vendas por dia só para empatar. Acima disso, é lucro.</p>"
  },
  {
   "t": "texto",
   "html": "<h3>E se eu quiser uma meta de lucro?</h3><p>Empatar não é o objetivo de ninguém. Para saber quanto faturar para chegar a um lucro desejado, some o lucro às despesas fixas antes de dividir:</p>"
  },
  {
   "t": "formula",
   "rotulo": "Faturamento para atingir um lucro desejado",
   "codigo": "Faturamento necessário = (Despesas fixas + Lucro desejado) ÷ Margem de contribuição (%)"
  },
  {
   "t": "texto",
   "html": "<p>Na lanchonete, para chegar a R$ 8.000 de resultado por mês: (R$ 16.500 + R$ 8.000) ÷ 0,55, ou seja, cerca de R$ 44.545 de faturamento.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>Como baixar o seu ponto de equilíbrio</h2><p>Se o número ficou perto demais do que você fatura hoje, há duas pontas para trabalhar: reduzir as despesas fixas e aumentar a margem de contribuição.</p>"
  },
  {
   "t": "lista",
   "titulo": "Caminhos para ganhar folga",
   "estilo": "numeros",
   "itens": [
    "Renegociar as despesas fixas: aluguel, contratos, assinaturas e serviços que não estão dando retorno.",
    "Rever preços e descontos: um pequeno aumento de preço eleva a margem de contribuição e derruba o ponto de equilíbrio.",
    "Reduzir custos variáveis: negociar com fornecedores, evitar desperdício e comparar as taxas de cartão.",
    "Mudar o mix: dar mais destaque ao que tem melhor margem, e não só ao que vende mais.",
    "Aumentar o ticket médio: combos, adicionais e venda casada, antes de buscar mais volume."
   ]
  },
  {
   "t": "destaque",
   "variante": "atencao",
   "titulo": "Erros comuns no cálculo",
   "html": "<ul><li>Esquecer a retirada do dono nas despesas fixas: no papel a empresa empata, mas o dono fica sem remuneração.</li><li>Misturar custo fixo com variável: uma comissão sobre vendas é variável, mesmo que exista todo mês.</li><li>Deixar de fora impostos e taxas de cartão: eles reduzem a margem de cada venda.</li><li>Calcular com um mês fora do normal: use a média de alguns meses.</li><li>Não recalcular quando o preço ou os custos mudam.</li></ul>"
  },
  {
   "t": "texto",
   "html": "<h2>Três formas de calcular o ponto de equilíbrio</h2><p>Dependendo do que você coloca nas despesas fixas, o resultado muda de nome e de utilidade:</p>"
  },
  {
   "t": "tabela",
   "cab": true,
   "linhas": [
    [
     "Tipo",
     "O que entra nas despesas fixas",
     "Para que serve"
    ],
    [
     "Contábil",
     "Despesas fixas da operação, sem a retirada do dono",
     "Saber o faturamento mínimo para não ter prejuízo"
    ],
    [
     "Econômico",
     "As anteriores, mais a retirada do dono e um lucro mínimo desejado",
     "Saber quanto faturar para o negócio compensar o seu trabalho e o dinheiro investido"
    ],
    [
     "Financeiro",
     "As anteriores, mais as parcelas de dívidas e investimentos que saem do caixa",
     "Saber quanto precisa entrar para o caixa não ficar negativo"
    ]
   ],
   "legenda": ""
  },
  {
   "t": "texto",
   "html": "<h2>Como o CM Diagnóstico calcula isso para você</h2><p>No <a href=\"/diagnostico/\">CM Diagnóstico</a>, gratuito e feito em cerca de 6 minutos, o ponto de equilíbrio entra na análise de saúde financeira: com as suas respostas, ele estima a margem de contribuição, calcula o faturamento mínimo e mostra quanto você fatura acima (ou abaixo) dele. No modo preciso, você informa valores reais ou importa o extrato do banco (OFX, CSV ou Excel), e o cálculo parte dos seus números. O relatório ainda sugere, por exemplo, transformar o ponto de equilíbrio em meta diária.</p>"
  },
  {
   "t": "imagem",
   "url": "/assets/img/diagnostico-painel.png",
   "alt": "Painel gerado pelo CM Diagnóstico, com vendas por mês, resultado, ponto de equilíbrio e o gráfico da venda até o que sobra",
   "legenda": "Painel gerado pelo CM Diagnóstico, com o ponto de equilíbrio entre os indicadores (exemplo ilustrativo, com dados fictícios).",
   "largura": "normal",
   "w": 912,
   "h": 887
  },
  {
   "t": "texto",
   "html": "<p>Quer ver o ponto de equilíbrio dentro de um plano maior? No post <a href=\"/conteudos/planejamento-financeiro-2027-checklist-para-fazer-em-dezembro\">Planejamento financeiro 2027</a> mostramos onde ele se encaixa entre metas, orçamento e reserva de caixa.</p>"
  },
  {
   "t": "faq",
   "titulo": "Perguntas frequentes",
   "itens": [
    {
     "p": "Ponto de equilíbrio é a mesma coisa que lucro?",
     "r": "<p>Não. No ponto de equilíbrio o resultado é zero. O lucro só aparece quando o faturamento passa dele.</p>"
    },
    {
     "p": "O que é margem de segurança?",
     "r": "<p>É a folga entre o que você fatura e o ponto de equilíbrio, em percentual: (faturamento − ponto de equilíbrio) ÷ faturamento. No exemplo, 25%. Quanto maior, mais as vendas podem cair antes de dar prejuízo.</p>"
    },
    {
     "p": "Como calcular para quem presta serviço?",
     "r": "<p>O raciocínio é o mesmo, e dá para pensar em horas: despesas fixas divididas pela margem de contribuição de cada hora vendida, que é o valor da hora menos os custos variáveis dela. O resultado mostra quantas horas por mês você precisa vender para empatar.</p>"
    },
    {
     "p": "De quanto em quanto tempo devo recalcular?",
     "r": "<p>Ao menos a cada trimestre e sempre que mudarem os preços, as despesas fixas ou os custos variáveis, por exemplo com um aluguel novo ou um reajuste de fornecedor.</p>"
    },
    {
     "p": "Preciso de contador para calcular?",
     "r": "<p>Não. Com os números do seu controle financeiro, você mesmo faz a conta. O contador ajuda a conferir os impostos que entram nos custos variáveis, e um controle em dia é o que garante que os números estejam certos.</p>"
    }
   ]
  },
  {
   "t": "cta",
   "titulo": "Descubra o ponto de equilíbrio do seu negócio",
   "texto": "Faça o CM Diagnóstico gratuito e veja, em cerca de 6 minutos, o faturamento mínimo estimado do seu negócio e por onde começar a melhorar.",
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
