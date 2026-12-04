<?php
/**
 * Semente (uma única vez): publica o post "Planejamento financeiro 2027: o checklist para fazer ainda em dezembro".
 * Entra no ar na hora (sem data de agendamento). O texto é genérico, sem dados de clientes. As referências ao DAS (vencimento dia 20)
 * e à Reforma Tributária de 2027 foram escritas de forma geral; confira se mudarem regras antes de editar.
 * Aplicada por api/index.php (garantirPostsIniciais). Depois de criado, o post é editado normalmente no painel;
 * se for apagado lá, ele não volta (o marcador "seed:<nome do arquivo>" fica na tabela "migracoes").
 */
return [
  'arquivos' => [],
  'post' => json_decode(<<<'JSON'
{
 "tipo": "blog",
 "titulo": "Planejamento financeiro 2027: o checklist para fazer ainda em dezembro",
 "slug": "planejamento-financeiro-2027-checklist-para-fazer-em-dezembro",
 "resumo": "Dezembro é o melhor momento para arrumar o financeiro da empresa antes de 2027. Este checklist leva você do fechamento de 2026 ao plano do ano novo: metas, orçamento, preços, reserva de caixa e uma rotina simples para o plano não morrer em fevereiro.",
 "seoDescricao": "Checklist de planejamento financeiro para 2027: feche as contas de 2026, defina metas, monte o orçamento, revise preços e crie a reserva de caixa da sua empresa.",
 "categoria": "Gestão",
 "tags": "planejamento financeiro, planejamento financeiro 2027, orçamento, metas financeiras, reserva de caixa, fechamento do ano, fluxo de caixa, pequenas empresas",
 "autor": "CM Soluções Financeiras",
 "status": "publicado",
 "blocos": [
  {
   "t": "texto",
   "html": "<p>Quem entra em janeiro sem um plano costuma passar o ano reagindo: apagando incêndio, decidindo preço no susto e descobrindo só em março que o caixa não vai segurar o semestre. Dezembro é o melhor momento para virar essa chave por um motivo simples: o ano acabou de acontecer, os números de 2026 estão frescos e ainda dá tempo de ajustar antes da correria de janeiro.</p><p>Este checklist tem três partes: <strong>fechar 2026</strong>, <strong>definir 2027</strong> e <strong>criar uma rotina</strong> para o plano não ser esquecido em fevereiro. Você não precisa de sistema caro nem de planilha complicada. Precisa de algumas horas bem usadas e de honestidade com os números.</p>"
  },
  {
   "t": "destaque",
   "variante": "info",
   "titulo": "Quanto tempo leva",
   "html": "<p>Reserve cerca de três blocos de uma hora: um para fechar o ano, um para montar metas e orçamento e um para combinar a rotina. Se o seu financeiro ainda está bagunçado, comece pelo fechamento, porque é ele que mostra onde você está de verdade.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>Parte 1: feche 2026 (olhar para trás)</h2><p>Não dá para planejar o próximo ano em cima de números em que você não confia. Antes de projetar, arrume o passado:</p>"
  },
  {
   "t": "passos",
   "itens": [
    {
     "titulo": "Concilie contas e cartões até 31/12",
     "html": "<p>Compare o extrato de cada conta e de cada cartão com o que está lançado no seu controle. Toda diferença é um lançamento esquecido, duplicado ou errado. Resolver isso agora evita que o erro de 2026 contamine o orçamento de 2027.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Descubra o resultado real do ano",
     "html": "<p>Some o que entrou, tire os custos e as despesas e veja o que sobrou. Depois olhe mês a mês: quais foram os melhores e os piores? Esse desenho mostra a sazonalidade do seu negócio, que é a base de qualquer previsão.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Cobre o que ficou em aberto",
     "html": "<p>Liste as contas a receber atrasadas e cobre antes do recesso de fim de ano, enquanto o cliente ainda lembra do serviço. Faça o mesmo do outro lado: contas a pagar vencidas e parcelas atrasadas precisam de um plano, nem que seja de renegociação.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Organize notas, extratos e comprovantes",
     "html": "<p>Separe por mês as notas fiscais emitidas e recebidas, os extratos e os comprovantes de pagamento. Isso facilita o trabalho da contabilidade e o fechamento das declarações do ano.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Confira o que pesa em dezembro e janeiro",
     "html": "<p>Se você tem funcionários, planeje o caixa para o 13º salário e para as férias. Verifique também os impostos e as guias que vencem no começo do ano. Os prazos mudam conforme o regime da empresa, então confirme as datas com a sua contabilidade.</p>",
     "url": "",
     "alt": ""
    }
   ]
  },
  {
   "t": "texto",
   "html": "<h3>Seis perguntas que o fechamento precisa responder</h3>"
  },
  {
   "t": "tabela",
   "cab": true,
   "linhas": [
    [
     "O que descobrir",
     "Como calcular"
    ],
    [
     "Faturamento do ano",
     "Soma de todas as vendas do ano"
    ],
    [
     "Resultado (o que sobrou)",
     "Receitas menos custos e despesas"
    ],
    [
     "Margem do resultado",
     "Resultado dividido pelo faturamento"
    ],
    [
     "Melhor e pior mês",
     "Compare o resultado mês a mês"
    ],
    [
     "Despesa que mais cresceu",
     "Compare cada categoria no começo e no fim do ano"
    ],
    [
     "Quantos meses o caixa cobre",
     "Dinheiro disponível dividido pelas despesas fixas mensais"
    ]
   ],
   "legenda": "Se você não consegue responder a alguma delas, essa é a primeira coisa a organizar."
  },
  {
   "t": "destaque",
   "variante": "atencao",
   "titulo": "Faturamento não é lucro",
   "html": "<p>Faturar bem e não sobrar dinheiro é mais comum do que parece. O que importa para planejar é o resultado depois de todos os custos, despesas e impostos, e não o valor que entrou. Se esse número está difícil de enxergar, o <a href=\"/diagnostico/\">CM Diagnóstico</a> gratuito faz essa leitura a partir de poucas respostas.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>Parte 2: defina 2027 (olhar para frente)</h2><p>Com o ano fechado, agora sim dá para olhar para a frente. Faça nesta ordem, porque cada passo usa o anterior:</p>"
  },
  {
   "t": "passos",
   "itens": [
    {
     "titulo": "Escolha de uma a três metas, com número e prazo",
     "html": "<p>Meta boa é aquela que dá para conferir. “Ganhar mais” não é meta; “fechar o ano com resultado de 12% do faturamento” é. Prefira poucas metas: quem persegue dez não alcança nenhuma. Boas candidatas: margem, faturamento mensal, inadimplência e reserva de caixa.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Calcule o seu ponto de equilíbrio",
     "html": "<p>É o faturamento mínimo para a empresa não ter prejuízo: despesas fixas divididas pela margem de contribuição. Saber esse número transforma “vender mais” em uma meta concreta. Vamos detalhar esse cálculo em um próximo post do blog.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Monte o orçamento do ano",
     "html": "<p>Use 2026 como base e ajuste o que vai mudar: contratos novos, reajustes, investimentos e sazonalidade. Estime a receita de forma conservadora e as despesas de forma realista. Um orçamento simples, com poucas linhas, que você realmente acompanha, vale mais do que um detalhado que ninguém abre.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Revise os seus preços",
     "html": "<p>Se os custos subiram e o preço ficou parado, a margem diminuiu sem você perceber. Refaça a conta de quanto custa entregar o que você vende e reajuste o preço para recompor a margem, de forma planejada, em vez de esperar o aperto.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Defina a reserva de caixa",
     "html": "<p>Escolha uma meta em meses de despesas fixas, por exemplo um mês no começo e três ao longo do ano, e separe um valor todo mês, mesmo que pequeno. A reserva é o que impede um mês fraco de virar crise.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Separe o dinheiro da empresa do dinheiro pessoal",
     "html": "<p>Defina uma retirada mensal fixa para o dono, no formato que a contabilidade orientar, e pague as contas pessoais só com ela. Para organizar o lado pessoal, a nossa <a href=\"/infoprodutos/planilha-controle-financeiro-pessoal\">Planilha de Controle Financeiro Pessoal</a> ajuda.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Marque o calendário financeiro",
     "html": "<p>Coloque na agenda as datas que mexem com o caixa: vencimento dos impostos mensais, declarações anuais, 13º salário, renovação de contratos e as épocas de maior e menor venda. O DAS, por exemplo, vence todo dia 20; confirme os demais prazos do seu regime com a contabilidade.</p>",
     "url": "",
     "alt": ""
    }
   ]
  },
  {
   "t": "destaque",
   "variante": "exemplo",
   "titulo": "Meta vaga x meta clara",
   "html": "<p><strong>Vaga:</strong> “quero lucrar mais em 2027”.</p><p><strong>Clara:</strong> “chegar a um resultado de 12% do faturamento até junho, reduzir a inadimplência de 8% para 4% e formar uma reserva equivalente a um mês de despesas fixas até setembro”.</p><p>Os números são só para ilustrar: use os da sua empresa.</p>"
  },
  {
   "t": "texto",
   "html": "<h3>E a Reforma Tributária?</h3><p>Em 2027 começam as primeiras mudanças da Reforma Tributária. O impacto varia conforme o regime e a atividade da empresa, e ainda há regras a regulamentar, então este não é um assunto para decidir sozinho. Se você é MEI, leia o nosso post <a href=\"/conteudos/mei-em-2027-o-que-muda-e-como-se-preparar\">MEI em 2027: o que muda e como se preparar</a>; se é profissional de saúde, veja <a href=\"/conteudos/financas-para-psicologos-como-organizar-consultorio-convenio-e-particular\">Finanças para psicólogos</a>. Em qualquer caso, converse com a sua contabilidade ainda em dezembro.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>Parte 3: crie uma rotina para o plano não morrer em fevereiro</h2><p>O erro mais comum do planejamento é ser feito uma vez e esquecido. O que mantém o plano vivo é uma rotina curta e repetida:</p>"
  },
  {
   "t": "tabela",
   "cab": true,
   "linhas": [
    [
     "Quando",
     "O que fazer",
     "Tempo"
    ],
    [
     "Toda semana",
     "Conferir contas a pagar e a receber da semana e cobrar os atrasos",
     "cerca de 30 minutos"
    ],
    [
     "Todo mês",
     "Conciliar as contas, fechar o mês e comparar o resultado com o orçamento",
     "1 a 2 horas"
    ],
    [
     "A cada três meses",
     "Revisar metas, preços e reserva de caixa e ajustar o orçamento",
     "cerca de 2 horas"
    ]
   ],
   "legenda": ""
  },
  {
   "t": "texto",
   "html": "<p>Se tocar essa rotina sozinho tira o seu tempo do que só você faz na empresa, é para isso que existe o <a href=\"/conteudos/bpo-financeiro-o-que-e-para-que-serve-e-por-que-escolher-a-cm\">BPO Financeiro</a>: a CM assume contas a pagar e a receber, conciliação, notas fiscais e fechamento mensal, e você recebe os números prontos para decidir.</p>"
  },
  {
   "t": "lista",
   "titulo": "O checklist resumido",
   "estilo": "check",
   "itens": [
    "Contas e cartões conciliados até 31/12",
    "Resultado de 2026 calculado, mês a mês",
    "Contas a receber em atraso cobradas",
    "Notas, extratos e comprovantes organizados e enviados à contabilidade",
    "Caixa de dezembro e janeiro planejado (13º, férias e impostos)",
    "De uma a três metas de 2027, com número e prazo",
    "Ponto de equilíbrio calculado",
    "Orçamento do ano montado, com base em 2026",
    "Preços revisados",
    "Meta de reserva de caixa definida",
    "Retirada do dono definida e contas pessoais separadas",
    "Calendário financeiro marcado na agenda",
    "Rotina semanal, mensal e trimestral combinada"
   ]
  },
  {
   "t": "faq",
   "titulo": "Perguntas frequentes",
   "itens": [
    {
     "p": "Quando devo fazer o planejamento financeiro?",
     "r": "<p>O ideal é entre dezembro e o começo de janeiro, com o fechamento do ano fresco. Mas o melhor momento para começar é agora: se você está lendo isto em outro mês, faça a mesma sequência olhando para os últimos 12 meses.</p>"
    },
    {
     "p": "Preciso de sistema ou planilha para planejar?",
     "r": "<p>Não é obrigatório. Uma planilha simples resolve para começar. O que importa é registrar tudo, em um só lugar, e olhar com regularidade. Sistemas e planilhas mais completos fazem sentido quando o volume de lançamentos cresce.</p>"
    },
    {
     "p": "Qual a diferença entre planejamento financeiro e orçamento?",
     "r": "<p>O planejamento define aonde você quer chegar: metas, reserva e preços. O orçamento é o plano de receitas e despesas, mês a mês, que leva até lá. Um não funciona bem sem o outro.</p>"
    },
    {
     "p": "Minha empresa não tem controle nenhum. Por onde começo?",
     "r": "<p>Comece pelo básico: separe a conta da empresa da pessoal e anote tudo o que entra e sai durante um mês. Se quiser um ponto de partida guiado, o <a href=\"/diagnostico/\">CM Diagnóstico</a> é gratuito e leva cerca de 6 minutos: ele mostra os pontos de atenção e por onde começar.</p>"
    },
    {
     "p": "Isso vale para MEI?",
     "r": "<p>Vale. Mesmo com poucos lançamentos, o MEI também precisa separar o pessoal do empresarial, acompanhar o faturamento ao longo do ano e reservar dinheiro para a guia mensal e para os meses fracos.</p>"
    }
   ]
  },
  {
   "t": "cta",
   "titulo": "Descubra por onde começar o seu planejamento",
   "texto": "Faça o CM Diagnóstico gratuito: em cerca de 6 minutos você recebe um relatório com os pontos de atenção do seu financeiro e por onde começar.",
   "rotulo": "Fazer o diagnóstico gratuito",
   "url": "/diagnostico/",
   "preco": false
  },
  {
   "t": "botao",
   "rotulo": "Ver um relatório de exemplo",
   "url": "/relatorio-exemplo/",
   "estilo": "contorno"
  }
 ]
}
JSON
, true),
];
