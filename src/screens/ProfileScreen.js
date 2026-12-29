import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { COLORS } from '../theme/colors';
import { useDriver, REQUIRED_DOCS } from '../context/DriverContext';
import AnimatedCard from '../components/AnimatedCard';
import PrimaryButton from '../components/PrimaryButton';
import StatusBadge from '../components/StatusBadge';
import api from '../services/api';
import { logInfo, logWarn } from '../utils/logger';

export default function ProfileScreen() {
  const { driver, isApproved, documents, uploadDocument, updateDriverProfile, signOut } = useDriver();
  const [appealText, setAppealText] = useState('');
  const [showAppeal, setShowAppeal] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editName, setEditName] = useState(driver?.name || '');
  const [editPhone, setEditPhone] = useState(String(driver?.phone || '').replace(/[^0-9]/g, ''));
  const [editVehicleType, setEditVehicleType] = useState(driver?.vehicleType || '');
  const [editPlateNumber, setEditPlateNumber] = useState(driver?.plateNumber || '');
  const [editBank, setEditBank] = useState(driver?.bankingInfo?.bank || driver?.bank_name || driver?.bankName || '');
  const [editAccount, setEditAccount] = useState(driver?.bankingInfo?.account || '');
  const [editNib, setEditNib] = useState(driver?.nibNumber || driver?.nib_number || '');

  const startEditing = () => {
    setEditName(driver?.name || '');
    setEditPhone(String(driver?.phone || '').replace(/[^0-9]/g, ''));
    setEditVehicleType(driver?.vehicleType || driver?.employee?.vehicleType || '');
    setEditPlateNumber(driver?.plateNumber || driver?.vehiclePlate || driver?.employee?.vehiclePlate || '');
    setEditBank(driver?.bankingInfo?.bank || driver?.bank_name || driver?.bankName || '');
    setEditAccount(driver?.bankingInfo?.account || '');
    setEditNib(driver?.nibNumber || driver?.nib_number || '');
    setIsEditing(true);
  };

  const handleSaveProfile = async () => {
    if (!editName.trim() || editName.trim().length < 2) {
      Alert.alert('Invalid Name', 'Name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateDriverProfile({
        name: editName.trim(),
        phone: editPhone ? `+${editPhone}` : undefined,
        vehicleType: editVehicleType.trim() || null,
        plateNumber: editPlateNumber.trim() || null,
        nibNumber: editNib.trim() || null,
        bankingInfo: {
          bank: editBank.trim() || '',
          account: editAccount.trim() || '',
          method: 'Direct Deposit',
        },
      });
      setIsEditing(false);
      Alert.alert('Profile Updated', 'Your driver profile and payout details have been saved.');
    } catch (err) {
      Alert.alert('Update Failed', err?.response?.data?.message || err?.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdateDoc = async (docKey, label) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Required', `Allow photo access to update ${label}.`);
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!res.canceled && res.assets?.[0]) {
      await uploadDocument(docKey, {
        uri: res.assets[0].uri,
        name: res.assets[0].fileName || `${docKey}.jpg`,
      });
      Alert.alert('Document Updated', `${label} uploaded for verification.`);
    }
  };

  const handleSubmitSupport = async () => {
    if (!appealText.trim()) {
      Alert.alert('Message Required', 'Enter your support question or deactivation appeal.');
      return;
    }
    logInfo('SUPPORT', 'Submitting driver support / appeal message', appealText);
    try {
      await api.post('/support/tickets', {
        subject: 'Driver Support / Appeal',
        description: appealText.trim(),
        priority: 'medium',
      });
      setAppealText('');
      setShowAppeal(false);
      Alert.alert('Submitted', 'Your message has been sent to ZaneZion Driver Support.');
    } catch (err) {
      logWarn('SUPPORT', `Support API note: ${err?.message}`);
      Alert.alert('Submission Failed', err?.response?.data?.message || err?.message || 'Could not submit support ticket.');
    }
  };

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
        <Text style={styles.eyebrow}>ACCOUNT & COMPLIANCE</Text>
        <Text style={styles.title}>Driver Profile</Text>

        <AnimatedCard style={{ marginBottom: 14 }}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.name}>{driver?.name || 'ZaneZion Driver'}</Text>
              <Text style={styles.sub}>{driver?.email || ''}</Text>
              {driver?.phone ? <Text style={styles.sub}>{driver.phone}</Text> : null}
              <Text style={styles.sub}>
                Vehicle: {driver?.vehicleType || 'Standard'} {driver?.plateNumber ? `• ${driver.plateNumber}` : ''}
              </Text>
            </View>
            <StatusBadge label={isApproved ? 'Approved' : 'Pending Review'} statusKey={isApproved ? 'approved' : 'pending'} />
          </View>
          {!isEditing ? (
            <PrimaryButton
              title="Edit Profile & Vehicle"
              variant="secondary"
              onPress={startEditing}
              style={{ marginTop: 12 }}
            />
          ) : (
            <View style={{ marginTop: 14, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 12 }}>
              <Text style={styles.fieldLabel}>FULL NAME</Text>
              <TextInput value={editName} onChangeText={setEditName} style={styles.fieldInput} placeholder="Full Name" placeholderTextColor={COLORS.mutedText} />

              <Text style={styles.fieldLabel}>PHONE NUMBER</Text>
              <View style={styles.phoneWrap}>
                <Text style={styles.phonePlus}>+</Text>
                <TextInput
                  value={editPhone}
                  onChangeText={(t) => setEditPhone(t.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  style={styles.phoneInput}
                  placeholder="12425550100"
                  placeholderTextColor={COLORS.mutedText}
                />
              </View>

              <Text style={styles.fieldLabel}>VEHICLE TYPE</Text>
              <TextInput value={editVehicleType} onChangeText={setEditVehicleType} style={styles.fieldInput} placeholder="Sedan / SUV / Van" placeholderTextColor={COLORS.mutedText} />

              <Text style={styles.fieldLabel}>LICENSE PLATE</Text>
              <TextInput value={editPlateNumber} onChangeText={setEditPlateNumber} autoCapitalize="characters" style={styles.fieldInput} placeholder="e.g. BS-4821" placeholderTextColor={COLORS.mutedText} />

              <Text style={styles.fieldLabel}>BANK NAME</Text>
              <TextInput value={editBank} onChangeText={setEditBank} style={styles.fieldInput} placeholder="Bank Name" placeholderTextColor={COLORS.mutedText} />

              <Text style={styles.fieldLabel}>ACCOUNT NUMBER</Text>
              <TextInput value={editAccount} onChangeText={setEditAccount} keyboardType="number-pad" style={styles.fieldInput} placeholder="Account Number" placeholderTextColor={COLORS.mutedText} />

              <Text style={styles.fieldLabel}>NIB NUMBER</Text>
              <TextInput value={editNib} onChangeText={setEditNib} style={styles.fieldInput} placeholder="NIB Number" placeholderTextColor={COLORS.mutedText} />

              <View style={[styles.rowGap, { marginTop: 12 }]}>
                <PrimaryButton title="Cancel" variant="secondary" onPress={() => setIsEditing(false)} style={{ flex: 1 }} />
                <PrimaryButton title="Save Changes" onPress={handleSaveProfile} loading={savingProfile} style={{ flex: 1 }} />
              </View>
            </View>
          )}
        </AnimatedCard>

        <AnimatedCard style={{ marginBottom: 14 }}>
          <Text style={styles.sectionTitle}>Payout & Tax Settings</Text>
          <Text style={styles.helper}>
            Bank: {driver?.bankingInfo?.bank || driver?.bank_name || driver?.bankName || 'Configured on file'} • NIB: {driver?.nibNumber || driver?.nib_number || 'Verified'}
          </Text>
        </AnimatedCard>

        <AnimatedCard style={{ marginBottom: 14 }}>
          <Text style={styles.sectionTitle}>Verification Documents & Expiry</Text>
          <Text style={styles.helper}>
            Passport, NIB Card, Police Record, Driver's License, Registration & Insurance must remain valid.
          </Text>
          {REQUIRED_DOCS.map((doc) => {
            const uploaded = documents[doc.key];
            return (
              <View key={doc.key} style={styles.docRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.docName}>{doc.label}</Text>
                  <Text style={styles.docStatus}>
                    {uploaded ? `Uploaded • ${uploaded.status || 'Active'}` : 'Not uploaded'}
                  </Text>
                </View>
                <PrimaryButton
                  title={uploaded ? 'Update' : 'Upload'}
                  variant="secondary"
                  onPress={() => handleUpdateDoc(doc.key, doc.label)}
                  style={{ minWidth: 90 }}
                />
              </View>
            );
          })}
        </AnimatedCard>

        <AnimatedCard variant="sand" style={{ marginBottom: 14 }}>
          <Text style={styles.sectionTitle}>Fleet Eligibility Notice</Text>
          <Text style={styles.helper}>
            Refrigerated trucks and Chauffeur services are restricted to approved ZaneZion staff/chauffeurs only.
          </Text>
        </AnimatedCard>

        <AnimatedCard style={{ marginBottom: 16 }}>
          <Text style={styles.sectionTitle}>Driver Support & Appeals</Text>
          <Text style={styles.helper}>
            Need help with a payout, document expiry, or deactivation appeal?
          </Text>
          {!showAppeal ? (
            <PrimaryButton
              title="Contact Driver Support / Appeal"
              variant="secondary"
              onPress={() => setShowAppeal(true)}
            />
          ) : (
            <View>
              <TextInput
                value={appealText}
                onChangeText={setAppealText}
                placeholder="Describe your issue or appeal..."
                placeholderTextColor={COLORS.mutedText}
                multiline
                style={styles.input}
              />
              <View style={styles.rowGap}>
                <PrimaryButton
                  title="Cancel"
                  variant="secondary"
                  onPress={() => setShowAppeal(false)}
                  style={{ flex: 1 }}
                />
                <PrimaryButton
                  title="Submit"
                  onPress={handleSubmitSupport}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          )}
        </AnimatedCard>

        <PrimaryButton title="Sign Out" variant="danger" onPress={signOut} />
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.warmIvory },
  container: { padding: 18, paddingBottom: 36 },
  eyebrow: { fontSize: 10, fontWeight: '800', color: COLORS.champagneGold, letterSpacing: 1.6 },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.deepCharcoal, marginTop: 2, marginBottom: 14 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  name: { fontSize: 18, fontWeight: '800', color: COLORS.deepCharcoal },
  sub: { fontSize: 12, color: COLORS.mutedText, marginTop: 3 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.deepCharcoal },
  helper: { fontSize: 12, color: COLORS.mutedText, marginTop: 4, lineHeight: 18, marginBottom: 8 },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  docName: { fontSize: 13, fontWeight: '700', color: COLORS.deepCharcoal },
  docStatus: { fontSize: 11, color: COLORS.mutedText, marginTop: 2 },
  input: {
    backgroundColor: COLORS.warmIvory,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    minHeight: 75,
    fontSize: 13,
    color: COLORS.deepCharcoal,
    marginBottom: 10,
  },
  rowGap: { flexDirection: 'row', gap: 10 },
  fieldLabel: { fontSize: 10, fontWeight: '800', color: COLORS.mutedText, letterSpacing: 1, marginTop: 8, marginBottom: 4 },
  fieldInput: {
    backgroundColor: COLORS.warmIvory,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: COLORS.deepCharcoal,
  },
  phoneWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warmIvory,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  phonePlus: { fontSize: 14, fontWeight: '800', color: COLORS.deepCharcoal, marginRight: 6 },
  phoneInput: { flex: 1, paddingVertical: 9, fontSize: 13, color: COLORS.deepCharcoal },
});
