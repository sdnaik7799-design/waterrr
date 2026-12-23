import { prisma } from '../config/prisma';
import { socketHub } from '../socket/socketHub';
import { AlertSeverity, AlertType, DataSourceMode, SoundKey } from '../types/domain';

interface CreateAlertInput {
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  soundKey: SoundKey;
  zone?: string;
  source?: DataSourceMode;
  dedupeMs?: number;
}

const lastAlertByKey = new Map<string, number>();

export async function createAlert(input: CreateAlertInput) {
  const dedupeKey = `${input.type}:${input.zone || 'GLOBAL'}`;
  const dedupeMs = input.dedupeMs ?? 15000;
  const now = Date.now();
  const prev = lastAlertByKey.get(dedupeKey) || 0;

  if (now - prev < dedupeMs) {
    return null;
  }

  // Avoid flooding the feed with duplicate active alerts of the same type & zone
  if (input.type !== 'SYSTEM_RECOVERY') {
    const existingActive = await prisma.systemAlert.findFirst({
      where: {
        active: true,
        type: input.type,
        zone: input.zone || null,
      },
      select: { id: true },
    });
    if (existingActive) {
      lastAlertByKey.set(dedupeKey, now);
      return null;
    }
  }

  lastAlertByKey.set(dedupeKey, now);

  const alert = await prisma.systemAlert.create({
    data: {
      type: input.type,
      severity: input.severity,
      title: input.title,
      message: input.message,
      soundKey: input.soundKey,
      zone: input.zone || null,
      active: input.type !== 'SYSTEM_RECOVERY',
      acknowledged: false,
      source: input.source || 'DEMO',
    },
  });

  socketHub.emit('alert:new', alert);
  return alert;
}

export async function resolveAlertsByTypes(types: AlertType[], zone?: string) {
  const where: Record<string, unknown> = {
    active: true,
    type: { in: types },
  };
  if (zone) where.zone = zone;

  const updated = await prisma.systemAlert.updateMany({
    where,
    data: { active: false, resolvedAt: new Date() },
  });

  if (updated.count > 0) {
    for (const type of types) {
      lastAlertByKey.delete(`${type}:${zone || 'GLOBAL'}`);
      lastAlertByKey.delete(`${type}:PIPE`);
      lastAlertByKey.delete(`${type}:TANK_AREA`);
      lastAlertByKey.delete(`${type}:SURROUNDING`);
    }
    socketHub.emit('alert:update', { resolvedTypes: types, count: updated.count });
  }
  return updated.count;
}

export async function clearAlertCooldowns() {
  lastAlertByKey.clear();
}

export async function listAlerts(params: {
  active?: boolean;
  severity?: string;
  type?: string;
  acknowledged?: boolean;
  limit?: number;
}) {
  const where: Record<string, unknown> = {};
  if (params.active !== undefined) where.active = params.active;
  if (params.severity) where.severity = params.severity;
  if (params.type) where.type = params.type;
  if (params.acknowledged !== undefined) where.acknowledged = params.acknowledged;

  const [items, counts] = await Promise.all([
    prisma.systemAlert.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: Math.min(params.limit || 100, 250),
      include: {
        acknowledger: { select: { name: true, email: true } },
      },
    }),
    getAlertCounts(),
  ]);

  return { items, counts };
}

export async function getAlertCounts() {
  const [totalAlerts, activeAlerts, unacknowledgedAlerts, activeWarnings, criticalAlerts] =
    await Promise.all([
      prisma.systemAlert.count(),
      prisma.systemAlert.count({ where: { active: true } }),
      prisma.systemAlert.count({ where: { acknowledged: false } }),
      prisma.systemAlert.count({ where: { active: true, severity: 'WARNING' } }),
      prisma.systemAlert.count({ where: { active: true, severity: 'CRITICAL' } }),
    ]);

  return {
    totalAlerts,
    activeAlerts,
    unacknowledgedAlerts,
    activeWarnings,
    criticalAlerts,
  };
}

export async function acknowledgeAlerts(userId: string, alertIds?: string[]) {
  const where: Record<string, unknown> = { acknowledged: false };
  if (alertIds && alertIds.length > 0) {
    where.id = { in: alertIds };
  }

  const res = await prisma.systemAlert.updateMany({
    where,
    data: {
      acknowledged: true,
      acknowledgedAt: new Date(),
      acknowledgedBy: userId,
    },
  });

  socketHub.emit('alert:update', { acknowledgedCount: res.count });
  return { acknowledgedCount: res.count, counts: await getAlertCounts() };
}
