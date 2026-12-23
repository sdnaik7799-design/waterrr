export type DataSourceMode = 'DEMO' | 'HARDWARE';
export type TankStatus = 'NORMAL' | 'LOW' | 'CRITICAL_LOW' | 'HIGH' | 'FULL';
export type FillingState = 'FILLING' | 'DRAINING' | 'IDLE';
export type LeakageZone = 'PIPE' | 'TANK_AREA' | 'SURROUNDING';
export type LeakageStatus = 'NORMAL' | 'LEAKAGE_DETECTED';
export type MotorState = 'ON' | 'OFF' | 'FAULT_LOCKED';
export type AlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL';
export type SoundKey =
  | 'LEAKAGE'
  | 'NO_FLOW'
  | 'TANK_LOW'
  | 'TANK_FULL'
  | 'MOTOR_STOP'
  | 'RECOVERY'
  | 'INFO';

export type SimulationScenario =
  | 'NORMAL_FLOW'
  | 'NO_FLOW'
  | 'PIPE_LEAKAGE'
  | 'TANK_LEAKAGE'
  | 'LOW_TANK'
  | 'FULL_TANK'
  | 'MOTOR_FAILURE'
  | 'SYSTEM_RECOVERY';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: string;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export interface NotificationSettings {
  id: string;
  userId: string;
  soundEnabled: boolean;
  muted: boolean;
  volume: number;
  leakageSound: boolean;
  noFlowSound: boolean;
  lowTankSound: boolean;
  fullTankSound: boolean;
  motorShutdownSound: boolean;
  recoverySound: boolean;
  browserNotifications: boolean;
}

export interface SystemSettings {
  id: string;
  tankCapacityLiters: number;
  lowLevelThresholdPct: number;
  highLevelThresholdPct: number;
  minFlowThresholdLpm: number;
  noFlowTimeoutSec: number;
  autoSafetyShutdown: boolean;
  autoStopOnFullTank: boolean;
  dataSourceMode: DataSourceMode;
  simulationIntervalMs: number;
  simulationDefaultMode: SimulationScenario;
  hardwareApiKeyHint: string;
  updatedAt: string;
}

export interface LeakageZoneSnapshot {
  zone: LeakageZone;
  label: string;
  status: LeakageStatus;
  severity: AlertSeverity;
  moisturePct: number;
  description: string;
  resolved: boolean;
  lastUpdatedAt: string;
}

export interface LiveSystemSnapshot {
  overallStatus: 'NORMAL' | 'WARNING' | 'CRITICAL' | 'FAULT_LOCKED';
  dataSourceMode: DataSourceMode;
  timestamp: string;
  tank: {
    levelPercent: number;
    volumeLiters: number;
    capacityLiters: number;
    status: TankStatus;
    fillingState: FillingState;
    recordedAt: string;
  };
  flow: {
    flowRateLpm: number;
    flowDetected: boolean;
    totalLiters: number;
    recordedAt: string;
  };
  leakageZones: LeakageZoneSnapshot[];
  motor: {
    state: MotorState;
    faultLocked: boolean;
    manualStopped?: boolean;
    shutdownReason: string | null;
    lastAction: string;
    lastChangedAt: string;
    safeToStart: boolean;
    blockingReasons: string[];
  };
  simulation: {
    running: boolean;
    scenario: SimulationScenario;
    intervalMs: number;
    tickCount: number;
    startedAt: string | null;
  };
  alerts: {
    totalAlerts: number;
    activeAlerts: number;
    unacknowledgedAlerts: number;
    activeWarnings: number;
    criticalAlerts: number;
  };
}

export interface SystemAlertItem {
  id: string;
  type: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  soundKey: SoundKey;
  zone: string | null;
  acknowledged: boolean;
  acknowledgedAt: string | null;
  active: boolean;
  resolvedAt: string | null;
  source: DataSourceMode;
  createdAt: string;
  acknowledger?: { name: string; email: string } | null;
}

export interface MotorEventItem {
  id: string;
  action: string;
  motorState: MotorState;
  triggeredBy: string;
  reason: string;
  safetyBlocked: boolean;
  source: DataSourceMode;
  userName?: string | null;
  recordedAt: string;
}

export interface DeviceStatusItem {
  id: string;
  deviceId: string;
  deviceName: string;
  deviceType: string;
  mode: DataSourceMode;
  connectivity: string;
  firmwareVersion: string | null;
  ipAddress: string | null;
  rssiDbm: number | null;
  lastHeartbeatAt: string | null;
}

export interface DashboardOverview {
  snapshot: LiveSystemSnapshot;
  consumption: {
    todayLiters: number;
    avgFlowLpm: number;
    peakFlowLpm: number;
    samplesToday: number;
  };
  miniTrend: Array<{ time: string; levelPercent: number }>;
  devices: DeviceStatusItem[];
  recentActivities: Array<{
    id: string;
    category: 'ALERT' | 'MOTOR' | 'LEAKAGE';
    title: string;
    detail: string;
    severity: string;
    timestamp: string;
  }>;
}
