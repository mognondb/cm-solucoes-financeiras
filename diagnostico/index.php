<?php
/** CM Diagnóstico: percurso adaptativo de análise financeira (a lógica roda no navegador; ver assets/js/diagnostico*.js). */
declare(strict_types=1);
require __DIR__ . '/../conteudos/_layout.php';

cmAbrir([
  'titulo' => 'CM Diagnóstico financeiro gratuito',
  'descricao' => 'Diagnóstico financeiro gratuito para pequenos negócios: análise de saúde financeira, maturidade de gestão e eficiência operacional, adaptada ao seu segmento, em cerca de 6 minutos.',
  'caminho' => '/diagnostico/',
  'css' => ['/assets/css/diagnostico.css?v=7'],
  'corpo' => 'pg-dg dg-root',
  'ativo' => 'diagnostico', // marca o item "Diagnóstico grátis" do menu
  'jsonld' => [['@context' => 'https://schema.org', '@type' => 'WebApplication', 'name' => 'CM Diagnóstico', 'url' => cmOrigem() . '/diagnostico/',
    'description' => 'Diagnóstico financeiro gratuito para pequenos negócios: saúde financeira, maturidade de gestão e eficiência operacional, com relatório na hora.',
    'applicationCategory' => 'BusinessApplication', 'operatingSystem' => 'Qualquer navegador', 'inLanguage' => 'pt-BR', 'isAccessibleForFree' => true,
    'offers' => ['@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'BRL'],
    'provider' => ['@type' => 'Organization', 'name' => CM_SITE_NOME, 'url' => cmOrigem() . '/']]],
]);
?>
<div id="dg-app" aria-live="polite">
  <noscript><p>O CM Diagnóstico precisa do JavaScript ativado para funcionar. Se preferir, fale com a CM pelo <a href="https://wa.me/<?= CM_WHATS ?>">WhatsApp</a>.</p></noscript>
</div>
<?php
cmFechar([
  'js' => [
    '/assets/js/diagnostico-dados.js?v=4',
    '/assets/js/diagnostico-recs.js?v=2',
    '/assets/js/diagnostico-motor.js?v=4',
    '/assets/js/diagnostico-relatorio.js?v=5',
    '/assets/js/diagnostico-importar.js?v=2',
    '/assets/js/diagnostico-pdf.js?v=2',
    '/assets/js/diagnostico.js?v=12',
  ],
]);
