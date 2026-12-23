import { prisma } from '../config/prisma';
import { getSystemSettings } from './settingsService';
import { DataSourceMode, FillingState, TankStatus } from '../types/domain';

export function computeTankStatus(
  levelPercent: number,
  lowThreshold: number,
  highThreshold: number
): TankStatus {
  if (levelPercent <= Math.max(10, lowThreshold * 0.5)) return 'CRITICAL_LOW';
  if (levelPercent <= lowThreshold) return 'LOW';
  if (levelPercent >= 98) return 'FULL';
  if (levelPercent >= highThreshold) return 'HIGH';
  return 'NORMAL';
}

export async function getCurrentTank() {
  const [latest, settings] = await Promise.all([
    prisma.tankReading.findFirst({ orderBy: { recordedAt: 'desc' } }),
    getSystemSettings(),
  ]);

  if (!latest) {
    return {
      levelPercent: 50,
      volumeLiters: settings.tankCapacityLiters * 0.5,
      capacityLiters: settings.tankCapacityLiters,
      status: 'NORMAL' as TankStatus,
      fillingState: 'IDLE' as FillingState,
      source: settings.dataSourceMode as DataSourceMode,
      recordedAt: new Date().toISOString(),
      thresholds: {
        low: settings.lowLevelThresholdPct,
        high: settings.highLevelThresholdPct,
      },
    };
  }

  return {
    id: latest.id,
    levelPercent: latest.levelPercent,
    volumeLiters: latest.volumeLiters,
    capacityLiters: latest.capacityL,
    status: latest.status as TankStatus,
    fillingState: latest.fillingState as FillingState,
    source: latest.source as DataSourceMode,
    deviceId: latest.deviceId,
    recordedAt: latest.recordedAt.toISOString(),
    thresholds: {
      low: settings.lowLevelThresholdPct,
      high: settings.highLevelThresholdPct,
    },
  };
}

export async function getTankHistory(limit = 60, hours?: number) {
  const where: Record<string, unknown> = {};
  if (hours && hours > 0) {
    where.recordedAt = { gte: new Date(Date.now() - hours * 3600 * 1000) };
  }

  const rows = await prisma.tankReading.findMany({
    where,
    orderBy: { recordedAt: 'desc' },
    take: Math.min(limit, 500),
  });

  return rows.reverse().map((r) => ({
    id: r.id,
    levelPercent: r.levelPercent,
    volumeLiters: r.volumeLiters,
    capacityLiters: r.capacityL,
    status: r.status,
    fillingState: r.fillingState,
    source: r.source,
    recordedAt: r.recordedAt.toISOString(),
  }));
}

export async function recordTankReading(input: {
  levelPercent: number;
  fillingState: FillingState;
  source: DataSourceMode;
  deviceId?: string;
}) {
  const settings = await getSystemSettings();
  const clamped = Math.max(0, Math.min(100, Number(input.levelPercent.toFixed(1))));
  const volumeLiters = Number(((clamped / 100) * settings.tankCapacityLiters).toFixed(1));
  const status = computeTankStatus(
    clamped,
    settings.lowLevelThresholdPct,
    settings.highLevelThresholdPct
  );

  return prisma.tankReading.create({
    data: {
      levelPercent: clamped,
      volumeLiters,
      capacityL: settings.tankCapacityLiters,
      status,
      fillingState: input.fillingState,
      source: input.source,
      deviceId: input.deviceId || (input.source === 'DEMO' ? 'DEMO-SIM-01' : undefined),
    },
  });
}
