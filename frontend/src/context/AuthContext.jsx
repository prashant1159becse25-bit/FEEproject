import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const DEMO_USERS = [
  { name: 'Prince Sharma', email: 'prince@smartpay.demo', upi: 'prince@smartpay', role: 'user', desc: 'Primary Demo User (₹25,000)' },
  { name: 'Ayush Joshi', email: 'ayush@smartpay.demo', upi: 'ayush@smartpay', role: 'user', desc: 'Demo Recipient (₹18,500)' },
  { name: 'Pulkit Mittal', email: 'pulkit@smartpay.demo', upi: 'pulkit@smartpay', role: 'user', desc: 'Demo Contact (₹12,000)' },
  { name: 'Prashant Thakur', email: 'prashant@smartpay.demo', upi: 'prashant@smartpay', role: 'user', desc: 'High Balance Demo (₹35,000)' },
  { name: 'Kabir Singh', email: 'kabir@smartpay.demo', upi: 'kabir@smartpay', role: 'user', desc: 'Demo Student (₹15,000)' },
  { name: 'Admin User', email: 'admin@smartpay.demo', upi: 'admin@smartpay', role: 'admin', desc: 'Admin Dashboard Access (₹50,000)' }
];

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('smartpay_token') || null);
  const [loading, setLoading] = useState(true);

  // Initialize and verify session on load
  useEffect(() => {
    async function loadUser() {
      if (token) {
        try {
          const res = await api.get('/auth/me');
          if (res.success) {
            setUser(res.data);
          }
        } catch (err) {
          console.warn('Session verification failed:', err.message);
          logout();
        }
      }
      setLoading(false);
    }
    loadUser();
  }, [token]);

  // Refresh user balance and profile from backend
  const refreshUser = async () => {
    try {
      const res = await api.get('/auth/me');
      if (res.success) {
        setUser(res.data);
      }
      return res.data;
    } catch (err) {
      console.error('Failed to refresh user data:', err);
    }
  };

  // Login handler
  const login = async (identifier, password) => {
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
  };

  // Register handler
  const register = async (userData) => {
    const res = await api.post('/auth/register', userData);
    if (res.success && res.data?.token) {
      localStorage.setItem('smartpay_token', res.data.token);
      setToken(res.data.token);
      const meRes = await api.get('/auth/me');
      setUser(meRes.data);
      return meRes.data;
    }
    throw new Error(res.message || 'Registration failed');
  };

  // Quick switch between demo accounts for viva/demonstration
  const quickSwitch = async (email) => {
    setLoading(true);
    try {
      await login(email, 'Demo@1234');
    } catch (err) {
      console.error('Quick switch failed:', err);
    } finally {
      setLoading(false);
    }
  };

  // Logout handler
  const logout = () => {
    localStorage.removeItem('smartpay_token');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{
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
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
