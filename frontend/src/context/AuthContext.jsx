import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  async function loadUser() {
    const token = localStorage.getItem('aquamonitor_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
    } catch {
      localStorage.removeItem('aquamonitor_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUser();
    const onUnauthorized = () => setUser(null);
    window.addEventListener('aquamonitor:unauthorized', onUnauthorized);
    return () => window.removeEventListener('aquamonitor:unauthorized', onUnauthorized);
  }, []);

  function completeApprovedLogin(token, userObj) {
    localStorage.setItem('aquamonitor_token', token);
    setUser(userObj);
    return userObj;
  }

  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    const data = res.data;
    if (res.status === 202 || data.status === 'PENDING_APPROVAL') {
      return { pending: true, ...data };
    }
    completeApprovedLogin(data.token, data.user);
    return { pending: false, user: data.user };
  }

  async function registerRequest(payload) {
    const res = await api.post('/auth/register-request', payload);
    return { pending: true, ...res.data };
  }

  function logout() {
    localStorage.removeItem('aquamonitor_token');
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        registerRequest,
        completeApprovedLogin,
        logout,
        refreshUser: loadUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
