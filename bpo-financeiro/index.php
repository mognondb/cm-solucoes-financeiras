<?php
/**
 * Página do BPO Financeiro: destino dos anúncios e das buscas por "bpo financeiro". Foco único: pedir um orçamento
 * (formulário, que grava no painel e avisa por e-mail) ou falar no WhatsApp. O conteúdo vem da seção "Nossos serviços e
 * valores" da página inicial: se o escopo ou os preços mudarem lá, atualize aqui também (lista $incluso, preço e FAQ).
 */
declare(strict_types=1);
require __DIR__ . '/../conteudos/_layout.php';

$whats = 'https://wa.me/' . CM_WHATS . '?text=' . rawurlencode('Olá! Vim pela página do BPO Financeiro e gostaria de um orçamento.');
$incluso = [
  'Contas a pagar e a receber (cadastro e provisão)',
  'Agendamento dos pagamentos no banco, com aprovação do cliente',
  'Conciliação bancária e de cartões',
  'Emissão de notas fiscais e envio ao cliente',
  'Organização de extratos e comprovantes, e envio à contabilidade',
  'Calendário de pagamentos e projeção de caixa',
  'Fechamento financeiro mensal por centro de custo, com relatório interativo',
  'Reunião mensal de fechamento e suporte por WhatsApp',
];
$faq = [
  ['O BPO Financeiro substitui o meu contador?', 'Não. O contador continua responsável pelas obrigações legais, fiscais e tributárias. O BPO organiza o financeiro do dia a dia e entrega as informações prontas. Na CM, isso inclui extratos e comprovantes organizados e enviados à contabilidade.'],
  ['Eu perco o controle do dinheiro da empresa?', 'Não. Os pagamentos são agendados no banco com a sua aprovação, e você recebe o fechamento mensal com relatório e uma reunião para conversar sobre os números.'],
  ['Para que tipo de empresa o BPO Financeiro faz sentido?', 'Para empresas e profissionais que movimentam contas, notas e cartões o bastante para tomar tempo do dono, mas que ainda não têm (ou não querem manter) um setor financeiro interno. Se você não tem certeza, o CM Diagnóstico gratuito ajuda a enxergar o seu caso.'],
  ['A CM emite as notas fiscais?', 'Sim. A emissão de notas fiscais e o envio ao cliente fazem parte do BPO Financeiro. A emissão também pode ser contratada separadamente, com valor conforme a quantidade de notas por mês.'],
  ['Quanto custa o BPO Financeiro?', 'O BPO Financeiro da CM parte de R$ 697 por mês. O orçamento é personalizado conforme o volume de lançamentos, contas, cartões e notas da sua empresa.'],
  ['Como eu começo?', 'Peça um orçamento pelo formulário desta página ou chame a CM no WhatsApp. Você recebe um resumo do que identificamos na conversa, indicamos o nível de apoio mais adequado e alinhamos escopo, prazos e investimento antes de começar.'],
];

cmAbrir([
  'titulo' => 'BPO Financeiro para empresas: a partir de R$ 697/mês',
  'descricao' => 'Terceirize a rotina financeira da sua empresa: contas a pagar e a receber, conciliação, notas fiscais, fluxo de caixa e relatório mensal. BPO Financeiro a partir de R$ 697/mês. Peça um orçamento.',
  'caminho' => '/bpo-financeiro/',
  'ativo' => 'bpo',
  'corpo' => 'pg-bpo',
  'css' => ['/assets/css/bpo.css?v=2'],
  'jsonld' => [
    ['@context' => 'https://schema.org', '@type' => 'Service', 'serviceType' => 'BPO Financeiro', 'name' => 'BPO Financeiro',
     'description' => 'Terceirização da rotina financeira da empresa: contas a pagar e a receber, conciliação bancária e de cartões, emissão de notas fiscais, calendário de pagamentos, projeção de caixa e fechamento mensal com relatório interativo.',
     'url' => cmOrigem() . '/bpo-financeiro/', 'inLanguage' => 'pt-BR',
     'provider' => ['@type' => 'Organization', 'name' => CM_SITE_NOME, 'url' => cmOrigem() . '/'],
     'offers' => ['@type' => 'Offer', 'priceCurrency' => 'BRL', 'price' => '697', 'description' => 'A partir de R$ 697 por mês; orçamento personalizado conforme a demanda de cada cliente.']],
    ['@context' => 'https://schema.org', '@type' => 'FAQPage',
     'mainEntity' => array_map(fn($f) => ['@type' => 'Question', 'name' => $f[0], 'acceptedAnswer' => ['@type' => 'Answer', 'text' => $f[1]]], $faq)],
  ],
]);
?>
<section class="hero bpo-hero">
  <div class="container hero-inner">
    <p class="eyebrow">Terceirização financeira</p>
    <h1>BPO Financeiro: o financeiro da sua empresa em dia, sem tomar o seu tempo</h1>
    <p class="hero-sub">A CM cuida das contas a pagar e a receber, da conciliação, das notas fiscais e do fechamento mensal.<span class="so-desktop"> Você acompanha pelo relatório e decide com os números na mão, não no achismo.</span></p>
    <p class="bpo-preco-chip">A partir de R$ 697/mês</p>
    <div class="hero-actions">
      <a href="#orcamento" class="btn btn-primary">Pedir um orçamento</a>
      <a href="<?= htmlspecialchars($whats, ENT_QUOTES) ?>" class="btn btn-outline" target="_blank" rel="noopener">Falar no WhatsApp</a>
    </div>
    <p class="hero-micro">Orçamento personalizado conforme a demanda da sua empresa</p>
  </div>
</section>

<section class="section bpo-sec">
  <div class="container">
    <p class="section-eyebrow">Para quem é</p>
    <h2 class="section-title">Para quem o financeiro toma tempo demais</h2>
    <p class="section-sub">Em muitas empresas o financeiro é tocado nas horas vagas: boletos pelo aplicativo do banco, comprovantes no WhatsApp, notas emitidas quando dá. O BPO tira isso das suas costas.</p>
    <div class="bpo-duas">
      <div class="bpo-caixa">
        <h3>O BPO faz sentido se você…</h3>
        <ul class="bpo-checks">
          <li>paga contas, concilia extratos e emite notas por conta própria, no meio de outras tarefas;</li>
          <li>tem volume de contas, cartões e notas que já consome o seu tempo;</li>
          <li>quer números confiáveis para decidir, sem montar um setor financeiro interno;</li>
          <li>precisa de uma rotina organizada para enviar tudo certo à contabilidade.</li>
        </ul>
      </div>
      <div class="bpo-caixa bpo-caixa-suave">
        <h3>Quando pode não ser o ideal</h3>
        <p>Se a sua empresa já tem um setor financeiro estruturado, com processos e relatórios funcionando, talvez um apoio pontual baste. A gente diz isso com franqueza na primeira conversa.</p>
      </div>
    </div>
  </div>
</section>

<section class="section section-alt bpo-sec">
  <div class="container">
    <p class="section-eyebrow">O que está incluso</p>
    <h2 class="section-title">A rotina financeira, de ponta a ponta</h2>
    <p class="section-sub">Tudo isto faz parte do BPO Financeiro da CM, com o escopo ajustado ao tamanho da sua operação.</p>
    <ul class="bpo-checks bpo-incluso">
<?php foreach ($incluso as $i): ?>      <li><?= htmlspecialchars($i) ?></li>
<?php endforeach; ?>
    </ul>
  </div>
</section>

<section class="section bpo-sec">
  <div class="container">
    <div class="bpo-exemplo">
      <div>
        <p class="section-eyebrow">Você continua no controle</p>
        <h2 class="section-title">Todo mês, um relatório que você entende</h2>
        <p>O fechamento mensal chega num relatório interativo: o caixa de hoje e a previsão dos próximos dias, contas a pagar e a receber, resultado do mês e resultado de cada obra ou centro de custo. Os pagamentos só seguem com a sua aprovação e, todo mês, há uma reunião de fechamento para olhar os números juntos.</p>
        <a href="/relatorio-exemplo/" class="btn btn-outline">Ver um relatório de exemplo</a>
      </div>
      <img src="/assets/img/exemplo/relatorio-resumo.webp" alt="Resumo do relatório financeiro mensal de exemplo: dinheiro em caixa, previsão dos próximos 30 dias e contas a receber e a pagar, com dados fictícios" width="1400" height="926" loading="lazy" decoding="async">
    </div>
  </div>
</section>

<section class="section section-alt bpo-sec">
  <div class="container">
    <p class="section-eyebrow">Como começar</p>
    <h2 class="section-title">Do primeiro contato ao financeiro organizado</h2>
    <p class="section-sub">Sem burocracia, sem letras miúdas: você decide o ritmo dessa parceria.</p>
    <ol class="bpo-passos">
      <li><strong>Conversa</strong><span>Você recebe um resumo do que identificamos na conversa.</span></li>
      <li><strong>Indicação</strong><span>Indicamos o nível de apoio mais adequado para o momento da empresa.</span></li>
      <li><strong>Combinado</strong><span>Alinhamos escopo, prazos e investimento.</span></li>
      <li><strong>Mãos à obra</strong><span>Começamos a estruturar o financeiro da sua empresa.</span></li>
    </ol>
  </div>
</section>

<section class="section bpo-sec">
  <div class="container">
    <p class="section-eyebrow">Investimento</p>
    <h2 class="section-title">Quanto custa o BPO Financeiro</h2>
    <p class="section-sub">O valor parte de um mínimo e é combinado conforme a sua demanda, para você pagar pelo que realmente usa.</p>
    <div class="bpo-preco">
      <div class="bpo-caixa">
        <h3>BPO Financeiro</h3>
        <p class="bpo-preco-valor">A partir de R$ 697/mês</p>
        <p class="bpo-preco-obs">Orçamento personalizado conforme a demanda de cada cliente: volume de lançamentos, contas, cartões e notas.</p>
        <a href="#orcamento" class="btn btn-primary">Pedir um orçamento</a>
      </div>
      <div class="bpo-caixa bpo-caixa-suave">
        <h3>Só a emissão de notas fiscais?</h3>
        <p>Também pode ser contratada separadamente, conforme a quantidade de notas por mês:</p>
        <ul class="bpo-notas">
          <li><span>Até 30 notas/mês</span><strong>R$ 397</strong></li>
          <li><span>Até 40 notas/mês</span><strong>R$ 497</strong></li>
          <li><span>Até 50 notas/mês</span><strong>R$ 597</strong></li>
          <li><span>Acima de 50 notas/mês</span><strong>Sob consulta</strong></li>
        </ul>
      </div>
    </div>
  </div>
</section>

<section class="section section-alt bpo-sec">
  <div class="container">
    <p class="section-eyebrow">Perguntas frequentes</p>
    <h2 class="section-title">Dúvidas comuns sobre o BPO Financeiro</h2>
    <div class="bpo-faq">
<?php foreach ($faq as $f): ?>      <details>
        <summary><?= htmlspecialchars($f[0]) ?></summary>
        <p><?= htmlspecialchars($f[1]) ?></p>
      </details>
<?php endforeach; ?>
    </div>
  </div>
</section>

<section class="section bpo-sec" id="orcamento">
  <div class="container bpo-form-area">
    <div>
      <p class="section-eyebrow">Vamos conversar</p>
      <h2 class="section-title">Peça um orçamento de BPO Financeiro</h2>
      <p class="section-sub">Conte um pouco sobre a sua empresa. A nossa equipe analisa o seu pedido e fala com você para entender o que faz sentido, sem compromisso.</p>
      <div class="bpo-outros">
        <a href="<?= htmlspecialchars($whats, ENT_QUOTES) ?>" class="btn btn-outline" target="_blank" rel="noopener">Prefiro falar no WhatsApp</a>
        <a href="/diagnostico/" class="btn btn-ghost">Quero começar pelo diagnóstico gratuito</a>
      </div>
    </div>

    <form class="form-relatorio" id="formBpo" action="/api/contato" method="POST" data-contato-form data-origem="bpo-financeiro" data-interesse-padrao="BPO Financeiro">
      <h3>Peça seu orçamento</h3>
      <input type="hidden" name="interesse" value="BPO Financeiro">

      <label for="bp-nome">Nome completo *</label>
      <input type="text" id="bp-nome" name="nome" required placeholder="Seu nome completo" autocomplete="name">

      <div class="form-row">
        <div>
          <label for="bp-telefone">WhatsApp *</label>
          <input type="tel" id="bp-telefone" name="telefone" required placeholder="(00) 00000-0000" autocomplete="tel">
        </div>
        <div>
          <label for="bp-email">E-mail</label>
          <input type="email" id="bp-email" name="email" placeholder="voce@email.com" autocomplete="email">
        </div>
      </div>

      <label for="bp-empresa">Empresa</label>
      <input type="text" id="bp-empresa" name="empresa" placeholder="Nome da sua empresa" autocomplete="organization">

      <label for="bp-mensagem">Conte um pouco sobre a sua necessidade</label>
      <textarea id="bp-mensagem" name="mensagem" rows="4" placeholder="Ex.: quantas contas e cartões a empresa tem, quantas notas emite por mês, o que mais toma o seu tempo..."></textarea>

      <div class="campo-armadilha" aria-hidden="true">
        <label for="bp-website">Não preencha este campo</label>
        <input type="text" id="bp-website" name="website" tabindex="-1" autocomplete="off">
      </div>

      <label class="checkbox-label">
        <input type="checkbox" name="consentimento" required>
        Concordo em ser contatado(a) pela CM Soluções Financeiras e autorizo o uso dos meus dados para essa finalidade. Veja a <a href="/privacidade/">Política de Privacidade</a>.
      </label>

      <button type="submit" class="btn btn-primary btn-block">Enviar pedido de orçamento</button>
      <p class="form-feedback" role="status" data-contato-feedback></p>
    </form>
  </div>
</section>
<?php
cmFechar(['js' => ['/assets/js/contato.js?v=1']]);
