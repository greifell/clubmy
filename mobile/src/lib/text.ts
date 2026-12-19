// Funções de texto sem depender de Intl/ICU, para funcionar igual em qualquer Android.

const ACCENTS: Record<string, string> = {
  á: 'a', à: 'a', â: 'a', ã: 'a', ä: 'a', é: 'e', è: 'e', ê: 'e', ë: 'e', í: 'i', ì: 'i', î: 'i', ï: 'i',
  ó: 'o', ò: 'o', ô: 'o', õ: 'o', ö: 'o', ú: 'u', ù: 'u', û: 'u', ü: 'u', ç: 'c', ñ: 'n'
};

/** Minúsculas e sem acento: "Água Pão" vira "agua pao". */
export function normalizeText(value: string) {
  return value.toLowerCase().replace(/[áàâãäéèêëíìîïóòôõöúùûüçñ]/g, (char) => ACCENTS[char] ?? char);
}

/** R$ 1.234,56 */
export function formatBRL(value: number) {
  const [reais, centavos] = value.toFixed(2).split('.');
  return `R$ ${reais.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${centavos}`;
}
