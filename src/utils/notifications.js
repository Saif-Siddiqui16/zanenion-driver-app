import { Platform } from 'react-native';
import api from '../services/api';
import { logInfo, logWarn } from './logger';

let NotificationsModule = null;
let handlerConfigured = false;

function getNotificationsModule() {
  if (NotificationsModule) return NotificationsModule;
  try {
    NotificationsModule = require('expo-notifications');
    if (NotificationsModule && !handlerConfigured) {
      NotificationsModule.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        }),
      });
      handlerConfigured = true;
    }
    return NotificationsModule;
  } catch (err) {
    logWarn('PUSH', `expo-notifications unavailable: ${err?.message}`);
    return null;
  }
}

export async function registerDriverPushToken() {
  try {
    const Notifications = getNotificationsModule();
    if (!Notifications) return null;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('driver-offers', {
        name: 'Driver Delivery Offers',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    const { status: existing } = await Notifications.getPermissionsAsync();
    let finalStatus = existing;
    if (existing !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      logWarn('PUSH', 'Notification permission not granted');
      return null;
    }
    const tokenData = await Notifications.getExpoPushTokenAsync().catch(() => null);
    if (tokenData?.data) {
      logInfo('PUSH', `Registered driver push token: ${tokenData.data}`);
      await api
        .post('/auth/driver-push-token', {
          pushToken: tokenData.data,
          platform: Platform.OS,
        })
        .catch((err) => logWarn('PUSH', `Push token sync note: ${err?.message}`));
      return tokenData.data;
    }
    return null;
  } catch (err) {
    logWarn('PUSH', `Push token registration skipped: ${err?.message}`);
    return null;
  }
}
