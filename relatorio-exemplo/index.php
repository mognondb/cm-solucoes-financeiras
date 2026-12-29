<?php
/**
 * "Veja um relatório de exemplo": apresenta ao público o relatório mensal que a CM entrega no BPO financeiro, usando o
 * demonstrativo (empresa e números 100% fictícios, portal/relatorios/demo.html, gerado por tools/demo/build_demo.py).
 * Relatórios de clientes reais NUNCA aparecem aqui: ficam atrás do login do portal.
 */
declare(strict_types=1);
require __DIR__ . '/../conteudos/_layout.php';

$o = cmOrigem();
$demo = '/portal/relatorios/demo.html';
$img = '/assets/img/exemplo/';
$telas = [
  ['relatorio-resumo.webp', 'Resumo', 'Quanto há em caixa hoje, quando é a próxima folha e quanto o caixa terá nesse dia, e as contas a receber e a pagar da próxima semana ou do mês que você escolher.',
   'Resumo do relatório de exemplo: dinheiro em caixa e contas a receber e a pagar por semana ou por mês'],
  ['relatorio-fechamento.webp', 'Fechamento mensal', 'O resultado de caixa do mês comparado com o anterior, a evolução em 3, 6 ou 12 meses e o fôlego de caixa. Dá para exportar em apresentação.',
   'Fechamento mensal do relatório de exemplo: resultado de caixa, recebido, pago e evolução'],
  ['relatorio-calendario.webp', 'Calendário', 'O mês dia a dia: o que entra, o que sai e quanto deve ter em caixa em cada data. Clique em um dia para ver os lançamentos.',
   'Calendário do relatório de exemplo, com as entradas e saídas de cada dia do mês'],
  ['relatorio-obras.webp', 'Obras', 'Quanto trabalho você tem garantido nos contratos, se as obras estão pagando os custos da empresa e, em cada obra, o que já foi recebido, os custos por tipo e a evolução mês a mês.',
   'Obras do relatório de exemplo: valor, custo, resultado e margem por obra, com o detalhe aberto'],
];
$itens = [
  ['Resumo', 'O caixa de hoje, a próxima folha, a previsão dos próximos 30 dias e as contas a receber e a pagar da próxima semana ou do mês escolhido.'],
  ['Receitas e gastos', 'Cada categoria dos últimos 7 dias ou do mês escolhido, comparada com o período anterior: o que subiu, o que caiu e quanto.'],
  ['Fechamento mensal', 'Resultado do mês, comparativo, receitas, despesas, pessoal e obras. Dá para exportar em apresentação.'],
  ['Caixa previsto', 'Como o caixa deve ficar nos próximos 30, 60 ou 90 dias, para não ser pego de surpresa.'],
  ['Calendário', 'Cada dia do mês com o que entra, o que sai e o saldo previsto em caixa.'],
  ['Contas a receber e a pagar', 'Tudo o que está em aberto, o que venceu e o que vence nos próximos dias, e quanto tempo cada cliente costuma levar para pagar.'],
  ['Obras', 'Receita, custo, resultado e margem de cada obra, quanto trabalho ainda há a receber nos contratos e se as obras estão pagando a empresa.'],
  ['Equipes de empreita', 'Quanto cada equipe combinou, já recebeu e ainda falta pagar, com os últimos pagamentos.'],
  ['Nos bastidores', 'A importação dos dados, a validação dos lançamentos e os ajustes ficam com a equipe da CM: você vê só o que importa para decidir.'],
];

cmAbrir([
  'titulo' => 'Relatório financeiro de exemplo',
  'descricao' => 'Veja como é o relatório financeiro mensal do BPO da CM: saldos, fluxo de caixa, contas a pagar e a receber, despesas e resultado por obra ou centro de custo. Exemplo interativo com dados fictícios.',
  'caminho' => '/relatorio-exemplo/',
  'imagem' => $img . 'relatorio-exemplo-og.jpg',
  'ativo' => 'exemplo', // nenhum item do menu fica marcado
  'jsonld' => [
    ['@context' => 'https://schema.org', '@type' => 'WebPage', 'name' => 'Relatório financeiro de exemplo | ' . CM_SITE_NOME, 'url' => $o . '/relatorio-exemplo/', 'inLanguage' => 'pt-BR',
     'description' => 'Exemplo interativo do relatório financeiro mensal do BPO da CM, com dados fictícios.',
     'primaryImageOfPage' => ['@type' => 'ImageObject', 'url' => $o . $img . 'relatorio-exemplo-og.jpg', 'width' => 1200, 'height' => 630],
     'isPartOf' => ['@type' => 'WebSite', 'name' => CM_SITE_NOME, 'url' => $o . '/']],
    ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => [
      ['@type' => 'ListItem', 'position' => 1, 'name' => 'Início', 'item' => $o . '/'],
      ['@type' => 'ListItem', 'position' => 2, 'name' => 'Relatório de exemplo', 'item' => $o . '/relatorio-exemplo/']]],
  ],
]);
?>
<section class="c-topo">
  <div class="container">
    <p class="eyebrow">Exemplo interativo</p>
    <h1>Veja como é o relatório financeiro que a CM entrega todo mês</h1>
    <p class="c-topo-sub">Um relatório de verdade, com uma empresa fictícia (Atlas Pinturas Prediais). Navegue pelas telas e troque de CNPJ, do mesmo jeito que o cliente faz. Nenhum número desta página é de cliente real.</p>
    <div class="ex-acoes">
      <a class="btn btn-primary" href="<?= blogEsc($demo) ?>" target="_blank" rel="noopener">Abrir o relatório interativo</a>
      <a class="btn btn-outline" href="/diagnostico/">Fazer o diagnóstico gratuito</a>
    </div>
    <p class="ex-nota">Abre em uma nova aba. Funciona no computador e no celular; no computador a experiência é melhor.</p>
  </div>
</section>

<section class="ex-bloco">
  <div class="container">
    <h2>O que você vê no relatório</h2>
    <p class="ex-sub">Algumas telas do relatório de exemplo. Clique numa imagem para ampliar.</p>
    <div class="ex-galeria">
      <?php foreach ($telas as $i => [$arq, $titulo, $texto, $alt]): ?>
      <figure>
        <img src="<?= blogEsc($img . $arq . '?v=7') ?>" width="1400" height="926" alt="<?= blogEsc($alt) ?>" data-zoom<?= $i > 1 ? ' loading="lazy"' : '' ?> decoding="async">
        <figcaption><strong><?= blogEsc($titulo) ?></strong><?= blogEsc($texto) ?></figcaption>
      </figure>
      <?php endforeach; ?>
    </div>
    <p class="ex-aviso">Empresa, obras, pessoas e valores são 100% fictícios. Os relatórios dos clientes da CM são privados: cada cliente acessa somente o seu, com login.</p>
  </div>
</section>

<section class="ex-bloco">
  <div class="container">
    <h2>Tudo o que o relatório reúne</h2>
    <p class="ex-sub">O exemplo é de uma empresa de pinturas prediais, por isso aparecem obras e contratos. Em cada cliente, o relatório é montado a partir da rotina do negócio, por obra, unidade ou centro de custo.</p>
    <ul class="ex-lista">
      <?php foreach ($itens as [$t, $d]): ?>
      <li><strong><?= blogEsc($t) ?></strong><span><?= blogEsc($d) ?></span></li>
      <?php endforeach; ?>
    </ul>
  </div>
</section>

<section class="ex-bloco">
  <div class="container">
    <h2>Como ele chega até você</h2>
    <ol class="ex-passos">
      <li><strong>A CM cuida da rotina.</strong> Lança contas a pagar e a receber, agenda os pagamentos com a sua aprovação e concilia bancos e cartões.</li>
      <li><strong>Fecha o mês.</strong> Organiza o resultado por centro de custo e projeta o caixa dos próximos dias e meses.</li>
      <li><strong>Você recebe o relatório e uma reunião.</strong> Explicamos os números, tiramos as dúvidas e damos suporte por WhatsApp.</li>
    </ol>
  </div>
</section>

<aside class="art-convite container">
  <div>
    <h2>Quer um relatório assim para a sua empresa?</h2>
    <p>Comece pelo diagnóstico gratuito, que mostra a saúde financeira do negócio em cerca de 6 minutos, ou conheça o BPO financeiro da CM.</p>
  </div>
  <div class="ex-cta">
    <a class="btn btn-primary" href="/diagnostico/">Fazer o diagnóstico gratuito</a>
    <a class="btn btn-outline" href="/#servicos">Ver o BPO financeiro</a>
  </div>
</aside>
<?php cmFechar(); ?>
