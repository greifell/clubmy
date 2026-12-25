import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';

import { parsePageParam } from '@/lib/pagination';

import { CategoryView, categoryMetadata } from '../../view';

export const revalidate = 21600;

type Props = { params: Promise<{ slug: string; pagina: string }> };

/** Páginas 2 em diante são geradas na primeira visita e guardadas em cache, como as demais. */
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, pagina } = await params;
  const page = parsePageParam(pagina);
  return page && page > 1 ? categoryMetadata(slug, page) : {};
}

export default async function CategoryPaginatedPage({ params }: Props) {
  const { slug, pagina } = await params;
  const page = parsePageParam(pagina);
  if (page === 1) permanentRedirect(`/categorias/${slug}`);
  if (!page) notFound();
  return <CategoryView slug={slug} page={page} />;
}
