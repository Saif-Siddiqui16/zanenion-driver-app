import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';

let MapView = null;
let Marker = null;
let mapsLoaded = false;

function loadMapsModule() {
  if (mapsLoaded) return Boolean(MapView);
  mapsLoaded = true;
  if (Platform.OS === 'web') return false;
  try {
    const maps = require('react-native-maps');
    MapView = maps.default || null;
    Marker = maps.Marker || null;
    return Boolean(MapView);
  } catch (_) {
    MapView = null;
    Marker = null;
    return false;
  }
}

/**
 * Embedded route map for active deliveries.
 * Uses react-native-maps lazily when coordinates are available, with a text-status & coordinate fallback.
 */
export default function RouteMapPreview({ activeJob, gpsStatus }) {
  const coords = gpsStatus?.coords;
  const hasCoords = Boolean(coords?.latitude && coords?.longitude);

  if (hasCoords && loadMapsModule()) {
    return (
      <View style={styles.mapWrap}>
        <MapView
          style={styles.map}
          initialRegion={{
            latitude: coords.latitude,
            longitude: coords.longitude,
            latitudeDelta: 0.03,
            longitudeDelta: 0.03,
          }}
          showsUserLocation={true}
        >
          {Marker && (
            <Marker
              coordinate={{ latitude: coords.latitude, longitude: coords.longitude }}
              title="Your Location"
              description={`ETA ${activeJob?.estimatedMinutes || 15} min`}
            />
          )}
        </MapView>
        <View style={styles.etaBadge}>
          <Ionicons name="time-outline" size={14} color={COLORS.champagneGold} />
          <Text style={styles.etaText}>ETA: {activeJob?.estimatedMinutes || 15} min</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.fallbackBox}>
      <View style={styles.fallbackTop}>
        <View style={styles.pinRow}>
          <Ionicons name="storefront-outline" size={16} color={COLORS.deepCharcoal} />
          <Text style={styles.zoneText} numberOfLines={1}>
            {activeJob?.pickupZone || 'Pickup'}
          </Text>
        </View>
        <View style={styles.connector}>
          <View style={styles.dashedLine} />
          <View style={styles.vehiclePill}>
            <Ionicons name="car-sport" size={14} color={COLORS.pureWhite} />
          </View>
          <View style={styles.dashedLine} />
        </View>
        <View style={styles.pinRow}>
          <Ionicons name="location" size={16} color={COLORS.champagneGold} />
          <Text style={styles.zoneText} numberOfLines={1}>
            {activeJob?.dropoffZone || 'Drop-off'}
          </Text>
        </View>
      </View>
      <View style={styles.fallbackFooter}>
        <Text style={styles.gpsText}>
          {hasCoords
            ? `GPS: ${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`
            : 'Text Status Mode (GPS unavailable)'}
        </Text>
        <Text style={styles.etaFallback}>ETA: {activeJob?.estimatedMinutes || 15} min</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mapWrap: {
    height: 170,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  map: {
    width: '100%',
    height: '100%',
  },
  etaBadge: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.richBlack,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  etaText: {
    color: COLORS.pureWhite,
    fontSize: 11,
    fontWeight: '800',
  },
  fallbackBox: {
    backgroundColor: COLORS.softSand,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  fallbackTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  pinRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  zoneText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.deepCharcoal,
    flexShrink: 1,
  },
  connector: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 72,
  },
  dashedLine: {
    flex: 1,
    height: 2,
    backgroundColor: COLORS.champagneGold,
  },
  vehiclePill: {
    backgroundColor: COLORS.richBlack,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 999,
  },
  fallbackFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  gpsText: {
    fontSize: 11,
    color: COLORS.mutedText,
    fontWeight: '600',
  },
  etaFallback: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.deepCharcoal,
  },
});
