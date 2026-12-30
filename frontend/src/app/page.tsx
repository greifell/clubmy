'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';

import { AdSlot } from '@/components/AdSlot';
import { OfferCard, categoryIcon, daysUntil } from '@/components/OfferCard';
import { SiteFooter } from '@/components/SiteFooter';
import {
  api,
  fetchCategories,
  fetchOffers,
  fetchRegions,
  fetchSupermarkets,
  type Offer
} from '@/lib/api';
import { ADSENSE_SLOTS } from '@/lib/site';
import { bestPerLiter, formatPerLiter, isDrink, pricePerLiter } from '@/lib/unit-price';

type Region = {
  city: string;
  state: string;
};

type Flyer = {
  id: string;
  supermarketName: string;
  city: string;
  state: string;
  title: string;
  url: string;
  validUntil: string | null;
};

type SupermarketOption = {
  id: number;
  name: string;
  city: string;
  state: string;
};

const GENERIC_COMPARE_WORDS = new Set([
  'cerveja',
  'lager',
  'puro',
  'malte',
  'produto',
  'bebida',
  'bebidas',
  'refrigerante',
  'lata',
  'garrafa',
  'long',
  'neck',
  'descartavel'
]);

function normalizeProductText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\w\s,.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractWords(value: string) {
  return normalizeProductText(value)
    .split(' ')
    .filter((word) => word.length > 2);
}

function getCompareSearchTerm(productName: string) {
  return (
    extractWords(productName).find((word) => !GENERIC_COMPARE_WORDS.has(word)) ??
    productName
  );
}

function uniqueComparableOffers(offers: Offer[]) {
  const unique = new Map<string, Offer>();

  for (const offer of offers) {
    const key = [
      normalizeProductText(offer.supermarket.name),
      normalizeProductText(offer.supermarket.city)
    ].join('|');

    const existing = unique.get(key);
    unique.set(key, existing ? pickDisplayOffer(existing, offer) : offer);
  }

  return Array.from(unique.values());
}

function supermarketMenuKey(name: string) {
  return normalizeProductText(name);
}

function uniqueSupermarketOptions(markets: SupermarketOption[]) {
  const unique = new Map<string, SupermarketOption>();

  for (const market of markets) {
    const key = supermarketMenuKey(market.name);
    if (!unique.has(key)) unique.set(key, market);
  }

  return Array.from(unique.values()).sort((a, b) =>
    a.name.localeCompare(b.name, 'pt-BR')
  );
}

function offerDisplayKey(offer: Offer) {
  return normalizeProductText(offer.product.name);
}

function pickDisplayOffer(current: Offer, candidate: Offer) {
  const currentPrice = Number(current.price);
  const candidatePrice = Number(candidate.price);

  if (candidatePrice !== currentPrice) {
    return candidatePrice < currentPrice ? candidate : current;
  }

  const market = candidate.supermarket.name.localeCompare(current.supermarket.name, 'pt-BR');
  if (market !== 0) return market < 0 ? candidate : current;

  return candidate.supermarket.city.localeCompare(current.supermarket.city, 'pt-BR') < 0
    ? candidate
    : current;
}

function summarizeDisplayOffers(offers: Offer[]) {
  const summarized = new Map<string, Offer>();

  for (const offer of offers) {
    const key = offerDisplayKey(offer);
    const existing = summarized.get(key);
    summarized.set(key, existing ? pickDisplayOffer(existing, offer) : offer);
  }

  return Array.from(summarized.values()).sort((a, b) => {
    const price = Number(a.price) - Number(b.price);
    if (price !== 0) return price;
    return a.product.name.localeCompare(b.product.name, 'pt-BR');
  });
}

export default function HomePage() {
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('');
  const [supermarket, setSupermarket] = useState('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [sort, setSort] = useState<'price' | 'liter' | 'ending' | 'name'>('price');

  const [offers, setOffers] = useState<Offer[]>([]);
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [supermarkets, setSupermarkets] = useState<SupermarketOption[]>([]);

  const [loading, setLoading] = useState(false);
  const [, setOfferSource] = useState<'api' | 'static' | 'mixed'>('api');
  const [staticGeneratedAt, setStaticGeneratedAt] = useState<string | null>(
    null
  );
  const [compareOffer, setCompareOffer] = useState<Offer | null>(null);
  const [compareResults, setCompareResults] = useState<Offer[]>([]);
  const [compareLoading, setCompareLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    fetchRegions().then(setRegions);
    fetchCategories().then(setCategories);
  }, []);

  useEffect(() => {
    fetchSupermarkets(city || undefined).then(setSupermarkets);
  }, [city]);

  useEffect(() => {
    api
      .get('/flyers', {
        params: {
          city: city || undefined
        }
      })
      .then((response) => {
        setFlyers(
          ((response.data ?? []) as Flyer[]).filter(
            (flyer) => !flyer.supermarketName.toLowerCase().includes('moniari')
          )
        );
      })
      .catch(() => setFlyers([]));
  }, [city]);

  useEffect(() => {
    setLoading(true);

    fetchOffers({
      city: city || undefined,
      supermarket: supermarket || undefined,
      category: category || undefined,
      search: search || undefined
    })
      .then((response) => {
        setOffers(response.offers);
        setOfferSource(response.source);
        setStaticGeneratedAt(response.generatedAt);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [city, supermarket, category, search]);

  const supermarketOptions = useMemo(
    () => uniqueSupermarketOptions(supermarkets),
    [supermarkets]
  );
  const displayOffers = useMemo(() => {
    const summarized = summarizeDisplayOffers(offers);
    if (sort === 'name') {
      return [...summarized].sort((a, b) => a.product.name.localeCompare(b.product.name, 'pt-BR'));
    }
    if (sort === 'liter') {
      // Bebidas com volume conhecido primeiro, do menor para o maior preço por litro.
      return [...summarized].sort(
        (a, b) =>
          (pricePerLiter(a) ?? Infinity) - (pricePerLiter(b) ?? Infinity) || Number(a.price) - Number(b.price)
      );
    }
    if (sort === 'ending') {
      return [...summarized].sort(
        (a, b) =>
          (daysUntil(a.expiresAt) ?? 999) - (daysUntil(b.expiresAt) ?? 999) || Number(a.price) - Number(b.price)
      );
    }
    return summarized;
  }, [offers, sort]);
  const cheapestId = useMemo(
    () =>
      displayOffers.reduce<Offer | null>(
        (best, item) => (!best || Number(item.price) < Number(best.price) ? item : best),
        null
      )?.id,
    [displayOffers]
  );
  const perLiterBest = useMemo(() => bestPerLiter(displayOffers), [displayOffers]);
  // Bebida mais barata da lista (pode não ser o item mais barato quando há outras categorias).
  const cheapestDrink = useMemo(
    () =>
      displayOffers
        .filter(isDrink)
        .reduce<Offer | null>((best, item) => (!best || Number(item.price) < Number(best.price) ? item : best), null),
    [displayOffers]
  );

  useEffect(() => {
    if (!perLiterBest && sort === 'liter') setSort('price');
  }, [perLiterBest, sort]);
  // Conta em todas as ofertas: displayOffers guarda só o mercado mais barato de cada produto,
  // e um mercado que perde em todos sumiria da contagem.
  const marketCount = useMemo(
    () => new Set(offers.map((offer) => supermarketMenuKey(offer.supermarket.name))).size,
    [offers]
  );
  const hasFilters = Boolean(city || category || supermarket || search);

  function clearFilters() {
    setCity('');
    setCategory('');
    setSupermarket('');
    setSearch('');
    setSearchInput('');
  }

  async function handleCompare(offer: Offer) {
    setCompareOffer(offer);
    setCompareLoading(true);

    try {
      const response = await fetchOffers({
        city: city || undefined,
        search: getCompareSearchTerm(offer.product.name)
      });

      const results = response.offers ?? [];
      const comparable = uniqueComparableOffers(
        results.filter((item: Offer) =>
          offerDisplayKey(item) === offerDisplayKey(offer)
        )
      );

      const filtered = (comparable.length > 0 ? comparable : [offer]).sort(
        (a: Offer, b: Offer) => Number(a.price) - Number(b.price)
      );

      setCompareResults(filtered);
    } catch (error) {
      console.error(error);
      setCompareResults([offer]);
    } finally {
      setCompareLoading(false);
    }
  }

  const updatedLabel = staticGeneratedAt
    ? new Date(staticGeneratedAt).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      })
    : null;

  const selectClass =
    'h-11 w-full appearance-none rounded-xl border border-slate-200 bg-white bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 20 20%27 fill=%27none%27 stroke=%27%2364748b%27 stroke-width=%271.8%27%3E%3Cpath d=%27m6 8 4 4 4-4%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27/%3E%3C/svg%3E")] bg-[length:18px] bg-[right_10px_center] bg-no-repeat pl-3 pr-9 text-sm font-medium text-slate-800 transition hover:border-brand-sage focus:border-brand';

  return (
    <main className="min-h-screen bg-[#f6f7f3] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 md:gap-6 md:px-6">
          <a href="/" className="shrink-0" aria-label="ClubMy - início">
            <img src="/clubmy-wordmark.png" alt="ClubMy" className="h-7 w-auto md:h-9" />
          </a>

          <label className="relative flex-1">
            <span className="sr-only">Buscar produto</span>
            <svg aria-hidden viewBox="0 0 20 20" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="9" cy="9" r="5.5" />
              <path d="m13.5 13.5 3 3" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              className="h-11 w-full rounded-full border border-slate-200 bg-slate-50 pl-9 pr-4 text-sm text-slate-900 placeholder:text-slate-400 hover:border-brand-sage focus:border-brand focus:bg-white"
              placeholder="Buscar produto…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </label>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <section className="relative mt-4 overflow-hidden rounded-3xl bg-brand-deep px-5 py-5 text-white md:mt-6 md:px-10 md:py-10">
          <div aria-hidden className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-orange/25 blur-3xl" />
          <div aria-hidden className="absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-brand-sage/25 blur-3xl" />

          <div className="relative">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage md:text-xs">
              Supermercados · Santa Catarina
            </p>
            <h1 className="mt-1.5 max-w-2xl text-xl font-extrabold leading-tight md:mt-2 md:text-4xl">
              Encontre o menor preço antes de ir ao mercado.
            </h1>
            <p className="mt-2 hidden max-w-xl text-sm text-white/75 sm:block md:text-base">
              Reunimos as ofertas dos encartes dos supermercados da região num só lugar.
            </p>

            <dl className="mt-4 flex flex-wrap gap-1.5 text-xs md:mt-5 md:gap-2 md:text-sm">
              <div className="rounded-full bg-white/10 px-2.5 py-1 md:px-3 md:py-1.5">
                <dt className="sr-only">Ofertas</dt>
                <dd><strong className="font-bold">{loading ? '…' : displayOffers.length}</strong> ofertas</dd>
              </div>
              <div className="rounded-full bg-white/10 px-2.5 py-1 md:px-3 md:py-1.5">
                <dt className="sr-only">Supermercados</dt>
                <dd><strong className="font-bold">{loading ? '…' : marketCount}</strong> {marketCount === 1 ? 'supermercado' : 'supermercados'}</dd>
              </div>
              {updatedLabel ? (
                <div className="rounded-full bg-white/10 px-2.5 py-1 md:px-3 md:py-1.5">
                  <dt className="sr-only">Atualização</dt>
                  <dd>Atualizado em {updatedLabel}</dd>
                </div>
              ) : null}
            </dl>
          </div>
        </section>

        <section aria-label="Filtros" className="mt-5">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
            {['', ...categories].map((item) => {
              const active = category === item;
              return (
                <button
                  key={item || 'todas'}
                  type="button"
                  onClick={() => setCategory(item)}
                  aria-pressed={active}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition ${
                    active
                      ? 'border-brand bg-brand text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-brand-sage'
                  }`}
                >
                  <span aria-hidden>{item ? categoryIcon(item) : '✨'}</span>
                  {item || 'Todas'}
                </button>
              );
            })}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 md:flex md:items-center">
            <label className="md:w-56">
              <span className="sr-only">Cidade</span>
              <select
                className={selectClass}
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setSupermarket('');
                }}
              >
                <option value="">Todas as cidades</option>
                {regions.map((region) => (
                  <option key={`${region.city}-${region.state}`} value={region.city}>
                    {region.city}/{region.state}
                  </option>
                ))}
              </select>
            </label>

            <label className="md:w-56">
              <span className="sr-only">Supermercado</span>
              <select className={selectClass} value={supermarket} onChange={(e) => setSupermarket(e.target.value)}>
                <option value="">Todos os mercados</option>
                {supermarketOptions.map((market) => (
                  <option key={supermarketMenuKey(market.name)} value={market.name}>
                    {market.name}
                  </option>
                ))}
              </select>
            </label>

            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="col-span-2 justify-self-start rounded-full px-1 py-1 text-sm font-semibold text-brand underline-offset-4 hover:underline md:col-span-1"
              >
                Limpar filtros
              </button>
            ) : null}
          </div>
        </section>

        {flyers.length > 0 ? (
          <section className="mt-6">
            <h2 className="text-lg font-bold text-slate-900">Encartes da semana</h2>
            <div className="-mx-4 mt-3 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
              {flyers.map((flyer) => (
                <a
                  key={flyer.id}
                  href={flyer.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-w-[240px] shrink-0 items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 transition hover:border-brand-sage hover:shadow-sm"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">{flyer.supermarketName}</p>
                    <p className="text-xs text-slate-500">
                      {flyer.city}/{flyer.state}
                      {flyer.validUntil ? ` · até ${new Date(flyer.validUntil).toLocaleDateString('pt-BR')}` : ''}
                    </p>
                  </div>
                  <span className="rounded-full bg-brand-mist px-3 py-1.5 text-xs font-semibold text-brand">Abrir</span>
                </a>
              ))}
            </div>
          </section>
        ) : null}

        <div className="mb-4 mt-6 flex items-end justify-between gap-3 md:mt-7">
          <div>
            <h2 className="text-lg font-bold text-slate-900 md:text-2xl">
              {category ? `${categoryIcon(category)} ${category}` : 'Ofertas em destaque'}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {loading
                ? 'Carregando ofertas…'
                : `${displayOffers.length} ${displayOffers.length === 1 ? 'oferta' : 'ofertas'}${search ? ` para “${search}”` : ''}${city ? ` em ${city}` : ''}`}
            </p>
          </div>

          <label className="shrink-0">
            <span className="sr-only">Ordenar por</span>
            <select
              className={`${selectClass} h-10 w-auto`}
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
            >
              <option value="price">Menor preço</option>
              {perLiterBest ? <option value="liter">Preço por litro</option> : null}
              <option value="ending">Termina antes</option>
              <option value="name">Nome A–Z</option>
            </select>
          </label>
        </div>

        {!loading && perLiterBest && cheapestDrink ? (
          <BestDrinkSummary cheapest={cheapestDrink} perLiter={perLiterBest} />
        ) : null}

        {loading ? (
          <section className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, index) => (
              <div key={index} className="h-56 animate-pulse rounded-2xl border border-slate-200/70 bg-white" />
            ))}
          </section>
        ) : null}

        {!loading && displayOffers.length > 0 ? (
          <section className="grid grid-cols-2 gap-3 pt-2 md:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {displayOffers.map((offer, index) => (
              <Fragment key={offer.id}>
                {index > 0 && index % 10 === 0 && ADSENSE_SLOTS.inFeed ? (
                  <div className="col-span-full">
                    <AdSlot key={`ad-${index}-${city}-${category}-${supermarket}-${search}`} slot={ADSENSE_SLOTS.inFeed} className="my-2" />
                  </div>
                ) : null}
                <OfferCard
                  offer={offer}
                  highlight={offer.id === cheapestId && displayOffers.length > 1}
                  bestPerLiter={offer.id === perLiterBest?.id}
                  onCompare={handleCompare}
                />
              </Fragment>
            ))}
          </section>
        ) : null}

        {!loading && !displayOffers.length ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <p aria-hidden className="text-4xl">🔎</p>
            <h3 className="mt-4 text-xl font-bold text-slate-900">Nenhuma oferta encontrada</h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
              Tente outro termo de busca ou remova algum filtro.
            </p>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-6 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
              >
                Limpar filtros
              </button>
            ) : null}
          </div>
        ) : null}

        <AdSlot slot={ADSENSE_SLOTS.footer} />

        <SiteFooter />
      </div>

      {compareOffer ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="compare-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setCompareOffer(null);
              setCompareResults([]);
            }
          }}
        >
          <div className="max-h-[85vh] w-full max-w-xl overflow-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-sage">Comparar preços</p>
                <h3 id="compare-title" className="mt-1 text-lg font-bold text-slate-900">
                  {compareOffer.product.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCompareOffer(null);
                  setCompareResults([]);
                }}
                aria-label="Fechar"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
              >
                <svg aria-hidden viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="m5 5 10 10M15 5 5 15" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {compareLoading ? (
              <div className="py-10 text-center text-sm text-slate-500">Buscando preços…</div>
            ) : (
              <>
                <ul className="mt-5 space-y-2">
                  {compareResults.map((item, index) => (
                    <li
                      key={item.id}
                      className={`flex items-center justify-between gap-4 rounded-2xl border p-4 ${
                        index === 0 ? 'border-brand-orange/50 bg-orange-50/60' : 'border-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900">{item.supermarket.name}</p>
                        <p className="text-sm text-slate-500">
                          {item.supermarket.city}/{item.supermarket.state}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-extrabold text-brand">
                          {Number(item.price).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </p>
                        {index === 0 && compareResults.length > 1 ? (
                          <p className="text-xs font-semibold text-brand-orange-dark">Menor preço</p>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
                {compareResults.length <= 1 ? (
                  <p className="mt-4 text-sm text-slate-500">
                    Por enquanto só encontramos esta oferta em um supermercado.
                  </p>
                ) : null}
              </>
            )}
          </div>
        </div>
      ) : null}
    </main>
  );
}

function formatBRL(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Mostra lado a lado a bebida mais barata e a mais barata por litro. */
function BestDrinkSummary({ cheapest, perLiter }: { cheapest: Offer; perLiter: Offer }) {
  const same = cheapest.id === perLiter.id;
  const items = same
    ? [{ label: 'Menor preço e menor preço por litro', offer: cheapest, tone: 'orange' as const }]
    : [
        { label: 'Menor preço', offer: cheapest, tone: 'orange' as const },
        { label: 'Menor preço por litro', offer: perLiter, tone: 'green' as const }
      ];

  return (
    <section aria-labelledby="best-drinks-title" className="mb-5">
      <h3 id="best-drinks-title" className="mb-2 text-sm font-bold text-slate-700">
        🥤 Bebidas: quem compensa mais
      </h3>
      <div className={`grid gap-3 ${same ? '' : 'sm:grid-cols-2'}`}>
      {items.map(({ label, offer, tone }) => {
        const value = pricePerLiter(offer);
        return (
          <div
            key={label}
            className={`flex items-center justify-between gap-4 rounded-2xl border p-4 ${
              tone === 'orange' ? 'border-brand-orange/50 bg-orange-50/70' : 'border-brand/30 bg-brand-mist'
            }`}
          >
            <div className="min-w-0">
              <p
                className={`text-[11px] font-bold uppercase tracking-wide ${
                  tone === 'orange' ? 'text-brand-orange-dark' : 'text-brand'
                }`}
              >
                {label}
              </p>
              <p className="mt-1 line-clamp-2 text-sm font-semibold text-slate-900">{offer.product.name}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {offer.supermarket.name} · {offer.supermarket.city}/{offer.supermarket.state}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xl font-extrabold text-brand">{formatBRL(Number(offer.price))}</p>
              {value !== null ? (
                <p className="text-xs font-semibold text-slate-600">{formatPerLiter(value)}</p>
              ) : null}
            </div>
          </div>
        );
      })}
      </div>
    </section>
  );
}
