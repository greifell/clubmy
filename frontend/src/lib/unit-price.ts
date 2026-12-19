import type { Offer } from '@/lib/api';

// Preço por litro das bebidas, calculado pelo volume escrito no nome do produto.
// Ex.: "CERVEJA BRAHMA LATA 350ML CAIXA 12UN" = 12 × 0,35 L = 4,2 L.

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

// Itens da categoria Bebidas que não são bebida (copo de cerveja, kit com taça...).
const NOT_A_DRINK = /\b(copo|copos|taca|tacas|caneca|abridor|garrafa termica|squeeze|coqueteleira|balde|kit)\b/;

const VOLUME_PATTERN = /(\d+(?:[.,]\d+)?)\s*(ml|litros?|lts?|l)(?![a-z])/g;

const PACK_PATTERNS = [
  // 6x350ml, 12 x 269 ml
  /(\d{1,2})\s*x\s*\d+(?:[.,]\d+)?\s*(?:ml|l|litros?)\b/,
  // 350ml x 12
  /\d+(?:[.,]\d+)?\s*(?:ml|l)\s*x\s*(\d{1,2})\b/,
  // caixa 12un, pack c/ 6, c/12 unidades, fardo com 12, 12 latas, 6 unidades
  /\b(?:caixa|cx|pack|pct|fardo|kit)\s*(?:c\/|com)?\s*(\d{1,2})\b/,
  /\b(?:c\/|com)\s*(\d{1,2})\s*(?:un|und|unid|unidades|latas|garrafas|long necks?)?\b/,
  /\b(\d{1,2})\s*(?:un|und|unid|unidades|latas|garrafas|long necks)\b/
];

function packCount(text: string) {
  for (const pattern of PACK_PATTERNS) {
    const count = Number(text.match(pattern)?.[1]);
    if (count >= 2 && count <= 48) return count;
  }
  return 1;
}

/** Volume total em litros escrito no nome do produto, ou null se não houver. */
export function parseVolumeLiters(name: string): number | null {
  const text = normalize(name);
  const volumes = Array.from(text.matchAll(VOLUME_PATTERN))
    .map(([, amount, unit]) => {
      const value = Number(amount.replace(',', '.'));
      return unit === 'ml' ? value / 1000 : value;
    })
    // Faixa de embalagens de bebida: de 100 ml a 20 L.
    .filter((liters) => liters >= 0.1 && liters <= 20);

  // Sem volume, ou dois volumes diferentes ("2L ou 350ml"): não dá para calcular.
  if (volumes.length === 0 || new Set(volumes).size > 1) return null;

  return volumes[0] * packCount(text);
}

export function isDrink(offer: Offer) {
  // A API manda "BEBIDAS"; os encartes, "Bebidas".
  return normalize(offer.product.category) === 'bebidas' && !NOT_A_DRINK.test(normalize(offer.product.name));
}

/** Preço por litro de uma bebida, ou null quando não é bebida ou o volume é desconhecido. */
export function pricePerLiter(offer: Offer): number | null {
  if (!isDrink(offer)) return null;

  const liters = parseVolumeLiters(offer.product.name);
  const price = Number(offer.price);
  if (!liters || !(price > 0)) return null;

  return price / liters;
}

export function formatPerLiter(value: number) {
  return `${value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}/L`;
}

/**
 * Bebida com o menor preço por litro numa lista.
 * Só devolve quando há pelo menos duas bebidas com volume conhecido para comparar.
 */
export function bestPerLiter(offers: Offer[]): Offer | null {
  let best: Offer | null = null;
  let bestValue = Infinity;
  let comparable = 0;

  for (const offer of offers) {
    const value = pricePerLiter(offer);
    if (value === null) continue;
    comparable += 1;
    if (value < bestValue) {
      best = offer;
      bestValue = value;
    }
  }

  return comparable >= 2 ? best : null;
}
