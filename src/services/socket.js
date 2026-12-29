import { io } from 'socket.io-client';
import { API_ORIGIN } from './api';
import { logInfo, logWarn } from '../utils/logger';

let socketInstance = null;

export const connectDriverSocket = (driverId, onEvent) => {
  if (socketInstance?.connected) return socketInstance;

  socketInstance = io(API_ORIGIN, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 5,
  });

  socketInstance.on('connect', () => {
    logInfo('SOCKET', `Connected to ${API_ORIGIN} (id: ${socketInstance.id})`);
    if (driverId) {
      socketInstance.emit('join', `driver_${driverId}`);
    }
  });

  socketInstance.on('delivery_new', (payload) => {
    logInfo('SOCKET_EVENT', 'delivery_new received', payload);
    if (onEvent) onEvent('delivery_new', payload);
  });

  socketInstance.on('delivery_assigned', (payload) => {
    logInfo('SOCKET_EVENT', 'delivery_assigned received', payload);
    if (onEvent) onEvent('delivery_assigned', payload);
  });

  socketInstance.on('delivery_updated', (payload) => {
    logInfo('SOCKET_EVENT', 'delivery_updated received', payload);
    if (onEvent) onEvent('delivery_updated', payload);
  });

  socketInstance.on('disconnect', (reason) => {
    logWarn('SOCKET', `Disconnected: ${reason}`);
  });

  return socketInstance;
};

export const disconnectDriverSocket = () => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    logInfo('SOCKET', 'Socket disconnected');
  }
};
