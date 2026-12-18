import type { Metadata } from 'next';
import Link from 'next/link';

import { SiteShell } from '@/components/SiteShell';
import { categoryIcon } from '@/components/OfferCard';
import { getActiveOffers, getCategories, getCities, getSupermarkets } from '@/lib/offers-server';

export const revalidate = 21600;

export const metadata: Metadata = {
  title: 'Ofertas de supermercado por cidade, mercado e categoria em SC | ClubMy',
  description: 'Veja as ofertas dos encartes dos supermercados de Santa Catarina organizadas por cidade, supermercado e categoria.',
  alternates: { canonical: '/ofertas' }
};

export default async function OffersIndexPage() {
  const total = (await getActiveOffers()).length;
  const groups = [
    { title: 'Por cidade', items: (await getCities()).map((c) => ({ href: `/ofertas/${c.slug}`, label: c.name })) },
    { title: 'Por supermercado', items: (await getSupermarkets()).map((s) => ({ href: `/supermercados/${s.slug}`, label: s.name })) },
    {
      title: 'Por categoria',
      items: (await getCategories()).map((c) => ({ href: `/categorias/${c.slug}`, label: `${categoryIcon(c.name)} ${c.name}` }))
    }
  ];

  return (
    <SiteShell>
      <section className="mt-6 rounded-3xl bg-brand-deep px-5 py-6 text-white md:px-10 md:py-10">
        <h1 className="text-2xl font-extrabold md:text-4xl">Ofertas de supermercado em Santa Catarina</h1>
        <p className="mt-3 max-w-2xl text-sm text-white/80 md:text-base">
          O ClubMy lê os encartes dos supermercados da região várias vezes por dia e organiza as promoções para você
          comparar preços antes de sair de casa. Hoje são <strong className="text-white">{total} ofertas válidas</strong>.
          Escolha abaixo como quer navegar.
        </p>
      </section>

      {groups.map((group) => (
        <section key={group.title} className="mt-8">
          <h2 className="text-lg font-bold text-slate-900">{group.title}</h2>
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {group.items.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="block rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:border-brand-sage hover:shadow-sm">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </SiteShell>
  );
}
