import { track } from '@vercel/analytics/server';

type ClickEvent = Record<string, string | number | null>;

/** Registra um clique de saída nos logs da Vercel e no Web Analytics (planos pagos). Nunca lança erro. */
export async function logOfferClick(event: ClickEvent, request: Request) {
  console.log(JSON.stringify({ event: 'offer_click', ...event, at: new Date().toISOString() }));
  try {
    await track('offer_click', event, { request });
  } catch {
    // Falhar o registro nunca deve impedir o usuário de chegar à loja.
  }
}
