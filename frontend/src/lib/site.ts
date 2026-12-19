export const SITE_NAME = 'ClubMy Ofertas';
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.clubmy.com.br').replace(/\/$/, '');
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? 'contato.clubmy@gmail.com';

/** ID de editor do AdSense, no formato ca-pub-0000000000000000. Sem ele, nenhum anúncio é carregado. */
export const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() || '';

/** IDs de blocos de anúncio criados no painel do AdSense (opcionais; sem eles valem só os anúncios automáticos). */
export const ADSENSE_SLOTS = {
  inFeed: process.env.NEXT_PUBLIC_ADSENSE_SLOT_INFEED?.trim() || '',
  footer: process.env.NEXT_PUBLIC_ADSENSE_SLOT_FOOTER?.trim() || ''
};

/** ID de medição do Google Analytics 4 (G-XXXXXXX), usado para contar cliques nas ofertas. */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID?.trim() || '';
