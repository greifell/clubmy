import { OfferLink } from '@/components/OfferLink';
import type { Offer } from '@/lib/api';
import { offerClickInfo } from '@/lib/offer-click';
import { trackedOfferHref } from '@/lib/outbound';
import { formatPerLiter, pricePerLiter } from '@/lib/unit-price';

const CATEGORY_ICONS: Record<string, string> = {
  Bebidas: '🥤',
  'Higiene e Beleza': '🧴',
  Limpeza: '🧽',
  'Frios e Laticínios': '🧀',
  Carnes: '🥩',
  'Padaria e Biscoitos': '🥖',
  Hortifruti: '🥬',
  Mercearia: '🛒',
  Outros: '🏷️'
};

export function categoryIcon(category: string) {
  return CATEGORY_ICONS[category] ?? '🏷️';
}

function splitPrice(value: number) {
  const [reais, centavos] = value.toFixed(2).split('.');
  return { reais: Number(reais).toLocaleString('pt-BR'), centavos };
}

/** Dias até o fim da validade (0 = vence hoje). */
export function daysUntil(date?: string) {
  if (!date) return null;
  const end = new Date(`${date.slice(0, 10)}T23:59:59`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.floor((end.getTime() - today.getTime()) / 86_400_000);
}

function ValidityBadge({ expiresAt }: { expiresAt?: string }) {
  const days = daysUntil(expiresAt);
  if (days === null || days < 0) return null;

  const label =
    days === 0
      ? 'Último dia'
      : days === 1
        ? 'Termina amanhã'
        : `Até ${new Date(`${expiresAt!.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit'
          })}`;

  const urgent = days <= 1;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        urgent ? 'bg-orange-100 text-orange-800' : 'bg-brand-mist text-brand'
      }`}
    >
      <svg aria-hidden viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="8" cy="8" r="6.2" />
        <path d="M8 4.8V8l2.2 1.4" strokeLinecap="round" />
      </svg>
      {label}
    </span>
  );
}

export function OfferCard({
  offer,
  highlight,
  bestPerLiter,
  onCompare
}: {
  offer: Offer;
  /** Menor preço da lista. */
  highlight?: boolean;
  /** Bebida com o menor preço por litro da lista. */
  bestPerLiter?: boolean;
  onCompare?: (offer: Offer) => void;
}) {
  const { reais, centavos } = splitPrice(Number(offer.price));
  const category = offer.product.category;
  const perLiter = pricePerLiter(offer);
  const outboundHref = offer.productUrl && !offer.productUrl.startsWith('manual://') ? trackedOfferHref(offer) : undefined;
  const badge =
    highlight && bestPerLiter
      ? 'Menor preço e por litro'
      : highlight
        ? 'Menor preço'
        : bestPerLiter
          ? 'Menor preço por litro'
          : null;

  return (
    <article
      className={`group relative flex h-full flex-col rounded-2xl border bg-white p-3 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-brand-deep/5 sm:p-4 ${
        highlight
          ? 'border-brand-orange/60 ring-1 ring-brand-orange/30'
          : bestPerLiter
            ? 'border-brand/50 ring-1 ring-brand/25'
            : 'border-slate-200/80'
      }`}
    >
      {badge ? (
        <span
          className={`absolute -top-2.5 left-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm ${
            highlight ? 'bg-brand-orange' : 'bg-brand'
          }`}
        >
          {badge}
        </span>
      ) : null}

      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          <span aria-hidden>{categoryIcon(category)}</span>
          <span className="truncate">{category}</span>
        </span>
      </div>

      <h3 className="mt-2 line-clamp-3 min-h-[3.75rem] text-[13px] font-semibold leading-5 text-slate-900 sm:text-sm">
        {offer.product.name}
      </h3>

      <p className="mt-2 flex items-start font-extrabold leading-none text-brand">
        <span className="mr-0.5 mt-1 text-xs font-bold sm:text-sm">R$</span>
        <span className="text-3xl tracking-tight sm:text-[34px]">{reais}</span>
        <span className="mt-1 text-base sm:text-lg">,{centavos}</span>
      </p>

      {perLiter !== null ? (
        <p
          className={`mt-1 text-xs ${bestPerLiter ? 'font-bold text-brand' : 'font-medium text-slate-500'}`}
          title="Preço por litro, calculado pelo volume do produto"
        >
          {formatPerLiter(perLiter)}
        </p>
      ) : null}

      <div className="mb-3 mt-2">
        <ValidityBadge expiresAt={offer.expiresAt} />
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-slate-800">{offer.supermarket.name}</p>
          <p className="truncate text-[11px] text-slate-500">
            {offer.supermarket.city}/{offer.supermarket.state}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {onCompare ? (
            <button
              type="button"
              onClick={() => onCompare(offer)}
              title="Comparar preços"
              aria-label={`Comparar preços de ${offer.product.name}`}
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-brand-mist hover:text-brand"
            >
              <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M4 7h11l-3-3M16 13H5l3 3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          ) : null}

          {outboundHref ? (
            <OfferLink
              href={outboundHref}
              click={offerClickInfo(offer)}
              title="Ver no encarte"
              ariaLabel={`Ver ${offer.product.name} no encarte`}
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-brand-mist hover:text-brand"
            >
              <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M8 4H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-3M11 4h5v5M16 4l-7 7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </OfferLink>
          ) : null}
        </div>
      </div>
    </article>
  );
}
