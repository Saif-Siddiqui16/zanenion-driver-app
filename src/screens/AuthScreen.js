import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Alert,
  Animated,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { useDriver, REQUIRED_DOCS } from '../context/DriverContext';
import LuxuryBackground from '../components/LuxuryBackground';
import AnimatedCard from '../components/AnimatedCard';
import PrimaryButton from '../components/PrimaryButton';
import StatusBadge from '../components/StatusBadge';
import { logInfo, logError } from '../utils/logger';

export default function AuthScreen() {
  const { driver, isApproved, documents, signIn, registerDriver, uploadDocument, signOut } =
    useDriver();

  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicleType, setVehicleType] = useState('Sedan / Compact');
  const [plateNumber, setPlateNumber] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [nibNumber, setNibNumber] = useState('');
  const [loading, setLoading] = useState(false);

  const crestScale = useRef(new Animated.Value(0.88)).current;
  const crestOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(crestScale, {
        toValue: 1,
        friction: 7,
        tension: 55,
        useNativeDriver: true,
      }),
      Animated.timing(crestOpacity, {
        toValue: 1,
        duration: 420,
        useNativeDriver: true,
      }),
    ]).start();
  }, [crestScale, crestOpacity]);

  const pickDocumentImage = async (docKey, docLabel) => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Required', `Allow photo access to upload your ${docLabel}.`);
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
      });
      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        await uploadDocument(docKey, {
          uri: asset.uri,
          name: asset.fileName || `${docKey}.jpg`,
        });
      }
    } catch (err) {
      logError('DOC_PICK', `Error picking ${docKey}`, err?.message);
    }
  };

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Required', 'Enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      await signIn(email, password);
    } catch (err) {
      Alert.alert('Sign In Failed', err?.response?.data?.message || err?.message || 'Check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    const digitsOnly = phone.replace(/[^0-9]/g, '');
    if (!name.trim() || !email.trim() || !digitsOnly || !password || !plateNumber.trim()) {
      Alert.alert('Missing Details', 'Complete all personal and vehicle fields.');
      return;
    }
    const missing = REQUIRED_DOCS.filter((d) => d.required && !documents[d.key]);
    if (missing.length > 0) {
      Alert.alert('Documents Required', `Please upload: ${missing.map((m) => m.label).join(', ')}`);
      return;
    }
    setLoading(true);
    try {
      await registerDriver({
        name,
        email,
        phone: `+${digitsOnly}`,
        password,
        vehicleType,
        plateNumber,
        bankName,
        accountNumber,
        nibNumber,
        docs: documents,
      });
      logInfo('ONBOARDING', 'Driver registration submitted');
    } catch (err) {
      Alert.alert('Submission Error', err?.response?.data?.message || err?.message || 'Could not submit application.');
    } finally {
      setLoading(false);
    }
  };

  if (driver && !isApproved) {
    return (
      <LuxuryBackground>
        <SafeAreaView style={styles.safe}>
          <ScrollView contentContainerStyle={styles.container}>
            <View style={styles.heroContent}>
              <View style={styles.crestOuter}>
                <Image
                  source={require('../../assets/logo.png')}
                  style={{ width: 64, height: 64, borderRadius: 32 }}
                  resizeMode="cover"
                />
              </View>
              <Text style={styles.heroTitle}>ZANEZION</Text>
              <Text style={styles.heroSub}>INDEPENDENT DRIVER PORTAL</Text>
            </View>

            <AnimatedCard style={styles.elevatedCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardHeading}>Application Under Review</Text>
                <StatusBadge label="Pending Review" statusKey="pending_review" />
              </View>
              <Text style={styles.bodyText}>
                Thank you, {driver.name || driver.email}. An administrator must verify your Passport, NIB Card, Police Record, and vehicle documents before you can go online.
              </Text>

              <View style={styles.docList}>
                {REQUIRED_DOCS.map((doc) => {
                  const uploaded = Boolean(documents[doc.key]);
                  return (
                    <View key={doc.key} style={styles.docRow}>
                      <Text style={styles.docLabel}>{doc.label}</Text>
                      <Text style={[styles.docStatus, { color: uploaded ? COLORS.success : COLORS.warning }]}>
                        {uploaded ? 'Uploaded ✓' : 'Required'}
                      </Text>
                    </View>
                  );
                })}
              </View>

              <PrimaryButton
                title="Sign Out"
                variant="secondary"
                onPress={signOut}
                style={{ marginTop: 16 }}
              />
            </AnimatedCard>
          </ScrollView>
        </SafeAreaView>
      </LuxuryBackground>
    );
  }

  return (
    <LuxuryBackground>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 16 : 0}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={[styles.container, { paddingBottom: 140 }]}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets={true}
          >
            {/* Hero Header on Rich Black */}
            <Animated.View style={[styles.heroContent, { opacity: crestOpacity, transform: [{ scale: crestScale }] }]}>
              <View style={styles.crestOuter}>
                <Image
                  source={require('../../assets/logo.png')}
                  style={{ width: 64, height: 64, borderRadius: 32 }}
                  resizeMode="cover"
                />
              </View>
              <Text style={styles.heroTitle}>ZANEZION</Text>
              <Text style={styles.heroSub}>THE BAHAMAS  •  DRIVER NETWORK</Text>
              <Text style={styles.heroTagline}>Precision Behind Every Delivery.</Text>
            </Animated.View>

            {/* Floating Pure White Card */}
            <AnimatedCard style={styles.elevatedCard}>
              <View style={styles.segmentWrap}>
                <Pressable
                  onPress={() => setMode('login')}
                  style={[styles.segmentBtn, mode === 'login' && styles.segmentActive]}
                >
                  <Text style={[styles.segmentText, mode === 'login' && styles.segmentActiveText]}>Sign In</Text>
                </Pressable>
                <Pressable
                  onPress={() => setMode('signup')}
                  style={[styles.segmentBtn, mode === 'signup' && styles.segmentActive]}
                >
                  <Text style={[styles.segmentText, mode === 'signup' && styles.segmentActiveText]}>Driver Apply</Text>
                </Pressable>
              </View>

              {mode === 'login' ? (
                <View>
                  <Text style={styles.cardHeading}>Welcome Back</Text>
                  <Text style={styles.helperText}>Sign in with your approved ZaneZion driver credentials.</Text>

                  <Text style={styles.label}>EMAIL ADDRESS</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons name="mail-outline" size={18} color={COLORS.champagneGold} style={styles.inputIcon} />
                    <TextInput
                      value={email}
                      onChangeText={setEmail}
                      placeholder="driver@zanezion.com"
                      placeholderTextColor={COLORS.mutedText}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      style={styles.inputFlex}
                    />
                  </View>

                  <Text style={styles.label}>PASSWORD</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons name="lock-closed-outline" size={18} color={COLORS.champagneGold} style={styles.inputIcon} />
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      placeholder="••••••••"
                      placeholderTextColor={COLORS.mutedText}
                      secureTextEntry={!showPassword}
                      style={styles.inputFlex}
                    />
                    <Pressable onPress={() => setShowPassword(!showPassword)} hitSlop={8}>
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={18}
                        color={COLORS.mutedText}
                      />
                    </Pressable>
                  </View>

                  <PrimaryButton title="Sign In to Driver Portal" onPress={handleLogin} loading={loading} style={{ marginTop: 22 }} />

                  <View style={styles.footerNoteWrap}>
                    <Ionicons name="shield-checkmark-outline" size={14} color={COLORS.champagneGold} />
                    <Text style={styles.footerNote}>Encrypted ZaneZion Driver Session</Text>
                  </View>
                </View>
              ) : (
                <View>
                  <Text style={styles.cardHeading}>Driver Onboarding</Text>
                  <Text style={styles.helperText}>
                    Upload Passport, NIB Card, Police Record & vehicle details. Refrigerated trucks & Chauffeur rides are ZaneZion staff only.
                  </Text>

                  <Text style={styles.label}>FULL NAME *</Text>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder="Full legal name"
                    placeholderTextColor={COLORS.mutedText}
                    style={styles.input}
                  />

                  <Text style={styles.label}>EMAIL *</Text>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="email@example.com"
                    placeholderTextColor={COLORS.mutedText}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    style={styles.input}
                  />

                  <Text style={styles.label}>PHONE NUMBER *</Text>
                  <View style={styles.inputWrap}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: COLORS.deepCharcoal, marginRight: 6 }}>+</Text>
                    <TextInput
                      value={phone}
                      onChangeText={(t) => setPhone(t.replace(/[^0-9]/g, ''))}
                      placeholder="12425550100"
                      placeholderTextColor={COLORS.mutedText}
                      keyboardType="number-pad"
                      style={styles.inputFlex}
                    />
                  </View>

                  <Text style={styles.label}>PASSWORD *</Text>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Create password"
                    placeholderTextColor={COLORS.mutedText}
                    secureTextEntry
                    style={styles.input}
                  />

                  <Text style={styles.label}>VEHICLE TYPE *</Text>
                  <TextInput
                    value={vehicleType}
                    onChangeText={setVehicleType}
                    placeholder="Sedan / SUV / Van"
                    placeholderTextColor={COLORS.mutedText}
                    style={styles.input}
                  />

                  <Text style={styles.label}>LICENSE PLATE NUMBER *</Text>
                  <TextInput
                    value={plateNumber}
                    onChangeText={setPlateNumber}
                    placeholder="e.g. BS-4821"
                    placeholderTextColor={COLORS.mutedText}
                    autoCapitalize="characters"
                    style={styles.input}
                  />

                  <Text style={[styles.cardHeading, { marginTop: 18, fontSize: 15 }]}>
                    Payout & Tax Details
                  </Text>

                  <Text style={styles.label}>NIB NUMBER</Text>
                  <TextInput
                    value={nibNumber}
                    onChangeText={setNibNumber}
                    placeholder="NIB registration number"
                    placeholderTextColor={COLORS.mutedText}
                    style={styles.input}
                  />

                  <Text style={styles.label}>BANK NAME</Text>
                  <TextInput
                    value={bankName}
                    onChangeText={setBankName}
                    placeholder="e.g. Bank of The Bahamas"
                    placeholderTextColor={COLORS.mutedText}
                    style={styles.input}
                  />

                  <Text style={styles.label}>PAYOUT ACCOUNT NUMBER</Text>
                  <TextInput
                    value={accountNumber}
                    onChangeText={setAccountNumber}
                    placeholder="Account number for settlements"
                    placeholderTextColor={COLORS.mutedText}
                    keyboardType="number-pad"
                    style={styles.input}
                  />

                  <Text style={[styles.cardHeading, { marginTop: 18, fontSize: 15 }]}>
                    Required Verification Documents
                  </Text>
                  {REQUIRED_DOCS.map((doc) => {
                    const uploaded = documents[doc.key];
                    return (
                      <Pressable
                        key={doc.key}
                        onPress={() => pickDocumentImage(doc.key, doc.label)}
                        style={[styles.uploadBox, uploaded && styles.uploadBoxDone]}
                      >
                        <Text style={styles.uploadTitle}>{doc.label}</Text>
                        <Text style={[styles.uploadAction, uploaded && { color: COLORS.success }]}>
                          {uploaded ? 'Uploaded ✓ (Tap to replace)' : 'Upload Photo'}
                        </Text>
                      </Pressable>
                    );
                  })}

                  <PrimaryButton
                    title="Submit Driver Application"
                    onPress={handleRegister}
                    loading={loading}
                    style={{ marginTop: 18 }}
                  />
                </View>
              )}
            </AnimatedCard>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LuxuryBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  container: { paddingHorizontal: 18, paddingBottom: 40 },
  heroContent: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 28,
  },
  crestOuter: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: 'rgba(196, 164, 106, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  crestInner: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1A1A1A',
    borderWidth: 1.5,
    borderColor: COLORS.champagneGold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crestLetter: { color: COLORS.champagneGold, fontSize: 22, fontWeight: '800' },
  heroTitle: { fontSize: 24, fontWeight: '800', color: COLORS.warmIvory, letterSpacing: 5 },
  heroSub: { fontSize: 10, fontWeight: '700', color: COLORS.champagneGold, letterSpacing: 2, marginTop: 5 },
  heroTagline: { fontSize: 12, color: '#D6D0C4', marginTop: 6, fontStyle: 'italic' },
  elevatedCard: {
    borderRadius: 22,
    padding: 20,
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 5,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: COLORS.softSand,
    borderRadius: 12,
    padding: 4,
    marginBottom: 18,
  },
  segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  segmentActive: { backgroundColor: COLORS.pureWhite, borderWidth: 1, borderColor: COLORS.champagneGold },
  segmentText: { fontSize: 13, fontWeight: '600', color: COLORS.mutedText },
  segmentActiveText: { color: COLORS.deepCharcoal, fontWeight: '700' },
  cardHeading: { fontSize: 19, fontWeight: '800', color: COLORS.deepCharcoal, marginBottom: 4 },
  helperText: { fontSize: 12, color: COLORS.mutedText, lineHeight: 18, marginBottom: 10 },
  bodyText: { fontSize: 13, color: COLORS.deepCharcoal, lineHeight: 20, marginTop: 10 },
  label: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.mutedText,
    letterSpacing: 1,
    marginTop: 14,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warmIvory,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  inputIcon: { marginRight: 10 },
  inputFlex: {
    flex: 1,
    paddingVertical: 13,
    fontSize: 14,
    color: COLORS.deepCharcoal,
  },
  input: {
    backgroundColor: COLORS.warmIvory,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: COLORS.deepCharcoal,
  },
  footerNoteWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 16,
  },
  footerNote: { fontSize: 11, color: COLORS.mutedText, fontWeight: '600' },
  uploadBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.warmIvory,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
  },
  uploadBoxDone: { borderColor: COLORS.champagneGold, backgroundColor: COLORS.pureWhite },
  uploadTitle: { fontSize: 13, fontWeight: '600', color: COLORS.deepCharcoal },
  uploadAction: { fontSize: 12, fontWeight: '700', color: COLORS.champagneGold },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  docList: { marginTop: 14, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10 },
  docRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  docLabel: { fontSize: 13, color: COLORS.deepCharcoal, fontWeight: '600' },
  docStatus: { fontSize: 12, fontWeight: '700' },
});
