import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from '../api/client';
import { useAuth } from './AuthContext';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

const LiveDataContext = createContext(null);

export function LiveDataProvider({ children }) {
  const { user } = useAuth();
  const [socketStatus, setSocketStatus] = useState('CONNECTING');
  const [latestData, setLatestData] = useState(null);
  const [liveWater, setLiveWater] = useState(null);
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [pendingLoginRequests, setPendingLoginRequests] = useState([]);
  const [fetchError, setFetchError] = useState(null);
  const [loading, setLoading] = useState(true);
  const socketRef = useRef(null);

  const refreshAll = useCallback(async () => {
    if (!user) return;
    try {
      const requests = [
        api.get('/telemetry/latest'),
        api.get('/water/live'),
        api.get('/alerts?status=ACTIVE')
      ];
      if (user.role === 'admin') {
        requests.push(api.get('/login-requests?status=PENDING'));
      }
      const results = await Promise.all(requests);
      setLatestData(results[0].data);
      setLiveWater(results[1].data);
      setRecentAlerts(results[2].data.alerts || []);
      if (user.role === 'admin' && results[3]) {
        setPendingLoginRequests(results[3].data.requests || []);
      } else {
        setPendingLoginRequests([]);
      }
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
      setPendingLoginRequests([]);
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

    socket.on('auth:login-request', (reqItem) => {
      if (user.role === 'admin') {
        setPendingLoginRequests((prev) => [reqItem, ...prev.filter((r) => r._id !== reqItem._id)]);
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          new Notification('AquaMonitor Login Approval Needed', {
            body: `${reqItem.name} (${reqItem.email}) is requesting dashboard access.`
          });
        }
      }
    });

    socket.on('auth:login-request-updated', () => {
      if (user.role === 'admin') {
        refreshAll();
      }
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
        pendingLoginRequests,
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
