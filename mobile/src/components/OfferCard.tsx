import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { daysUntil, type Offer } from '../lib/offers';
import { formatPerLiter, pricePerLiter } from '../lib/unit-price';
import { categoryIcon, colors } from '../theme';

function splitPrice(value: number) {
  const [reais, centavos] = value.toFixed(2).split('.');
  return { reais: reais.replace(/\B(?=(\d{3})+(?!\d))/g, '.'), centavos };
}

function validityLabel(expiresAt?: string) {
  const days = daysUntil(expiresAt);
  if (days === null || days < 0 || !expiresAt) return null;
  if (days === 0) return { text: 'Último dia', urgent: true };
  if (days === 1) return { text: 'Termina amanhã', urgent: true };
  const [, month, day] = expiresAt.slice(0, 10).split('-');
  return { text: `Até ${day}/${month}`, urgent: false };
}

type Props = {
  offer: Offer;
  cheapest?: boolean;
  bestPerLiter?: boolean;
  onCompare: (offer: Offer) => void;
  onOpen: (offer: Offer) => void;
  canOpen: boolean;
};

function OfferCardBase({ offer, cheapest, bestPerLiter, onCompare, onOpen, canOpen }: Props) {
  const { reais, centavos } = splitPrice(Number(offer.price));
  const perLiter = pricePerLiter(offer);
  const validity = validityLabel(offer.expiresAt);
  const badge =
    cheapest && bestPerLiter
      ? 'Menor preço e por litro'
      : cheapest
        ? 'Menor preço'
        : bestPerLiter
          ? 'Menor preço por litro'
          : null;

  return (
    <View
      style={[
        styles.card,
        cheapest ? styles.cardCheapest : bestPerLiter ? styles.cardPerLiter : null,
        badge ? styles.cardWithBadge : null
      ]}
    >
      {badge ? (
        <View style={[styles.badge, { backgroundColor: cheapest ? colors.orange : colors.brand }]}>
          <Text style={styles.badgeText} numberOfLines={1}>
            {badge}
          </Text>
        </View>
      ) : null}

      <Text style={styles.category} numberOfLines={1}>
        {categoryIcon(offer.product.category)} {offer.product.category.toUpperCase()}
      </Text>

      <Text style={styles.name} numberOfLines={3}>
        {offer.product.name}
      </Text>

      <View style={styles.priceRow}>
        <Text style={styles.currency}>R$</Text>
        <Text style={styles.reais}>{reais}</Text>
        <Text style={styles.centavos}>,{centavos}</Text>
      </View>

      {perLiter !== null ? (
        <Text style={[styles.perLiter, bestPerLiter && styles.perLiterBest]}>{formatPerLiter(perLiter)}</Text>
      ) : null}

      {validity ? (
        <View style={[styles.validity, validity.urgent && styles.validityUrgent]}>
          <Text style={[styles.validityText, validity.urgent && styles.validityTextUrgent]}>⏱ {validity.text}</Text>
        </View>
      ) : null}

      <View style={styles.footer}>
        <View style={styles.market}>
          <Text style={styles.marketName} numberOfLines={1}>
            {offer.supermarket.name}
          </Text>
          <Text style={styles.marketCity} numberOfLines={1}>
            {offer.supermarket.city}/{offer.supermarket.state}
          </Text>
        </View>
        <View style={styles.actions}>
          <Pressable
            onPress={() => onCompare(offer)}
            accessibilityRole="button"
            accessibilityLabel={`Comparar preços de ${offer.product.name}`}
            hitSlop={6}
            style={({ pressed }) => [styles.iconButton, pressed && styles.iconButtonPressed]}
          >
            <Text style={styles.iconText}>⇄</Text>
          </Pressable>
          {canOpen ? (
            <Pressable
              onPress={() => onOpen(offer)}
              accessibilityRole="link"
              accessibilityLabel={`Ver ${offer.product.name} no encarte ou na loja`}
              hitSlop={6}
              style={({ pressed }) => [styles.iconButton, pressed && styles.iconButtonPressed]}
            >
              <Text style={styles.iconText}>↗</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

export const OfferCard = memo(OfferCardBase);

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12
  },
  cardWithBadge: { marginTop: 8 },
  cardCheapest: { borderColor: colors.orange, borderWidth: 1.5 },
  cardPerLiter: { borderColor: colors.brand, borderWidth: 1.5 },
  badge: {
    position: 'absolute',
    top: -10,
    left: 10,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    maxWidth: '92%'
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  category: { fontSize: 10, fontWeight: '700', color: colors.textMuted, letterSpacing: 0.4 },
  name: { marginTop: 6, minHeight: 54, fontSize: 13, lineHeight: 18, fontWeight: '600', color: colors.text },
  priceRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 6 },
  currency: { marginTop: 4, marginRight: 2, fontSize: 12, fontWeight: '800', color: colors.brand },
  reais: { fontSize: 30, lineHeight: 34, fontWeight: '900', color: colors.brand, letterSpacing: -0.5 },
  centavos: { marginTop: 4, fontSize: 15, fontWeight: '800', color: colors.brand },
  perLiter: { marginTop: 2, fontSize: 12, fontWeight: '500', color: colors.textMuted },
  perLiterBest: { fontWeight: '800', color: colors.brand },
  validity: {
    alignSelf: 'flex-start',
    marginTop: 8,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: colors.mist
  },
  validityUrgent: { backgroundColor: '#ffedd5' },
  validityText: { fontSize: 11, fontWeight: '700', color: colors.brand },
  validityTextUrgent: { color: '#9a3412' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 'auto',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9'
  },
  market: { flex: 1, minWidth: 0, marginRight: 4 },
  marketName: { fontSize: 12, fontWeight: '800', color: colors.text },
  marketCity: { fontSize: 11, color: colors.textMuted },
  actions: { flexDirection: 'row', gap: 2 },
  iconButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  iconButtonPressed: { backgroundColor: colors.mist },
  iconText: { fontSize: 16, color: colors.textSoft, fontWeight: '700' }
});
