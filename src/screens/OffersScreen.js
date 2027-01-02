import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable, Animated, RefreshControl, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../theme/colors';
import { useDriver } from '../context/DriverContext';
import AnimatedCard from '../components/AnimatedCard';
import PrimaryButton from '../components/PrimaryButton';
import StatusBadge from '../components/StatusBadge';

const FILTERS = ['All', 'Delivery', 'Pickup', 'Multi-Stop'];
const OFFERS_PER_PAGE = 10;

export default function OffersScreen({ navigation }) {
  const { isOnline, toggleOnline, offers, activeJob, fetchOffers, acceptOffer, declineOffer } = useDriver();
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);

  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!isOnline) {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.4, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isOnline, pulse]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchOffers();
    setRefreshing(false);
  };

  useFocusEffect(
    useCallback(() => {
      if (isOnline) fetchOffers();
    }, [isOnline, fetchOffers])
  );

  const handleAccept = async (offer) => {
    if (activeJob) {
      Alert.alert('Active Job in Progress', 'Complete your current Active Job before accepting another offer.');
      return;
    }
    await acceptOffer(offer);
    navigation.navigate('Active Job');
  };

  const visibleOffers = offers.filter(
    (o) => selectedFilter === 'All' || o.category === selectedFilter
  );
  const totalPages = Math.max(1, Math.ceil(visibleOffers.length / OFFERS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedOffers = visibleOffers.slice(
    (safePage - 1) * OFFERS_PER_PAGE,
    safePage * OFFERS_PER_PAGE
  );

  useEffect(() => {
    setPage(1);
  }, [selectedFilter]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.champagneGold} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>ZANEZION DRIVER</Text>
            <Text style={styles.title}>Delivery Offers</Text>
          </View>
          <Pressable
            onPress={() => {
              if (!toggleOnline()) {
                Alert.alert('Pending Approval', 'Your driver account must be approved by Admin before going online.');
              }
            }}
            style={[styles.onlineToggle, isOnline && styles.onlineToggleActive]}
          >
            <Animated.View
              style={[
                styles.dot,
                { backgroundColor: isOnline ? COLORS.success : COLORS.mutedText, transform: [{ scale: pulse }] },
              ]}
            />
            <Text style={[styles.onlineText, isOnline && { color: COLORS.success }]}>
              {isOnline ? 'ONLINE' : 'OFFLINE'}
            </Text>
          </Pressable>
        </View>

        {activeJob && (
          <AnimatedCard variant="sand" style={{ marginBottom: 14 }}>
            <View style={styles.rowBetween}>
              <Text style={styles.activeBannerTitle}>Active Job: {activeJob.orderNumber}</Text>
              <StatusBadge label={activeJob.state.replace(/_/g, ' ')} />
            </View>
            <PrimaryButton
              title="Open Active Job"
              onPress={() => navigation.navigate('Active Job')}
              style={{ marginTop: 10 }}
            />
          </AnimatedCard>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
          {FILTERS.map((f) => {
            const active = selectedFilter === f;
            return (
              <Pressable
                key={f}
                onPress={() => setSelectedFilter(f)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{f}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {!isOnline ? (
          <AnimatedCard style={{ marginTop: 8 }}>
            <Text style={styles.emptyTitle}>You are currently Offline</Text>
            <Text style={styles.emptySub}>
              Tap ONLINE above to receive eligible delivery offers in your service zone.
            </Text>
            <PrimaryButton
              title="Go Online"
              onPress={() => {
                if (!toggleOnline()) {
                  Alert.alert('Pending Approval', 'Your driver account must be approved by Admin before going online.');
                }
              }}
              style={{ marginTop: 14 }}
            />
          </AnimatedCard>
        ) : visibleOffers.length === 0 ? (
          <AnimatedCard style={{ marginTop: 8 }}>
            <Text style={styles.emptyTitle}>No offers in this filter</Text>
            <Text style={styles.emptySub}>Pull down to refresh or switch offer category.</Text>
          </AnimatedCard>
        ) : (
          <>
            {paginatedOffers.map((offer, idx) => (
              <AnimatedCard key={offer.id} delay={idx * 60} style={{ marginBottom: 14 }}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.offerTitle}>{offer.orderType}</Text>
                    <Text style={styles.offerMeta}>
                      {offer.distanceMiles} mi • Est. {offer.estimatedMinutes} min • Accept within {offer.acceptDeadline}
                    </Text>
                  </View>
                  <Text style={[styles.payout, { flexShrink: 0 }]}>${offer.expectedPayout.toFixed(2)}</Text>
                </View>

                <View style={styles.routeBox}>
                  <Text style={styles.routeLabel}>PICKUP ZONE</Text>
                  <Text style={styles.routeValue}>{offer.pickupZone}</Text>
                  <Text style={[styles.routeLabel, { marginTop: 8 }]}>DROP-OFF ZONE</Text>
                  <Text style={styles.routeValue}>{offer.dropoffZone}</Text>
                </View>

                <View style={styles.tagRow}>
                  <StatusBadge label={offer.stopType} />
                  <StatusBadge label={offer.serviceClass} />
                  <StatusBadge label={`${offer.itemCount} items`} />
                </View>

                <View style={styles.actionRow}>
                  <PrimaryButton
                    title="Decline"
                    variant="secondary"
                    onPress={() => declineOffer(offer.id)}
                    style={{ flex: 1 }}
                  />
                  <PrimaryButton
                    title="Accept Offer"
                    onPress={() => handleAccept(offer)}
                    style={{ flex: 2 }}
                  />
                </View>
              </AnimatedCard>
            ))}

            <View style={styles.paginationBar}>
              <Pressable
                disabled={safePage <= 1}
                onPress={() => setPage((p) => Math.max(1, p - 1))}
                style={[styles.pageBtn, safePage <= 1 && styles.pageBtnDisabled]}
              >
                <Text style={[styles.pageBtnText, safePage <= 1 && styles.pageBtnTextDisabled]}>← Prev</Text>
              </Pressable>
              <Text style={styles.pageInfo}>
                Page {safePage} of {totalPages} ({visibleOffers.length} offers)
              </Text>
              <Pressable
                disabled={safePage >= totalPages}
                onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
                style={[styles.pageBtn, safePage >= totalPages && styles.pageBtnDisabled]}
              >
                <Text style={[styles.pageBtnText, safePage >= totalPages && styles.pageBtnTextDisabled]}>Next →</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.warmIvory },
  container: { padding: 18, paddingBottom: 32 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  eyebrow: { fontSize: 10, fontWeight: '800', color: COLORS.champagneGold, letterSpacing: 1.8 },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.deepCharcoal, marginTop: 2 },
  onlineToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.pureWhite,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  onlineToggleActive: { borderColor: COLORS.champagneGold, backgroundColor: COLORS.successBg },
  dot: { width: 8, height: 8, borderRadius: 4 },
  onlineText: { fontSize: 11, fontWeight: '800', color: COLORS.mutedText, letterSpacing: 0.8 },
  paginationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: COLORS.pureWhite,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pageBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: COLORS.richBlack,
  },
  pageBtnDisabled: {
    backgroundColor: COLORS.softSand,
  },
  pageBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.pureWhite,
  },
  pageBtnTextDisabled: {
    color: COLORS.mutedText,
  },
  pageInfo: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.deepCharcoal,
  },
  filterRow: { flexDirection: 'row', marginBottom: 14 },
  chip: {
    backgroundColor: COLORS.pureWhite,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    marginRight: 8,
  },
  chipActive: { backgroundColor: COLORS.richBlack, borderColor: COLORS.champagneGold },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.deepCharcoal },
  chipTextActive: { color: COLORS.pureWhite },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  offerTitle: { fontSize: 16, fontWeight: '800', color: COLORS.deepCharcoal },
  offerMeta: { fontSize: 12, color: COLORS.mutedText, marginTop: 2 },
  payout: { fontSize: 20, fontWeight: '800', color: COLORS.deepCharcoal },
  routeBox: {
    backgroundColor: COLORS.warmIvory,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  routeLabel: { fontSize: 9, fontWeight: '800', color: COLORS.mutedText, letterSpacing: 1 },
  routeValue: { fontSize: 13, fontWeight: '700', color: COLORS.deepCharcoal, marginTop: 2 },
  tagRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 12 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  activeBannerTitle: { fontSize: 14, fontWeight: '800', color: COLORS.deepCharcoal },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: COLORS.deepCharcoal },
  emptySub: { fontSize: 13, color: COLORS.mutedText, marginTop: 4, lineHeight: 19 },
});
