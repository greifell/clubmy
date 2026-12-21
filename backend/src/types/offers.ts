import type { Category } from '@prisma/client';

export type OfferFilters = {
  city?: string;
  category?: Category;
  search?: string;
  supermarket?: string;
};

// Página da lista de ofertas (a partir de 1). Sem página, a API devolve até 5.000, como antes.
export type OfferPage = {
  page: number;
  pageSize: number;
};

export type NormalizedOfferInput = {
  productName: string;
  category: 'ALIMENTOS' | 'BEBIDAS' | 'LIMPEZA' | 'HIGIENE' | 'OUTROS';
  price: number;
  imageUrl?: string;
  productUrl?: string;
  supermarket: {
    name: string;
    city: string;
    state: string;
  };
  expiresAt?: Date;
  source?: string;
};
