import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../services/api';
import { NotificationSettings, UserProfile } from '../types/api';

interface AuthContextValue {
  user: UserProfile | null;
  notifications: NotificationSettings | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setNotificationsLocal: (next: NotificationSettings) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: UserProfile; notifications: NotificationSettings }>(
        '/auth/me'
      );
      setUser(data.user);
      setNotifications(data.notifications);
    } catch {
      setUser(null);
      setNotifications(null);
      setStoredToken(null);
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    refreshProfile().finally(() => setLoading(false));
  }, [refreshProfile]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiRequest<{
      token: string;
      user: UserProfile;
      notifications: NotificationSettings;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    setNotifications(data.notifications);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore error during logout
    }
    setStoredToken(null);
    setUser(null);
    setNotifications(null);
  }, []);

  const setNotificationsLocal = useCallback((next: NotificationSettings) => {
    setNotifications(next);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, notifications, loading, login, logout, refreshProfile, setNotificationsLocal }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
