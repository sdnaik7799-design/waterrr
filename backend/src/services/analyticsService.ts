import { prisma } from '../config/prisma';
import { buildCsv } from '../utils/csv';

export async function getAnalyticsSummary(range: 'daily' | 'weekly' = 'daily') {
  const days = range === 'weekly' ? 7 : 1;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [tankReadings, flowReadings, leakageEvents, motorEvents, alerts] = await Promise.all([
    prisma.tankReading.findMany({
      where: { recordedAt: { gte: since } },
      orderBy: { recordedAt: 'asc' },
    }),
    prisma.flowReading.findMany({
      where: { recordedAt: { gte: since } },
      orderBy: { recordedAt: 'asc' },
    }),
    prisma.leakageEvent.findMany({
      where: { recordedAt: { gte: since } },
      orderBy: { recordedAt: 'desc' },
    }),
    prisma.motorEvent.findMany({
      where: { recordedAt: { gte: since } },
      orderBy: { recordedAt: 'desc' },
    }),
    prisma.systemAlert.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const avgTankLevel =
    tankReadings.length > 0
      ? Number(
          (tankReadings.reduce((s, r) => s + r.levelPercent, 0) / tankReadings.length).toFixed(1)
        )
      : 0;
  const minTankLevel =
    tankReadings.length > 0 ? Math.min(...tankReadings.map((r) => r.levelPercent)) : 0;
  const maxTankLevel =
    tankReadings.length > 0 ? Math.max(...tankReadings.map((r) => r.levelPercent)) : 0;

  const avgFlowRate =
    flowReadings.length > 0
      ? Number(
          (flowReadings.reduce((s, r) => s + r.flowRateLpm, 0) / flowReadings.length).toFixed(2)
        )
      : 0;
  const peakFlowRate =
    flowReadings.length > 0 ? Math.max(...flowReadings.map((r) => r.flowRateLpm)) : 0;

  const totalVolumeMoved =
    flowReadings.length >= 2
      ? Math.max(
          0,
          Number(
            (flowReadings[flowReadings.length - 1].totalLiters - flowReadings[0].totalLiters).toFixed(1)
          )
        )
      : 0;

  const leakageDetections = leakageEvents.filter((l) => l.status === 'LEAKAGE_DETECTED').length;
  const autoShutdowns = motorEvents.filter((m) => m.action === 'AUTO_SHUTDOWN').length;

  return {
    range,
    since: since.toISOString(),
    kpis: {
      avgTankLevel,
      minTankLevel,
      maxTankLevel,
      avgFlowRate,
      peakFlowRate,
      totalVolumeMoved,
      leakageDetections,
      autoShutdowns,
      totalMotorEvents: motorEvents.length,
      totalAlerts: alerts.length,
    },
    tankHistory: tankReadings.map((r) => ({
      recordedAt: r.recordedAt.toISOString(),
      levelPercent: r.levelPercent,
      volumeLiters: r.volumeLiters,
      fillingState: r.fillingState,
    })),
    flowHistory: flowReadings.map((r) => ({
      recordedAt: r.recordedAt.toISOString(),
      flowRateLpm: r.flowRateLpm,
      flowDetected: r.flowDetected,
      totalLiters: r.totalLiters,
    })),
    leakageHistory: leakageEvents.map((e) => ({
      id: e.id,
      zone: e.zone,
      status: e.status,
      severity: e.severity,
      moisturePct: e.moisturePct,
      description: e.description,
      resolved: e.resolved,
      recordedAt: e.recordedAt.toISOString(),
    })),
    motorHistory: motorEvents.map((m) => ({
      id: m.id,
      action: m.action,
      motorState: m.motorState,
      triggeredBy: m.triggeredBy,
      reason: m.reason,
      safetyBlocked: m.safetyBlocked,
      recordedAt: m.recordedAt.toISOString(),
    })),
  };
}

export async function exportAnalyticsCsv(
  type: 'tank' | 'flow' | 'leakage' | 'motor' | 'alerts' = 'tank',
  range: 'daily' | 'weekly' = 'daily'
) {
  const days = range === 'weekly' ? 7 : 1;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const filename = `aquasentinel-${type}-${range}-${new Date().toISOString().slice(0, 10)}.csv`;

  if (type === 'tank') {
    const rows = await prisma.tankReading.findMany({
      where: { recordedAt: { gte: since } },
      orderBy: { recordedAt: 'desc' },
    });
    return {
      filename,
      csv: buildCsv(
        ['Timestamp', 'Level (%)', 'Volume (L)', 'Capacity (L)', 'Status', 'Filling State', 'Source'],
        rows.map((r) => [
          r.recordedAt.toISOString(),
          r.levelPercent,
          r.volumeLiters,
          r.capacityL,
          r.status,
          r.fillingState,
          r.source,
        ])
      ),
    };
  }

  if (type === 'flow') {
    const rows = await prisma.flowReading.findMany({
      where: { recordedAt: { gte: since } },
      orderBy: { recordedAt: 'desc' },
    });
    return {
      filename,
      csv: buildCsv(
        ['Timestamp', 'Flow Rate (L/min)', 'Flow Detected', 'Cumulative Volume (L)', 'Source'],
        rows.map((r) => [
          r.recordedAt.toISOString(),
          r.flowRateLpm,
          r.flowDetected ? 'YES' : 'NO',
          r.totalLiters,
          r.source,
        ])
      ),
    };
  }

  if (type === 'leakage') {
    const rows = await prisma.leakageEvent.findMany({
      where: { recordedAt: { gte: since } },
      orderBy: { recordedAt: 'desc' },
    });
    return {
      filename,
      csv: buildCsv(
        ['Timestamp', 'Zone', 'Status', 'Severity', 'Moisture (%)', 'Resolved', 'Description', 'Source'],
        rows.map((r) => [
          r.recordedAt.toISOString(),
          r.zone,
          r.status,
          r.severity,
          r.moisturePct ?? '',
          r.resolved ? 'YES' : 'NO',
          r.description,
          r.source,
        ])
      ),
    };
  }

  if (type === 'motor') {
    const rows = await prisma.motorEvent.findMany({
      where: { recordedAt: { gte: since } },
      orderBy: { recordedAt: 'desc' },
    });
    return {
      filename,
      csv: buildCsv(
        ['Timestamp', 'Action', 'Motor State', 'Triggered By', 'Safety Blocked', 'Reason', 'Source'],
        rows.map((r) => [
          r.recordedAt.toISOString(),
          r.action,
          r.motorState,
          r.triggeredBy,
          r.safetyBlocked ? 'YES' : 'NO',
          r.reason,
          r.source,
        ])
      ),
    };
  }

  const rows = await prisma.systemAlert.findMany({
    where: { createdAt: { gte: since } },
    orderBy: { createdAt: 'desc' },
  });
  return {
    filename,
    csv: buildCsv(
      ['Timestamp', 'Type', 'Severity', 'Zone', 'Title', 'Message', 'Active', 'Acknowledged', 'Source'],
      rows.map((r) => [
        r.createdAt.toISOString(),
        r.type,
        r.severity,
        r.zone || '',
        r.title,
        r.message,
        r.active ? 'YES' : 'NO',
        r.acknowledged ? 'YES' : 'NO',
        r.source,
      ])
    ),
  };
}
