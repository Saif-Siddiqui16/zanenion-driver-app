import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, PanResponder, Pressable } from 'react-native';
import { COLORS } from '../theme/colors';

/**
 * Lightweight touch signature pad using built-in PanResponder.
 * Renders captured strokes as connected line segments with zero native dependencies.
 */
export default function SignaturePad({ onChange, height = 140 }) {
  const [strokes, setStrokes] = useState([]);
  const currentStrokeRef = useRef([]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        const pt = { x: locationX, y: locationY };
        currentStrokeRef.current = [pt];
        setStrokes((prev) => [...prev, [pt]]);
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        const pt = { x: locationX, y: locationY };
        currentStrokeRef.current = [...currentStrokeRef.current, pt];
        setStrokes((prev) => {
          const next = prev.slice(0, -1);
          return [...next, currentStrokeRef.current];
        });
      },
      onPanResponderRelease: () => {
        const hasSignature = currentStrokeRef.current.length > 0;
        if (hasSignature && onChange) {
          onChange(true);
        }
      },
    })
  ).current;

  const handleClear = () => {
    currentStrokeRef.current = [];
    setStrokes([]);
    if (onChange) onChange(false);
  };

  const renderSegments = (pts, strokeIdx) => {
    if (pts.length === 1) {
      return (
        <View
          key={`dot-${strokeIdx}`}
          style={[styles.dot, { left: pts[0].x - 1.5, top: pts[0].y - 1.5 }]}
        />
      );
    }
    return pts.slice(1).map((p2, idx) => {
      const p1 = pts[idx];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const length = Math.sqrt(dx * dx + dy * dy);
      if (length < 0.5) return null;
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      const cx = (p1.x + p2.x) / 2;
      const cy = (p1.y + p2.y) / 2;
      return (
        <View
          key={`seg-${strokeIdx}-${idx}`}
          style={[
            styles.segment,
            {
              width: length + 1.5,
              left: cx - (length + 1.5) / 2,
              top: cy - 1.25,
              transform: [{ rotate: `${angle}deg` }],
            },
          ]}
        />
      );
    });
  };

  const isEmpty = strokes.length === 0;

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>RECIPIENT SIGNATURE</Text>
        {!isEmpty && (
          <Pressable onPress={handleClear} hitSlop={8}>
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
        )}
      </View>
      <View style={[styles.pad, { height }]} {...panResponder.panHandlers}>
        {isEmpty && <Text style={styles.placeholder}>Sign here with finger</Text>}
        {strokes.map((pts, idx) => renderSegments(pts, idx))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 12 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.mutedText,
    letterSpacing: 1,
  },
  clearText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.danger,
  },
  pad: {
    backgroundColor: COLORS.warmIvory,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholder: {
    fontSize: 12,
    color: COLORS.mutedText,
    fontStyle: 'italic',
  },
  segment: {
    position: 'absolute',
    height: 2.5,
    backgroundColor: COLORS.deepCharcoal,
    borderRadius: 2,
  },
  dot: {
    position: 'absolute',
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: COLORS.deepCharcoal,
  },
});
