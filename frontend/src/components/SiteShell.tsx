import Link from 'next/link';
import type { ReactNode } from 'react';

import { SiteFooter } from '@/components/SiteFooter';

/** Cabeçalho e rodapé das páginas de conteúdo (renderizadas no servidor). */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-[#f6f7f3] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 md:px-6">
          <Link href="/" className="shrink-0" aria-label="ClubMy - início">
            <img src="/clubmy-wordmark.png" alt="ClubMy" className="h-7 w-auto md:h-9" />
          </Link>
          <nav className="flex gap-4 text-sm font-semibold text-slate-700">
            <Link href="/" className="hover:text-brand">Buscar ofertas</Link>
            <Link href="/ofertas" className="hidden hover:text-brand sm:inline">Por cidade</Link>
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        {children}
        <SiteFooter />
      </div>
    </main>
  );
}

export function Prose({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="mx-auto mt-8 max-w-3xl rounded-3xl bg-white p-6 shadow-sm md:p-10 [&_a]:font-semibold [&_a]:text-brand [&_a]:underline [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900 [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 text-[15px] leading-7 text-slate-700">
      <h1 className="text-2xl font-extrabold text-slate-900 md:text-3xl">{title}</h1>
      {children}
    </article>
  );
}
