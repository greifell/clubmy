import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OfferCard } from './components/OfferCard';
import { Sheet } from './components/Sheet';
import {
  applyFilters,
  compareAcrossMarkets,
  compareSearchTerm,
  daysUntil,
  formatBRL,
  fetchFilteredApiOffers,
  loadCatalog,
  mergeOffers,
  normalizeText,
  offerLink,
  searchLive,
  summarize,
  type Catalog,
  type Offer
} from './lib/offers';
import { bestPerLiter, formatPerLiter, isDrink, pricePerLiter } from './lib/unit-price';
import { categoryIcon, colors } from './theme';

type Sort = 'price' | 'liter' | 'ending' | 'name';

const SORT_LABELS: Record<Sort, string> = {
  price: 'Menor preço',
  liter: 'Preço por litro',
  ending: 'Termina antes',
  name: 'Nome A–Z'
};

const SEARCH_DEBOUNCE_MS = 350;

function byText(a: string, b: string) {
  return normalizeText(a) < normalizeText(b) ? -1 : normalizeText(a) > normalizeText(b) ? 1 : 0;
}

function formatUpdated(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function HomeScreen() {
  const insets = useSafeAreaInsets();

  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [liveOffers, setLiveOffers] = useState<Offer[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);

  const [category, setCategory] = useState('');
  const [city, setCity] = useState('');
  const [market, setMarket] = useState('');
  const [sort, setSort] = useState<Sort>('price');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [compareOffer, setCompareOffer] = useState<Offer | null>(null);
  const [compareExtra, setCompareExtra] = useState<Offer[]>([]);
  const [compareLoading, setCompareLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoadError(null);
      setCatalog(await loadCatalog());
    } catch {
      setLoadError('Não foi possível carregar as ofertas. Confira a internet e tente de novo.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  // Busca: espera o usuário parar de digitar e consulta os mercados na hora.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const searchId = useRef(0);
  useEffect(() => {
    const id = ++searchId.current;
    if (search.length < 3) {
      setLiveOffers([]);
      setLiveLoading(false);
      return;
    }
    setLiveLoading(true);
    searchLive(search).then((offers) => {
      if (id !== searchId.current) return;
      setLiveOffers(offers);
      setLiveLoading(false);
    });
  }, [search]);

  // Com filtro ativo, pede à API a lista já filtrada (a lista geral vem limitada a 5.000 ofertas).
  const [filteredApiOffers, setFilteredApiOffers] = useState<Offer[]>([]);
  const filterId = useRef(0);
  useEffect(() => {
    const id = ++filterId.current;
    setFilteredApiOffers([]);
    if (!catalog || (!category && !city && !market)) return;
    fetchFilteredApiOffers({
      category: category || undefined,
      city: city || undefined,
      supermarket: market || undefined
    })
      .then((offers) => {
        if (id === filterId.current) setFilteredApiOffers(offers);
      })
      .catch(() => {});
  }, [catalog, category, city, market]);

  const allOffers = useMemo(
    () => (catalog ? mergeOffers(liveOffers, filteredApiOffers, catalog.offers) : []),
    [catalog, liveOffers, filteredApiOffers]
  );

  const categories = useMemo(
    () => Array.from(new Set((catalog?.offers ?? []).map((offer) => offer.product.category))).sort(byText),
    [catalog]
  );
  const cities = useMemo(
    () =>
      Array.from(new Set((catalog?.offers ?? []).map((offer) => offer.supermarket.city)))
        .filter((value) => value !== 'Santa Catarina')
        .sort(byText),
    [catalog]
  );
  const markets = useMemo(
    () => Array.from(new Set((catalog?.offers ?? []).map((offer) => offer.supermarket.name))).sort(byText),
    [catalog]
  );

  const displayOffers = useMemo(() => {
    const summarized = summarize(
      applyFilters(allOffers, {
        city: city || undefined,
        supermarket: market || undefined,
        category: category || undefined,
        search: search || undefined
      })
    );
    if (sort === 'name') return [...summarized].sort((a, b) => byText(a.product.name, b.product.name));
    if (sort === 'liter') {
      return [...summarized].sort(
        (a, b) => (pricePerLiter(a) ?? Infinity) - (pricePerLiter(b) ?? Infinity) || Number(a.price) - Number(b.price)
      );
    }
    if (sort === 'ending') {
      return [...summarized].sort(
        (a, b) => (daysUntil(a.expiresAt) ?? 999) - (daysUntil(b.expiresAt) ?? 999) || Number(a.price) - Number(b.price)
      );
    }
    return summarized;
  }, [allOffers, city, market, category, search, sort]);

  const cheapestId = useMemo(() => {
    if (displayOffers.length < 2) return null;
    return displayOffers.reduce((best, item) => (Number(item.price) < Number(best.price) ? item : best)).id;
  }, [displayOffers]);
  const perLiterBest = useMemo(() => bestPerLiter(displayOffers), [displayOffers]);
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

  const openOffer = useCallback((offer: Offer) => {
    const url = offerLink(offer);
    if (url) Linking.openURL(url).catch(() => undefined);
  }, []);

  const openCompare = useCallback(
    (offer: Offer) => {
      setCompareOffer(offer);
      setCompareExtra([]);
      setCompareLoading(true);
      searchLive(compareSearchTerm(offer.product.name)).then((offers) => {
        setCompareExtra(offers);
        setCompareLoading(false);
      });
    },
    []
  );

  const compareResults = useMemo(() => {
    if (!compareOffer) return [];
    const pool = applyFilters(mergeOffers(compareExtra, allOffers), { city: city || undefined });
    return compareAcrossMarkets(pool, compareOffer);
  }, [compareOffer, compareExtra, allOffers, city]);

  const hasFilters = Boolean(category || city || market || search);
  const clearFilters = () => {
    setCategory('');
    setCity('');
    setMarket('');
    setSearch('');
    setSearchInput('');
  };

  const renderItem = useCallback(
    ({ item }: { item: Offer }) => (
      <View style={styles.cell}>
        <OfferCard
          offer={item}
          cheapest={item.id === cheapestId}
          bestPerLiter={item.id === perLiterBest?.id}
          onCompare={openCompare}
          onOpen={openOffer}
          canOpen={Boolean(offerLink(item))}
        />
      </View>
    ),
    [cheapestId, perLiterBest, openCompare, openOffer]
  );

  const updated = formatUpdated(catalog?.generatedAt ?? null);
  const marketCount = new Set(displayOffers.map((offer) => offer.supermarket.name)).size;

  const listHeader = (
    <View>
      {search ? null : (
      <View style={styles.hero}>
        <Text style={styles.heroEyebrow}>SUPERMERCADOS · SANTA CATARINA</Text>
        <Text style={styles.heroTitle}>Encontre o menor preço antes de ir ao mercado.</Text>
        <View style={styles.heroChips}>
          <Text style={styles.heroChip}>
            <Text style={styles.heroChipStrong}>{displayOffers.length}</Text> ofertas
          </Text>
          <Text style={styles.heroChip}>
            <Text style={styles.heroChipStrong}>{marketCount}</Text> mercados
          </Text>
          {updated ? <Text style={styles.heroChip}>Atualizado em {updated}</Text> : null}
        </View>
      </View>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {['', ...categories].map((item) => {
          const active = item === category;
          return (
            <Pressable
              key={item || 'todas'}
              onPress={() => setCategory(item)}
              style={[styles.chip, active && styles.chipActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {item ? `${categoryIcon(item)} ${item}` : '✨ Todas'}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.toolbar}>
        <Pressable onPress={() => setFiltersOpen(true)} style={styles.filterButton} accessibilityRole="button">
          <Text style={styles.filterButtonText} numberOfLines={1}>
            📍 {city || 'Todas as cidades'} · {market || 'Todos os mercados'}
          </Text>
        </Pressable>
        {hasFilters ? (
          <Pressable onPress={clearFilters} hitSlop={6} accessibilityRole="button">
            <Text style={styles.clearText}>Limpar</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sortRow}>
        {(Object.keys(SORT_LABELS) as Sort[])
          .filter((key) => key !== 'liter' || perLiterBest)
          .map((key) => {
            const active = key === sort;
            return (
              <Pressable key={key} onPress={() => setSort(key)} style={[styles.sortChip, active && styles.sortChipActive]}>
                <Text style={[styles.sortText, active && styles.sortTextActive]}>{SORT_LABELS[key]}</Text>
              </Pressable>
            );
          })}
      </ScrollView>

      <View style={styles.resultsHeader}>
        <Text style={styles.resultsTitle}>
          {category ? `${categoryIcon(category)} ${category}` : 'Ofertas em destaque'}
        </Text>
        <Text style={styles.resultsCount}>
          {displayOffers.length} {displayOffers.length === 1 ? 'oferta' : 'ofertas'}
          {search ? ` para “${search}”` : ''}
          {city ? ` em ${city}` : ''}
        </Text>
        {liveLoading ? (
          <View style={styles.liveRow}>
            <ActivityIndicator size="small" color={colors.brand} />
            <Text style={styles.liveText}>Buscando também nos sites dos mercados…</Text>
          </View>
        ) : null}
      </View>

      {perLiterBest && cheapestDrink ? <BestDrinkSummary cheapest={cheapestDrink} perLiter={perLiterBest} /> : null}
    </View>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Image source={require('../assets/clubmy-wordmark.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="ClubMy" />
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder="Buscar produto, ex.: café, cerveja"
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Buscar produto"
          />
          {searchInput ? (
            <Pressable onPress={() => setSearchInput('')} hitSlop={8} accessibilityLabel="Limpar busca">
              <Text style={styles.searchClear}>✕</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {!catalog && !loadError ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.brand} />
          <Text style={styles.centerText}>Carregando ofertas…</Text>
        </View>
      ) : loadError && !catalog ? (
        <View style={styles.center}>
          <Text style={styles.emptyIcon}>📡</Text>
          <Text style={styles.centerText}>{loadError}</Text>
          <Pressable onPress={load} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Tentar de novo</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={displayOffers}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={[styles.listContent, { paddingBottom: 24 + insets.bottom }]}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>🔎</Text>
              <Text style={styles.emptyTitle}>{liveLoading ? 'Procurando…' : 'Nenhuma oferta encontrada'}</Text>
              <Text style={styles.emptyText}>Tente outro termo de busca ou remova algum filtro.</Text>
              {hasFilters ? (
                <Pressable onPress={clearFilters} style={styles.primaryButton}>
                  <Text style={styles.primaryButtonText}>Limpar filtros</Text>
                </Pressable>
              ) : null}
            </View>
          }
          ListFooterComponent={
            <Text style={styles.footerNote}>
              Preços conforme os encartes e os sites de cada supermercado. Confira a validade e as condições na loja.
            </Text>
          }
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.brand]} />}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={8}
          windowSize={7}
        />
      )}

      <Sheet visible={filtersOpen} onClose={() => setFiltersOpen(false)} eyebrow="Filtros" title="Cidade e supermercado">
        <Text style={styles.sheetLabel}>Cidade</Text>
        <View style={styles.optionWrap}>
          {['', ...cities].map((item) => (
            <Option key={item || 'todas'} label={item || 'Todas'} active={item === city} onPress={() => setCity(item)} />
          ))}
        </View>
        <Text style={styles.sheetLabel}>Supermercado</Text>
        <View style={styles.optionWrap}>
          {['', ...markets].map((item) => (
            <Option key={item || 'todos'} label={item || 'Todos'} active={item === market} onPress={() => setMarket(item)} />
          ))}
        </View>
        <Pressable onPress={() => setFiltersOpen(false)} style={[styles.primaryButton, styles.sheetButton]}>
          <Text style={styles.primaryButtonText}>Ver {displayOffers.length} ofertas</Text>
        </Pressable>
      </Sheet>

      <Sheet
        visible={Boolean(compareOffer)}
        onClose={() => setCompareOffer(null)}
        eyebrow="Comparar preços"
        title={compareOffer?.product.name ?? ''}
      >
        {compareResults.map((item, index) => (
          <Pressable
            key={item.id}
            onPress={() => openOffer(item)}
            disabled={!offerLink(item)}
            style={[styles.compareRow, index === 0 && compareResults.length > 1 && styles.compareRowBest]}
          >
            <View style={styles.compareMarket}>
              <Text style={styles.compareMarketName}>{item.supermarket.name}</Text>
              <Text style={styles.compareCity}>
                {item.supermarket.city}/{item.supermarket.state}
              </Text>
            </View>
            <View style={styles.comparePriceBox}>
              <Text style={styles.comparePrice}>{formatBRL(Number(item.price))}</Text>
              {index === 0 && compareResults.length > 1 ? <Text style={styles.compareBest}>Menor preço</Text> : null}
            </View>
          </Pressable>
        ))}
        {compareLoading ? (
          <View style={styles.liveRow}>
            <ActivityIndicator size="small" color={colors.brand} />
            <Text style={styles.liveText}>Procurando nos outros mercados…</Text>
          </View>
        ) : compareResults.length <= 1 ? (
          <Text style={styles.compareNote}>Por enquanto só encontramos esta oferta em um supermercado.</Text>
        ) : null}
      </Sheet>
    </View>
  );
}

function Option({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.option, active && styles.optionActive]} accessibilityState={{ selected: active }}>
      <Text style={[styles.optionText, active && styles.optionTextActive]}>{label}</Text>
    </Pressable>
  );
}

/** A bebida mais barata e a mais barata por litro, lado a lado (igual ao site). */
function BestDrinkSummary({ cheapest, perLiter }: { cheapest: Offer; perLiter: Offer }) {
  const same = cheapest.id === perLiter.id;
  const items = same
    ? [{ label: 'Menor preço e menor preço por litro', offer: cheapest, orange: true }]
    : [
        { label: 'Menor preço', offer: cheapest, orange: true },
        { label: 'Menor preço por litro', offer: perLiter, orange: false }
      ];

  return (
    <View style={styles.summary}>
      <Text style={styles.summaryTitle}>🥤 Bebidas: quem compensa mais</Text>
      {items.map(({ label, offer, orange }) => {
        const value = pricePerLiter(offer);
        return (
          <View key={label} style={[styles.summaryBox, orange ? styles.summaryOrange : styles.summaryGreen]}>
            <View style={styles.summaryInfo}>
              <Text style={[styles.summaryLabel, { color: orange ? colors.orangeDark : colors.brand }]}>
                {label.toUpperCase()}
              </Text>
              <Text style={styles.summaryName} numberOfLines={2}>
                {offer.product.name}
              </Text>
              <Text style={styles.summaryMarket}>
                {offer.supermarket.name} · {offer.supermarket.city}/{offer.supermarket.state}
              </Text>
            </View>
            <View style={styles.summaryPriceBox}>
              <Text style={styles.summaryPrice}>{formatBRL(Number(offer.price))}</Text>
              {value !== null ? <Text style={styles.summaryPerLiter}>{formatPerLiter(value)}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: colors.border
  },
  logo: { width: 96, height: 24 },
  searchBox: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    paddingHorizontal: 12
  },
  searchIcon: { fontSize: 14, marginRight: 6 },
  searchInput: { flex: 1, minWidth: 0, fontSize: 15, color: colors.text, paddingVertical: 0 },
  searchClear: { fontSize: 16, color: colors.textMuted, paddingHorizontal: 4 },
  listContent: { paddingHorizontal: 12 },
  row: { gap: 10, marginBottom: 10 },
  cell: { flex: 1 },
  hero: { marginTop: 12, borderRadius: 24, backgroundColor: colors.brandDeep, padding: 18 },
  heroEyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1.4, color: colors.sage },
  heroTitle: { marginTop: 6, fontSize: 22, lineHeight: 27, fontWeight: '900', color: '#fff' },
  heroChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  heroChip: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden'
  },
  heroChipStrong: { fontWeight: '800', color: '#fff' },
  chipRow: { gap: 8, paddingVertical: 14 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 8
  },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.textSoft },
  chipTextActive: { color: '#fff' },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  filterButton: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 11
  },
  filterButtonText: { fontSize: 13, fontWeight: '600', color: colors.text },
  clearText: { fontSize: 13, fontWeight: '700', color: colors.brand },
  sortRow: { gap: 6, paddingTop: 10 },
  sortChip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  sortChipActive: { backgroundColor: colors.mist, borderColor: colors.brand },
  sortText: { fontSize: 12, fontWeight: '600', color: colors.textSoft },
  sortTextActive: { color: colors.brand, fontWeight: '800' },
  resultsHeader: { marginTop: 16, marginBottom: 6 },
  resultsTitle: { fontSize: 19, fontWeight: '800', color: colors.text },
  resultsCount: { marginTop: 2, fontSize: 13, color: colors.textMuted },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  liveText: { fontSize: 12, color: colors.textMuted },
  summary: { marginTop: 8, marginBottom: 6, gap: 8 },
  summaryTitle: { fontSize: 13, fontWeight: '800', color: colors.textSoft },
  summaryBox: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, borderWidth: 1, padding: 12 },
  summaryOrange: { backgroundColor: colors.orangeSoft, borderColor: '#fbc38a' },
  summaryGreen: { backgroundColor: colors.mist, borderColor: '#b9cdb0' },
  summaryInfo: { flex: 1 },
  summaryLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  summaryName: { marginTop: 3, fontSize: 13, fontWeight: '700', color: colors.text },
  summaryMarket: { marginTop: 2, fontSize: 11, color: colors.textMuted },
  summaryPriceBox: { alignItems: 'flex-end' },
  summaryPrice: { fontSize: 18, fontWeight: '900', color: colors.brand },
  summaryPerLiter: { fontSize: 11, fontWeight: '700', color: colors.textSoft },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  centerText: { fontSize: 14, color: colors.textSoft, textAlign: 'center' },
  empty: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 16 },
  emptyIcon: { fontSize: 36 },
  emptyTitle: { marginTop: 10, fontSize: 18, fontWeight: '800', color: colors.text },
  emptyText: { marginTop: 4, fontSize: 13, color: colors.textMuted, textAlign: 'center' },
  primaryButton: { marginTop: 16, borderRadius: 999, backgroundColor: colors.brand, paddingHorizontal: 20, paddingVertical: 11 },
  primaryButtonText: { color: '#fff', fontWeight: '700', fontSize: 14, textAlign: 'center' },
  footerNote: { marginTop: 16, fontSize: 11, color: colors.textMuted, textAlign: 'center' },
  sheetLabel: { marginTop: 8, marginBottom: 8, fontSize: 13, fontWeight: '800', color: colors.textSoft },
  optionWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  option: { borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 7 },
  optionActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  optionText: { fontSize: 13, color: colors.textSoft, fontWeight: '600' },
  optionTextActive: { color: '#fff' },
  sheetButton: { alignSelf: 'stretch' },
  compareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 8
  },
  compareRowBest: { borderColor: '#fbc38a', backgroundColor: colors.orangeSoft },
  compareMarket: { flex: 1 },
  compareMarketName: { fontSize: 15, fontWeight: '800', color: colors.text },
  compareCity: { fontSize: 13, color: colors.textMuted },
  comparePriceBox: { alignItems: 'flex-end' },
  comparePrice: { fontSize: 19, fontWeight: '900', color: colors.brand },
  compareBest: { fontSize: 11, fontWeight: '700', color: colors.orangeDark },
  compareNote: { marginTop: 8, fontSize: 13, color: colors.textMuted }
});
