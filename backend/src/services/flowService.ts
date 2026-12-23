import { prisma } from '../config/prisma';
import { getSystemSettings } from './settingsService';
import { DataSourceMode } from '../types/domain';

export async function getCurrentFlow() {
  const [latest, settings] = await Promise.all([
    prisma.flowReading.findFirst({ orderBy: { recordedAt: 'desc' } }),
    getSystemSettings(),
  ]);

  if (!latest) {
    return {
      flowRateLpm: 0,
      flowDetected: false,
      totalLiters: 0,
      minThresholdLpm: settings.minFlowThresholdLpm,
      source: settings.dataSourceMode as DataSourceMode,
      recordedAt: new Date().toISOString(),
    };
  }

  return {
    id: latest.id,
    flowRateLpm: latest.flowRateLpm,
    flowDetected: latest.flowDetected,
    totalLiters: latest.totalLiters,
    minThresholdLpm: settings.minFlowThresholdLpm,
    source: latest.source as DataSourceMode,
    deviceId: latest.deviceId,
    recordedAt: latest.recordedAt.toISOString(),
  };
}

export async function getFlowHistory(limit = 60, hours?: number) {
  const where: Record<string, unknown> = {};
  if (hours && hours > 0) {
    where.recordedAt = { gte: new Date(Date.now() - hours * 3600 * 1000) };
  }

  const rows = await prisma.flowReading.findMany({
    where,
    orderBy: { recordedAt: 'desc' },
    take: Math.min(limit, 500),
  });

  return rows.reverse().map((r) => ({
    id: r.id,
    flowRateLpm: r.flowRateLpm,
    flowDetected: r.flowDetected,
    totalLiters: r.totalLiters,
    source: r.source,
    recordedAt: r.recordedAt.toISOString(),
  }));
}

export async function recordFlowReading(input: {
  flowRateLpm: number;
  totalLiters: number;
  source: DataSourceMode;
  deviceId?: string;
}) {
  const settings = await getSystemSettings();
  const rate = Math.max(0, Number(input.flowRateLpm.toFixed(2)));
  const flowDetected = rate >= settings.minFlowThresholdLpm;

  return prisma.flowReading.create({
    data: {
      flowRateLpm: rate,
      flowDetected,
      totalLiters: Number(input.totalLiters.toFixed(1)),
      source: input.source,
      deviceId: input.deviceId || (input.source === 'DEMO' ? 'DEMO-SIM-01' : undefined),
    },
  });
}
