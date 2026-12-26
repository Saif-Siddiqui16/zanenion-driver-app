import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet, Dimensions } from 'react-native';
import { COLORS } from '../theme/colors';

const { width } = Dimensions.get('window');

export default function LuxuryBackground({ children }) {
  const sweepX = useRef(new Animated.Value(-width)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sweepX, {
          toValue: width,
          duration: 3600,
          useNativeDriver: true,
        }),
        Animated.delay(2400),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [sweepX]);

  return (
    <View style={styles.root}>
      {/* Top Rich Black luxury hospitality hero backdrop */}
      <View style={styles.heroBackdrop}>
        <View style={styles.heroAccentLine} />
        <Animated.View
          pointerEvents="none"
          style={[styles.goldSweep, { transform: [{ translateX: sweepX }] }]}
        />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.warmIvory,
  },
  heroBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 270,
    backgroundColor: COLORS.richBlack,
    overflow: 'hidden',
  },
  heroAccentLine: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: COLORS.champagneGold,
    opacity: 0.85,
  },
  goldSweep: {
    position: 'absolute',
    bottom: 0,
    width: 120,
    height: 2,
    backgroundColor: COLORS.pureWhite,
    opacity: 0.75,
  },
});
