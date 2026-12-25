import type { Offer } from '@/lib/api';

/** Dados do clique enviados ao GA4. Só o necessário, para não pesar no HTML de listas grandes. */
export type OfferClickInfo = {
  supermarket: string;
  city: string;
  category: string;
  product: string;
  price: number;
};

export function offerClickInfo(offer: Offer): OfferClickInfo {
  return {
    supermarket: offer.supermarket.name,
    city: offer.supermarket.city,
    category: offer.product.category,
    product: offer.product.name.slice(0, 100),
    price: Number(offer.price)
  };
}
