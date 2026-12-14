import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const DEMO_USERS = [
  { name: 'Prince Sharma', upi: 'prince@smartpay', role: 'user', desc: 'Primary SmartPay Account (₹25,000)' },
  { name: 'Ayush Joshi', upi: 'ayush@smartpay', role: 'user', desc: 'SmartPay Peer Account (₹18,500)' },
  { name: 'Pulkit Mittal', upi: 'pulkit@smartpay', role: 'user', desc: 'SmartPay Contact (₹12,000)' },
  { name: 'Prashant Thakur', upi: 'prashant@smartpay', role: 'user', desc: 'High Balance Account (₹35,000)' },
  { name: 'Kabir Singh', upi: 'kabir@smartpay', role: 'user', desc: 'Student SmartPay Account (₹15,000)' },
  { name: 'Admin User', upi: 'admin@smartpay', role: 'admin', desc: 'Admin Oversight Access (₹50,000)' }
];

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('smartpay_token') || null);
  const [loading, setLoading] = useState(true);

  // Initialize and verify existing session on mount only (login/register already fetch /auth/me)
  useEffect(() => {
    let isCancelled = false;
    const savedToken = localStorage.getItem('smartpay_token');

    async function loadUser() {
      if (savedToken) {
        try {
          const res = await api.get('/auth/me');
          if (!isCancelled && res.success) {
            setUser(res.data);
          }
        } catch (err) {
          console.warn('Session verification failed:', err.message);
          if (!isCancelled) {
            localStorage.removeItem('smartpay_token');
            setToken(null);
            setUser(null);
          }
        }
      }
      if (!isCancelled) {
        setLoading(false);
      }
    }

    loadUser();
    return () => {
      isCancelled = true;
    };
  }, []);

  // Refresh user balance and profile from backend
  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      if (res.success) {
        setUser(res.data);
      }
      return res.data;
    } catch (err) {
      console.error('Failed to refresh user data:', err);
    }
  }, []);

  // Login handler
  const login = useCallback(async (identifier, password) => {
    const res = await api.post('/auth/login', { identifier, password });
    if (res.success && res.data?.token) {
      localStorage.setItem('smartpay_token', res.data.token);
      setToken(res.data.token);
      // Fetch full details with account
      const meRes = await api.get('/auth/me');
      setUser(meRes.data);
      return meRes.data;
    }
    throw new Error(res.message || 'Login failed');
  }, []);

  // Register handler
  const register = useCallback(async (userData) => {
    const res = await api.post('/auth/register', userData);
    if (res.success && res.data?.token) {
      localStorage.setItem('smartpay_token', res.data.token);
      setToken(res.data.token);
      const meRes = await api.get('/auth/me');
      setUser(meRes.data);
      return meRes.data;
    }
    throw new Error(res.message || 'Registration failed');
  }, []);

  // Quick switch between SmartPay accounts for viva/demonstration
  const quickSwitch = useCallback(async (identifier) => {
    setLoading(true);
    try {
      await login(identifier, 'Demo@1234');
    } catch (err) {
      console.error('Quick switch failed:', err);
    } finally {
      setLoading(false);
    }
  }, [login]);

  // Logout handler
  const logout = useCallback(() => {
    localStorage.removeItem('smartpay_token');
    setToken(null);
    setUser(null);
  }, []);

  const contextValue = useMemo(
    () => ({
      user,
      token,
      loading,
      login,
      register,
      logout,
      refreshUser,
      quickSwitch,
      demoUsers: DEMO_USERS,
      isAuthenticated: !!token && !!user
    }),
    [user, token, loading, login, register, logout, refreshUser, quickSwitch]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
