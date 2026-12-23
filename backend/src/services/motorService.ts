import { prisma } from '../config/prisma';
import { simulationEngine } from '../simulation/simulationEngine';
import { safetyEngine } from './safetyService';
import { DataSourceMode } from '../types/domain';

export async function getMotorStatus() {
  return safetyEngine.getStatus();
}

export async function getMotorHistory(limit = 50) {
  const rows = await prisma.motorEvent.findMany({
    orderBy: { recordedAt: 'desc' },
    take: Math.min(limit, 200),
    include: { user: { select: { name: true, email: true } } },
  });

  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    motorState: r.motorState,
    triggeredBy: r.triggeredBy,
    reason: r.reason,
    safetyBlocked: r.safetyBlocked,
    source: r.source as DataSourceMode,
    userName: r.user?.name || null,
    recordedAt: r.recordedAt.toISOString(),
  }));
}

export async function startMotorCommand(userId: string, source: DataSourceMode = 'DEMO') {
  const result = await safetyEngine.startMotor({ userId, triggeredBy: 'USER', source });
  if (source === 'DEMO' && process.env.NODE_ENV !== 'test') {
    await simulationEngine.tick();
  }
  return result;
}

export async function stopMotorCommand(userId: string, source: DataSourceMode = 'DEMO') {
  const result = await safetyEngine.stopMotor({ userId, triggeredBy: 'USER', source });
  if (source === 'DEMO' && process.env.NODE_ENV !== 'test') {
    await simulationEngine.tick();
  }
  return result;
}

export async function resetMotorCommand(userId: string, source: DataSourceMode = 'DEMO') {
  const result = await safetyEngine.resetFault({ userId, source });
  if (source === 'DEMO' && process.env.NODE_ENV !== 'test') {
    await simulationEngine.tick();
  }
  return result;
}
