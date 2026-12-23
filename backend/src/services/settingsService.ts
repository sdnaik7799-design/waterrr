import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';

export interface UpdateSettingsInput {
  tankCapacityLiters?: number;
  lowLevelThresholdPct?: number;
  highLevelThresholdPct?: number;
  minFlowThresholdLpm?: number;
  noFlowTimeoutSec?: number;
  autoSafetyShutdown?: boolean;
  autoStopOnFullTank?: boolean;
  dataSourceMode?: 'DEMO' | 'HARDWARE';
  simulationIntervalMs?: number;
  simulationDefaultMode?: string;
  adminName?: string;
  notifications?: {
    soundEnabled?: boolean;
    muted?: boolean;
    volume?: number;
    leakageSound?: boolean;
    noFlowSound?: boolean;
    lowTankSound?: boolean;
    fullTankSound?: boolean;
    motorShutdownSound?: boolean;
    recoverySound?: boolean;
    browserNotifications?: boolean;
  };
}

export async function getSystemSettings() {
  let settings = await prisma.systemSetting.findUnique({ where: { id: 'default' } });
  if (!settings) {
    settings = await prisma.systemSetting.create({ data: { id: 'default' } });
  }
  return settings;
}

export async function getNotificationSettings(userId: string) {
  let notif = await prisma.notificationSetting.findUnique({ where: { userId } });
  if (!notif) {
    notif = await prisma.notificationSetting.create({ data: { userId } });
  }
  return notif;
}

export async function getCombinedSettings(userId: string) {
  const [system, notifications, user, devices] = await Promise.all([
    getSystemSettings(),
    getNotificationSettings(userId),
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, role: true, lastLoginAt: true, createdAt: true },
    }),
    prisma.deviceStatus.findMany({ orderBy: { deviceType: 'desc' } }),
  ]);

  return { system, notifications, profile: user, devices };
}

export async function updateCombinedSettings(userId: string, input: UpdateSettingsInput) {
  const current = await getSystemSettings();
  const nextLow = input.lowLevelThresholdPct ?? current.lowLevelThresholdPct;
  const nextHigh = input.highLevelThresholdPct ?? current.highLevelThresholdPct;

  if (nextLow >= nextHigh) {
    throw new AppError(
      'Low-level threshold must be strictly lower than high-level threshold.',
      400,
      'INVALID_THRESHOLDS'
    );
  }

  const systemData: Record<string, unknown> = {};
  if (input.tankCapacityLiters !== undefined) systemData.tankCapacityLiters = input.tankCapacityLiters;
  if (input.lowLevelThresholdPct !== undefined) systemData.lowLevelThresholdPct = input.lowLevelThresholdPct;
  if (input.highLevelThresholdPct !== undefined) systemData.highLevelThresholdPct = input.highLevelThresholdPct;
  if (input.minFlowThresholdLpm !== undefined) systemData.minFlowThresholdLpm = input.minFlowThresholdLpm;
  if (input.noFlowTimeoutSec !== undefined) systemData.noFlowTimeoutSec = input.noFlowTimeoutSec;
  if (input.autoSafetyShutdown !== undefined) systemData.autoSafetyShutdown = input.autoSafetyShutdown;
  if (input.autoStopOnFullTank !== undefined) systemData.autoStopOnFullTank = input.autoStopOnFullTank;
  if (input.dataSourceMode !== undefined) systemData.dataSourceMode = input.dataSourceMode;
  if (input.simulationIntervalMs !== undefined) systemData.simulationIntervalMs = input.simulationIntervalMs;
  if (input.simulationDefaultMode !== undefined) systemData.simulationDefaultMode = input.simulationDefaultMode;

  if (Object.keys(systemData).length > 0) {
    await prisma.systemSetting.upsert({
      where: { id: 'default' },
      update: systemData,
      create: { id: 'default', ...systemData },
    });
  }

  if (input.adminName) {
    await prisma.user.update({
      where: { id: userId },
      data: { name: input.adminName },
    });
  }

  if (input.notifications) {
    await prisma.notificationSetting.upsert({
      where: { userId },
      update: input.notifications,
      create: { userId, ...input.notifications },
    });
  }

  return getCombinedSettings(userId);
}
