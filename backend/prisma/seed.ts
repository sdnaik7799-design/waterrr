import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  console.log('[Seed] Initializing AquaSentinel database...');

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@aquasentinel.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'AquaSentinel@2026';
  const adminName = process.env.SEED_ADMIN_NAME || 'System Administrator';
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { name: adminName, passwordHash },
    create: {
      email: adminEmail,
      name: adminName,
      passwordHash,
      role: 'ADMIN',
    },
  });

  await prisma.notificationSetting.upsert({
    where: { userId: admin.id },
    update: {},
    create: {
      userId: admin.id,
      soundEnabled: true,
      muted: false,
      volume: 0.7,
      leakageSound: true,
      noFlowSound: true,
      lowTankSound: true,
      fullTankSound: true,
      motorShutdownSound: true,
      recoverySound: true,
      browserNotifications: false,
    },
  });

  const settings = await prisma.systemSetting.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      tankCapacityLiters: 1000,
      lowLevelThresholdPct: 25,
      highLevelThresholdPct: 90,
      minFlowThresholdLpm: 0.8,
      noFlowTimeoutSec: 6,
      autoSafetyShutdown: true,
      autoStopOnFullTank: true,
      dataSourceMode: 'DEMO',
      simulationIntervalMs: 2500,
      simulationDefaultMode: 'NORMAL_FLOW',
      hardwareApiKeyHint: 'Configured via HARDWARE_API_KEY in backend/.env',
    },
  });

  await prisma.deviceStatus.upsert({
    where: { deviceId: 'DEMO-SIM-01' },
    update: {
      connectivity: 'SIMULATED',
      lastHeartbeatAt: new Date(),
    },
    create: {
      deviceId: 'DEMO-SIM-01',
      deviceName: 'AquaSentinel Virtual Simulator',
      deviceType: 'SIMULATOR',
      mode: 'DEMO',
      connectivity: 'SIMULATED',
      firmwareVersion: 'sim-v1.0.0',
      lastHeartbeatAt: new Date(),
      metadataJson: JSON.stringify({ note: 'Virtual telemetry source — no physical sensors attached.' }),
    },
  });

  await prisma.deviceStatus.upsert({
    where: { deviceId: 'ESP32-MAIN-01' },
    update: {},
    create: {
      deviceId: 'ESP32-MAIN-01',
      deviceName: 'ESP32 Primary Controller (Not Connected)',
      deviceType: 'ESP32',
      mode: 'HARDWARE',
      connectivity: 'DISCONNECTED',
      firmwareVersion: null,
      lastHeartbeatAt: null,
      metadataJson: JSON.stringify({ note: 'Reserved slot for future ESP32/Arduino Uno deployment.' }),
    },
  });

  const existingTankCount = await prisma.tankReading.count();
  if (existingTankCount === 0) {
    const now = Date.now();
    const capacity = settings.tankCapacityLiters;
    const points = 36; // 3 hours at 5-minute intervals

    const tankData = [];
    const flowData = [];
    let level = 42;
    let cumulativeLiters = 1240;

    for (let i = points; i >= 0; i--) {
      const ts = new Date(now - i * 5 * 60 * 1000);
      const wave = Math.sin((points - i) * 0.25) * 1.8;
      level = Math.min(82, Math.max(38, level + (i > 12 ? 0.9 : -0.35) + wave * 0.15));
      const roundedLevel = Number(level.toFixed(1));
      const volume = Number(((roundedLevel / 100) * capacity).toFixed(1));
      const fillingState = i > 12 ? 'FILLING' : 'DRAINING';
      const flowRate =
        fillingState === 'FILLING'
          ? Number((14.2 + Math.sin(i * 0.6) * 2.1).toFixed(2))
          : Number((3.4 + Math.abs(Math.cos(i * 0.5)) * 1.4).toFixed(2));
      cumulativeLiters = Number((cumulativeLiters + flowRate * 5).toFixed(1));

      tankData.push({
        levelPercent: roundedLevel,
        volumeLiters: volume,
        capacityL: capacity,
        status: roundedLevel <= 25 ? 'LOW' : roundedLevel >= 90 ? 'HIGH' : 'NORMAL',
        fillingState,
        source: 'DEMO',
        deviceId: 'DEMO-SIM-01',
        recordedAt: ts,
      });

      flowData.push({
        flowRateLpm: flowRate,
        flowDetected: flowRate >= settings.minFlowThresholdLpm,
        totalLiters: cumulativeLiters,
        source: 'DEMO',
        deviceId: 'DEMO-SIM-01',
        recordedAt: ts,
      });
    }

    await prisma.tankReading.createMany({ data: tankData });
    await prisma.flowReading.createMany({ data: flowData });

    await prisma.leakageEvent.createMany({
      data: [
        {
          zone: 'PIPE',
          status: 'NORMAL',
          severity: 'INFO',
          moisturePct: 8.2,
          description: 'Baseline pipe moisture sensor reading nominal (DEMO).',
          resolved: true,
          resolvedAt: new Date(now - 120 * 60 * 1000),
          source: 'DEMO',
          deviceId: 'DEMO-SIM-01',
          recordedAt: new Date(now - 120 * 60 * 1000),
        },
        {
          zone: 'TANK_AREA',
          status: 'NORMAL',
          severity: 'INFO',
          moisturePct: 11.5,
          description: 'Baseline tank base moisture reading nominal (DEMO).',
          resolved: true,
          resolvedAt: new Date(now - 115 * 60 * 1000),
          source: 'DEMO',
          deviceId: 'DEMO-SIM-01',
          recordedAt: new Date(now - 115 * 60 * 1000),
        },
        {
          zone: 'SURROUNDING',
          status: 'NORMAL',
          severity: 'INFO',
          moisturePct: 6.4,
          description: 'Baseline surrounding floor sensor nominal (DEMO).',
          resolved: true,
          resolvedAt: new Date(now - 110 * 60 * 1000),
          source: 'DEMO',
          deviceId: 'DEMO-SIM-01',
          recordedAt: new Date(now - 110 * 60 * 1000),
        },
        {
          zone: 'PIPE',
          status: 'LEAKAGE_DETECTED',
          severity: 'CRITICAL',
          moisturePct: 76.8,
          description: 'Simulated pipe joint seepage test event — resolved after inspection.',
          resolved: true,
          resolvedAt: new Date(now - 68 * 60 * 1000),
          source: 'DEMO',
          deviceId: 'DEMO-SIM-01',
          recordedAt: new Date(now - 75 * 60 * 1000),
        },
      ],
    });

    await prisma.motorEvent.createMany({
      data: [
        {
          action: 'START',
          motorState: 'ON',
          triggeredBy: 'USER',
          reason: 'Scheduled morning refill cycle (DEMO seed).',
          userId: admin.id,
          source: 'DEMO',
          recordedAt: new Date(now - 180 * 60 * 1000),
        },
        {
          action: 'AUTO_SHUTDOWN',
          motorState: 'FAULT_LOCKED',
          triggeredBy: 'SAFETY_ENGINE',
          reason: 'Automatic safety shutdown: Pipe leakage detected in Zone 1.',
          source: 'DEMO',
          recordedAt: new Date(now - 75 * 60 * 1000),
        },
        {
          action: 'RESET',
          motorState: 'OFF',
          triggeredBy: 'USER',
          reason: 'Fault cleared and manual safety reset performed.',
          userId: admin.id,
          source: 'DEMO',
          recordedAt: new Date(now - 65 * 60 * 1000),
        },
        {
          action: 'START',
          motorState: 'ON',
          triggeredBy: 'USER',
          reason: 'Motor restarted after safe conditions verified (DEMO seed).',
          userId: admin.id,
          source: 'DEMO',
          recordedAt: new Date(now - 60 * 60 * 1000),
        },
      ],
    });

    await prisma.systemAlert.createMany({
      data: [
        {
          type: 'LEAKAGE',
          severity: 'CRITICAL',
          title: 'Pipe Zone Leakage Detected (Resolved Test)',
          message: 'Zone 1 moisture reached 76.8% during demo test. Motor was automatically stopped.',
          soundKey: 'LEAKAGE',
          zone: 'PIPE',
          acknowledged: true,
          acknowledgedAt: new Date(now - 66 * 60 * 1000),
          acknowledgedBy: admin.id,
          active: false,
          resolvedAt: new Date(now - 68 * 60 * 1000),
          source: 'DEMO',
          createdAt: new Date(now - 75 * 60 * 1000),
        },
        {
          type: 'MOTOR_AUTO_STOP',
          severity: 'WARNING',
          title: 'Automatic Safety Shutdown Triggered',
          message: 'Simulated motor locked OFF until manual safety reset completed.',
          soundKey: 'MOTOR_STOP',
          zone: 'PIPE',
          acknowledged: true,
          acknowledgedAt: new Date(now - 65 * 60 * 1000),
          acknowledgedBy: admin.id,
          active: false,
          resolvedAt: new Date(now - 65 * 60 * 1000),
          source: 'DEMO',
          createdAt: new Date(now - 75 * 60 * 1000),
        },
        {
          type: 'SYSTEM_RECOVERY',
          severity: 'INFO',
          title: 'System Recovery Complete',
          message: 'All leakage zones verified normal. System resumed DEMO monitoring.',
          soundKey: 'RECOVERY',
          acknowledged: true,
          acknowledgedAt: new Date(now - 55 * 60 * 1000),
          acknowledgedBy: admin.id,
          active: false,
          resolvedAt: new Date(now - 60 * 60 * 1000),
          source: 'DEMO',
          createdAt: new Date(now - 60 * 60 * 1000),
        },
      ],
    });

    await prisma.simulationSession.create({
      data: {
        scenario: 'NORMAL_FLOW',
        active: true,
        startedBy: admin.id,
        notes: 'Initial seeded DEMO simulation session.',
      },
    });
  }

  console.log('[Seed] AquaSentinel database seeded successfully.');
  console.log(`[Seed] Admin login -> ${adminEmail}`);
}

main()
  .catch((err) => {
    console.error('[Seed] Failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
