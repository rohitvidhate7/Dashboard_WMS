import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from '../api/client';
import { useAuth } from './AuthContext';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

const LiveDataContext = createContext(null);

export function LiveDataProvider({ children }) {
  const { user } = useAuth();
  const [socketStatus, setSocketStatus] = useState('CONNECTING'); // CONNECTING | CONNECTED | DISCONNECTED
  const [latestData, setLatestData] = useState(null);
  const [liveWater, setLiveWater] = useState(null);
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [fetchError, setFetchError] = useState(null);
  const [loading, setLoading] = useState(true);
  const socketRef = useRef(null);

  const refreshAll = useCallback(async () => {
    if (!user) return;
    try {
      const [latestRes, waterRes, alertsRes] = await Promise.all([
        api.get('/telemetry/latest'),
        api.get('/water/live'),
        api.get('/alerts?status=ACTIVE')
      ]);
      setLatestData(latestRes.data);
      setLiveWater(waterRes.data);
      setRecentAlerts(alertsRes.data.alerts || []);
      setFetchError(null);
    } catch (err) {
      setFetchError(err?.response?.data?.message || 'Unable to reach backend telemetry endpoint.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setLatestData(null);
      setLiveWater(null);
      setRecentAlerts([]);
      setSocketStatus('DISCONNECTED');
      setLoading(false);
      return;
    }

    setLoading(true);
    refreshAll();

    const token = localStorage.getItem('aquamonitor_token');
    setSocketStatus('CONNECTING');
    const socket = io(SOCKET_URL, {
      auth: { token },
      reconnection: true,
      reconnectionDelay: 2000
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketStatus('CONNECTED');
      refreshAll();
    });
    socket.on('disconnect', () => {
      setSocketStatus('DISCONNECTED');
    });
    socket.on('connect_error', () => {
      setSocketStatus('DISCONNECTED');
    });

    socket.on('telemetry:update', () => {
      refreshAll();
    });
    socket.on('device:status', () => {
      refreshAll();
    });
    socket.on('alert:new', (alert) => {
      setRecentAlerts((prev) => [alert, ...prev.filter((a) => a._id !== alert._id)]);
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(`AquaMonitor ${alert.severity}`, { body: alert.message });
      }
      refreshAll();
    });
    socket.on('alert:updated', () => {
      refreshAll();
    });

    const interval = setInterval(refreshAll, 15000);

    return () => {
      clearInterval(interval);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user, refreshAll]);

  return (
    <LiveDataContext.Provider
      value={{
        socketStatus,
        latestData,
        liveWater,
        recentAlerts,
        fetchError,
        loading,
        refreshAll,
        socket: socketRef.current
      }}
    >
      {children}
    </LiveDataContext.Provider>
  );
}

export function useLiveData() {
  return useContext(LiveDataContext);
}
