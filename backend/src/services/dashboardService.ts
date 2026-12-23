import { prisma } from '../config/prisma';
import { getAlertCounts } from './alertService';
import { getCurrentFlow } from './flowService';
import { getLeakageStatus } from './leakageService';
import { safetyEngine } from './safetyService';
import { getSystemSettings } from './settingsService';
import { getCurrentTank } from './tankService';
import { simulationEngine } from '../simulation/simulationEngine';
import { DataSourceMode, LiveSystemSnapshot } from '../types/domain';

export async function buildLiveSnapshot(): Promise<LiveSystemSnapshot> {
  const [settings, tank, flow, leakageZones, motor, alerts] = await Promise.all([
    getSystemSettings(),
    getCurrentTank(),
    getCurrentFlow(),
    getLeakageStatus(),
    safetyEngine.getStatus(),
    getAlertCounts(),
  ]);

  const simStatus = simulationEngine.getStatus();
  const hasLeak = leakageZones.some((z) => z.status === 'LEAKAGE_DETECTED' && !z.resolved);

  let overallStatus: LiveSystemSnapshot['overallStatus'] = 'NORMAL';
  if (hasLeak || alerts.criticalAlerts > 0) {
    overallStatus = 'CRITICAL';
  } else if (motor.faultLocked) {
    overallStatus = 'FAULT_LOCKED';
  } else if (
    alerts.activeWarnings > 0 ||
    tank.status === 'LOW' ||
    tank.status === 'CRITICAL_LOW' ||
    tank.status === 'FULL'
  ) {
    overallStatus = 'WARNING';
  }

  return {
    overallStatus,
    dataSourceMode: settings.dataSourceMode as DataSourceMode,
    timestamp: new Date().toISOString(),
    tank: {
      levelPercent: tank.levelPercent,
      volumeLiters: tank.volumeLiters,
      capacityLiters: tank.capacityLiters,
      status: tank.status,
      fillingState: tank.fillingState,
      recordedAt: tank.recordedAt,
    },
    flow: {
      flowRateLpm: flow.flowRateLpm,
      flowDetected: flow.flowDetected,
      totalLiters: flow.totalLiters,
      recordedAt: flow.recordedAt,
    },
    leakageZones,
    motor: {
      state: motor.state,
      faultLocked: motor.faultLocked,
      manualStopped: motor.manualStopped,
      shutdownReason: motor.shutdownReason,
      lastAction: motor.lastAction,
      lastChangedAt: motor.lastChangedAt,
      safeToStart: motor.safeToStart,
      blockingReasons: motor.blockingReasons,
    },
    simulation: simStatus,
    alerts,
  };
}

export async function getDashboardOverview() {
  const snapshot = await buildLiveSnapshot();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [recentAlerts, recentMotorEvents, recentLeakEvents, flowToday, tankTrend, devices] =
    await Promise.all([
      prisma.systemAlert.findMany({ orderBy: { createdAt: 'desc' }, take: 6 }),
      prisma.motorEvent.findMany({ orderBy: { recordedAt: 'desc' }, take: 6 }),
      prisma.leakageEvent.findMany({
        where: { status: 'LEAKAGE_DETECTED' },
        orderBy: { recordedAt: 'desc' },
        take: 4,
      }),
      prisma.flowReading.findMany({
        where: { recordedAt: { gte: startOfDay } },
        orderBy: { recordedAt: 'asc' },
      }),
      prisma.tankReading.findMany({
        orderBy: { recordedAt: 'desc' },
        take: 16,
      }),
      prisma.deviceStatus.findMany({ orderBy: { deviceType: 'desc' } }),
    ]);

  const firstFlow = flowToday[0];
  const lastFlow = flowToday[flowToday.length - 1];
  const consumptionTodayLiters =
    firstFlow && lastFlow
      ? Math.max(0, Number((lastFlow.totalLiters - firstFlow.totalLiters).toFixed(1)))
      : 0;
  const avgFlowToday =
    flowToday.length > 0
      ? Number(
          (flowToday.reduce((sum, r) => sum + r.flowRateLpm, 0) / flowToday.length).toFixed(2)
        )
      : 0;
  const peakFlowToday =
    flowToday.length > 0
      ? Number(Math.max(...flowToday.map((r) => r.flowRateLpm)).toFixed(2))
      : 0;

  const recentActivities = [
    ...recentAlerts.map((a) => ({
      id: `alert-${a.id}`,
      category: 'ALERT' as const,
      title: a.title,
      detail: a.message,
      severity: a.severity,
      timestamp: a.createdAt.toISOString(),
    })),
    ...recentMotorEvents.map((m) => ({
      id: `motor-${m.id}`,
      category: 'MOTOR' as const,
      title: `Motor ${m.action}`,
      detail: m.reason,
      severity: m.action === 'AUTO_SHUTDOWN' ? 'CRITICAL' : 'INFO',
      timestamp: m.recordedAt.toISOString(),
    })),
    ...recentLeakEvents.map((l) => ({
      id: `leak-${l.id}`,
      category: 'LEAKAGE' as const,
      title: `${l.zone.replace('_', ' ')} Leakage`,
      detail: l.description,
      severity: l.severity,
      timestamp: l.recordedAt.toISOString(),
    })),
  ]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 10);

  return {
    snapshot,
    consumption: {
      todayLiters: consumptionTodayLiters,
      avgFlowLpm: avgFlowToday,
      peakFlowLpm: peakFlowToday,
      samplesToday: flowToday.length,
    },
    miniTrend: tankTrend.reverse().map((t) => ({
      time: t.recordedAt.toISOString(),
      levelPercent: t.levelPercent,
    })),
    devices,
    recentActivities,
  };
}
