'use client';

import { useState } from 'react';

import { OfferCard } from '@/components/OfferCard';
import { api, fetchOffers, type Offer } from '@/lib/api';

type CompareResponse = {
  product: string;
  bestOffer: Offer | null;
  offers: Offer[];
};

export default function ComparePage() {
  const [product, setProduct] = useState('');
  const [data, setData] = useState<CompareResponse | null>(null);

  async function handleCompare() {
    if (!product.trim()) return;

    try {
      const response = await api.get('/compare', { params: { product } });
      setData(response.data);
      return;
    } catch {
      const response = await fetchOffers({ search: product });
      const offers = response.offers.sort(
        (a, b) => Number(a.price) - Number(b.price)
      );

      setData({
        product,
        bestOffer: offers[0] ?? null,
        offers
      });
    }
  }

  return (
    <main className="min-h-screen bg-[#f6f7f3] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-4 px-4 md:px-6">
          <a href="/" aria-label="ClubMy - início">
            <img src="/clubmy-wordmark.png" alt="ClubMy" className="h-7 w-auto md:h-9" />
          </a>
          <a href="/" className="ml-auto text-sm font-semibold text-brand hover:underline">
            Ver todas as ofertas
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-6 md:px-6">
        <h1 className="text-2xl font-extrabold text-slate-900">Comparador de preços</h1>
        <p className="mt-1 text-sm text-slate-500">Digite um produto para ver o preço em cada supermercado.</p>

        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            handleCompare();
          }}
        >
          <input
            value={product}
            onChange={(e) => setProduct(e.target.value)}
            className="h-11 w-full rounded-full border border-slate-200 bg-white px-4 text-sm hover:border-brand-sage focus:border-brand"
            placeholder="Ex.: arroz, café, cerveja"
          />
          <button type="submit" className="h-11 shrink-0 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark">
            Comparar
          </button>
        </form>

        {data?.bestOffer ? (
          <p className="mt-6 rounded-2xl border border-brand-orange/40 bg-orange-50/70 p-4 text-sm text-slate-800">
            Menor preço: <strong>{data.bestOffer.supermarket.name}</strong> por{' '}
            <strong className="text-brand">
              {Number(data.bestOffer.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </strong>
          </p>
        ) : null}

        <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
          {data?.offers.map((offer) => (
            <OfferCard key={offer.id} offer={offer} highlight={offer.id === data.bestOffer?.id && data.offers.length > 1} />
          ))}
        </section>
      </div>
    </main>
  );
}
