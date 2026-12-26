import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';
import { useDriver } from '../context/DriverContext';
import AnimatedCard from '../components/AnimatedCard';
import StatusBadge from '../components/StatusBadge';

const PERIODS = ['Today', 'This Week', 'This Month'];

export default function EarningsScreen() {
  const { earnings, earningsSummary } = useDriver();
  const [period, setPeriod] = useState('Today');

  const filtered = earnings.filter((e) => {
    if (period === 'Today') return e.date === 'Today';
    if (period === 'This Week') return e.date === 'Today' || e.date === 'This Week';
    return true;
  });

  const totalEarned = filtered.reduce((acc, e) => acc + Number(e.total || 0), 0);
  const totalMiles = filtered.reduce((acc, e) => acc + Number(e.miles || 0), 0);
  const pendingBalance = earnings
    .filter((e) => e.status === 'Pending')
    .reduce((acc, e) => acc + Number(e.total || 0), 0);
  const paidBalance = earnings
    .filter((e) => e.status === 'Paid')
    .reduce((acc, e) => acc + Number(e.total || 0), 0);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.eyebrow}>COMPENSATION & PAYOUTS</Text>
        <Text style={styles.title}>Earnings</Text>

        <View style={styles.periodRow}>
          {PERIODS.map((p) => {
            const active = period === p;
            return (
              <Pressable
                key={p}
                onPress={() => setPeriod(p)}
                style={[styles.periodBtn, active && styles.periodActive]}
              >
                <Text style={[styles.periodText, active && styles.periodActiveText]}>{p}</Text>
              </Pressable>
            );
          })}
        </View>

        <AnimatedCard style={{ marginBottom: 14 }}>
          <Text style={styles.summaryLabel}>{period.toUpperCase()} EARNINGS</Text>
          <Text style={styles.summaryAmount}>${totalEarned.toFixed(2)}</Text>
          <View style={styles.metricsRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>{filtered.length}</Text>
              <Text style={styles.metricKey}>Deliveries</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>{totalMiles.toFixed(1)}</Text>
              <Text style={styles.metricKey}>Miles</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>
                {earningsSummary?.rating ? `${Number(earningsSummary.rating).toFixed(1)} ★` : '—'}
              </Text>
              <Text style={styles.metricKey}>Rating</Text>
            </View>
          </View>
        </AnimatedCard>

        <AnimatedCard variant="sand" style={{ marginBottom: 16 }}>
          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.balLabel}>PENDING PAYOUT</Text>
              <Text style={styles.balAmount}>${pendingBalance.toFixed(2)}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.balLabel}>PAID OUT</Text>
              <Text style={styles.balAmount}>${paidBalance.toFixed(2)}</Text>
            </View>
          </View>
        </AnimatedCard>

        <Text style={styles.sectionHeading}>Per-Job Breakdown</Text>
        {filtered.map((item, idx) => (
          <AnimatedCard key={item.id} delay={idx * 50} style={{ marginBottom: 12 }}>
            <View style={styles.rowBetween}>
              <View>
                <Text style={styles.jobId}>{item.id}</Text>
                <Text style={styles.jobRoute}>{item.route}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={styles.jobTotal}>${item.total.toFixed(2)}</Text>
                <StatusBadge label={item.status} />
              </View>
            </View>

            <View style={styles.breakdown}>
              <Text style={styles.compText}>
                Base ${item.basePay.toFixed(2)} + Dist ${item.distancePay.toFixed(2)} + Stops ${item.stopPay.toFixed(2)} + Handling ${item.handlingPay.toFixed(2)} + Tips ${item.tips.toFixed(2)}
              </Text>
            </View>
          </AnimatedCard>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.warmIvory },
  container: { padding: 18, paddingBottom: 36 },
  eyebrow: { fontSize: 10, fontWeight: '800', color: COLORS.champagneGold, letterSpacing: 1.6 },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.deepCharcoal, marginTop: 2, marginBottom: 14 },
  periodRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.softSand,
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  periodBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  periodActive: { backgroundColor: COLORS.richBlack, borderWidth: 1, borderColor: COLORS.champagneGold },
  periodText: { fontSize: 12, fontWeight: '700', color: COLORS.deepCharcoal },
  periodActiveText: { color: COLORS.pureWhite },
  summaryLabel: { fontSize: 10, fontWeight: '800', color: COLORS.mutedText, letterSpacing: 1 },
  summaryAmount: { fontSize: 34, fontWeight: '800', color: COLORS.deepCharcoal, marginTop: 4 },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  metricBox: { alignItems: 'center', flex: 1 },
  metricVal: { fontSize: 17, fontWeight: '800', color: COLORS.deepCharcoal },
  metricKey: { fontSize: 11, color: COLORS.mutedText, marginTop: 2 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  balLabel: { fontSize: 10, fontWeight: '800', color: COLORS.mutedText, letterSpacing: 1 },
  balAmount: { fontSize: 18, fontWeight: '800', color: COLORS.deepCharcoal, marginTop: 2 },
  sectionHeading: { fontSize: 15, fontWeight: '800', color: COLORS.deepCharcoal, marginBottom: 10 },
  jobId: { fontSize: 12, fontWeight: '800', color: COLORS.champagneGold },
  jobRoute: { fontSize: 14, fontWeight: '700', color: COLORS.deepCharcoal, marginTop: 2 },
  jobTotal: { fontSize: 17, fontWeight: '800', color: COLORS.deepCharcoal },
  breakdown: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: COLORS.border },
  compText: { fontSize: 11, color: COLORS.mutedText },
});
