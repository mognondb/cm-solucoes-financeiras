<?php
/**
 * Revisões de posts que já estão no ar. Cada item aplica, UMA vez, o conteúdo de uma semente (api/seeds/<seed>.php) por cima do post
 * de mesmo endereço, desde que o post não tenha sido editado no painel desde que foi criado (atualizado_em = criado_em).
 * Se alguém já editou, a revisão é ignorada e registrada como tal, e nada é sobrescrito. Para uma nova revisão do mesmo post, use outro marcador (r3...).
 * Quem executa isso é aplicarRevisoesDePosts() em api/index.php. Depois de aplicada, uma revisão pode continuar aqui: o marcador impede que rode de novo.
 */
return [
  ['marcador' => 'revisao:post-como-sair-do-vermelho-r2', 'seed' => 'post-como-sair-do-vermelho'],
  ['marcador' => 'revisao:post-contas-a-pagar-e-a-receber-publicar', 'seed' => 'post-contas-a-pagar-e-a-receber'], // rascunho aprovado: publica
];
