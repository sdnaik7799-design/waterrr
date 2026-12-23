import { prisma } from '../config/prisma';
import {
  AlertSeverity,
  DataSourceMode,
  LeakageStatus,
  LeakageZone,
  LeakageZoneSnapshot,
} from '../types/domain';

export const ZONE_LABELS: Record<LeakageZone, string> = {
  PIPE: 'Pipe Leakage Detection',
  TANK_AREA: 'Tank Area Leakage Detection',
  SURROUNDING: 'Surrounding Water Leakage',
};

const ALL_ZONES: LeakageZone[] = ['PIPE', 'TANK_AREA', 'SURROUNDING'];

export async function getLeakageStatus(): Promise<LeakageZoneSnapshot[]> {
  const results = await Promise.all(
    ALL_ZONES.map(async (zone) => {
      const latest = await prisma.leakageEvent.findFirst({
        where: { zone },
        orderBy: { recordedAt: 'desc' },
      });

      if (!latest) {
        return {
          zone,
          label: ZONE_LABELS[zone],
          status: 'NORMAL' as LeakageStatus,
          severity: 'INFO' as AlertSeverity,
          moisturePct: 5,
          description: 'No leakage detected. Sensor nominal.',
          resolved: true,
          lastUpdatedAt: new Date().toISOString(),
        };
      }

      return {
        zone,
        label: ZONE_LABELS[zone],
        status: latest.status as LeakageStatus,
        severity: latest.severity as AlertSeverity,
        moisturePct: latest.moisturePct ?? 5,
        description: latest.description,
        resolved: latest.resolved,
        lastUpdatedAt: latest.recordedAt.toISOString(),
      };
    })
  );

  return results;
}

export async function hasActiveLeakage(): Promise<LeakageZoneSnapshot[]> {
  const statuses = await getLeakageStatus();
  return statuses.filter((z) => z.status === 'LEAKAGE_DETECTED' && !z.resolved);
}

export async function getLeakageHistory(zone?: string, limit = 80) {
  const where: Record<string, unknown> = {};
  if (zone && ALL_ZONES.includes(zone as LeakageZone)) {
    where.zone = zone;
  }

  const rows = await prisma.leakageEvent.findMany({
    where,
    orderBy: { recordedAt: 'desc' },
    take: Math.min(limit, 300),
  });

  return rows.map((r) => ({
    id: r.id,
    zone: r.zone as LeakageZone,
    label: ZONE_LABELS[r.zone as LeakageZone] || r.zone,
    status: r.status as LeakageStatus,
    severity: r.severity as AlertSeverity,
    moisturePct: r.moisturePct,
    description: r.description,
    resolved: r.resolved,
    resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
    source: r.source as DataSourceMode,
    recordedAt: r.recordedAt.toISOString(),
  }));
}

export async function recordLeakageEvent(input: {
  zone: LeakageZone;
  status: LeakageStatus;
  severity: AlertSeverity;
  moisturePct: number;
  description: string;
  source: DataSourceMode;
  deviceId?: string;
}) {
  const isNormal = input.status === 'NORMAL';

  if (isNormal) {
    await prisma.leakageEvent.updateMany({
      where: { zone: input.zone, resolved: false },
      data: { resolved: true, resolvedAt: new Date() },
    });
  }

  return prisma.leakageEvent.create({
    data: {
      zone: input.zone,
      status: input.status,
      severity: input.severity,
      moisturePct: Number(input.moisturePct.toFixed(1)),
      description: input.description,
      resolved: isNormal,
      resolvedAt: isNormal ? new Date() : null,
      source: input.source,
      deviceId: input.deviceId || (input.source === 'DEMO' ? 'DEMO-SIM-01' : undefined),
    },
  });
}

export async function resolveAllLeakages(source: DataSourceMode = 'DEMO') {
  const now = new Date();
  await prisma.leakageEvent.updateMany({
    where: { resolved: false },
    data: { resolved: true, resolvedAt: now },
  });

  for (const zone of ALL_ZONES) {
    await prisma.leakageEvent.create({
      data: {
        zone,
        status: 'NORMAL',
        severity: 'INFO',
        moisturePct: Number((6 + Math.random() * 4).toFixed(1)),
        description: 'Zone verified dry and returned to normal baseline.',
        resolved: true,
        resolvedAt: now,
        source,
        deviceId: source === 'DEMO' ? 'DEMO-SIM-01' : undefined,
      },
    });
  }
}
