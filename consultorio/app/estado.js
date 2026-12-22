/* Estado compartilhado do aplicativo (conta logada, listas de apoio em cache) e carregamento dos dados-base. */
import { api } from './api.js';

export const App = { eu: null, estado: null, cache: {}, hoje: '' };

/** Dados de apoio que quase toda tela usa. Recarrega só o que for pedido (ou tudo, na primeira vez). */
export async function carregarBase(quais) {
  const mapa = { categorias: 'categorias', servicos: 'servicos', profissionais: 'profissionais', contas: 'contas-fin', fornecedores: 'fornecedores' };
  /* cada lista só é pedida se o perfil da pessoa pode lê-la (o servidor também confere); as outras ficam vazias */
  const permitido = { categorias: true, servicos: true, profissionais: true, contas: pode('receber', 'financeiro'), fornecedores: pode('financeiro') };
  const lista = quais || Object.keys(mapa);
  await Promise.all(lista.map(async (k) => { App.cache[k] = permitido[k] ? (await api.get(mapa[k])).itens : []; }));
}
export const categoriasDe = (tipo, soAtivas = true) => (App.cache.categorias || []).filter((c) => c.tipo === tipo && (!soAtivas || c.ativo));
export const servicoPorId = (id) => (App.cache.servicos || []).find((s) => s.id === Number(id));
export const profissionalPorId = (id) => (App.eu?.profissionais || []).find((p) => p.id === Number(id));
export const somenteLeitura = () => !!App.eu?.plano?.somenteLeitura;
/** A pessoa logada tem alguma destas capacidades do perfil? (ver consultorio/api/lib/papeis.php) */
export const pode = (...caps) => { const minhas = App.eu?.permissoes || []; return caps.some((c) => minhas.includes(c)); };
/** Somente leitura por causa do plano OU porque o perfil só consulta (ex.: o financeiro só olha a agenda). */
export const somenteLeituraDe = (cap) => somenteLeitura() || !pode(cap);
export const defineEu = (eu) => { App.eu = eu; App.hoje = eu?.hoje || ''; };

/** Selo "resposta nova" dos chamados no menu (e o pontinho do botão "Mais" no celular). */
export function atualizarSelosChamados() {
  const n = (App.eu && App.eu.chamadosNovos) || 0;
  document.querySelectorAll('[data-selo-chamados]').forEach((b) => { b.hidden = n === 0; b.textContent = n > 9 ? '9+' : String(n); b.setAttribute('aria-label', `${n} com resposta nova`); });
  document.querySelectorAll('[data-mais-ponto]').forEach((p) => { p.hidden = n === 0; });
}
export function definirChamadosNovos(n) { if (App.eu) App.eu.chamadosNovos = Number(n) || 0; atualizarSelosChamados(); }
