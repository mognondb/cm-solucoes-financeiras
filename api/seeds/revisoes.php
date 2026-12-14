<?php
/**
 * Revisões de posts que já estão no ar. Cada item aplica, UMA vez, o conteúdo de uma semente (api/seeds/<seed>.php) por cima do post
 * de mesmo endereço, desde que o post não tenha sido editado no painel desde que foi criado (atualizado_em = criado_em).
 * Se alguém já editou, a revisão é ignorada e registrada como tal, e nada é sobrescrito. Para uma nova revisão do mesmo post, use outro marcador (r3...).
 * Itens com 'categoria_para' (e 'slug', 'categoria_de') só trocam a categoria do post, sem mexer no texto nem nas datas (aplicarRevisaoDeCategoria).
 * Quem executa isso é aplicarRevisoesDePosts() em api/index.php. Depois de aplicada, uma revisão pode continuar aqui: o marcador impede que rode de novo.
 */
return [
  ['marcador' => 'revisao:post-como-sair-do-vermelho-r2', 'seed' => 'post-como-sair-do-vermelho'],
  ['marcador' => 'revisao:post-contas-a-pagar-e-a-receber-publicar', 'seed' => 'post-contas-a-pagar-e-a-receber'], // rascunho aprovado: publica
  // categoria "MEI": os posts sobre MEI saem de "Gestão"/"Empreender". Só a categoria muda (o post "MEI em 2027" foi criado no painel e não tem semente).
  ['marcador' => 'revisao:categoria-mei-em-2027', 'slug' => 'mei-em-2027-o-que-muda-e-como-se-preparar', 'categoria_de' => ['Gestão', ''], 'categoria_para' => 'MEI'],
  ['marcador' => 'revisao:categoria-mei-passei', 'slug' => 'passei-do-limite-do-mei-e-agora-o-que-fazer-e-o-que-muda-em-2027', 'categoria_de' => ['Empreender'], 'categoria_para' => 'MEI'], // vale mesmo se o post foi editado no painel
  // post "Passei do limite do MEI": categoria MEI e link para o post "MEI em 2027" (conteúdo da semente, aplicado uma vez se ninguém editou o post)
  ['marcador' => 'revisao:post-passei-do-limite-do-mei-r2', 'seed' => 'post-passei-do-limite-do-mei'],
];
