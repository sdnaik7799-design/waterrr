export type DataSourceMode = 'DEMO' | 'HARDWARE';
export type TankStatus = 'NORMAL' | 'LOW' | 'CRITICAL_LOW' | 'HIGH' | 'FULL';
export type FillingState = 'FILLING' | 'DRAINING' | 'IDLE';
export type LeakageZone = 'PIPE' | 'TANK_AREA' | 'SURROUNDING';
export type LeakageStatus = 'NORMAL' | 'LEAKAGE_DETECTED';
export type MotorState = 'ON' | 'OFF' | 'FAULT_LOCKED';
export type MotorAction = 'START' | 'STOP' | 'RESET' | 'AUTO_SHUTDOWN';
export type AlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export type SimulationScenario =
  | 'NORMAL_FLOW'
  | 'NO_FLOW'
  | 'PIPE_LEAKAGE'
  | 'TANK_LEAKAGE'
  | 'LOW_TANK'
  | 'FULL_TANK'
  | 'MOTOR_FAILURE'
  | 'SYSTEM_RECOVERY';

export type AlertType =
  | 'LEAKAGE'
  | 'NO_FLOW'
  | 'NOT_FILLING'
  | 'TANK_LOW'
  | 'TANK_FULL'
  | 'MOTOR_AUTO_STOP'
  | 'SYSTEM_RECOVERY'
  | 'HARDWARE';

export type SoundKey =
  | 'LEAKAGE'
  | 'NO_FLOW'
  | 'TANK_LOW'
  | 'TANK_FULL'
  | 'MOTOR_STOP'
  | 'RECOVERY'
  | 'INFO';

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
    lastAction: MotorAction;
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
