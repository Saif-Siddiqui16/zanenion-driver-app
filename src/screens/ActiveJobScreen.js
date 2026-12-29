import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  TextInput,
  Linking,
  Alert,
  Animated,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { COLORS } from '../theme/colors';
import { useDriver, JOB_STATES } from '../context/DriverContext';
import AnimatedCard from '../components/AnimatedCard';
import PrimaryButton from '../components/PrimaryButton';
import StatusBadge from '../components/StatusBadge';
import RouteMapPreview from '../components/RouteMapPreview';
import SignaturePad from '../components/SignaturePad';
import { logInfo, logError } from '../utils/logger';

export default function ActiveJobScreen({ navigation }) {
  const { activeJob, gpsStatus, transitionJobState, completeDelivery, reportJobProblem } = useDriver();

  const [itemsVerified, setItemsVerified] = useState(false);
  const [goodCondition, setGoodCondition] = useState(false);
  const [receiptAttached, setReceiptAttached] = useState(false);
  const [discrepancyNote, setDiscrepancyNote] = useState('');
  const [pickupPhotos, setPickupPhotos] = useState([]);

  const [podOtp, setPodOtp] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [podPhoto, setPodPhoto] = useState(null);
  const [hasSignature, setHasSignature] = useState(false);
  const [issueText, setIssueText] = useState('');
  const [showIssueBox, setShowIssueBox] = useState(false);

  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!activeJob) return;
    let target = 0.15;
    if (activeJob.state === JOB_STATES.AT_PICKUP) target = 0.35;
    else if (activeJob.state === JOB_STATES.PICKED_UP) target = 0.55;
    else if (activeJob.state === JOB_STATES.IN_TRANSIT) target = 0.75;
    else if (activeJob.state === JOB_STATES.APPROACHING) target = 0.9;
    else if (activeJob.state === JOB_STATES.DELIVERED) target = 1;

    Animated.timing(progressAnim, {
      toValue: target,
      duration: 450,
      useNativeDriver: false,
    }).start();
  }, [activeJob?.state, progressAnim]);

  if (!activeJob) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.emptyWrap}>
          <AnimatedCard>
            <Text style={styles.eyebrow}>ZANEZION DRIVER</Text>
            <Text style={styles.title}>No Active Job</Text>
            <Text style={styles.emptySub}>
              Accept a delivery offer from the Offers tab to start pickup and live delivery tracking.
            </Text>
            <PrimaryButton
              title="Browse Offers"
              onPress={() => navigation.navigate('Offers')}
              style={{ marginTop: 16 }}
            />
          </AnimatedCard>
        </View>
      </SafeAreaView>
    );
  }

  const openMaps = (address) => {
    const q = encodeURIComponent(address || 'Nassau, Bahamas');
    const url = Platform.OS === 'ios' ? `http://maps.apple.com/?daddr=${q}` : `https://www.google.com/maps/dir/?api=1&destination=${q}`;
    logInfo('NAVIGATION', `Opening external maps for: ${address}`);
    Linking.openURL(url).catch((e) => logError('MAPS', 'Failed opening maps', e?.message));
  };

  const contactCustomerMasked = () => {
    const tel = activeJob.customerPhoneMasked || '+12425550100';
    logInfo('CONTACT', `Calling masked customer channel ${tel}`);
    Linking.openURL(`tel:${tel.replace(/[^+\d]/g, '')}`).catch(() => {
      Alert.alert('Masked Contact', `Contact ${activeJob.customerFirstName} via ${tel}`);
    });
  };

  const capturePhoto = async (purpose) => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        const lib = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!lib.granted) {
          Alert.alert('Permission Required', 'Allow camera or photo access to capture proof.');
          return;
        }
        const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
        if (!res.canceled && res.assets?.[0]) {
          if (purpose === 'pickup') setPickupPhotos((p) => [...p, res.assets[0].uri]);
          else setPodPhoto(res.assets[0].uri);
          logInfo('PHOTO', `Captured ${purpose} photo from library`);
        }
        return;
      }
      const res = await ImagePicker.launchCameraAsync({ quality: 0.6 });
      if (!res.canceled && res.assets?.[0]) {
        if (purpose === 'pickup') setPickupPhotos((p) => [...p, res.assets[0].uri]);
        else setPodPhoto(res.assets[0].uri);
        logInfo('PHOTO', `Captured ${purpose} photo via camera`);
      }
    } catch (e) {
      logError('PHOTO', 'Failed capturing photo', e?.message);
    }
  };

  const handleConfirmPickup = async () => {
    if (!itemsVerified || !goodCondition) {
      Alert.alert('Pickup Checklist', 'Please confirm item count and good condition before pickup.');
      return;
    }
    await transitionJobState(JOB_STATES.IN_TRANSIT, {
      pickupPhotos,
      pickupChecklist: { itemsVerified, goodCondition, receiptAttached },
      discrepancyNote,
    });
  };

  const handleCompletePod = async () => {
    if (!recipientName.trim()) {
      Alert.alert('Recipient Required', 'Enter the recipient name for Proof of Delivery.');
      return;
    }
    await completeDelivery({
      otp: podOtp.trim() || null,
      recipientName: recipientName.trim(),
      hasSignature,
      photoUri: podPhoto,
      coords: gpsStatus.coords,
      completedAt: new Date().toISOString(),
    });
  };

  const handleReportIssue = async () => {
    if (!issueText.trim()) {
      Alert.alert('Reason Required', 'Describe the delivery/pickup issue.');
      return;
    }
    await reportJobProblem(issueText.trim());
    setShowIssueBox(false);
    setIssueText('');
    Alert.alert('Issue Reported', 'Dispatcher has been alerted and GPS sharing paused.');
  };

  const isPrePickup =
    activeJob.state === JOB_STATES.DRIVER_ASSIGNED ||
    activeJob.state === JOB_STATES.DRIVER_EN_ROUTE_TO_PICKUP;
  const isAtPickup = activeJob.state === JOB_STATES.AT_PICKUP;
  const isInTransit =
    activeJob.state === JOB_STATES.PICKED_UP || activeJob.state === JOB_STATES.IN_TRANSIT;
  const isApproaching = activeJob.state === JOB_STATES.APPROACHING;

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 24}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[styles.container, { paddingBottom: 120 }]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={true}
        >
        <View style={styles.header}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.eyebrow}>JOB #{activeJob.orderNumber}</Text>
            <Text style={styles.title}>{activeJob.orderType}</Text>
          </View>
          <Text style={[styles.payout, { flexShrink: 0 }]}>${activeJob.expectedPayout.toFixed(2)}</Text>
        </View>

        {/* Progress Bar */}
        <AnimatedCard style={{ marginBottom: 14 }}>
          <View style={styles.rowBetween}>
            <StatusBadge label={activeJob.state.replace(/_/g, ' ')} />
            <Text style={styles.gpsLabel}>
              {gpsStatus.active ? 'GPS Active (Job Only)' : 'Text Status Mode'}
            </Text>
          </View>
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
          </View>
          <View style={styles.progressSteps}>
            <Text style={styles.stepText}>Assigned</Text>
            <Text style={styles.stepText}>Picked Up</Text>
            <Text style={styles.stepText}>En Route</Text>
            <Text style={styles.stepText}>Delivered</Text>
          </View>
        </AnimatedCard>

        {/* Embedded Route Map / Fallback */}
        <RouteMapPreview activeJob={activeJob} gpsStatus={gpsStatus} />

        {/* Route & Order Summary */}
        <AnimatedCard style={{ marginBottom: 14 }}>
          <Text style={styles.sectionLabel}>PICKUP</Text>
          <Text style={styles.addressText}>{activeJob.pickupZone}</Text>
          <Text style={styles.subText}>{activeJob.pickupAddress} • {activeJob.pickupDistanceLabel}</Text>

          <Text style={[styles.sectionLabel, { marginTop: 12 }]}>DROP-OFF ({activeJob.customerFirstName})</Text>
          <Text style={styles.addressText}>{activeJob.dropoffZone}</Text>
          <Text style={styles.subText}>{activeJob.dropoffAddress} • {activeJob.dropoffDistanceLabel}</Text>

          <View style={styles.metaRow}>
            <Text style={styles.metaPill}>Items: {activeJob.itemCount}</Text>
            <Text style={styles.metaPill}>POD: {activeJob.podMethod}</Text>
          </View>

          <View style={styles.rowGap}>
            <PrimaryButton
              title={isPrePickup || isAtPickup ? 'Navigate to Pickup' : 'Navigate to Drop-off'}
              onPress={() => openMaps(isPrePickup || isAtPickup ? activeJob.pickupAddress : activeJob.dropoffAddress)}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              title="Contact Customer"
              variant="secondary"
              onPress={contactCustomerMasked}
              style={{ flex: 1 }}
            />
          </View>
        </AnimatedCard>

        {/* Stage 1: En route to Pickup */}
        {isPrePickup && (
          <AnimatedCard>
            <Text style={styles.cardHeading}>Head to Pickup Location</Text>
            <Text style={styles.subText}>Tap below once you arrive at {activeJob.pickupZone}.</Text>
            <PrimaryButton
              title="Arrived at Pickup"
              onPress={() => transitionJobState(JOB_STATES.AT_PICKUP)}
              style={{ marginTop: 14 }}
            />
          </AnimatedCard>
        )}

        {/* Stage 2: Pickup Confirmation & Checklist */}
        {isAtPickup && (
          <AnimatedCard>
            <Text style={styles.cardHeading}>Pickup Confirmation</Text>
            <Text style={styles.subText}>Capture items/receipt and complete checklist before departure.</Text>

            <PrimaryButton
              title={`Take Pickup Photo (${pickupPhotos.length} attached)`}
              variant="secondary"
              onPress={() => capturePhoto('pickup')}
              style={{ marginTop: 12 }}
            />

            <Pressable onPress={() => setItemsVerified(!itemsVerified)} style={styles.checkRow}>
              <View style={[styles.checkbox, itemsVerified && styles.checkboxChecked]}>
                {itemsVerified && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <Text style={styles.checkLabel}>Order items verified ({activeJob.itemCount})</Text>
            </Pressable>

            <Pressable onPress={() => setGoodCondition(!goodCondition)} style={styles.checkRow}>
              <View style={[styles.checkbox, goodCondition && styles.checkboxChecked]}>
                {goodCondition && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <Text style={styles.checkLabel}>Items in good condition</Text>
            </Pressable>

            <Pressable onPress={() => setReceiptAttached(!receiptAttached)} style={styles.checkRow}>
              <View style={[styles.checkbox, receiptAttached && styles.checkboxChecked]}>
                {receiptAttached && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <Text style={styles.checkLabel}>Receipt / Order confirmation attached</Text>
            </Pressable>

            <TextInput
              value={discrepancyNote}
              onChangeText={setDiscrepancyNote}
              placeholder="Discrepancy note (optional)"
              placeholderTextColor={COLORS.mutedText}
              style={styles.input}
            />

            <PrimaryButton
              title="Confirm Pickup"
              onPress={handleConfirmPickup}
              style={{ marginTop: 14 }}
            />
          </AnimatedCard>
        )}

        {/* Stage 3: Active Delivery / En Route */}
        {isInTransit && (
          <AnimatedCard>
            <Text style={styles.cardHeading}>Active Delivery in Transit</Text>
            <Text style={styles.subText}>
              {gpsStatus.coords
                ? `Live GPS: ${gpsStatus.coords.latitude.toFixed(4)}, ${gpsStatus.coords.longitude.toFixed(4)}`
                : 'Sharing active-job status updates with customer.'}
            </Text>
            <PrimaryButton
              title="Arrived at Drop-off"
              onPress={() => transitionJobState(JOB_STATES.APPROACHING)}
              style={{ marginTop: 14 }}
            />
          </AnimatedCard>
        )}

        {/* Stage 4: Proof of Delivery */}
        {isApproaching && (
          <AnimatedCard>
            <Text style={styles.cardHeading}>Proof of Delivery</Text>
            <Text style={styles.subText}>Complete recipient verification to close job and stop GPS.</Text>

            <Text style={styles.label}>RECIPIENT NAME *</Text>
            <TextInput
              value={recipientName}
              onChangeText={setRecipientName}
              placeholder="Who received the order?"
              placeholderTextColor={COLORS.mutedText}
              style={styles.input}
            />

            <Text style={styles.label}>DELIVERY OTP / CODE (IF APPLICABLE)</Text>
            <TextInput
              value={podOtp}
              onChangeText={setPodOtp}
              placeholder="e.g. 4821"
              placeholderTextColor={COLORS.mutedText}
              keyboardType="number-pad"
              style={styles.input}
            />

            <SignaturePad onChange={setHasSignature} />

            <PrimaryButton
              title={podPhoto ? 'Delivery Photo Attached ✓' : 'Capture Delivery Photo'}
              variant="secondary"
              onPress={() => capturePhoto('pod')}
              style={{ marginTop: 12 }}
            />

            <PrimaryButton
              title="Complete Delivery"
              onPress={handleCompletePod}
              style={{ marginTop: 12 }}
            />
          </AnimatedCard>
        )}

        {/* Report Issue */}
        <View style={{ marginTop: 14 }}>
          {!showIssueBox ? (
            <PrimaryButton
              title="Report an Issue"
              variant="danger"
              onPress={() => setShowIssueBox(true)}
            />
          ) : (
            <AnimatedCard>
              <Text style={styles.cardHeading}>Report Delivery Exception</Text>
              <TextInput
                value={issueText}
                onChangeText={setIssueText}
                placeholder="Wrong address, damaged item, no-show..."
                placeholderTextColor={COLORS.mutedText}
                multiline
                style={[styles.input, { minHeight: 70 }]}
              />
              <View style={styles.rowGap}>
                <PrimaryButton
                  title="Cancel"
                  variant="secondary"
                  onPress={() => setShowIssueBox(false)}
                  style={{ flex: 1 }}
                />
                <PrimaryButton
                  title="Submit Issue"
                  variant="danger"
                  onPress={handleReportIssue}
                  style={{ flex: 1 }}
                />
              </View>
            </AnimatedCard>
          )}
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.warmIvory },
  container: { padding: 18, paddingBottom: 36 },
  emptyWrap: { flex: 1, padding: 20, justifyContent: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  eyebrow: { fontSize: 10, fontWeight: '800', color: COLORS.champagneGold, letterSpacing: 1.6 },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.deepCharcoal, marginTop: 2 },
  payout: { fontSize: 22, fontWeight: '800', color: COLORS.deepCharcoal },
  emptySub: { fontSize: 13, color: COLORS.mutedText, marginTop: 6, lineHeight: 20 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gpsLabel: { fontSize: 11, fontWeight: '700', color: COLORS.champagneGold },
  progressTrack: {
    height: 6,
    backgroundColor: COLORS.softSand,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 12,
  },
  progressFill: { height: '100%', backgroundColor: COLORS.champagneGold, borderRadius: 999 },
  progressSteps: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  stepText: { fontSize: 10, fontWeight: '700', color: COLORS.mutedText },
  sectionLabel: { fontSize: 9, fontWeight: '800', color: COLORS.mutedText, letterSpacing: 1 },
  addressText: { fontSize: 15, fontWeight: '800', color: COLORS.deepCharcoal, marginTop: 2 },
  subText: { fontSize: 12, color: COLORS.mutedText, marginTop: 2, lineHeight: 18 },
  metaRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  metaPill: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.deepCharcoal,
    backgroundColor: COLORS.softSand,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  rowGap: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cardHeading: { fontSize: 16, fontWeight: '800', color: COLORS.deepCharcoal },
  checkRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 10 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.deepCharcoal,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.pureWhite,
  },
  checkboxChecked: { backgroundColor: COLORS.richBlack, borderColor: COLORS.champagneGold },
  checkmark: { color: COLORS.pureWhite, fontSize: 13, fontWeight: '800' },
  checkLabel: { fontSize: 13, fontWeight: '600', color: COLORS.deepCharcoal, flex: 1 },
  label: { fontSize: 10, fontWeight: '800', color: COLORS.mutedText, letterSpacing: 1, marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.warmIvory,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.deepCharcoal,
    marginTop: 8,
  },
});
