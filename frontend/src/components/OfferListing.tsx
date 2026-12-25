import Link from 'next/link';
import type { ReactNode } from 'react';

import { AdSlot } from '@/components/AdSlot';
import { OfferCard } from '@/components/OfferCard';
import { Pagination } from '@/components/Pagination';
import type { Offer } from '@/lib/api';
import { OFFERS_PER_PAGE, pageCount, pageSlice } from '@/lib/pagination';
import { ADSENSE_SLOTS } from '@/lib/site';
import { bestPerLiter, formatPerLiter, pricePerLiter } from '@/lib/unit-price';

const AD_EVERY = 10;

/**
 * Lista de ofertas renderizada no servidor, usada nas páginas de cidade, supermercado e categoria.
 * Recebe todas as ofertas (para os destaques do topo) e mostra só as da página pedida.
 */
export function OfferListing({
  eyebrow,
  title,
  intro,
  offers,
  related,
  basePath,
  page = 1
}: {
  eyebrow: string;
  title: string;
  intro: ReactNode;
  offers: Offer[];
  related?: { title: string; links: { href: string; label: string }[] }[];
  /** Endereço da primeira página, sem barra no fim (ex.: /ofertas/criciuma). */
  basePath: string;
  page?: number;
}) {
  const totalPages = pageCount(offers.length);
  const pageOffers = pageSlice(offers, page);
  const firstIndex = (page - 1) * OFFERS_PER_PAGE;
  const cheapest = offers[0];
  const perLiterBest = bestPerLiter(offers);
  const perLiterValue = perLiterBest ? pricePerLiter(perLiterBest) : null;

  return (
    <>
      <nav aria-label="Trilha" className="mt-6 text-xs text-slate-500">
        <Link href="/" className="hover:underline">Início</Link> › <Link href="/ofertas" className="hover:underline">Ofertas</Link> ›{' '}
        {page > 1 ? (
          <>
            <Link href={basePath} className="hover:underline">{title}</Link> › <span>Página {page}</span>
          </>
        ) : (
          <span>{title}</span>
        )}
      </nav>

      <section className="mt-3 rounded-3xl bg-brand-deep px-5 py-6 text-white md:px-10 md:py-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage md:text-xs">{eyebrow}</p>
        <h1 className="mt-1.5 text-2xl font-extrabold leading-tight md:text-4xl">{title}</h1>
        <div className="mt-3 max-w-2xl text-sm text-white/80 md:text-base">{intro}</div>
        {cheapest ? (
          <p className="mt-3 text-sm text-white/80">
            Menor preço agora: <strong className="text-white">{cheapest.product.name}</strong> por{' '}
            <strong className="text-white">
              {Number(cheapest.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </strong>{' '}
            no {cheapest.supermarket.name}.
          </p>
        ) : null}
        {perLiterBest && perLiterValue !== null ? (
          <p className="mt-1 text-sm text-white/80">
            Menor preço por litro: <strong className="text-white">{perLiterBest.product.name}</strong> por{' '}
            <strong className="text-white">
              {Number(perLiterBest.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </strong>{' '}
            ({formatPerLiter(perLiterValue)}) no {perLiterBest.supermarket.name}.
          </p>
        ) : null}
      </section>

      {totalPages > 1 ? (
        <p className="mt-6 text-sm text-slate-500">
          Mostrando {firstIndex + 1}–{firstIndex + pageOffers.length} de {offers.length} ofertas · página {page} de {totalPages}
        </p>
      ) : null}

      {offers.length > 0 ? (
        <section className={`${totalPages > 1 ? 'mt-3' : 'mt-6'} grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5`}>
          {pageOffers.map((offer, index) => (
            <OfferSlot
              key={`${offer.id}-${firstIndex + index}`}
              offer={offer}
              index={index}
              highlight={firstIndex + index === 0 && offers.length > 1}
              bestPerLiter={offer === perLiterBest}
            />
          ))}
        </section>
      ) : (
        <div className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <h2 className="text-lg font-bold text-slate-900">Nenhuma oferta válida no momento</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            Os encartes são atualizados várias vezes por dia. Volte em breve ou <Link href="/" className="font-semibold text-brand underline">busque outro produto</Link>.
          </p>
        </div>
      )}

      <Pagination basePath={basePath} page={page} totalPages={totalPages} />

      <AdSlot slot={ADSENSE_SLOTS.footer} />

      {related?.map((group) => (
        <section key={group.title} className="mt-8">
          <h2 className="text-lg font-bold text-slate-900">{group.title}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {group.links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="inline-block rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:border-brand-sage">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function OfferSlot({
  offer,
  index,
  highlight,
  bestPerLiter
}: {
  offer: Offer;
  index: number;
  highlight: boolean;
  bestPerLiter: boolean;
}) {
  const showAd = index > 0 && index % AD_EVERY === 0 && Boolean(ADSENSE_SLOTS.inFeed);
  return (
    <>
      {showAd ? (
        <div className="col-span-full">
          <AdSlot slot={ADSENSE_SLOTS.inFeed} className="my-2" />
        </div>
      ) : null}
      <OfferCard offer={offer} highlight={highlight} bestPerLiter={bestPerLiter} />
    </>
  );
}
