import type { Metadata } from 'next';

import { getSupermarkets } from '@/lib/offers-server';

import { MarketView, marketMetadata } from './view';

export const revalidate = 21600;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await getSupermarkets()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return marketMetadata((await params).slug, 1);
}

export default async function SupermarketPage({ params }: Props) {
  return <MarketView slug={(await params).slug} page={1} />;
}
