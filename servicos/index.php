<?php
/**
 * Página "Serviços e valores": o detalhe de cada serviço (o que está incluso e quanto custa). A página inicial mostra só um cartão curto de cada
 * serviço e leva para cá (âncoras #assistencia, #acompanhamento, #notas-fiscais); o BPO Financeiro tem página própria, /bpo-financeiro/.
 * Se o escopo ou os preços mudarem, atualize aqui, em /bpo-financeiro/ e nos cartões da página inicial (index.html).
 * Os botões "Pedir orçamento" levam à página inicial com o interesse já marcado no formulário (/?interesse=...#contato).
 */
declare(strict_types=1);
require __DIR__ . '/../conteudos/_layout.php';

$whats = 'https://wa.me/' . CM_WHATS . '?text=' . rawurlencode('Olá! Vim pelo site e gostaria de conversar sobre os serviços da CM.');
$orc = fn(string $servico) => '/?interesse=' . rawurlencode($servico) . '#contato';

cmAbrir([
  'titulo' => 'Serviços e valores: BPO Financeiro, assistência, acompanhamento e notas fiscais',
  'descricao' => 'Veja o que cada serviço da CM Soluções Financeiras inclui e quanto custa: BPO Financeiro (a partir de R$ 697/mês), Assistência Financeira (a partir de R$ 297), Acompanhamento Estratégico (a partir de R$ 397/mês) e Emissão de notas fiscais.',
  'caminho' => '/servicos/',
  'ativo' => 'servicos',
  'corpo' => 'pg-servicos',
  'css' => ['/assets/css/servicos.css?v=1'],
  'jsonld' => [
    ['@context' => 'https://schema.org', '@type' => 'ItemList', 'name' => 'Serviços da CM Soluções Financeiras', 'itemListElement' => [
      ['@type' => 'ListItem', 'position' => 1, 'name' => 'BPO Financeiro', 'url' => cmOrigem() . '/bpo-financeiro/'],
      ['@type' => 'ListItem', 'position' => 2, 'name' => 'Assistência Financeira', 'url' => cmOrigem() . '/servicos/#assistencia'],
      ['@type' => 'ListItem', 'position' => 3, 'name' => 'Acompanhamento Estratégico', 'url' => cmOrigem() . '/servicos/#acompanhamento'],
      ['@type' => 'ListItem', 'position' => 4, 'name' => 'Emissão de notas fiscais', 'url' => cmOrigem() . '/servicos/#notas-fiscais'],
    ]],
  ],
]);
?>
<section class="hero srv-hero">
  <div class="container hero-inner">
    <p class="eyebrow">Serviços</p>
    <h1>Serviços e valores</h1>
    <p class="hero-sub">Veja o que cada serviço inclui e quanto custa. O orçamento é montado conforme a demanda da sua empresa.</p>
  </div>
</section>

<section class="section srv-lista">
  <div class="container">

    <article class="srv-bloco" id="bpo">
      <div class="srv-info">
        <div class="card-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9z"/><path d="M9 14l2 2 4-4"/></svg></div>
        <h2>BPO Financeiro</h2>
        <p class="srv-preco">A partir de R$ 697/mês</p>
        <p>A CM cuida do dia a dia financeiro da sua empresa. Orçamento personalizado conforme a demanda de cada cliente (volume de lançamentos, contas, cartões e notas).</p>
        <p class="srv-links"><a href="/bpo-financeiro/">Saiba mais sobre o BPO Financeiro</a><a href="/relatorio-exemplo/">Ver relatório de exemplo</a></p>
        <a class="btn btn-primary" href="<?= htmlspecialchars($orc('BPO Financeiro'), ENT_QUOTES) ?>">Pedir orçamento</a>
      </div>
      <div class="srv-incluso">
        <p class="card-incluso">Incluso</p>
        <ul class="card-lista">
          <li>Contas a pagar e a receber (cadastro e provisão)</li>
          <li>Agendamento dos pagamentos no banco, com aprovação do cliente</li>
          <li>Conciliação bancária e de cartões</li>
          <li>Emissão de notas fiscais e envio ao cliente</li>
          <li>Organização de extratos e comprovantes, e envio à contabilidade</li>
          <li>Calendário de pagamentos e projeção de caixa</li>
          <li>Fechamento financeiro mensal por centro de custo, com relatório interativo</li>
          <li>Reunião mensal de fechamento e suporte por WhatsApp</li>
        </ul>
      </div>
    </article>

    <article class="srv-bloco" id="assistencia">
      <div class="srv-info">
        <div class="card-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="M5.6 5.6l3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9"/></svg></div>
        <h2>Assistência Financeira</h2>
        <p class="srv-preco">A partir de R$ 297</p>
        <p>Para pequenos empreendedores, empresários e prestadores de serviço que querem o financeiro implantado e organizado.</p>
        <a class="btn btn-primary" href="<?= htmlspecialchars($orc('Assistência Financeira'), ENT_QUOTES) ?>">Pedir orçamento</a>
      </div>
      <div class="srv-incluso">
        <p class="card-incluso">Incluso</p>
        <ul class="card-lista">
          <li>Implantação financeira</li>
          <li>Separação das contas pessoal e jurídica</li>
          <li>Organização do financeiro</li>
        </ul>
      </div>
    </article>

    <article class="srv-bloco" id="acompanhamento">
      <div class="srv-info">
        <div class="card-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg></div>
        <h2>Acompanhamento Estratégico</h2>
        <p class="srv-preco">A partir de R$ 397/mês</p>
        <p>Para quem já registra os próprios dados e quer a análise da CM. Pode ser contratado depois do Diagnóstico e/ou da Implantação Financeira.</p>
        <a class="btn btn-primary" href="<?= htmlspecialchars($orc('Acompanhamento Estratégico'), ENT_QUOTES) ?>">Pedir orçamento</a>
      </div>
      <div class="srv-incluso">
        <p class="card-incluso">Incluso</p>
        <ul class="card-lista">
          <li>Revisão geral das classificações e dos registros antes do fechamento</li>
          <li>Consolidação e conferência das informações ao final de cada período</li>
          <li>Análise das informações disponíveis</li>
        </ul>
        <p class="srv-nota">Você registra e mantém os seus dados em uma ferramenta validada pela CM (criada pela CM ou que já seja sua). Não inclui a execução diária da rotina financeira, que é feita no BPO Financeiro.</p>
      </div>
    </article>

    <article class="srv-bloco" id="notas-fiscais">
      <div class="srv-info">
        <div class="card-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="13" y2="17"/></svg></div>
        <h2>Emissão de notas fiscais</h2>
        <p class="srv-preco">A partir de R$ 397/mês</p>
        <p>Emissão das notas fiscais da sua empresa e envio ao cliente. O valor varia conforme a quantidade de notas por mês.</p>
        <a class="btn btn-primary" href="<?= htmlspecialchars($orc('Emissão de notas fiscais'), ENT_QUOTES) ?>">Pedir orçamento</a>
      </div>
      <div class="srv-incluso">
        <p class="card-incluso">Valores por faixa</p>
        <ul class="preco-tabela">
          <li><span>Até 30 notas/mês</span><strong>R$ 397</strong></li>
          <li><span>Até 40 notas/mês</span><strong>R$ 497</strong></li>
          <li><span>Até 50 notas/mês</span><strong>R$ 597</strong></li>
          <li><span>Acima de 50 notas/mês</span><strong>Sob consulta</strong></li>
        </ul>
      </div>
    </article>

    <div class="srv-fecho">
      <h2>Não sabe qual escolher?</h2>
      <p>Comece pelo diagnóstico gratuito ou fale com a CM pelo WhatsApp.</p>
      <p class="srv-fecho-acoes">
        <a class="btn btn-primary" href="/diagnostico/">Fazer o diagnóstico gratuito</a>
        <a class="btn btn-outline" href="<?= htmlspecialchars($whats, ENT_QUOTES) ?>" target="_blank" rel="noopener">Falar no WhatsApp</a>
      </p>
    </div>

  </div>
</section>
<?php
cmFechar();
