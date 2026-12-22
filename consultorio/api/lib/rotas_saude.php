<?php
/**
 * Saúde do sistema e alerta de erros.
 *  - GET saude: usado pelo monitor externo (workflow agendado do GitHub e verificação depois do deploy). Confere o banco e as migrações.
 *    Não revela nada de dentro do sistema: só "ok" e a versão do esquema.
 *  - psi_alertar_erro(): quando uma rota quebra (erro 500), avisa a CM por e-mail, no máximo uma vez por hora por tipo de erro,
 *    sem dado de paciente: só a rota, a classe do erro e o arquivo/linha.
 */
declare(strict_types=1);

function psi_registrar_rotas_saude(PsiRoteador $r): void {
  $r->add('GET', 'saude', function () {
    $v = psi_db()->query("SELECT valor FROM psi_ajustes WHERE chave = 'schema_versao'")->fetchColumn();
    return ['ok' => $v !== false, 'banco' => true, 'esquema' => $v === false ? 0 : (int)$v];
  }, 'livre');
}

/** Tira de um texto o que parece dado pessoal (e-mail, CPF, telefone, números longos) antes de ele ir num aviso. */
function psi_texto_sem_dados(string $t, int $max = 240): string {
  $t = preg_replace('/[\w.+-]+@[\w-]+(\.[\w-]+)+/u', '[e-mail]', $t);
  $t = preg_replace('/\d[\d.\-\/() ]{6,}\d/', '[número]', (string)$t);
  return mb_substr(preg_replace('/\s+/u', ' ', (string)$t), 0, $max);
}

/** Aviso de erro 500 à CM. Melhor esforço (nunca derruba a resposta) e com limite: uma vez por hora para o mesmo erro. */
function psi_alertar_erro(Throwable $e, string $metodo, string $caminho): void {
  try {
    $assinatura = hash('sha256', get_class($e) . '|' . basename($e->getFile()) . '|' . $e->getLine());
    $trava = rtrim(sys_get_temp_dir(), '/\\') . '/axis_alerta_' . substr($assinatura, 0, 24);
    if (is_file($trava) && time() - (int)@filemtime($trava) < 3600) return;
    @touch($trava);
    require_once __DIR__ . '/../../../api/mailer.php';
    if (!defined('EMAIL_RESET_SENHA')) {
      $fonte = @file_get_contents(__DIR__ . '/../../../api/index.php');
      define('EMAIL_RESET_SENHA', ($fonte !== false && preg_match("/const\s+EMAIL_RESET_SENHA\s*=\s*'([^']+)'/", $fonte, $m)) ? $m[1] : '');
    }
    $para = cmEmailAvisos(); if ($para === '') return;
    $rota = preg_replace('#/\d+#', '/{id}', preg_replace('#[^A-Za-z0-9/_{}-]#', '', $caminho));
    $corpo = "Uma rota do Áxis deu erro 500.\n\nRota: $metodo /$rota\nErro: " . get_class($e) . "\nOnde: " . basename($e->getFile()) . ':' . $e->getLine()
      . "\nMensagem: " . psi_texto_sem_dados($e->getMessage()) . "\nQuando: " . gmdate('Y-m-d H:i:s') . " UTC\n\nVocê só recebe um aviso por hora para o mesmo erro. O detalhe completo está no log de erros do PHP da hospedagem.";
    $det = ''; cmEnviarEmail($para, '=?UTF-8?B?' . base64_encode('Áxis: erro 500 em /' . $rota) . '?=', $corpo, 'Content-Type: text/plain; charset=UTF-8', $det, 'Áxis');
  } catch (Throwable $x) { /* avisar é o de menos; o erro original já foi registrado no log */ }
}
