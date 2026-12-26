import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS } from '../theme/colors';

const STATUS_MAP = {
  approved: { bg: COLORS.successBg, text: COLORS.success, border: '#B9DEC8' },
  delivered: { bg: COLORS.successBg, text: COLORS.success, border: '#B9DEC8' },
  paid: { bg: COLORS.successBg, text: COLORS.success, border: '#B9DEC8' },
  pending: { bg: COLORS.warningBg, text: COLORS.warning, border: '#EAD4A4' },
  pending_review: { bg: COLORS.warningBg, text: COLORS.warning, border: '#EAD4A4' },
  problem: { bg: COLORS.dangerBg, text: COLORS.danger, border: '#EBBBBB' },
  rejected: { bg: COLORS.dangerBg, text: COLORS.danger, border: '#EBBBBB' },
};

export default function StatusBadge({ label, statusKey }) {
  const key = String(statusKey || label || '').toLowerCase().replace(/\s+/g, '_');
  const tone = STATUS_MAP[key] || {
    bg: COLORS.softSand,
    text: COLORS.deepCharcoal,
    border: COLORS.champagneGold,
  };

  return (
    <View style={[styles.badge, { backgroundColor: tone.bg, borderColor: tone.border }]}>
      <Text style={[styles.text, { color: tone.text }]}>{String(label || '').toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
});
