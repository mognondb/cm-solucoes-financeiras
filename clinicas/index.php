<?php
/**
 * Raio-X financeiro para clínicas: ferramenta gratuita (cálculo 100% no navegador, nada é enviado ou guardado) usada como porta de entrada
 * para clínicas: a pessoa preenche números aproximados e recebe ponto de equilíbrio, perdas com faltas e glosas, ocupação da agenda,
 * oportunidades ordenadas por impacto e um simulador de cenários. Os cálculos ficam em assets/js/clinicas-calculo.js; a tela em assets/js/clinicas.js.
 * O formulário no fim grava no painel (aba Contatos) como qualquer outro contato do site, com origem "clinicas".
 */
declare(strict_types=1);
require __DIR__ . '/../conteudos/_layout.php';

$whats = 'https://wa.me/' . CM_WHATS . '?text=' . rawurlencode('Olá! Usei o Raio-X financeiro para clínicas no site e gostaria de conversar.');
$esp = ['medicina' => 'Medicina', 'odonto' => 'Odontologia', 'fisio' => 'Fisioterapia', 'psico' => 'Psicologia', 'nutri' => 'Nutrição', 'fono' => 'Fonoaudiologia', 'estetica' => 'Estética', 'outra' => 'Outra especialidade'];

/** Campos da ferramenta, por etapa: [id, rótulo, tipo (int|moeda|pct), prefixo/sufixo, dica, valor inicial, obrigatório] */
$etapas = [
  1 => ['titulo' => 'Sua clínica', 'sub' => 'A estrutura define quantos atendimentos cabem na agenda.', 'campos' => [
    ['salas', 'Consultórios ou salas de atendimento', 'int', '', 'Quantas salas atendem ao mesmo tempo (considere um profissional por sala).', '', true],
    ['profissionais', 'Profissionais que atendem', 'int', '', 'Opcional. Serve para mostrar a receita por profissional.', '', false],
    ['dias', 'Dias de atendimento por mês', 'int', 'dias', 'Os dias em que a clínica atende, em média, no mês.', '22', true],
    ['horas', 'Horas de atendimento por dia', 'int', 'horas', 'Quantas horas cada sala fica disponível para atender no dia.', '8', true],
    ['duracao', 'Duração média de cada atendimento', 'int', 'min', 'Em minutos, já contando o intervalo entre pacientes.', '', true],
  ]],
  2 => ['titulo' => 'Atendimentos e receita', 'sub' => 'Use números aproximados: o importante é a ordem de grandeza.', 'campos' => [
    ['atend', 'Atendimentos realizados por mês', 'int', '', 'Só os que aconteceram. As faltas entram mais abaixo.', '', true],
    ['pctConv', 'Atendimentos por convênio', 'pct', '%', 'Do total de atendimentos, quantos % são de convênio. Se a clínica só atende particular, coloque 0.', '', false],
    ['tktPart', 'Valor médio do atendimento particular', 'moeda', 'R$', 'Quanto, em média, o paciente particular paga por atendimento.', '', true],
    ['tktConv', 'Valor médio recebido por atendimento de convênio', 'moeda', 'R$', 'Quanto, em média, a operadora paga por atendimento.', '', false],
    ['faltas', 'Faltas', 'pct', '%', 'De cada 100 horários agendados, quantos o paciente marca e não comparece. Na dúvida, olhe a agenda da última semana.', '', false],
    ['glosa', 'Glosa nos convênios', 'pct', '%', 'Parte do que é faturado em convênio que a operadora não paga. Se não sabe, deixe em branco.', '', false],
    ['prazoConv', 'Prazo para receber dos convênios', 'int', 'dias', 'Dias entre o atendimento e o dinheiro cair na conta.', '', false],
  ]],
  3 => ['titulo' => 'Custos', 'sub' => 'Separe o que varia com a receita do que existe todo mês de qualquer jeito.', 'campos' => [
    ['repasse', 'Repasse ou comissão dos profissionais', 'pct', '%', 'Percentual da receita pago aos profissionais. Se são fixos ou CLT, deixe em branco e coloque o custo nas despesas fixas.', '', false],
    ['insumos', 'Insumos e materiais', 'pct', '%', 'Material de consumo que varia com os atendimentos.', '', false],
    ['impostos', 'Impostos sobre a receita', 'pct', '%', 'Percentual médio pago de impostos sobre o que a clínica fatura.', '', false],
    ['cartao', 'Taxas de cartão e meios de pagamento', 'pct', '%', 'Percentual médio de taxas sobre a receita.', '', false],
    ['fixas', 'Despesas fixas por mês', 'moeda', 'R$', 'Aluguel, equipe administrativa, sistemas, contador, marketing, água, luz, internet, limpeza... Não inclua a retirada dos sócios.', '', true],
    ['prolabore', 'Retirada dos sócios (pró-labore)', 'moeda', 'R$', 'Quanto os donos retiram por mês. Se hoje não retiram nada, deixe em branco.', '', false],
  ]],
];

$faq = [
  ['Os meus números ficam salvos ou são enviados para alguém?', 'Não. O cálculo é feito no seu próprio navegador: nada do que você digita é enviado para a CM nem guardado. Os números só vão para a CM se você usar o formulário de contato e marcar a opção de enviar o resultado junto.'],
  ['Preciso informar dados de pacientes?', 'Não, e a ferramenta não pede. Use somente números da clínica (quantidades, valores e percentuais). Não digite nomes nem informações clínicas de pacientes em nenhum campo.'],
  ['O resultado é exato?', 'É uma estimativa construída com os números aproximados que você informa, com premissas simples (por exemplo, que um horário perdido por falta não é reposto). Serve para enxergar a ordem de grandeza e priorizar. Para um retrato fiel, é preciso partir dos registros reais: extratos, agenda e faturamento de convênios.'],
  ['O que é ponto de equilíbrio?', 'É o faturamento mínimo em que a clínica paga todas as suas despesas e fica no zero a zero. Abaixo dele há prejuízo; acima, cada atendimento adicional começa a virar resultado. A ferramenta calcula esse valor incluindo a retirada dos sócios.'],
  ['O que é glosa?', 'É a parte do que a clínica fatura de um convênio que a operadora não paga, por exemplo por erro de guia, falta de autorização ou procedimento fora da cobertura. Parte pode ser recuperada com recurso.'],
  ['Serve para consultório individual?', 'Sim. Informe uma sala e um profissional. A ferramenta funciona para consultórios e clínicas de qualquer tamanho, de saúde ou de estética.'],
  ['Quanto custa usar?', 'Nada. A ferramenta é gratuita e não exige cadastro. Se você quiser ajuda para aplicar o resultado, a CM conversa com você sem compromisso.'],
];

cmAbrir([
  'titulo' => 'Raio-X financeiro para clínicas: calculadora gratuita de ponto de equilíbrio',
  'descricao' => 'Ferramenta gratuita para clínicas e consultórios: descubra o ponto de equilíbrio em atendimentos por dia, quanto a clínica perde com faltas e glosas e o que mexer primeiro. Sem cadastro, os números ficam no seu navegador.',
  'caminho' => '/clinicas/',
  'ativo' => 'clinicas',
  'corpo' => 'pg-clin',
  'css' => ['/assets/css/clinicas.css?v=1'],
  'jsonld' => [
    ['@context' => 'https://schema.org', '@type' => 'WebApplication', 'name' => 'Raio-X financeiro para clínicas', 'url' => cmOrigem() . '/clinicas/', 'inLanguage' => 'pt-BR',
     'applicationCategory' => 'BusinessApplication', 'operatingSystem' => 'Qualquer navegador',
     'description' => 'Calculadora gratuita que estima o ponto de equilíbrio de uma clínica, as perdas com faltas e glosas, a ocupação da agenda e as oportunidades de melhoria, com simulador de cenários.',
     'offers' => ['@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'BRL'],
     'provider' => ['@type' => 'Organization', 'name' => CM_SITE_NOME, 'url' => cmOrigem() . '/']],
    ['@context' => 'https://schema.org', '@type' => 'FAQPage',
     'mainEntity' => array_map(fn($f) => ['@type' => 'Question', 'name' => $f[0], 'acceptedAnswer' => ['@type' => 'Answer', 'text' => $f[1]]], $faq)],
  ],
]);
?>
<section class="hero clin-hero">
  <div class="container hero-inner">
    <p class="eyebrow">Ferramenta gratuita para clínicas</p>
    <h1>Raio-X financeiro da sua clínica</h1>
    <p class="hero-sub">Em cerca de 5 minutos, com números aproximados, descubra quantos atendimentos a clínica precisa fazer para fechar no azul, quanto perde com faltas e glosas e o que mexer primeiro.</p>
    <div class="hero-actions">
      <a href="#raiox" class="btn btn-primary">Começar o raio-X</a>
      <a href="#como" class="btn btn-outline">Ver o que ele mostra</a>
    </div>
    <p class="hero-micro">Gratuito, sem cadastro. Os números ficam no seu navegador e não pedimos dados de pacientes.</p>
  </div>
</section>

<section class="section clin-sec" id="raiox">
  <div class="container">
    <p class="section-eyebrow">Passo a passo</p>
    <h2 class="section-title">Preencha com números aproximados</h2>
    <p class="section-sub">Não precisa de extrato nem de planilha: use o que você já sabe de cabeça. Depois, ajuste os números e veja o efeito de cada decisão.</p>

    <div class="clin-tool" id="clin-ferramenta">
      <noscript><p class="clin-aviso">Esta ferramenta precisa de JavaScript ativado no navegador para calcular.</p></noscript>

      <div class="clin-topo">
        <div class="clin-campo clin-esp">
          <label for="clin-esp">Especialidade</label>
          <select id="clin-esp" name="especialidade">
<?php foreach ($esp as $k => $r): ?>            <option value="<?= $k ?>"><?= htmlspecialchars($r) ?></option>
<?php endforeach; ?>
          </select>
        </div>
        <button type="button" class="btn btn-ghost" id="clin-exemplo">Preencher com um exemplo</button>
      </div>

      <ol class="clin-passos" id="clin-passos" aria-label="Etapas do raio-X">
<?php foreach ($etapas as $n => $e): ?>        <li data-passo="<?= $n ?>"><span class="clin-passo-n"><?= $n ?></span><span class="clin-passo-t"><?= htmlspecialchars($e['titulo']) ?></span></li>
<?php endforeach; ?>
        <li data-passo="4"><span class="clin-passo-n">4</span><span class="clin-passo-t">Resultado</span></li>
      </ol>

      <form id="clin-form" novalidate autocomplete="off">
<?php foreach ($etapas as $n => $e): ?>
        <fieldset class="clin-etapa" data-etapa="<?= $n ?>"<?= $n > 1 ? ' hidden' : '' ?>>
          <legend><?= htmlspecialchars($e['titulo']) ?></legend>
          <p class="clin-etapa-sub"><?= htmlspecialchars($e['sub']) ?></p>
          <div class="clin-grade">
<?php foreach ($e['campos'] as [$id, $rot, $tipo, $un, $dica, $ini, $obrig]): ?>
            <div class="clin-campo" data-campo="<?= $id ?>" data-tipo="<?= $tipo ?>" data-obrig="<?= $obrig ? '1' : '0' ?>">
              <label for="c-<?= $id ?>"><?= htmlspecialchars($rot) ?><?= $obrig ? '' : ' <span class="clin-opc">(opcional)</span>' ?></label>
              <div class="clin-entrada<?= $un === 'R$' ? ' pre' : ($un !== '' ? ' suf' : '') ?>">
<?php if ($un === 'R$'): ?>                <span class="clin-un">R$</span>
<?php endif; ?>
                <input type="text" id="c-<?= $id ?>" name="<?= $id ?>" inputmode="decimal" value="<?= htmlspecialchars($ini) ?>" aria-describedby="d-<?= $id ?>">
<?php if ($un !== '' && $un !== 'R$'): ?>                <span class="clin-un"><?= htmlspecialchars($un) ?></span>
<?php endif; ?>
              </div>
              <small class="clin-dica" id="d-<?= $id ?>"><?= htmlspecialchars($dica) ?></small>
              <small class="clin-erro" role="alert"></small>
            </div>
<?php endforeach; ?>
          </div>
        </fieldset>
<?php endforeach; ?>
        <div class="clin-nav">
          <button type="button" class="btn btn-ghost" id="clin-voltar" hidden>Voltar</button>
          <button type="submit" class="btn btn-primary" id="clin-avancar">Continuar</button>
        </div>
        <p class="clin-sigilo">Não digite nomes nem informações clínicas de pacientes. Os números que você informa não saem do seu navegador.</p>
      </form>

      <div id="clin-resultado" class="clin-resultado" hidden aria-live="polite"></div>
    </div>
  </div>
</section>

<section class="section section-alt clin-sec" id="como">
  <div class="container">
    <p class="section-eyebrow">O que você recebe</p>
    <h2 class="section-title">Um retrato do mês e um plano do que mexer primeiro</h2>
    <div class="clin-cards">
      <article><h3>Ponto de equilíbrio</h3><p>O faturamento mínimo da clínica e, o que fala mais com a equipe, quantos atendimentos por dia ela precisa fazer para não ter prejuízo.</p></article>
      <article><h3>Margem de segurança</h3><p>Quanto a receita pode cair antes de o resultado ficar negativo. É a folga que protege a clínica de um mês fraco.</p></article>
      <article><h3>Faltas e glosas em reais</h3><p>Quanto cada falta e cada glosa custam por mês, em receita e em resultado, e quanto dinheiro de convênio fica "a caminho".</p></article>
      <article><h3>Agenda e hora de consultório</h3><p>A ocupação da agenda e quanto custa, só de despesas fixas, cada hora em que a sala está disponível.</p></article>
      <article><h3>Para onde vai cada R$ 100</h3><p>Do que a clínica fatura, quanto vai para glosa, repasse, insumos, impostos, despesas fixas e quanto sobra.</p></article>
      <article><h3>Oportunidades e simulador</h3><p>As alavancas ordenadas pelo ganho estimado e um simulador para testar o efeito de reduzir faltas, glosa e despesas, ocupar a agenda ou reajustar preços.</p></article>
    </div>
  </div>
</section>

<section class="section clin-sec">
  <div class="container">
    <p class="section-eyebrow">Do raio-X ao dia a dia</p>
    <h2 class="section-title">O que fazer com o resultado</h2>
    <ol class="clin-etapas-cm">
      <li><strong>Raio-X (agora)</strong><span>Números aproximados, resultado na hora e as primeiras prioridades.</span></li>
      <li><strong>CM Diagnóstico</strong><span>Um diagnóstico mais detalhado, gratuito, com o segmento Saúde e a opção de usar valores reais ou importar o extrato do banco.</span></li>
      <li><strong>Acompanhamento da CM</strong><span>Registro, conciliação e relatório mensal com os números reais da clínica, no nível de apoio que fizer sentido: <a href="/#servicos">veja os serviços</a>.</span></li>
    </ol>
    <div class="hero-actions">
      <a href="/diagnostico/" class="btn btn-outline">Conhecer o CM Diagnóstico</a>
      <a href="/conteudos/ponto-de-equilibrio-quanto-vender-para-nao-ter-prejuizo" class="btn btn-ghost">Entender o ponto de equilíbrio</a>
    </div>
  </div>
</section>

<section class="section section-alt clin-sec">
  <div class="container">
    <p class="section-eyebrow">Perguntas frequentes</p>
    <h2 class="section-title">Dúvidas sobre o raio-X</h2>
    <div class="clin-faq">
<?php foreach ($faq as $f): ?>      <details>
        <summary><?= htmlspecialchars($f[0]) ?></summary>
        <p><?= htmlspecialchars($f[1]) ?></p>
      </details>
<?php endforeach; ?>
    </div>
  </div>
</section>

<section class="section clin-sec" id="contato">
  <div class="container clin-form-area">
    <div>
      <p class="section-eyebrow">Vamos conversar</p>
      <h2 class="section-title">Quer aplicar isso na sua clínica?</h2>
      <p class="section-sub">Conte um pouco sobre a clínica. A CM fala com você para entender o que faz sentido, sem compromisso. Se quiser, o resultado do seu raio-X vai junto, para a conversa já começar dos seus números.</p>
      <div class="clin-outros">
        <a href="<?= htmlspecialchars($whats, ENT_QUOTES) ?>" class="btn btn-outline" target="_blank" rel="noopener">Prefiro falar no WhatsApp</a>
      </div>
    </div>

    <form class="form-relatorio" id="formClinicas" action="/api/contato" method="POST" data-contato-form data-origem="clinicas" data-interesse-padrao="Assistência Financeira">
      <h3>Fale com a CM</h3>
      <input type="hidden" name="interesse" value="Assistência Financeira">

      <label for="cl-nome">Nome completo *</label>
      <input type="text" id="cl-nome" name="nome" required placeholder="Seu nome completo" autocomplete="name">

      <div class="form-row">
        <div>
          <label for="cl-telefone">WhatsApp *</label>
          <input type="tel" id="cl-telefone" name="telefone" required placeholder="(00) 00000-0000" autocomplete="tel">
        </div>
        <div>
          <label for="cl-email">E-mail</label>
          <input type="email" id="cl-email" name="email" placeholder="voce@email.com" autocomplete="email">
        </div>
      </div>

      <label for="cl-empresa">Nome da clínica</label>
      <input type="text" id="cl-empresa" name="empresa" placeholder="Nome da clínica ou do consultório" autocomplete="organization">

      <label for="cl-mensagem">Conte um pouco sobre a clínica</label>
      <textarea id="cl-mensagem" name="mensagem" rows="4" placeholder="Ex.: especialidade, quantos profissionais, o que mais preocupa no financeiro hoje..."></textarea>

      <div class="campo-armadilha" aria-hidden="true">
        <label for="cl-website">Não preencha este campo</label>
        <input type="text" id="cl-website" name="website" tabindex="-1" autocomplete="off">
      </div>

      <label class="checkbox-label" id="cl-enviar-wrap" hidden>
        <input type="checkbox" id="cl-enviar" checked>
        Enviar junto o resultado do meu raio-X (apenas os números que informei, sem nenhum dado de paciente).
      </label>

      <label class="checkbox-label">
        <input type="checkbox" name="consentimento" required>
        Concordo em ser contatado(a) pela CM Soluções Financeiras e autorizo o uso dos meus dados para essa finalidade. Veja a <a href="/privacidade/">Política de Privacidade</a>.
      </label>

      <button type="submit" class="btn btn-primary btn-block">Enviar</button>
      <p class="form-feedback" role="status" data-contato-feedback></p>
    </form>
  </div>
</section>
<?php
cmFechar(['js' => ['/assets/js/clinicas-calculo.js?v=1', '/assets/js/clinicas.js?v=1', '/assets/js/contato.js?v=1']]);
