import React from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { COLORS } from './src/theme/colors';
import { DriverProvider, useDriver } from './src/context/DriverContext';
import AuthScreen from './src/screens/AuthScreen';
import OffersScreen from './src/screens/OffersScreen';
import ActiveJobScreen from './src/screens/ActiveJobScreen';
import EarningsScreen from './src/screens/EarningsScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import { logInfo } from './src/utils/logger';

const Tab = createBottomTabNavigator();

function DriverNavigator() {
  const { booting, driver, isApproved, activeJob } = useDriver();
  const insets = useSafeAreaInsets();

  if (booting) {
    return (
      <View style={styles.bootWrap}>
        <ActivityIndicator size="large" color={COLORS.champagneGold} />
        <Text style={styles.bootText}>ZANEZION DRIVER</Text>
      </View>
    );
  }

  if (!driver || !isApproved) {
    return <AuthScreen />;
  }

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.champagneGold,
        tabBarInactiveTintColor: COLORS.mutedText,
        tabBarStyle: {
          backgroundColor: COLORS.pureWhite,
          borderTopColor: COLORS.border,
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
        tabBarIcon: ({ color, size, focused }) => {
          const icons = {
            Offers: focused ? 'briefcase' : 'briefcase-outline',
            'Active Job': focused ? 'navigate' : 'navigate-outline',
            Earnings: focused ? 'wallet' : 'wallet-outline',
            Profile: focused ? 'person' : 'person-outline',
          };
          return <Ionicons name={icons[route.name] || 'ellipse'} size={size} color={color} />;
        },
      })}
      screenListeners={{
        tabPress: (e) => {
          logInfo('NAV', `Tab pressed: ${e.target}`);
        },
      }}
    >
      <Tab.Screen name="Offers" component={OffersScreen} />
      <Tab.Screen
        name="Active Job"
        component={ActiveJobScreen}
        options={activeJob ? { tabBarBadge: '1', tabBarBadgeStyle: { backgroundColor: COLORS.richBlack, color: COLORS.pureWhite } } : undefined}
      />
      <Tab.Screen name="Earnings" component={EarningsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" backgroundColor={COLORS.warmIvory} />
      <DriverProvider>
        <NavigationContainer>
          <DriverNavigator />
        </NavigationContainer>
      </DriverProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  bootWrap: {
    flex: 1,
    backgroundColor: COLORS.warmIvory,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  bootText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 3,
    color: COLORS.deepCharcoal,
  },
});
