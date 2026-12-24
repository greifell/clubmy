import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';

import { parsePageParam } from '@/lib/pagination';

import { CityView, cityMetadata } from '../../view';

export const revalidate = 21600;

type Props = { params: Promise<{ cidade: string; pagina: string }> };

/** Páginas 2 em diante são geradas na primeira visita e guardadas em cache, como as demais. */
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { cidade, pagina } = await params;
  const page = parsePageParam(pagina);
  return page && page > 1 ? cityMetadata(cidade, page) : {};
}

export default async function CityPaginatedPage({ params }: Props) {
  const { cidade, pagina } = await params;
  const page = parsePageParam(pagina);
  if (page === 1) permanentRedirect(`/ofertas/${cidade}`);
  if (!page) notFound();
  return <CityView slug={cidade} page={page} />;
}
