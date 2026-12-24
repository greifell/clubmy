/**
 * Páginas de cidade, supermercado e categoria mostram as ofertas em páginas de tamanho fixo.
 * A Vercel recusa páginas ISR com mais de 20 MB, e uma cidade com milhares de ofertas numa página só
 * passou desse limite (Criciúma, 24/12/2026). Com páginas menores, nenhuma oferta some: as seguintes
 * ficam em /…/pagina/2, /…/pagina/3 etc.
 */
export const OFFERS_PER_PAGE = 120;

export function pageCount(total: number) {
  return Math.max(1, Math.ceil(total / OFFERS_PER_PAGE));
}

export function pageSlice<T>(items: T[], page: number) {
  const start = (page - 1) * OFFERS_PER_PAGE;
  return items.slice(start, start + OFFERS_PER_PAGE);
}

/** Aceita só números inteiros positivos sem zeros à esquerda ("2", "15"). */
export function parsePageParam(value: string): number | null {
  return /^[1-9]\d{0,4}$/.test(value) ? Number(value) : null;
}

export function pageHref(basePath: string, page: number) {
  return page <= 1 ? basePath : `${basePath}/pagina/${page}`;
}

/** Sufixo para título e canonical das páginas 2 em diante. */
export function pageTitleSuffix(page: number) {
  return page > 1 ? ` (página ${page})` : '';
}
