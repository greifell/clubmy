import Link from 'next/link';

import { pageHref } from '@/lib/pagination';

/** Números a mostrar: a primeira, a última e as vizinhas da atual; null vira "…". */
function visiblePages(current: number, total: number): (number | null)[] {
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = Array.from(pages).filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const result: (number | null)[] = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) result.push(null);
    result.push(page);
  });
  return result;
}

const itemClass = 'inline-flex min-w-9 items-center justify-center rounded-full border px-3 py-2 text-sm font-semibold';

export function Pagination({ basePath, page, totalPages }: { basePath: string; page: number; totalPages: number }) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label="Páginas de ofertas" className="mt-8 flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? (
        <Link href={pageHref(basePath, page - 1)} rel="prev" className={`${itemClass} border-slate-200 bg-white text-slate-700 hover:border-brand-sage`}>
          ‹ Anterior
        </Link>
      ) : null}

      {visiblePages(page, totalPages).map((p, index) =>
        p === null ? (
          <span key={`gap-${index}`} className="px-1 text-slate-400">…</span>
        ) : p === page ? (
          <span key={p} aria-current="page" className={`${itemClass} border-brand bg-brand text-white`}>
            {p}
          </span>
        ) : (
          <Link key={p} href={pageHref(basePath, p)} className={`${itemClass} border-slate-200 bg-white text-slate-700 hover:border-brand-sage`}>
            {p}
          </Link>
        )
      )}

      {page < totalPages ? (
        <Link href={pageHref(basePath, page + 1)} rel="next" className={`${itemClass} border-slate-200 bg-white text-slate-700 hover:border-brand-sage`}>
          Próxima ›
        </Link>
      ) : null}
    </nav>
  );
}
