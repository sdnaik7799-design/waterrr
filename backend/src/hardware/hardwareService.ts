import { prisma } from '../config/prisma';
import { createAlert } from '../services/alertService';
import { buildLiveSnapshot } from '../services/dashboardService';
import { getCurrentFlow, recordFlowReading } from '../services/flowService';
import {
  hasActiveLeakage,
  recordLeakageEvent,
  ZONE_LABELS,
} from '../services/leakageService';
import { safetyEngine } from '../services/safetyService';
import { getCurrentTank, recordTankReading } from '../services/tankService';
import { socketHub } from '../socket/socketHub';
import { LeakageZone } from '../types/domain';

export interface HardwareTelemetryPayload {
  deviceId: string;
  deviceName?: string;
  deviceType?: 'ESP32' | 'ARDUINO_UNO';
  firmwareVersion?: string;
  ipAddress?: string;
  rssiDbm?: number;
  tankLevelPercent: number;
  flowRateLpm: number;
  totalLiters?: number;
  leakageSensors?: {
    pipe?: boolean | number;
    tankArea?: boolean | number;
    surrounding?: boolean | number;
  };
  motorReportedState?: 'ON' | 'OFF' | 'FAULT';
}

function parseSensor(value: boolean | number | undefined): { leaking: boolean; moisturePct: number } {
  if (typeof value === 'boolean') {
    return { leaking: value, moisturePct: value ? 85 : 6 };
  }
  if (typeof value === 'number') {
    return { leaking: value >= 60, moisturePct: Math.max(0, Math.min(100, value)) };
  }
  return { leaking: false, moisturePct: 6 };
}

export async function ingestHardwareTelemetry(payload: HardwareTelemetryPayload) {
  const prevTank = await getCurrentTank();
  const prevFlow = await getCurrentFlow();

  await prisma.deviceStatus.upsert({
    where: { deviceId: payload.deviceId },
    update: {
      deviceName: payload.deviceName || payload.deviceId,
      deviceType: payload.deviceType || 'ESP32',
      mode: 'HARDWARE',
      connectivity: 'ONLINE',
      firmwareVersion: payload.firmwareVersion || null,
      ipAddress: payload.ipAddress || null,
      rssiDbm: payload.rssiDbm ?? null,
      lastHeartbeatAt: new Date(),
    },
    create: {
      deviceId: payload.deviceId,
      deviceName: payload.deviceName || payload.deviceId,
      deviceType: payload.deviceType || 'ESP32',
      mode: 'HARDWARE',
      connectivity: 'ONLINE',
      firmwareVersion: payload.firmwareVersion || null,
      ipAddress: payload.ipAddress || null,
      rssiDbm: payload.rssiDbm ?? null,
      lastHeartbeatAt: new Date(),
    },
  });

  const delta = payload.tankLevelPercent - prevTank.levelPercent;
  const fillingState = delta > 0.1 ? 'FILLING' : delta < -0.1 ? 'DRAINING' : 'IDLE';

  await Promise.all([
    recordTankReading({
      levelPercent: payload.tankLevelPercent,
      fillingState,
      source: 'HARDWARE',
      deviceId: payload.deviceId,
    }),
    recordFlowReading({
      flowRateLpm: payload.flowRateLpm,
      totalLiters: payload.totalLiters ?? prevFlow.totalLiters,
      source: 'HARDWARE',
      deviceId: payload.deviceId,
    }),
  ]);

  if (payload.leakageSensors) {
    const entries: Array<[LeakageZone, boolean | number | undefined]> = [
      ['PIPE', payload.leakageSensors.pipe],
      ['TANK_AREA', payload.leakageSensors.tankArea],
      ['SURROUNDING', payload.leakageSensors.surrounding],
    ];

    for (const [zone, rawVal] of entries) {
      if (rawVal === undefined) continue;
      const parsed = parseSensor(rawVal);
      await recordLeakageEvent({
        zone,
        status: parsed.leaking ? 'LEAKAGE_DETECTED' : 'NORMAL',
        severity: parsed.leaking ? 'CRITICAL' : 'INFO',
        moisturePct: parsed.moisturePct,
        description: parsed.leaking
          ? `Hardware sensor ${payload.deviceId} reported leakage in ${ZONE_LABELS[zone]}.`
          : `Hardware sensor ${payload.deviceId} reported normal reading.`,
        source: 'HARDWARE',
        deviceId: payload.deviceId,
      });

      if (parsed.leaking) {
        await createAlert({
          type: 'LEAKAGE',
          severity: 'CRITICAL',
          title: `Hardware Leakage Alert (${ZONE_LABELS[zone]})`,
          message: `Device ${payload.deviceId} reported ${parsed.moisturePct}% moisture.`,
          soundKey: 'LEAKAGE',
          zone,
          source: 'HARDWARE',
        });
      }
    }
  }

  const activeLeaks = await hasActiveLeakage();
  await safetyEngine.evaluateTelemetry({
    tankLevelPercent: payload.tankLevelPercent,
    previousTankLevelPercent: prevTank.levelPercent,
    flowRateLpm: payload.flowRateLpm,
    activeLeaks: activeLeaks.map((l) => ({
      zone: l.zone,
      label: ZONE_LABELS[l.zone],
      moisturePct: l.moisturePct,
    })),
    intervalMs: 2500,
    source: 'HARDWARE',
  });

  const snapshot = await buildLiveSnapshot();
  socketHub.emit('system:update', snapshot);

  return {
    accepted: true,
    deviceId: payload.deviceId,
    motorCommand: safetyEngine.isMotorOn() ? 'ON' : 'OFF',
    faultLocked: safetyEngine.isFaultLocked(),
    timestamp: new Date().toISOString(),
  };
}

export async function getHardwareDevices() {
  return prisma.deviceStatus.findMany({ orderBy: { deviceType: 'desc' } });
}
