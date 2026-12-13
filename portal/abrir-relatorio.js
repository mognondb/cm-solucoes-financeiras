/* Ajudante compartilhado (painel administrativo e portal): descobre para onde ir quando alguém quer "abrir o cliente".
   Não existe mais a página de pasta do cliente: o relatório personalizado já reúne tudo, então vai-se direto a ele.
     um relatório ativo   → abre o relatório (relatorio.html?id=…, que leva ao relatório personalizado)
     mais de um           → lista de escolha em index.html?cliente=<id> (só nesse caso)
     nenhum               → não há para onde ir (quem chama mostra o aviso)
   `base` é o caminho até a pasta portal/ a partir da página que chama ("" dentro do portal, "../portal/" a partir do painel). */
(function () {
  'use strict';

  async function listar(clienteId, authHeader) {
    const res = await fetch(`/api/relatorios?clienteId=${encodeURIComponent(clienteId)}`, { headers: { Authorization: authHeader } });
    const corpo = await res.json().catch(() => []);
    if (!res.ok) throw new Error(corpo.message || `Erro (HTTP ${res.status})`);
    return corpo;
  }

  async function destino(clienteId, authHeader, base) {
    const ativos = (await listar(clienteId, authHeader)).filter((r) => r.ativo !== false);
    const prefixo = base || '';
    if (ativos.length === 1) return { tipo: 'um', href: `${prefixo}relatorio.html?id=${encodeURIComponent(ativos[0].id)}`, relatorios: ativos };
    if (ativos.length > 1) return { tipo: 'varios', href: `${prefixo}index.html?cliente=${encodeURIComponent(clienteId)}`, relatorios: ativos };
    return { tipo: 'nenhum', href: null, relatorios: [] };
  }

  window.CMRelatorios = { listar, destino };
})();
