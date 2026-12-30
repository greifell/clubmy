export const ANGELONI_COVERAGE_CITIES = [
  'Florianópolis',
  'Joinville',
  'Blumenau',
  'Balneário Camboriú',
  'Criciúma',
  'Itajaí',
  'São José',
  'Brusque',
  'Jaraguá do Sul',
  'Araranguá',
  'Lages',
  'Biguaçu',
  'Porto Belo',
  'Içara'
];

function stripAccents(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function normalizeCity(value: string) {
  return stripAccents(value).toLowerCase().trim();
}

const CANONICAL_CITIES = new Map(
  [...ANGELONI_COVERAGE_CITIES, 'Camboriú'].map((city) => [normalizeCity(city), city])
);

/** Grafia oficial da cidade: "Camboriu" vira "Camboriú". Cidades desconhecidas voltam como vieram. */
export function canonicalCity(value: string) {
  return CANONICAL_CITIES.get(normalizeCity(value)) ?? value.trim();
}

/** Grafias da mesma cidade que podem estar no banco, com e sem acento. */
export function citySpellings(value: string) {
  const city = canonicalCity(value);
  return Array.from(new Set([value, city, stripAccents(city)]));
}

/** Uma entrada por cidade; entre duas grafias, fica a que tem acento. */
export function uniqueCities(cities: string[]) {
  const unique = new Map<string, string>();

  for (const name of cities) {
    const city = canonicalCity(name);
    const key = normalizeCity(city);
    const current = unique.get(key);
    if (!current || (current === stripAccents(current) && city !== stripAccents(city))) unique.set(key, city);
  }

  return Array.from(unique.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
