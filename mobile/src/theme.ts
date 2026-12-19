// Cores do ClubMy (as mesmas do site, frontend/tailwind.config.ts).
export const colors = {
  brand: '#1f5135',
  brandDark: '#163c27',
  brandDeep: '#0f2a1b',
  sage: '#93aa7a',
  mist: '#eef3e8',
  orange: '#f28c28',
  orangeDark: '#d9731a',
  orangeSoft: '#fff4e8',
  background: '#f6f7f3',
  card: '#ffffff',
  border: '#e2e8f0',
  text: '#0f172a',
  textMuted: '#64748b',
  textSoft: '#475569'
};

export const CATEGORY_ICONS: Record<string, string> = {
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
