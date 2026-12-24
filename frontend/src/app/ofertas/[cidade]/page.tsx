import type { Metadata } from 'next';

import { getCities } from '@/lib/offers-server';

import { CityView, cityMetadata } from './view';

export const revalidate = 21600;

type Props = { params: Promise<{ cidade: string }> };

export async function generateStaticParams() {
  return (await getCities()).map(({ slug }) => ({ cidade: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return cityMetadata((await params).cidade, 1);
}

export default async function CityPage({ params }: Props) {
  return <CityView slug={(await params).cidade} page={1} />;
}
