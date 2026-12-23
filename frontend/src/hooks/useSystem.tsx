import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { io, Socket } from 'socket.io-client';
import { apiRequest, getStoredToken } from '../services/api';
import { soundEngine } from '../services/soundEngine';
import {
  DashboardOverview,
  LiveSystemSnapshot,
  NotificationSettings,
  SimulationScenario,
  SystemAlertItem,
} from '../types/api';
import { useAuth } from './useAuth';

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL' | 'SUCCESS';
}

interface SystemContextValue {
  overview: DashboardOverview | null;
  snapshot: LiveSystemSnapshot | null;
  connected: boolean;
  lastUpdatedAt: string | null;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  refreshOverview: () => Promise<void>;
  setScenario: (scenario: SimulationScenario) => Promise<void>;
  startSimulation: (scenario?: SimulationScenario) => Promise<void>;
  stopSimulation: () => Promise<void>;
  toggleMute: () => Promise<void>;
}

const SystemContext = createContext<SystemContextValue | null>(null);

export function SystemProvider({ children }: { children: ReactNode }) {
  const { user, notifications, setNotificationsLocal } = useAuth();
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [snapshot, setSnapshot] = useState<LiveSystemSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const socketRef = useRef<Socket | null>(null);
  const notifRef = useRef<NotificationSettings | null>(notifications);

  useEffect(() => {
    notifRef.current = notifications;
  }, [notifications]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  }, []);

  const refreshOverview = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiRequest<DashboardOverview>('/dashboard/overview');
      setOverview(data);
      setSnapshot(data.snapshot);
      setLastUpdatedAt(new Date().toISOString());
    } catch {
      // handled gracefully by pages
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setOverview(null);
      setSnapshot(null);
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setConnected(false);
      return;
    }

    void refreshOverview();

    const token = getStoredToken();
    const socket = io('/', {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      withCredentials: true,
      auth: token ? { token } : undefined,
    });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('system:update', (nextSnapshot: LiveSystemSnapshot) => {
      setSnapshot(nextSnapshot);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              snapshot: nextSnapshot,
              miniTrend: [
                ...prev.miniTrend.slice(-15),
                { time: nextSnapshot.tank.recordedAt, levelPercent: nextSnapshot.tank.levelPercent },
              ],
            }
          : prev
      );
      setLastUpdatedAt(new Date().toISOString());
    });

    socket.on('motor:update', () => {
      void refreshOverview();
    });

    socket.on('simulation:update', () => {
      void refreshOverview();
    });

    socket.on('alert:new', (alert: SystemAlertItem) => {
      soundEngine.play(alert.soundKey, notifRef.current);
      pushToast({
        title: alert.title,
        message: alert.message,
        severity:
          alert.severity === 'CRITICAL'
            ? 'CRITICAL'
            : alert.severity === 'WARNING'
              ? 'WARNING'
              : 'INFO',
      });
      void refreshOverview();
    });

    socket.on('alert:update', () => {
      void refreshOverview();
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [user, refreshOverview, pushToast]);

  const setScenario = useCallback(
    async (scenario: SimulationScenario) => {
      await apiRequest('/simulation/scenario', {
        method: 'POST',
        body: JSON.stringify({ scenario }),
      });
      pushToast({
        title: 'Simulation Scenario Changed',
        message: `Active DEMO scenario switched to ${scenario.replace(/_/g, ' ')}.`,
        severity: 'INFO',
      });
      await refreshOverview();
    },
    [pushToast, refreshOverview]
  );

  const startSimulation = useCallback(
    async (scenario?: SimulationScenario) => {
      await apiRequest('/simulation/start', {
        method: 'POST',
        body: JSON.stringify(scenario ? { scenario } : {}),
      });
      pushToast({
        title: 'Simulation Running',
        message: 'Backend telemetry simulator is active (DEMO MODE).',
        severity: 'SUCCESS',
      });
      await refreshOverview();
    },
    [pushToast, refreshOverview]
  );

  const stopSimulation = useCallback(async () => {
    await apiRequest('/simulation/stop', { method: 'POST' });
    pushToast({
      title: 'Simulation Paused',
      message: 'Virtual telemetry generator has been stopped.',
      severity: 'INFO',
    });
    await refreshOverview();
  }, [pushToast, refreshOverview]);

  const toggleMute = useCallback(async () => {
    const current = notifRef.current;
    const nextMuted = !current?.muted;
    const updated = await apiRequest<{ notifications: NotificationSettings }>('/settings', {
      method: 'PUT',
      body: JSON.stringify({ notifications: { muted: nextMuted } }),
    });
    setNotificationsLocal(updated.notifications);
    pushToast({
      title: nextMuted ? 'Alert Sounds Muted' : 'Alert Sounds Enabled',
      message: nextMuted
        ? 'Audio patterns are silenced until unmuted.'
        : 'Distinct audio alerts will play on new events.',
      severity: 'INFO',
    });
  }, [setNotificationsLocal, pushToast]);

  return (
    <SystemContext.Provider
      value={{
        overview,
        snapshot,
        connected,
        lastUpdatedAt,
        toasts,
        dismissToast,
        pushToast,
        refreshOverview,
        setScenario,
        startSimulation,
        stopSimulation,
        toggleMute,
      }}
    >
      {children}
    </SystemContext.Provider>
  );
}

export function useSystem() {
  const ctx = useContext(SystemContext);
  if (!ctx) throw new Error('useSystem must be used inside SystemProvider');
  return ctx;
}
