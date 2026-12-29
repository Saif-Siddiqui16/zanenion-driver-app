import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logInfo, logWarn, logError } from '../utils/logger';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://zanezion-production-cb80f58a.up.railway.app/api/v1';

export const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/i, '');

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  async (config) => {
    try {
      const token = await AsyncStorage.getItem('driver_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (e) {
      logError('API_AUTH', 'Failed reading token from AsyncStorage', e?.message);
    }
    logInfo('API_REQ', `${String(config.method || 'GET').toUpperCase()} ${config.url}`, config.data || null);
    return config;
  },
  (error) => {
    logError('API_REQ_ERR', error?.message || 'Request error');
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => {
    logInfo('API_RES', `${response.status} ${response.config?.url}`);
    return response;
  },
  (error) => {
    const status = error?.response?.status || 'NETWORK';
    const url = error?.config?.url || '';
    const msg = error?.response?.data?.message || error?.message || 'Unknown error';
    if (typeof status === 'number' && status >= 400 && status < 500) {
      logWarn('API_ERR', `${status} ${url} -> ${msg}`);
    } else {
      logError('API_ERR', `${status} ${url} -> ${msg}`);
    }
    return Promise.reject(error);
  }
);

export default api;
