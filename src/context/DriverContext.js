import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import api from '../services/api';
import { connectDriverSocket, disconnectDriverSocket } from '../services/socket';
import { logInfo, logWarn, logError } from '../utils/logger';
import { registerDriverPushToken } from '../utils/notifications';

const DriverContext = createContext(null);

export const JOB_STATES = {
  DRIVER_ASSIGNED: 'DRIVER_ASSIGNED',
  DRIVER_EN_ROUTE_TO_PICKUP: 'DRIVER_EN_ROUTE_TO_PICKUP',
  AT_PICKUP: 'AT_PICKUP',
  PICKED_UP: 'PICKED_UP',
  IN_TRANSIT: 'IN_TRANSIT',
  APPROACHING: 'APPROACHING',
  DELIVERED: 'DELIVERED',
  PROBLEM: 'PROBLEM',
};

export const REQUIRED_DOCS = [
  { key: 'passport', apiField: 'passport', label: 'Passport', required: true },
  { key: 'nib_card', apiField: 'nib_doc', label: 'NIB Card', required: true },
  { key: 'police_record', apiField: 'police_record', label: 'Police Record', required: true },
  { key: 'drivers_license', apiField: 'license', label: "Driver's License", required: true },
  { key: 'vehicle_registration', apiField: 'vehicle_registration', label: 'Vehicle Registration', required: true },
  { key: 'insurance', apiField: 'insurance', label: 'Proof of Insurance', required: true },
  { key: 'profile_photo', apiField: 'profile_pic', label: 'Profile Photo (Clear)', required: true },
];

const hydrateDocsFromUser = (user) => {
  if (!user) return {};
  const docs = {};
  const savedDocs = user?.bankingInfo?.driverDocs || {};
  const setIf = (key, url, flag) => {
    const serverPath = url || savedDocs[key] || null;
    if (serverPath || flag) {
      docs[key] = {
        uri: serverPath || 'uploaded',
        name: `${key}.jpg`,
        status: 'Submitted',
        serverPath,
      };
    }
  };
  setIf('passport', user.passportUrl, user.hasPassport);
  setIf('nib_card', user.nibUrl, user.hasNIB);
  setIf('police_record', savedDocs.police_record, Boolean(savedDocs.police_record));
  setIf('drivers_license', user.licenseUrl, user.hasLicense);
  setIf('vehicle_registration', savedDocs.vehicle_registration, Boolean(savedDocs.vehicle_registration));
  setIf('insurance', savedDocs.insurance, Boolean(savedDocs.insurance));
  setIf('profile_photo', user.avatar, user.hasProfilePic);
  return docs;
};

const mapBackendStatusToJobState = (status) => {
  const s = String(status || '').toLowerCase();
  if (s === 'at_pickup') return JOB_STATES.AT_PICKUP;
  if (s === 'picked_up') return JOB_STATES.PICKED_UP;
  if (s === 'in_transit' || s === 'en_route') return JOB_STATES.IN_TRANSIT;
  if (s === 'approaching') return JOB_STATES.APPROACHING;
  if (s === 'delivered' || s === 'completed') return JOB_STATES.DELIVERED;
  if (s === 'problem' || s === 'failed') return JOB_STATES.PROBLEM;
  return JOB_STATES.DRIVER_ASSIGNED;
};

const mapDeliveryToOffer = (d) => {
  const itemsArr = Array.isArray(d.items) ? d.items : [];
  const totalQty = itemsArr.reduce((acc, it) => acc + Number(it.quantity || it.qty || 1), 0) || 1;
  const distNum = parseFloat(String(d.routeDistance ?? d.distanceMiles ?? 0).replace(/[^0-9.]/g, '')) || 0;
  const payout = Number(d.deliveryFee) || Number(d.staffPayRate) || 0;
  const itemNamesText = itemsArr.map((it) => it.name || it.item?.name || '').join(' ');
  const orderMeta = typeof d.order?.metadata === 'string'
    ? (() => { try { return JSON.parse(d.order.metadata); } catch { return {}; } })()
    : (d.order?.metadata || {});
  const remarksObj = typeof d.remarks === 'string'
    ? (() => { try { return JSON.parse(d.remarks); } catch { return {}; } })()
    : (d.remarks || {});
  const metaCustomNames = Array.isArray(orderMeta.customItems)
    ? orderMeta.customItems.map((c) => c.name || c.itemName || '').join(' ')
    : '';
  const metaTypeOnly = `${orderMeta.type || ''} ${orderMeta.orderKind || ''} ${orderMeta.custom_request_category || ''} ${metaCustomNames}`;
  const typeStr = String(d.missionType || d.order?.orderType || d.transportMode || 'Delivery');
  const fullTypeContext = `${d.missionType || ''} ${d.order?.orderType || ''} ${d.remarks || ''} ${itemNamesText} ${metaTypeOnly}`;
  const isMulti = itemsArr.length > 1 || /multi[- ]?stop/i.test(fullTypeContext);
  const isPickup = !isMulti && /pickup|collection|custom/i.test(fullTypeContext);
  const category = isMulti ? 'Multi-Stop' : isPickup ? 'Pickup' : 'Delivery';
  const customerName = d.client?.contactPerson || d.client?.companyName || d.client?.name || 'Customer';

  return {
    id: String(d.id),
    deliveryNumber: d.deliveryNumber || `DEL-${d.id}`,
    orderNumber: d.order?.orderNumber || `ORD-${d.orderId || d.id}`,
    category,
    stopType: isMulti ? `Multi-Stop (${itemsArr.length})` : 'Single Stop',
    serviceClass: d.transportMode || 'Standard',
    requiresRefrigeration: Boolean(
      d.coldChain ||
      d.requiresRefrigeration ||
      /refrigerat|cold/i.test(`${d.remarks || ''} ${d.missionType || ''}`)
    ),
    isChauffeur: /chauffeur/i.test(`${typeStr} ${d.remarks || ''}`),
    pickupZone:
      remarksObj.storeName ||
      orderMeta.storeName ||
      d.order?.vendor?.name ||
      d.pickupLocation ||
      d.warehouse?.name ||
      'Nassau Pickup',
    pickupAddress: d.pickupLocation || d.warehouse?.address || 'Nassau, Bahamas',
    dropoffZone: d.dropLocation || 'Customer Drop-off',
    dropoffAddress: d.dropLocation || 'Nassau, Bahamas',
    distanceMiles: distNum,
    estimatedMinutes: Math.max(15, Math.round(distNum * 6 + 10)),
    pickupDistanceLabel: `${(distNum * 0.4).toFixed(1)} mi`,
    dropoffDistanceLabel: `${(distNum * 0.6).toFixed(1)} mi`,
    itemCount: totalQty,
    orderType: category === 'Delivery' ? typeStr : category,
    expectedPayout: payout,
    acceptDeadline: '3 min',
    customerFirstName: String(customerName).split(' ')[0],
    customerPhoneMasked: '+1 (242) 555-0100',
    podMethod: 'OTP / Photo',
    rawStatus: String(d.status || 'pending').toLowerCase(),
    assignedTo: d.assignedTo ?? null,
    updatedAt: d.updatedAt || d.createdAt,
  };
};

export function DriverProvider({ children }) {
  const [booting, setBooting] = useState(true);
  const [driver, setDriver] = useState(null);
  const [isApproved, setIsApproved] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [documents, setDocuments] = useState({});
  const [offers, setOffers] = useState([]);
  const [activeJob, setActiveJob] = useState(null);
  const [earnings, setEarnings] = useState([]);
  const [earningsSummary, setEarningsSummary] = useState({ totalEarned: 0, totalDelivered: 0, totalMiles: 0, rating: null });
  const [gpsStatus, setGpsStatus] = useState({ active: false, coords: null, lastPingAt: null });

  const gpsIntervalRef = useRef(null);
  const trackerCreatedRef = useRef(new Set());

  const filterEligibleOffers = useCallback((list) => {
    return (list || []).filter((job) => !job.requiresRefrigeration && !job.isChauffeur);
  }, []);

  const stopGpsTracking = useCallback(() => {
    if (gpsIntervalRef.current) {
      clearInterval(gpsIntervalRef.current);
      gpsIntervalRef.current = null;
    }
    setGpsStatus((prev) => {
      if (prev.active) {
        logInfo('GPS', 'Location tracking stopped (job ended or cancelled)');
      }
      return { ...prev, active: false };
    });
  }, []);

  const startGpsTracking = useCallback(async (job) => {
    stopGpsTracking();
    const jobId = job.id;
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        logWarn('GPS', 'Location permission not granted; using text-status fallback');
        setGpsStatus({ active: false, coords: null, lastPingAt: null });
        return;
      }

      logInfo('GPS', `Starting active-job GPS tracking for Delivery #${jobId}`);
      const sendPing = async () => {
        try {
          const pos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          const coords = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          };
          const now = new Date().toISOString();
          const locStr = `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`;
          logInfo('GPS_PING', `Delivery #${jobId} -> ${locStr}`);
          setGpsStatus({ active: true, coords, lastPingAt: now });

          const trackerId = `DEL-${jobId}`;
          const trackingPayload = {
            id: trackerId,
            asset: job.orderNumber || trackerId,
            location: locStr,
            signal: 'Strong',
            eta: `${job.estimatedMinutes || 15} min`,
            status: job.state,
          };

          try {
            if (!trackerCreatedRef.current.has(trackerId)) {
              await api.post('/logistics/tracking', trackingPayload);
              trackerCreatedRef.current.add(trackerId);
            } else {
              await api.put(`/logistics/tracking/${trackerId}`, trackingPayload);
            }
          } catch (err) {
            if (err?.response?.status === 400 && String(err?.response?.data?.message || '').includes('exists')) {
              trackerCreatedRef.current.add(trackerId);
              await api.put(`/logistics/tracking/${trackerId}`, trackingPayload).catch(() => {});
            } else {
              logWarn('GPS_API', `Tracking sync note (${err?.response?.status || err?.message})`);
            }
          }
        } catch (err) {
          logWarn('GPS', `Unable to read GPS position: ${err?.message}`);
        }
      };

      await sendPing();
      gpsIntervalRef.current = setInterval(sendPing, 15000);
    } catch (err) {
      logError('GPS', 'Failed initializing GPS tracking', err?.message);
    }
  }, [stopGpsTracking]);

  useEffect(() => {
    if (activeJob && activeJob.state !== JOB_STATES.DELIVERED && activeJob.state !== JOB_STATES.PROBLEM) {
      startGpsTracking(activeJob);
    } else {
      stopGpsTracking();
    }
    return () => stopGpsTracking();
  }, [activeJob?.id, activeJob?.state, startGpsTracking, stopGpsTracking]);

  const fetchOffersAndEarnings = useCallback(async (currentDriver) => {
    const activeDriver = currentDriver || driver;
    try {
      logInfo('OFFERS', 'Fetching all unassigned & active deliveries (paginated)...');
      const pageLimit = 100;
      const firstRes = await api.get('/deliveries', { params: { page: 1, limit: pageLimit } });
      const firstPayload = firstRes.data?.data || firstRes.data || {};
      const firstRows = firstPayload.deliveries || (Array.isArray(firstPayload) ? firstPayload : []);
      const totalPages = Number(firstPayload.totalPages || 1);

      let raw = Array.isArray(firstRows) ? [...firstRows] : [];
      if (totalPages > 1) {
        const restRequests = [];
        for (let p = 2; p <= totalPages; p += 1) {
          restRequests.push(api.get('/deliveries', { params: { page: p, limit: pageLimit } }));
        }
        const restResponses = await Promise.all(restRequests);
        for (const r of restResponses) {
          const pRows = r.data?.data?.deliveries || r.data?.data || r.data || [];
          if (Array.isArray(pRows)) raw = raw.concat(pRows);
        }
      }
      if (!Array.isArray(raw)) return;

      const mappedAll = raw.map(mapDeliveryToOffer);
      const driverIds = [activeDriver?.id, activeDriver?.employeeId].filter(Boolean).map(Number);

      // 1. Restore active job assigned to this driver
      const inProgressStatuses = ['assigned', 'at_pickup', 'picked_up', 'in_transit', 'en_route', 'approaching'];
      const mineActive = mappedAll.find(
        (d) =>
          inProgressStatuses.includes(d.rawStatus) &&
          (d.assignedTo == null || driverIds.includes(Number(d.assignedTo)))
      );
      if (activeJob) {
        const currentMatch = mappedAll.find((d) => String(d.id) === String(activeJob.id));
        if (currentMatch && ['cancelled', 'canceled', 'delivered', 'completed'].includes(currentMatch.rawStatus)) {
          stopGpsTracking();
          setActiveJob(null);
          logInfo('OFFERS', `Cleared active job #${activeJob.id} (status=${currentMatch.rawStatus})`);
        }
      } else if (mineActive) {
        // Only auto-restore if explicitly assigned to this driver
        if (mineActive.assignedTo && driverIds.includes(Number(mineActive.assignedTo))) {
          setActiveJob({
            ...mineActive,
            state: mapBackendStatusToJobState(mineActive.rawStatus),
            pickupPhotos: [],
            pickupChecklist: { itemsVerified: false, goodCondition: false, receiptAttached: false },
            discrepancyNote: '',
            pod: null,
          });
          logInfo('OFFERS', `Restored active delivery #${mineActive.id}`);
        }
      }

      // 2. Available offers (unassigned, pending, or cancelled/re-offered, non-refrigerated, non-chauffeur)
      const availableRaw = mappedAll.filter(
        (d) =>
          ['pending', 'ready_for_pickup', 'logistics', 'ready', 'unassigned', 'cancelled', 'canceled'].includes(d.rawStatus) ||
          (d.rawStatus === 'assigned' && !d.assignedTo)
      );
      const eligible = filterEligibleOffers(availableRaw);
      setOffers(eligible);
      logInfo('OFFERS', `Loaded ${eligible.length} real eligible offer(s) from backend`);

      // 3. Real Earnings from /deliveries/driver/earnings (with fallback from completed deliveries)
      try {
        const earnRes = await api.get('/deliveries/driver/earnings');
        const earnData = earnRes.data?.data;
        if (Array.isArray(earnData?.earnings)) {
          setEarnings(earnData.earnings);
          setEarningsSummary(earnData.summary || { totalEarned: 0, totalDelivered: earnData.earnings.length, totalMiles: 0, rating: null });
          logInfo('EARNINGS', `Loaded ${earnData.earnings.length} earnings record(s) from /deliveries/driver/earnings`);
        }
      } catch (earnErr) {
        logWarn('EARNINGS', `Fallback earnings mapping (${earnErr?.message})`);
        const completed = mappedAll.filter(
          (d) =>
            ['delivered', 'completed'].includes(d.rawStatus) &&
            (!d.assignedTo || driverIds.length === 0 || driverIds.includes(Number(d.assignedTo)))
        );
        const todayStr = new Date().toISOString().slice(0, 10);
        const mappedEarnings = completed.map((c) => {
          const dateStr = String(c.updatedAt || '').slice(0, 10);
          const total = Number(c.expectedPayout ?? 0);
          return {
            id: c.orderNumber || c.deliveryNumber,
            date: dateStr === todayStr ? 'Today' : 'This Month',
            route: `${c.pickupZone} → ${c.dropoffZone}`,
            basePay: Number((total * 0.55).toFixed(2)),
            distancePay: Number((total * 0.30).toFixed(2)),
            stopPay: c.category === 'Multi-Stop' ? 2.0 : 0,
            handlingPay: Number((total * 0.15).toFixed(2)),
            tips: 0,
            incentives: 0,
            adjustments: 0,
            total,
            miles: c.distanceMiles,
            status: 'Pending',
          };
        });
        setEarnings(mappedEarnings);
        setEarningsSummary({
          totalEarned: mappedEarnings.reduce((a, b) => a + b.total, 0),
          totalDelivered: mappedEarnings.length,
          totalMiles: mappedEarnings.reduce((a, b) => a + b.miles, 0),
          rating: mappedEarnings.length > 0 ? 5.0 : null,
        });
      }
    } catch (err) {
      logWarn('OFFERS', `Backend /deliveries fetch error: ${err?.response?.data?.message || err?.message}`);
    }
  }, [driver, activeJob, filterEligibleOffers]);

  // Restore saved session on app start
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const token = await AsyncStorage.getItem('driver_token');
        const rawUser = await AsyncStorage.getItem('driver_user');
        const rawDocs = await AsyncStorage.getItem('driver_docs');
        if (token && rawUser) {
          const parsedUser = JSON.parse(rawUser);
          const hydrated = hydrateDocsFromUser(parsedUser);
          const localDocs = rawDocs ? JSON.parse(rawDocs) : {};
          setDocuments({ ...hydrated, ...localDocs });
          setDriver(parsedUser);
          const st = String(parsedUser?.status || '').toLowerCase();
          const approved = Boolean(
            parsedUser?.approved ??
            parsedUser?.isApproved ??
            (st === 'active' || (st === '' && parsedUser?.role))
          );
          setIsApproved(approved);
          logInfo('AUTH', `Restored session for ${parsedUser.email || parsedUser.name} (approved=${approved})`);
          connectDriverSocket(parsedUser.id, () => fetchOffersAndEarnings(parsedUser));
          if (approved) {
            await fetchOffersAndEarnings(parsedUser);
          }
          api.get('/auth/profile').then(async (profRes) => {
            const freshUser = profRes.data?.data || profRes.data;
            if (freshUser?.id) {
              const mergedUser = { ...parsedUser, ...freshUser };
              setDriver(mergedUser);
              await AsyncStorage.setItem('driver_user', JSON.stringify(mergedUser));
              const freshDocs = hydrateDocsFromUser(mergedUser);
              if (Object.keys(freshDocs).length > 0) {
                setDocuments((prev) => ({ ...freshDocs, ...prev }));
              }
            }
          }).catch(() => {});
        }
      } catch (e) {
        logError('AUTH', 'Failed restoring driver session', e?.message);
      } finally {
        setBooting(false);
      }
    };
    restoreSession();
  }, []);

  useEffect(() => {
    if (!isApproved || !isOnline) return;
    const interval = setInterval(() => {
      fetchOffersAndEarnings();
    }, 15000);
    return () => clearInterval(interval);
  }, [isApproved, isOnline, fetchOffersAndEarnings]);

  const signIn = async (email, password) => {
    logInfo('AUTH', `Attempting driver sign-in for ${email}`);
    const res = await api.post('/auth/login', { email: email.trim(), password });
    const payload = res.data?.data || res.data;
    const token = payload?.token || payload?.accessToken;
    const user = payload?.user || payload;

    if (!token || !user) {
      throw new Error('Invalid login response from server');
    }

    await AsyncStorage.setItem('driver_token', token);
    await AsyncStorage.setItem('driver_user', JSON.stringify(user));

    const st = String(user?.status || '').toLowerCase();
    const approved = Boolean(
      user?.approved ??
      user?.isApproved ??
      (st === 'active' || (st === '' && user?.role))
    );
    setDriver(user);
    setIsApproved(approved);
    const hydrated = hydrateDocsFromUser(user);
    if (Object.keys(hydrated).length > 0) {
      setDocuments((prev) => ({ ...hydrated, ...prev }));
      await AsyncStorage.setItem('driver_docs', JSON.stringify(hydrated));
    }
    connectDriverSocket(user.id, () => fetchOffersAndEarnings(user));
    registerDriverPushToken().catch(() => {});
    if (approved) {
      await fetchOffersAndEarnings(user);
    }
    logInfo('AUTH', `Signed in as ${user.name || user.email} (approved=${approved})`);
    return { user, approved };
  };

  const registerDriver = async ({
    name,
    email,
    phone,
    password,
    vehicleType,
    plateNumber,
    bankName,
    accountNumber,
    nibNumber,
    docs,
  }) => {
    logInfo('ONBOARDING', `Submitting independent driver application to /auth/staff-register for ${email}`);

    const form = new FormData();
    form.append('name', name.trim());
    form.append('email', email.trim());
    form.append('phone', phone.trim());
    form.append('password', password);
    form.append('employment_status', 'independent_driver');
    form.append('vehicleType', vehicleType);
    form.append('plateNumber', plateNumber);
    if (bankName) form.append('bank_name', bankName.trim());
    if (accountNumber) form.append('account_number', accountNumber.trim());
    if (nibNumber) form.append('nib_number', nibNumber.trim());

    for (const docSpec of REQUIRED_DOCS) {
      const file = docs?.[docSpec.key];
      if (file?.uri && docSpec.apiField) {
        form.append(docSpec.apiField, {
          uri: file.uri,
          name: file.name || `${docSpec.key}.jpg`,
          type: 'image/jpeg',
        });
      }
    }

    const res = await api.post('/auth/staff-register', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    await AsyncStorage.setItem('driver_docs', JSON.stringify(docs || {}));
    setDocuments(docs || {});
    const createdUser = res.data?.data?.user || {
      id: Date.now(),
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      role: 'STAFF',
      vehicleType,
      plateNumber,
      status: 'pending_review',
      approved: false,
    };

    await AsyncStorage.setItem('driver_user', JSON.stringify(createdUser));
    setDriver(createdUser);
    setIsApproved(false);
    logInfo('ONBOARDING', 'Application registered in backend (Pending Admin approval)');
  };

  const uploadDocument = async (docKey, fileObj) => {
    let serverStatus = 'Uploaded';
    let serverPath = null;
    if (driver && fileObj?.uri) {
      try {
        const form = new FormData();
        form.append('docType', docKey);
        form.append('file', {
          uri: fileObj.uri,
          name: fileObj.name || `${docKey}.jpg`,
          type: 'image/jpeg',
        });
        const res = await api.post('/auth/driver-documents', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        serverPath = res.data?.data?.filePath || null;
        serverStatus = res.data?.data?.verificationStatus || 'Pending Verification';
        logInfo('DOC_UPLOAD', `Synced document ${docKey} to backend (${serverPath})`);
      } catch (err) {
        logWarn('DOC_UPLOAD', `Document upload sync note: ${err?.response?.data?.message || err?.message}`);
      }
    }

    const updated = {
      ...documents,
      [docKey]: {
        uri: fileObj.uri,
        name: fileObj.name || `${docKey}.jpg`,
        uploadedAt: new Date().toISOString(),
        status: serverStatus,
        serverPath,
      },
    };
    setDocuments(updated);
    await AsyncStorage.setItem('driver_docs', JSON.stringify(updated));
    logInfo('DOC_UPLOAD', `Document saved: ${docKey}`, updated[docKey]);
  };

  const toggleOnline = () => {
    if (!isApproved) {
      logWarn('AVAILABILITY', 'Blocked going online: Driver account is pending Admin approval');
      return false;
    }
    const next = !isOnline;
    setIsOnline(next);
    logInfo('AVAILABILITY', `Driver is now ${next ? 'ONLINE' : 'OFFLINE'}`);
    api.put('/auth/driver-availability', { isOnline: next }).catch((err) => {
      logWarn('AVAILABILITY', `Availability sync note: ${err?.message}`);
    });
    if (next) fetchOffersAndEarnings();
    return true;
  };

  const acceptOffer = async (offer) => {
    if (activeJob) {
      logWarn('OFFERS', 'Cannot accept offer while another job is active');
      return;
    }
    logInfo('STATE', `Offer #${offer.id} accepted -> ${JOB_STATES.DRIVER_ASSIGNED}`);
    setOffers((prev) => prev.filter((o) => o.id !== offer.id));
    setActiveJob({
      ...offer,
      state: JOB_STATES.DRIVER_ASSIGNED,
      pickupPhotos: [],
      pickupChecklist: { itemsVerified: false, goodCondition: false, receiptAttached: false },
      discrepancyNote: '',
      pod: null,
    });
    const numericId = String(offer.id).replace(/\D/g, '') || offer.id;
    await api.put(`/deliveries/${numericId}`, {
      status: 'assigned',
      ...(driver?.employeeId ? { assignedTo: Number(driver.employeeId) } : {}),
    });
  };

  const declineOffer = (offerId) => {
    logInfo('OFFERS', `Driver declined offer ${offerId}`);
    setOffers((prev) => prev.filter((o) => o.id !== offerId));
  };

  const transitionJobState = async (nextState, extra = {}) => {
    if (!activeJob) return;
    logInfo('STATE', `Delivery #${activeJob.id}: ${activeJob.state} -> ${nextState}`, extra);
    setActiveJob((prev) => ({
      ...prev,
      ...extra,
      state: nextState,
    }));

    const numericId = String(activeJob.id).replace(/\D/g, '') || activeJob.id;
    if (Array.isArray(extra.pickupPhotos) && extra.pickupPhotos.length > 0) {
      try {
        const form = new FormData();
        form.append('type', 'pickup');
        extra.pickupPhotos.forEach((uri, idx) => {
          form.append('photos', {
            uri,
            name: `pickup_${numericId}_${idx + 1}.jpg`,
            type: 'image/jpeg',
          });
        });
        await api.post(`/deliveries/${numericId}/proof-photo`, form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        logInfo('PHOTO', `Uploaded ${extra.pickupPhotos.length} pickup photo(s) to backend`);
      } catch (err) {
        logWarn('PHOTO', `Pickup photo upload note: ${err?.message}`);
      }
    }

    await api.put(`/deliveries/${numericId}`, {
      status: nextState.toLowerCase(),
      ...(extra.discrepancyNote ? { remarks: extra.discrepancyNote } : {}),
    });
  };

  const completeDelivery = async (podPayload) => {
    if (!activeJob) return;
    logInfo('POD', `Completing delivery #${activeJob.id} with Proof of Delivery`, podPayload);

    const completedJob = { ...activeJob };
    setActiveJob((prev) => ({ ...prev, state: JOB_STATES.DELIVERED, pod: podPayload }));
    stopGpsTracking();

    const numericId = String(completedJob.id).replace(/\D/g, '') || completedJob.id;
    if (podPayload.photoUri) {
      try {
        const form = new FormData();
        form.append('type', 'pod');
        form.append('photos', {
          uri: podPayload.photoUri,
          name: `pod_${numericId}.jpg`,
          type: 'image/jpeg',
        });
        await api.post(`/deliveries/${numericId}/proof-photo`, form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        logInfo('POD', `Uploaded POD photo for delivery #${numericId}`);
      } catch (err) {
        logWarn('POD', `POD photo upload note: ${err?.message}`);
      }
    }

    await api.put(`/deliveries/${numericId}`, {
      status: 'delivered',
      signature: podPayload.hasSignature ? `${podPayload.recipientName} (Signed)` : podPayload.recipientName,
      remarks: `POD Recipient: ${podPayload.recipientName}${podPayload.otp ? ` | OTP: ${podPayload.otp}` : ''}${podPayload.hasSignature ? ' | Signature Captured' : ''}`,
    });

    await fetchOffersAndEarnings();

    setTimeout(() => {
      setActiveJob(null);
      logInfo('STATE', `Delivery #${completedJob.id} completed and synced with backend`);
    }, 1200);
  };

  const reportJobProblem = async (reason) => {
    if (!activeJob) return;
    logWarn('EXCEPTION', `Problem reported on delivery #${activeJob.id}: ${reason}`);
    const numericId = String(activeJob.id).replace(/\D/g, '') || activeJob.id;
    setActiveJob((prev) => ({ ...prev, state: JOB_STATES.PROBLEM, problemReason: reason }));
    stopGpsTracking();
    await api.put(`/deliveries/${numericId}`, {
      status: 'problem',
      remarks: reason,
    });
  };

  const updateDriverProfile = async (updates) => {
    const res = await api.put('/auth/profile', updates);
    const updatedUser = res.data?.data || res.data;
    const merged = { ...driver, ...updatedUser };
    setDriver(merged);
    await AsyncStorage.setItem('driver_user', JSON.stringify(merged));
    logInfo('PROFILE', 'Driver profile updated');
    return merged;
  };

  const signOut = async () => {
    stopGpsTracking();
    disconnectDriverSocket();
    await AsyncStorage.multiRemove(['driver_token', 'driver_user', 'driver_docs']);
    setDriver(null);
    setIsApproved(false);
    setIsOnline(false);
    setDocuments({});
    setActiveJob(null);
    setOffers([]);
    setEarnings([]);
    logInfo('AUTH', 'Driver signed out');
  };

  return (
    <DriverContext.Provider
      value={{
        booting,
        driver,
        isApproved,
        isOnline,
        documents,
        offers,
        activeJob,
        setActiveJob,
        earnings,
        earningsSummary,
        gpsStatus,
        signIn,
        registerDriver,
        uploadDocument,
        toggleOnline,
        fetchOffers: fetchOffersAndEarnings,
        acceptOffer,
        declineOffer,
        transitionJobState,
        completeDelivery,
        reportJobProblem,
        updateDriverProfile,
        signOut,
      }}
    >
      {children}
    </DriverContext.Provider>
  );
}

export const useDriver = () => useContext(DriverContext);
