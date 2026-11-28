import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, setUnauthorizedHandler } from '../lib/api';

const AuthContext = createContext(null);

const readStoredUser = () => {
  try { return localStorage.getItem('token') ? JSON.parse(localStorage.getItem('user')) : null; }
  catch { return null; }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);

  const store = useCallback(next => {
    localStorage.setItem('user', JSON.stringify(next));
    setUser(next);
  }, []);

  const login = useCallback((token, userData) => {
    localStorage.setItem('token', token);
    store(userData);
  }, [store]);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  }, []);

  useEffect(() => { setUnauthorizedHandler(logout); }, [logout]);

  const refresh = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const fresh = await api.get('/me');
      // A reply that arrives after sign-out (or another sign-in) must not restore the old session.
      if (localStorage.getItem('token') === token) store(fresh);
    } catch { /* 401 already signs out; other errors keep the cached user */ }
  }, [store]);

  // Approval, activation and revocation must appear without signing in again.
  const waiting = user?.role === 'STUDENT' && user.status !== 'ACTIVE';
  useEffect(() => {
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [refresh]);
  useEffect(() => {
    const timer = setInterval(refresh, waiting ? 20000 : 120000);
    return () => clearInterval(timer);
  }, [refresh, waiting]);

  return (
    <AuthContext.Provider value={{ user, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
