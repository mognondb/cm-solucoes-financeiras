<?php
/**
 * Semente (uma única vez): cria o post "Contas a pagar e contas a receber: como organizar para o caixa não apertar".
 * Entrou primeiro como RASCUNHO para revisão; depois foi aprovado e api/seeds/revisoes.php manda publicá-lo (uma vez, e só se ninguém tiver
 * editado o rascunho no painel; se alguém editou, ele fica como está e a publicação é feita no painel: /admin → Conteúdos → Publicar).
 * Em instalações novas ele já nasce publicado, com a data abaixo.
 * Tom igual ao dos outros posts da CM: educativo, sem promessa de resultado e sem "fórmula mágica"; os exemplos são fictícios.
 * O Portal CLINCM não é citado de propósito (ainda não é público). Contas conferidas:
 *   saldo semanal: 8.000 + 5.000 − 11.000 = 2.000; + 4.000 − 3.500 = 2.500; + 3.000 − 7.000 = −1.500; + 14.000 − 4.000 = 8.500
 *   (entram 26.000, saem 25.500, sobra 500); inadimplência: 6.000 ÷ 50.000 = 12% (4.000 + 1.500 + 500 vencidos; 44.000 a vencer = 88%);
 *   prazo médio de recebimento: 50.000 ÷ 60.000 × 30 = 25 dias.
 * Aplicada por api/index.php (garantirPostsIniciais). Depois de criado, o post é editado normalmente no painel;
 * se for apagado lá, ele não volta (o marcador "seed:<nome do arquivo>" fica na tabela "migracoes").
 */
return [
  'arquivos' => [],
  'post' => json_decode(<<<'JSON'
{
 "tipo": "blog",
 "titulo": "Contas a pagar e contas a receber: como organizar para o caixa não apertar",
 "slug": "contas-a-pagar-e-contas-a-receber-como-organizar-para-o-caixa-nao-apertar",
 "resumo": "Contas a pagar e contas a receber explicam boa parte dos apertos de caixa. Veja o que cada uma é, como registrar e acompanhar as duas, por que o prazo importa tanto e uma rotina semanal simples para não ser pego de surpresa.",
 "seoDescricao": "Contas a pagar e contas a receber: o que são, como organizar cada uma, projetar o saldo por semana e evitar que o caixa aperte, com exemplo e rotina simples.",
 "categoria": "Gestão",
 "tags": "contas a pagar, contas a receber, fluxo de caixa, capital de giro, inadimplência, cobrança, prazo de recebimento, conciliação bancária, gestão financeira, pequenas empresas",
 "autor": "CM Soluções Financeiras",
 "status": "publicado",
 "publicadoEm": "2026-12-14T12:46:09-03:00",
 "blocos": [
  {
   "t": "texto",
   "html": "<p>Muita empresa olha para o saldo do banco para saber se vai bem. Ele é um retrato do momento, mas não mostra o que vem pela frente: o que ainda <strong>vai entrar</strong> e o que ainda <strong>vai sair</strong>. É aí que entram as contas a pagar e as contas a receber, duas listas simples que, bem cuidadas, explicam boa parte dos apertos de caixa.</p><p>Neste post, mostramos o que cada uma é, como organizá-las, como acompanhá-las juntas e uma rotina semanal que cabe na agenda de quem toca o negócio. Cada empresa tem o seu ritmo e os seus prazos, então aproveite o que fizer sentido para o seu caso.</p>"
  },
  {
   "t": "destaque",
   "variante": "info",
   "titulo": "Em uma frase",
   "html": "<p>Contas a pagar são os compromissos que a empresa ainda vai pagar; contas a receber são os valores que ela ainda vai receber. O caixa fica mais seguro quando as duas listas são conhecidas, registradas e acompanhadas com antecedência.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>O que são contas a pagar e contas a receber</h2><p>Tudo o que não foi liquidado na hora passa por uma dessas duas listas:</p>"
  },
  {
   "t": "tabela",
   "cab": true,
   "linhas": [
    [
     "",
     "Contas a pagar",
     "Contas a receber"
    ],
    [
     "O que é",
     "Tudo o que a empresa deve e ainda não pagou.",
     "Tudo o que os clientes devem à empresa e ainda não pagaram."
    ],
    [
     "Exemplos",
     "Aluguel, fornecedores, salários e encargos, tributos, cartão de crédito da empresa, parcelas de empréstimo e assinaturas.",
     "Vendas a prazo, boletos e parcelas, cartão de crédito a receber, convênios, mensalidades e serviços já prestados e ainda não cobrados."
    ],
    [
     "Principal risco",
     "Esquecer um vencimento (multa e juros) ou juntar vários pagamentos na mesma semana.",
     "Vender e não receber, ou receber tarde demais para pagar as próprias contas."
    ],
    [
     "O que acompanhar",
     "Vencimento, valor, fornecedor, forma de pagamento e o que cai em cada semana.",
     "Vencimento, valor, cliente, forma de recebimento e o que está atrasado."
    ]
   ],
   "legenda": "As duas listas são o ponto de partida do fluxo de caixa."
  },
  {
   "t": "texto",
   "html": "<h2>Por que olhar as duas juntas</h2><p>Uma empresa pode ter resultado positivo no mês e, mesmo assim, ficar sem dinheiro. O motivo costuma ser o <strong>prazo</strong>: se os clientes pagam em 30 dias, mas o aluguel, a folha e os fornecedores vencem antes, o dinheiro sai antes de entrar. É a diferença entre o <strong>resultado</strong> (o que sobra no fim do período) e o <strong>caixa</strong> (o dinheiro disponível em cada dia).</p><p>Por isso, o cuidado não é só vender mais, mas saber <strong>quando</strong> cada valor entra e quando cada conta vence. Quanto mais cedo você enxerga a semana em que o dinheiro aperta, mais opções tem para agir.</p>"
  },
  {
   "t": "destaque",
   "variante": "atencao",
   "titulo": "Registre a data em que o dinheiro entra, não a da venda",
   "html": "<p>Vendas no cartão de crédito costumam ser creditadas no prazo definido no contrato com a operadora (ou antes, com taxa de antecipação), e um boleto pago pode levar alguns dias úteis para cair. Para o fluxo de caixa, vale a data em que o valor chega à conta.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>Como organizar as contas a pagar</h2><p>Não é preciso um sistema sofisticado para começar. O que importa é ter um caminho fixo para cada conta, do momento em que ela chega até o pagamento:</p>"
  },
  {
   "t": "passos",
   "itens": [
    {
     "titulo": "Junte tudo em um só lugar",
     "html": "<p>Uma planilha ou um sistema financeiro, no lugar de papéis, mensagens e lembranças. Inclua boletos, cartão, tributos, folha, parcelas e assinaturas, e peça aos fornecedores que enviem as cobranças para um e-mail da empresa.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Registre cada conta no dia em que ela aparece",
     "html": "<p>Anote vencimento, valor, fornecedor, categoria (aluguel, folha, marketing...) e forma de pagamento. Contas fixas e parceladas podem ser cadastradas de uma vez para os meses seguintes, o que ajuda a enxergar o que vem pela frente.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Escolha dias fixos para pagar",
     "html": "<p>Concentrar os pagamentos em um ou dois dias por semana economiza tempo e facilita a previsão do caixa. Nem tudo cabe nessa regra: tributos e folha têm datas próprias.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Priorize quando o dinheiro não der para tudo",
     "html": "<p>Antes de atrasar, ordene: o que mantém a operação funcionando (folha, tributos, fornecedores essenciais) vem primeiro. Compare o custo de atrasar cada conta e converse com quem vai receber antes do vencimento, não depois.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Pague, dê baixa e guarde o comprovante",
     "html": "<p>Marque a conta como paga na data em que o dinheiro saiu e guarde o comprovante. Conta paga que continua em aberto na lista é um convite ao pagamento em duplicidade.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Confira com o extrato",
     "html": "<p>Uma vez por semana, compare o que você registrou com o extrato do banco (a chamada conciliação). É assim que aparecem pagamentos duplicados, tarifas esquecidas e cobranças que ninguém reconhece.</p>",
     "url": "",
     "alt": ""
    }
   ]
  },
  {
   "t": "texto",
   "html": "<h2>Como organizar as contas a receber</h2><p>Aqui o desafio é outro: o dinheiro depende de outra pessoa. Por isso, a organização começa antes da venda e continua depois do vencimento:</p>"
  },
  {
   "t": "passos",
   "itens": [
    {
     "titulo": "Registre a venda no ato",
     "html": "<p>Toda venda a prazo entra na lista com cliente, valor, vencimento e forma de pagamento. Sem registro, a cobrança passa a depender da memória de alguém.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Deixe as condições claras antes de vender",
     "html": "<p>Prazo, forma de pagamento, multa e juros por atraso, combinados por escrito (contrato, orçamento ou mensagem). Isso evita conflito na hora de cobrar e dá segurança para fazê-lo.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Avise antes do vencimento",
     "html": "<p>Um lembrete educado um ou dois dias antes reduz os atrasos causados por simples esquecimento e mostra ao cliente que a empresa acompanha os seus recebimentos.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Cobre no primeiro dia de atraso",
     "html": "<p>Quanto mais cedo a conversa, mais fácil resolver. Cobre com cordialidade, pergunte o que aconteceu e ofereça uma nova data ou outra forma de pagamento.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Acompanhe os atrasos por faixa",
     "html": "<p>Separe o que está a vencer do que está vencido há até 15 dias, de 16 a 30 dias e há mais de 30. Essa visão mostra onde a cobrança precisa de mais atenção.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Negocie fazendo as contas",
     "html": "<p>Parcelar um atraso ou dar desconto para receber logo pode compensar, mas confira o custo. Antecipar recebíveis (por exemplo, do cartão) também tem taxa: compare com o custo das outras alternativas antes de decidir.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Só dê baixa quando o dinheiro cair",
     "html": "<p>Marque como recebido quando o valor chegar à conta e confira no extrato. Pagamento &ldquo;enviado&rdquo; pelo cliente ainda não é dinheiro em caixa.</p>",
     "url": "",
     "alt": ""
    }
   ]
  },
  {
   "t": "texto",
   "html": "<h2>Um exemplo: o mês fecha no azul, mas uma semana fica no vermelho</h2><p>Este é um exemplo fictício, só para mostrar a lógica. Uma pequena empresa de serviços começa o mês com R$ 8.000 no banco. Veja o que ela tem a receber e a pagar em cada semana:</p>"
  },
  {
   "t": "tabela",
   "cab": true,
   "linhas": [
    [
     "Semana",
     "A receber",
     "A pagar",
     "Saldo final"
    ],
    [
     "Início",
     "",
     "",
     "8.000"
    ],
    [
     "Semana\u00a01",
     "5.000",
     "11.000",
     "2.000"
    ],
    [
     "Semana\u00a02",
     "4.000",
     "3.500",
     "2.500"
    ],
    [
     "Semana\u00a03",
     "3.000",
     "7.000",
     "−1.500"
    ],
    [
     "Semana\u00a04",
     "14.000",
     "4.000",
     "8.500"
    ]
   ],
   "legenda": "Valores em reais (R$), fictícios. Saldo final = saldo anterior + a receber − a pagar."
  },
  {
   "t": "formula",
   "rotulo": "Saldo projetado da semana",
   "codigo": "Saldo projetado = Saldo anterior + Contas a receber da semana - Contas a pagar da semana"
  },
  {
   "t": "texto",
   "html": "<p>No total, entram R$ 26.000 e saem R$ 25.500: o mês fecha com uma sobra de R$ 500 e o saldo final é de R$ 8.500. Mas, na semana 3, <strong>faltam R$ 1.500</strong> para pagar tudo o que vence. Quem só olha o fim do mês não vê o problema; quem projeta semana a semana enxerga com antecedência e ganha tempo para agir.</p><p>Com a falta prevista, a empresa pode, por exemplo, pedir a um fornecedor que passe um vencimento para a semana 4, cobrar antes os clientes que pagam nessa semana, antecipar um recebimento (comparando a taxa) ou reservar um dinheiro para cobrir o intervalo. Qual medida compensa depende do custo de cada uma no seu caso.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>Dois números para acompanhar nas contas a receber</h2><p>Além do saldo projetado, vale acompanhar quanto dos seus recebimentos está atrasado e quanto tempo, em média, os clientes levam para pagar.</p>"
  },
  {
   "t": "formula",
   "rotulo": "Inadimplência (%)",
   "codigo": "Inadimplência = Valor vencido e não pago ÷ Total a receber"
  },
  {
   "t": "texto",
   "html": "<p>No exemplo a seguir, a empresa tem R$ 50.000 a receber e R$ 6.000 já vencidos: uma inadimplência de 12%. Separar o vencido por faixa de atraso ajuda a decidir por onde começar a cobrança:</p>"
  },
  {
   "t": "tabela",
   "cab": true,
   "linhas": [
    [
     "Situação",
     "Valor",
     "% do total"
    ],
    [
     "A vencer",
     "R$\u00a044.000",
     "88%"
    ],
    [
     "Vencido há até 15 dias",
     "R$\u00a04.000",
     "8%"
    ],
    [
     "Vencido de 16 a 30 dias",
     "R$\u00a01.500",
     "3%"
    ],
    [
     "Vencido há mais de 30 dias",
     "R$\u00a0500",
     "1%"
    ],
    [
     "Total a receber",
     "R$\u00a050.000",
     "100%"
    ]
   ],
   "legenda": "Números fictícios, só para ilustrar."
  },
  {
   "t": "formula",
   "rotulo": "Prazo médio de recebimento (dias, estimado)",
   "codigo": "Prazo médio de recebimento = Contas a receber ÷ Vendas a prazo do período × Dias do período"
  },
  {
   "t": "texto",
   "html": "<p>Com R$ 50.000 a receber e R$ 60.000 de vendas a prazo no mês, o prazo médio é de R$ 50.000 ÷ R$ 60.000 × 30, ou seja, cerca de <strong>25 dias</strong>. Se os seus fornecedores e a folha vencem em prazo menor que esse, a empresa precisa de dinheiro de outro lugar para cobrir a diferença, e é isso que aperta o caixa. É uma estimativa: serve para acompanhar a tendência mês a mês, não como número exato.</p>"
  },
  {
   "t": "destaque",
   "variante": "atencao",
   "titulo": "Armadilhas comuns",
   "html": "<ul><li><strong>Misturar o dinheiro da empresa com o pessoal:</strong> ninguém sabe ao certo o que há para pagar e para receber.</li><li><strong>Anotar só o que vence no mês,</strong> esquecendo parcelas e assinaturas dos meses seguintes.</li><li><strong>Vender a prazo sem registrar</strong> e sem combinar as condições.</li><li><strong>Esperar o cliente &ldquo;lembrar&rdquo; de pagar,</strong> em vez de avisar e cobrar.</li><li><strong>Dar baixa pelo comprovante do cliente,</strong> sem conferir o extrato.</li><li><strong>Antecipar recebíveis ou pegar crédito sem comparar o custo total.</strong></li><li><strong>Pagar tudo no último dia, sem olhar o saldo projetado:</strong> um imprevisto vira atraso.</li></ul>"
  },
  {
   "t": "texto",
   "html": "<h2>Uma rotina simples</h2><p>Constância vale mais que perfeição. Uma rotina curta, feita sempre no mesmo dia, funciona melhor do que uma arrumação grande uma vez por trimestre.</p>"
  },
  {
   "t": "lista",
   "titulo": "Toda semana (30 a 60 minutos)",
   "estilo": "check",
   "itens": [
    "Registrar o que apareceu: novas contas a pagar e novas vendas a prazo",
    "Pagar as contas dos dias combinados e dar baixa com o comprovante",
    "Conferir os recebimentos e dar baixa só do que caiu na conta",
    "Enviar lembretes antes do vencimento e cobrar os atrasos",
    "Comparar os registros com o extrato do banco",
    "Atualizar o saldo projetado das próximas 4 semanas e ver se alguma delas aperta"
   ]
  },
  {
   "t": "lista",
   "titulo": "Todo mês",
   "estilo": "check",
   "itens": [
    "Fechar o mês e conferir o total pago e o total recebido",
    "Ver a inadimplência e os atrasos por faixa",
    "Rever os prazos com fornecedores e as condições oferecidas aos clientes"
   ]
  },
  {
   "t": "texto",
   "html": "<h2>Planilha ou sistema?</h2><p>Para começar, uma planilha com duas abas (a pagar e a receber) já ajuda, desde que seja atualizada com disciplina. Quando o volume cresce, com muitos clientes, parcelas e contas bancárias, vale usar um sistema financeiro, que lembra os vencimentos, mostra os atrasos e junta tudo com o extrato. O melhor é aquele que você realmente consegue manter em dia.</p>"
  },
  {
   "t": "texto",
   "html": "<h2>Quando vale pedir ajuda</h2><p>Manter essa rotina sozinho é possível, mas toma tempo e disciplina. Vale buscar apoio quando:</p>"
  },
  {
   "t": "lista",
   "titulo": "",
   "estilo": "bullets",
   "itens": [
    "As contas vencem sem que ninguém saiba de quem é a responsabilidade de pagar",
    "Falta tempo para registrar e conferir os valores toda semana",
    "Os atrasos dos clientes comprometem o pagamento das próprias contas",
    "O extrato e os registros não batem e ninguém sabe por quê",
    "Não está claro quanto dinheiro estará disponível nas próximas semanas"
   ]
  },
  {
   "t": "texto",
   "html": "<h2>Como a CM pode ajudar</h2><p>A CM Soluções Financeiras cuida dessa rotina no <a href=\"/bpo-financeiro/\">BPO financeiro</a>: contas a pagar e a receber, conciliação, notas fiscais, fluxo de caixa e relatório mensal, para que o dono saiba o que entra e o que sai sem ter de operar tudo. Para entender o seu caso, o primeiro passo é o <a href=\"/diagnostico/\">CM Diagnóstico</a>, gratuito: você escolhe a versão rápida, a intermediária ou a completa e recebe um relatório com o resultado estimado do mês, o ponto de equilíbrio e as prioridades de melhoria. Ele é um ponto de partida para conversar, não um veredito.</p><p>Para continuar, veja também os posts sobre <a href=\"/conteudos/como-sair-do-vermelho-passo-a-passo-para-o-seu-negocio\">como sair do vermelho</a>, <a href=\"/conteudos/ponto-de-equilibrio-quanto-vender-para-nao-ter-prejuizo\">ponto de equilíbrio</a> e <a href=\"/conteudos/bpo-financeiro-o-que-e-para-que-serve-e-por-que-escolher-a-cm\">BPO financeiro</a>.</p><p><em>Este conteúdo é educativo e não substitui a orientação de um contador, advogado ou consultor financeiro.</em></p>"
  },
  {
   "t": "faq",
   "titulo": "Perguntas frequentes",
   "itens": [
    {
     "p": "Qual é a diferença entre contas a pagar e contas a receber?",
     "r": "<p>Contas a pagar são os valores que a empresa deve a fornecedores, funcionários, bancos e ao governo. Contas a receber são os valores que os clientes devem à empresa. As duas juntas mostram quanto dinheiro vai entrar e sair nas próximas semanas.</p>"
    },
    {
     "p": "Preciso de um sistema ou uma planilha basta?",
     "r": "<p>Para poucos lançamentos, uma planilha bem cuidada basta. Quando o volume cresce, um sistema financeiro costuma poupar tempo e reduzir erros, porque lembra os vencimentos e facilita a conferência com o extrato. O que vale é manter o controle em dia.</p>"
    },
    {
     "p": "Quando devo começar a cobrar um cliente em atraso?",
     "r": "<p>O ideal é entrar em contato logo nos primeiros dias, de forma cordial, antes que o atraso cresça. Um lembrete antes do vencimento também ajuda. A rotina de cobrança e os prazos devem estar combinados com o cliente desde a venda.</p>"
    },
    {
     "p": "Posso cobrar multa e juros dos clientes em atraso?",
     "r": "<p>Isso depende do que foi combinado com o cliente e dos limites da lei. Por isso, deixe as condições por escrito antes de vender e, se tiver dúvida sobre os valores que pode cobrar, confirme com um contador ou advogado.</p>"
    },
    {
     "p": "O que é conciliação bancária?",
     "r": "<p>É conferir se o que está nos seus registros de contas a pagar e a receber bate com o extrato do banco. Ela ajuda a achar pagamentos em duplicidade, recebimentos não registrados e cobranças desconhecidas.</p>"
    },
    {
     "p": "Antecipar recebíveis vale a pena?",
     "r": "<p>Depende do custo. A antecipação traz o dinheiro antes, mas cobra uma taxa. Ela só compensa se esse custo for menor que o das outras alternativas, como atrasar uma conta ou usar um crédito mais caro. Compare sempre antes de decidir.</p>"
    }
   ]
  },
  {
   "t": "cta",
   "titulo": "Quer entender como está o seu caixa?",
   "texto": "Faça o CM Diagnóstico gratuito: com a versão rápida, você recebe um primeiro retrato do negócio, com pontos de atenção e prioridades. É um ponto de partida para decidir o que fazer.",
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
