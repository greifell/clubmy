import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { categoryIcon } from '@/components/OfferCard';
import { OfferListing } from '@/components/OfferListing';
import { SiteShell } from '@/components/SiteShell';
import { getCategories, getCities, getOffersByCategory } from '@/lib/offers-server';

export const revalidate = 21600;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await getCategories()).map(({ slug }) => ({ slug }));
}

async function findCategory(slug: string) {
  return (await getCategories()).find((category) => category.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = await findCategory((await params).slug);
  if (!category) return {};
  return {
    title: `${category.name} em oferta nos supermercados de SC | ClubMy`,
    description: `Compare preços de ${category.name.toLowerCase()} nos encartes dos supermercados de Santa Catarina.`,
    alternates: { canonical: `/categorias/${category.slug}` }
  };
}

export default async function CategoryPage({ params }: Props) {
  const category = await findCategory((await params).slug);
  if (!category) notFound();

  const offers = (await getOffersByCategory(category.name));
  const markets = new Set(offers.map((offer) => offer.supermarket.name)).size;

  return (
    <SiteShell>
      <OfferListing
        eyebrow={`${categoryIcon(category.name)} Categoria`}
        title={`${category.name} em oferta`}
        intro={
          <p>
            {offers.length} {offers.length === 1 ? 'oferta' : 'ofertas'} de {category.name.toLowerCase()} em {markets}{' '}
            {markets === 1 ? 'supermercado' : 'supermercados'} de Santa Catarina, do menor para o maior preço.
          </p>
        }
        offers={offers}
        related={[
          {
            title: 'Outras categorias',
            links: (await getCategories()).filter((c) => c.slug !== category.slug).map((c) => ({ href: `/categorias/${c.slug}`, label: c.name }))
          },
          { title: 'Cidades', links: (await getCities()).map((c) => ({ href: `/ofertas/${c.slug}`, label: c.name })) }
        ]}
      />
    </SiteShell>
  );
}
