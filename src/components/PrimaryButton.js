import React, { useRef } from 'react';
import { Animated, Pressable, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { COLORS } from '../theme/colors';

export default function PrimaryButton({
  title,
  onPress,
  variant = 'primary', // 'primary' (Rich Black + White text) | 'secondary' (White + Charcoal border) | 'danger'
  disabled = false,
  loading = false,
  style,
  textStyle,
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scale, {
      toValue: 0.97,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      friction: 5,
      useNativeDriver: true,
    }).start();
  };

  const isSecondary = variant === 'secondary';
  const isDanger = variant === 'danger';

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled || loading}
        style={[
          styles.base,
          isSecondary ? styles.secondary : isDanger ? styles.danger : styles.primary,
          (disabled || loading) && styles.disabled,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={isSecondary ? COLORS.deepCharcoal : COLORS.pureWhite} size="small" />
        ) : (
          <Text
            style={[
              styles.text,
              isSecondary && styles.secondaryText,
              isDanger && styles.dangerText,
              textStyle,
            ]}
          >
            {title}
          </Text>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: COLORS.richBlack,
    borderWidth: 1,
    borderColor: COLORS.champagneGold,
  },
  secondary: {
    backgroundColor: COLORS.pureWhite,
    borderWidth: 1,
    borderColor: COLORS.deepCharcoal,
  },
  danger: {
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  disabled: {
    opacity: 0.45,
  },
  text: {
    color: COLORS.pureWhite,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  secondaryText: {
    color: COLORS.deepCharcoal,
  },
  dangerText: {
    color: COLORS.danger,
  },
});
