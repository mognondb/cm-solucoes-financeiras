<?php
/**
 * Semente (uma única vez): página de venda da "Planilha de Controle Financeiro Pessoal".
 * Aplicada por api/index.php (garantirPostsIniciais) quando as imagens listadas já chegaram do deploy.
 * Depois de criada, é editada normalmente no painel; se for apagada lá, não volta.
 * Preço R$ 4,90 (a página que já estava no ar recebe o valor por api/index.php, ajustarPrecoControlePessoal; depois disso o preço é editado no painel).
 */
return [
  'arquivos' => ["/assets/img/produtos/controle-financeiro-pessoal/capa.png", "/assets/img/produtos/controle-financeiro-pessoal/checagens.png", "/assets/img/produtos/controle-financeiro-pessoal/detalhe-do-mes.png", "/assets/img/produtos/controle-financeiro-pessoal/instrucoes.png", "/assets/img/produtos/controle-financeiro-pessoal/lancamentos.png", "/assets/img/produtos/controle-financeiro-pessoal/orcamento.png", "/assets/img/produtos/controle-financeiro-pessoal/painel-comparativo.png", "/assets/img/produtos/controle-financeiro-pessoal/painel-indicadores.png", "/assets/img/produtos/controle-financeiro-pessoal/painel-visao-geral.png", "/assets/img/produtos/controle-financeiro-pessoal/parametros.png"],
  'post' => json_decode(<<<'JSON'
{
 "tipo": "infoproduto",
 "titulo": "Planilha de Controle Financeiro Pessoal",
 "slug": "planilha-controle-financeiro-pessoal",
 "resumo": "Organize receitas, despesas e orçamento em uma planilha com painel mensal que se atualiza sozinho: indicadores do mês, gráficos, comparativo dos últimos 3 meses e checagens automáticas.",
 "seoDescricao": "Planilha de controle financeiro pessoal em Excel: receitas, despesas, orçamento por categoria, painel mensal com gráficos e checagens automáticas.",
 "categoria": "Planilhas",
 "tags": "finanças pessoais, controle financeiro, orçamento, planilha, receitas e despesas, planejamento financeiro",
 "autor": "CM Soluções Financeiras",
 "capa": "/assets/img/produtos/controle-financeiro-pessoal/capa.png",
 "capaAlt": "Planilha de Controle Financeiro Pessoal, com o painel do mês em destaque",
 "precoLabel": "R$ 4,90",
 "gratuito": false,
 "linkCompra": "https://pay.hotmart.com/F107277810N",
 "ctaRotulo": "Quero a planilha",
 "status": "publicado",
 "blocos": [
  {
   "t": "texto",
   "html": "<p>Chega o fim do mês e a pergunta é sempre a mesma: para onde foi o dinheiro? Quando receitas, despesas e planos ficam espalhados entre o extrato, o aplicativo do banco, a fatura do cartão e a memória, é difícil saber se o mês fechou no azul, o que pesou mais e quanto ainda dá para gastar.</p><p>A <strong>Planilha de Controle Financeiro Pessoal</strong> junta tudo em um só lugar. Você <strong>registra cada receita e cada despesa</strong>, define <strong>quanto planeja gastar por categoria</strong> e acompanha, em um painel, o que entrou, o que saiu, o que sobrou e <strong>quanto do orçamento já foi consumido</strong>. Escolheu o mês, o painel se atualiza sozinho.</p>"
  },
  {
   "t": "lista",
   "titulo": "O que você recebe",
   "estilo": "check",
   "itens": [
    "7 abas: Instrucoes, Dashboard, Detalhe_Mes, Lancamentos, Orcamento, Parametros e Checagens",
    "Painel do mês com 5 indicadores: receitas, despesas, saldo, orçamento de despesas e percentual do orçamento consumido",
    "Seletor de mês: você escolhe o mês analisado em uma lista e todo o painel se atualiza",
    "2 gráficos: as maiores despesas do mês e a evolução de receitas, despesas e saldo ao longo de 12 meses",
    "Comparativo dos últimos 3 meses, com a variação em relação ao mês anterior",
    "Orçamento mensal por categoria, para 12 meses, com total de receitas e despesas planejadas e saldo previsto",
    "Detalhe do mês: orçado, realizado e diferença de cada categoria",
    "21 categorias prontas (6 de receita e 15 de despesa) e 6 formas de pagamento",
    "Lançamentos com listas suspensas, validação de data e de valor e 300 linhas prontas",
    "Coluna Conferência, que funciona como um semáforo para cada lançamento",
    "16 checagens automáticas, que avisam quando algum número não bate",
    "Instruções passo a passo dentro da própria planilha"
   ]
  },
  {
   "t": "imagem",
   "url": "/assets/img/produtos/controle-financeiro-pessoal/painel-visao-geral.png",
   "alt": "Aba Dashboard da planilha, com os cinco indicadores do mês, dois gráficos e o comparativo dos últimos três meses",
   "legenda": "O painel do mês: indicadores, gráficos e o comparativo dos últimos 3 meses (dados fictícios).",
   "largura": "normal",
   "w": 1640,
   "h": 754
  },
  {
   "t": "destaque",
   "variante": "info",
   "titulo": "Sobre as imagens desta página",
   "html": "<p>As imagens mostram a planilha preenchida com <strong>dados fictícios</strong>, só para demonstrar como ela fica em uso. O arquivo que você recebe traz <strong>3 linhas de exemplo</strong> na aba Lancamentos: você as apaga e começa com os seus números. Clique em qualquer imagem para ampliar.</p>"
  },
  {
   "t": "lista",
   "titulo": "Para quem é",
   "estilo": "bullets",
   "itens": [
    "Quem quer saber, de forma simples, para onde vai o dinheiro todo mês",
    "Quem controla as finanças de cabeça ou em anotações soltas e quer um método organizado",
    "Quem quer definir um orçamento por categoria e acompanhar se está conseguindo cumprir",
    "Quem prefere enxergar o mês por indicadores e gráficos, sem montar fórmulas",
    "Quem organiza as contas da casa e quer tudo em uma única planilha"
   ]
  },
  {
   "t": "cta",
   "titulo": "Quer colocar o seu dinheiro em ordem?",
   "texto": "Compre pelo Hotmart e comece a acompanhar o seu mês ainda hoje.",
   "rotulo": "",
   "url": "",
   "preco": true
  },
  {
   "t": "texto",
   "html": "<h2>Como funciona, em 4 passos</h2><p>É o caminho que a própria planilha propõe na aba Instrucoes. Você digita só nas células indicadas; o resto é calculado.</p>"
  },
  {
   "t": "passos",
   "itens": [
    {
     "titulo": "Ajuste o seu orçamento",
     "html": "<p>Na aba <strong>Orcamento</strong>, digite nas células azuis quanto você planeja receber e gastar em cada categoria, mês a mês. Pode deixar em branco onde não houver plano.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Registre o dia a dia",
     "html": "<p>Na aba <strong>Lancamentos</strong>, preencha uma linha por movimento: data, tipo (receita ou despesa), categoria, descrição, forma de pagamento e valor.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Acompanhe",
     "html": "<p>Na aba <strong>Dashboard</strong>, escolha o mês na célula amarela, no canto superior direito. Os cartões coloridos e os dois gráficos se atualizam sozinhos.</p>",
     "url": "",
     "alt": ""
    },
    {
     "titulo": "Confira",
     "html": "<p>A aba <strong>Checagens</strong> mostra se está tudo consistente. Enquanto estiver tudo verde, com OK, os números podem ser usados com segurança.</p>",
     "url": "",
     "alt": ""
    }
   ]
  },
  {
   "t": "texto",
   "html": "<h2>Conheça cada aba por dentro</h2>"
  },
  {
   "t": "texto",
   "html": "<h3>1. Dashboard: o mês em um só olhar</h3><p>É o painel do mês escolhido. No topo ficam cinco cartões coloridos:</p><ul><li><strong>Receitas do mês</strong>, com o valor planejado logo abaixo;</li><li><strong>Despesas do mês</strong>, também com o valor planejado;</li><li><strong>Saldo do mês</strong>, com um aviso: “resultado positivo no mês” ou “atenção: gastou mais do que recebeu”;</li><li><strong>Orçamento de despesas</strong>, com quanto ainda está disponível;</li><li><strong>Orçamento consumido</strong>, em percentual, com o aviso “dentro do orçamento” ou “orçamento estourado”.</li></ul>"
  },
  {
   "t": "imagem",
   "url": "/assets/img/produtos/controle-financeiro-pessoal/painel-indicadores.png",
   "alt": "Cartões do painel: receitas, despesas, saldo, orçamento de despesas e orçamento consumido",
   "legenda": "Os cinco indicadores do mês e o seletor de mês (dados fictícios).",
   "largura": "normal",
   "w": 1640,
   "h": 185
  },
  {
   "t": "texto",
   "html": "<p>Abaixo, dois gráficos: as <strong>maiores despesas do mês</strong> (você vê de relance o que mais pesou) e <strong>receitas, despesas e saldo ao longo de 12 meses</strong>. Para fechar, o <strong>comparativo dos últimos 3 meses</strong> mostra receitas, despesas, saldo, orçamento de despesas e percentual consumido, com a variação em relação ao mês anterior.</p>"
  },
  {
   "t": "imagem",
   "url": "/assets/img/produtos/controle-financeiro-pessoal/painel-comparativo.png",
   "alt": "Comparativo dos últimos três meses: receitas, despesas, saldo, orçamento de despesas, percentual do orçamento consumido e variação em relação ao mês anterior",
   "legenda": "O comparativo dos últimos 3 meses, com a variação em relação ao mês anterior.",
   "largura": "normal",
   "w": 1640,
   "h": 176
  },
  {
   "t": "texto",
   "html": "<h3>2. Lancamentos: onde você digita</h3><p>É a base de tudo: <strong>uma linha por movimento</strong>.</p><ul><li>Você preenche data, tipo, categoria, descrição, forma de pagamento e valor. Tipo, categoria e forma de pagamento são <strong>listas suspensas</strong>, o que evita erro de digitação e garante que o painel some certo;</li><li>O <strong>valor é sempre positivo</strong>: quem define se o dinheiro entra ou sai é a coluna Tipo (Receita ou Despesa);</li><li>O <strong>mês competência</strong> é calculado sozinho a partir da data: uma compra do dia 5 de setembro pertence a setembro, mesmo que a fatura seja paga depois;</li><li>A coluna <strong>Conferência</strong> é o seu semáforo: verde com OK significa linha correta; vermelho indica o que precisa ser corrigido naquela linha;</li><li>A aba vem com <strong>300 linhas prontas</strong> e três linhas de exemplo, para você apagar quando começar.</li></ul>"
  },
  {
   "t": "imagem",
   "url": "/assets/img/produtos/controle-financeiro-pessoal/lancamentos.png",
   "alt": "Aba Lancamentos com data, mês competência, tipo, categoria, descrição, forma de pagamento, valor e a coluna Conferência em verde",
   "legenda": "A aba Lancamentos: uma linha por movimento, com a Conferência em verde (dados fictícios).",
   "largura": "normal",
   "w": 1640,
   "h": 756
  },
  {
   "t": "texto",
   "html": "<h3>3. Orcamento: o seu plano para 12 meses</h3><p>Aqui você diz quanto <strong>planeja receber e gastar</strong> em cada categoria, mês a mês, nas células azuis. A planilha soma tudo e mostra, para cada mês e para os 12 meses, o <strong>total de receitas planejadas</strong>, o <strong>total de despesas planejadas</strong> e o <strong>saldo previsto</strong>. É esse orçamento que alimenta os indicadores e o percentual consumido do painel.</p>"
  },
  {
   "t": "imagem",
   "url": "/assets/img/produtos/controle-financeiro-pessoal/orcamento.png",
   "alt": "Aba Orcamento com as categorias nas linhas, os doze meses nas colunas, e os totais de receitas, despesas e saldo previsto",
   "legenda": "A aba Orcamento: o planejamento de cada categoria, mês a mês (dados fictícios).",
   "largura": "normal",
   "w": 1640,
   "h": 494
  },
  {
   "t": "texto",
   "html": "<h3>4. Detalhe_Mes: orçado x realizado por categoria</h3><p>Para o mês escolhido no Dashboard, a planilha abre <strong>categoria por categoria</strong>: quanto foi orçado, quanto foi realizado, a diferença e o percentual do planejado. Em receitas e em despesas, com os totais e o saldo do mês no final. É aqui que você descobre <strong>qual categoria passou do planejado</strong>.</p>"
  },
  {
   "t": "imagem",
   "url": "/assets/img/produtos/controle-financeiro-pessoal/detalhe-do-mes.png",
   "alt": "Aba Detalhe_Mes com orçado, realizado, diferença e percentual por categoria de receita e de despesa",
   "legenda": "A aba Detalhe_Mes: o que foi planejado, o que foi realizado e a diferença (dados fictícios).",
   "largura": "normal",
   "w": 1640,
   "h": 841
  },
  {
   "t": "texto",
   "html": "<h3>5. Parametros: as listas da planilha</h3><p>É onde ficam as listas que alimentam o resto do arquivo: os <strong>tipos</strong> (receita e despesa), as <strong>21 categorias</strong> (6 de receita e 15 de despesa, cada uma marcada com a sua natureza), as <strong>6 formas de pagamento</strong> (dinheiro, Pix, débito, crédito, boleto e transferência) e a <strong>régua dos 12 meses</strong> controlados.</p>"
  },
  {
   "t": "imagem",
   "url": "/assets/img/produtos/controle-financeiro-pessoal/parametros.png",
   "alt": "Aba Parametros com os tipos, as 21 categorias e a natureza de cada uma, as formas de pagamento e os meses",
   "legenda": "A aba Parametros: tipos, categorias, formas de pagamento e a régua de meses.",
   "largura": "normal",
   "w": 1640,
   "h": 514
  },
  {
   "t": "texto",
   "html": "<h3>6. Checagens: a planilha confere a si mesma</h3><p>Número errado atrapalha a decisão. Por isso a aba Checagens faz <strong>16 validações</strong>, todas por fórmula, e mostra <em>OK</em> em verde ou <em>ALERTA</em> em vermelho, com a explicação de cada uma. Entre elas:</p><ul><li>se algum lançamento ficou sem apontamento na coluna Conferência;</li><li>se toda linha com data tem valor, e se nenhum valor está negativo;</li><li>se as datas estão dentro dos 12 meses controlados e se os campos obrigatórios estão preenchidos;</li><li>se a soma por tipo, por categoria e por mês bate com o total lançado;</li><li>se os números do painel, do detalhe do mês, do comparativo e dos gráficos reproduzem o que está na base;</li><li>se todas as categorias estão marcadas como receita ou despesa.</li></ul><p>Se alguma linha ficar em ALERTA, a orientação é revisar o item antes de confiar nos números do painel.</p>"
  },
  {
   "t": "imagem",
   "url": "/assets/img/produtos/controle-financeiro-pessoal/checagens.png",
   "alt": "Aba Checagens com as 16 validações de integridade e o status OK em verde",
   "legenda": "A aba Checagens: a fórmula usada, o esperado, o resultado, o status e o porquê de cada validação.",
   "largura": "normal",
   "w": 1640,
   "h": 455
  },
  {
   "t": "texto",
   "html": "<h3>7. Instrucoes: o manual dentro do arquivo</h3><p>A primeira aba traz o passo a passo, as <strong>regras importantes</strong> (valor sempre positivo, uso das listas suspensas, colunas cinza que se preenchem sozinhas) e uma descrição do que cada aba faz.</p>"
  },
  {
   "t": "imagem",
   "url": "/assets/img/produtos/controle-financeiro-pessoal/instrucoes.png",
   "alt": "Aba Instrucoes com o passo a passo, as regras importantes e a descrição de cada aba",
   "legenda": "A aba Instrucoes: o passo a passo e as regras de uso.",
   "largura": "normal",
   "w": 1640,
   "h": 663
  },
  {
   "t": "destaque",
   "variante": "atencao",
   "titulo": "O que a planilha não faz",
   "html": "<p>Os lançamentos são digitados por você: a planilha <strong>não se conecta ao banco</strong> nem importa extratos. Ela organiza e mostra os seus números, mas não substitui orientação financeira, contábil ou tributária. Os números das imagens desta página são fictícios.</p>"
  },
  {
   "t": "faq",
   "titulo": "Perguntas frequentes",
   "itens": [
    {
     "p": "Preciso saber Excel para usar?",
     "r": "<p>Não. Você digita os lançamentos e o orçamento nas células indicadas, escolhe o mês no painel e o restante é calculado sozinho. A aba Instrucoes traz o passo a passo.</p>"
    },
    {
     "p": "A planilha já vem com dados?",
     "r": "<p>Vem com 3 linhas de exemplo na aba Lancamentos, marcadas como EXEMPLO, só para você entender o preenchimento. É só apagá-las e começar com os seus números.</p>"
    },
    {
     "p": "A planilha se conecta ao meu banco?",
     "r": "<p>Não. Você registra os lançamentos manualmente, o que ajuda a acompanhar cada gasto de perto.</p>"
    },
    {
     "p": "Posso usar para a casa toda?",
     "r": "<p>Pode usar para organizar as contas da casa em uma única planilha. Os lançamentos ficam todos na mesma lista: a planilha não separa por pessoa. Se quiserem identificar quem fez cada gasto, dá para usar o campo Descrição.</p>"
    },
    {
     "p": "Quantos lançamentos cabem?",
     "r": "<p>A aba Lancamentos vem com 300 linhas prontas, e a própria planilha orienta como estender a tabela quando você precisar de mais.</p>"
    },
    {
     "p": "Em quais programas funciona?",
     "r": "<p>O arquivo é uma planilha .xlsx, feita para o Excel. Os cálculos também foram conferidos no LibreOffice, que é gratuito. No Google Planilhas ainda não garantimos todos os recursos.</p>"
    },
    {
     "p": "Como eu recebo a planilha?",
     "r": "<p>A compra é feita no Hotmart, uma plataforma de pagamento externa. Você recebe o acesso ao arquivo pelo próprio Hotmart, depois da confirmação do pagamento.</p>"
    },
    {
     "p": "Tenho uma dúvida. Com quem falo?",
     "r": "<p>A planilha foi criada pela CM Soluções Financeiras. Dúvidas sobre o funcionamento podem ser tiradas com a CM pelo WhatsApp ou pelo Instagram @cm.financeiro.</p>"
    }
   ]
  },
  {
   "t": "cta",
   "titulo": "Pronto para saber para onde vai o seu dinheiro?",
   "texto": "Compre pelo Hotmart, em ambiente seguro, e comece a acompanhar o seu mês com clareza.",
   "rotulo": "",
   "url": "",
   "preco": true
  },
  {
   "t": "destaque",
   "variante": "info",
   "titulo": "Quem desenvolveu",
   "html": "<p>Planilha desenvolvida pela <strong>CM Soluções Financeiras</strong>.</p>"
  }
 ]
}
JSON
  , true),
];
