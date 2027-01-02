import React from 'react';
import { View, Text, ActivityIndicator, StyleSheet, Image, Pressable } from 'react-native';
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
        <Image source={require('./assets/logo.png')} style={styles.bootLogo} resizeMode="cover" />
        <Text style={styles.bootText}>ZANEZION</Text>
        <Text style={styles.bootSub}>DRIVER NETWORK</Text>
        <ActivityIndicator size="small" color={COLORS.champagneGold} style={{ marginTop: 12 }} />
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

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Unexpected startup error',
    };
  }

  componentDidCatch(error, info) {
    console.error('[ZANEZION_DRIVER][ERROR_BOUNDARY]', error?.message || error, info?.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorWrap}>
          <Text style={styles.errorTitle}>ZANEZION</Text>
          <Text style={styles.errorSub}>Something went wrong while loading the app.</Text>
          <Text style={styles.errorDetail}>{this.state.message}</Text>
          <Pressable
            style={styles.retryBtn}
            onPress={() => this.setState({ hasError: false, message: '' })}
          >
            <Text style={styles.retryBtnText}>Retry</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <StatusBar style="dark" backgroundColor={COLORS.warmIvory} />
        <DriverProvider>
          <NavigationContainer>
            <DriverNavigator />
          </NavigationContainer>
        </DriverProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  bootWrap: {
    flex: 1,
    backgroundColor: COLORS.richBlack,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bootLogo: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    borderColor: COLORS.champagneGold,
    marginBottom: 8,
  },
  bootText: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 5,
    color: COLORS.pureWhite,
  },
  bootSub: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 3,
    color: COLORS.champagneGold,
  },
  errorWrap: {
    flex: 1,
    backgroundColor: COLORS.richBlack,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 5,
    color: COLORS.pureWhite,
  },
  errorSub: {
    fontSize: 14,
    color: COLORS.warmIvory,
    textAlign: 'center',
  },
  errorDetail: {
    fontSize: 12,
    color: COLORS.champagneGold,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 8,
    backgroundColor: COLORS.champagneGold,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryBtnText: {
    color: COLORS.richBlack,
    fontWeight: '700',
    fontSize: 14,
  },
});
