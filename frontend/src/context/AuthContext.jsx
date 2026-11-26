import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, userApi } from '../services/api';

const AuthContext = createContext(null);

const idOf = (f) => (typeof f === 'string' ? f : f?._id);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true); // true until the first /auth/me resolves

  const refresh = useCallback(async () => {
    try {
      const { data } = await authApi.me();
      setUser(data.data);
      return data.data;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Re-check the session when the tab regains focus, so a role change by an admin (user -> agent)
  // or a logout elsewhere shows up without a manual reload. Only while logged in.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || !user) return;
      authApi.me()
        .then(({ data }) => setUser((u) => (u && (u.role !== data.data.role || u.name !== data.data.name) ? data.data : u)))
        .catch((err) => { if (err.response?.status === 401) setUser(null); }); // ignore network blips
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [user]);

  const login = useCallback(async (credentials) => {
    const { data } = await authApi.login(credentials);
    setUser(data.data);
    return data.data;
  }, []);

  const register = useCallback(async (body) => {
    const { data } = await authApi.register(body);
    setUser(data.data);
    return data.data;
  }, []);

  const logout = useCallback(async () => {
    try { await authApi.logout(); } finally { setUser(null); }
  }, []);

  // Session established outside login() (e.g. reset-password logs the user in).
  const setSession = useCallback((u) => setUser(u), []);

  const favoriteIds = useMemo(() => new Set((user?.favorites || []).map(idOf)), [user]);

  const toggleFavorite = useCallback(async (propertyId) => {
    const isFav = favoriteIds.has(propertyId);
    const { data } = isFav ? await userApi.removeFavorite(propertyId) : await userApi.addFavorite(propertyId);
    setUser((u) => (u ? { ...u, favorites: data.data } : u));
    return !isFav;
  }, [favoriteIds]);

  const value = useMemo(() => ({
    user, loading, isAuthenticated: Boolean(user), login, register, logout, refresh, setSession,
    favoriteIds, isFavorite: (id) => favoriteIds.has(id), toggleFavorite,
  }), [user, loading, login, register, logout, refresh, setSession, favoriteIds, toggleFavorite]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
