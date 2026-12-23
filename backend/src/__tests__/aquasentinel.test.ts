import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import http from 'http';
import { createApp } from '../app';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { safetyEngine } from '../services/safetyService';
import { simulationEngine } from '../simulation/simulationEngine';
import { resolveAllLeakages } from '../services/leakageService';

let server: http.Server;
let baseUrl: string;
let authToken = '';

async function request(path: string, options: RequestInit = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...((options.headers as Record<string, string>) || {}),
    },
  });
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text, headers: res.headers };
}

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  await prisma.$connect();
  await safetyEngine.initFromDatabase();
  const app = createApp();
  server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const address = server.address() as { port: number };
  baseUrl = `http://127.0.0.1:${address.port}/api`;
});

afterAll(async () => {
  await simulationEngine.stop();
  safetyEngine.setMotorFailureActive(false);
  await resolveAllLeakages('DEMO');
  await prisma.$disconnect();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('AquaSentinel API & Safety Engine', () => {
  it('responds to /api/health without auth', async () => {
    const res = await request('/health');
    expect(res.status).toBe(200);
    expect((res.json as { status: string }).status).toBe('ok');
  });

  it('rejects unauthenticated dashboard requests with 401', async () => {
    const res = await request('/dashboard/overview');
    expect(res.status).toBe(401);
  });

  it('logs in seeded admin and fetches /auth/me', async () => {
    const loginRes = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: process.env.SEED_ADMIN_EMAIL || 'admin@aquasentinel.local',
        password: process.env.SEED_ADMIN_PASSWORD || 'AquaSentinel@2026',
      }),
    });
    expect(loginRes.status).toBe(200);
    const data = (loginRes.json as { data: { token: string; user: { email: string } } }).data;
    expect(data.token).toBeTruthy();
    authToken = data.token;

    const meRes = await request('/auth/me');
    expect(meRes.status).toBe(200);
    expect((meRes.json as { data: { user: { email: string } } }).data.user.email).toBe(
      data.user.email
    );
  });

  it('loads dashboard overview, tank, flow, and 3 leakage zones from database', async () => {
    const [overview, tank, flow, leak] = await Promise.all([
      request('/dashboard/overview'),
      request('/tank/current'),
      request('/flow/current'),
      request('/leakage/status'),
    ]);

    expect(overview.status).toBe(200);
    expect(tank.status).toBe(200);
    expect(flow.status).toBe(200);
    expect(leak.status).toBe(200);
    expect(((leak.json as { data: unknown[] }).data).length).toBe(3);
  });

  it('enforces leakage auto-shutdown, blocks restart, and allows reset after recovery', async () => {
    // Switch to pipe leakage scenario
    const leakRes = await request('/simulation/scenario', {
      method: 'POST',
      body: JSON.stringify({ scenario: 'PIPE_LEAKAGE' }),
    });
    expect(leakRes.status).toBe(200);

    // Motor must be fault-locked
    const statusAfterLeak = await request('/motor/status');
    const motorData = (statusAfterLeak.json as { data: { status: { faultLocked: boolean; state: string } } }).data.status;
    expect(motorData.faultLocked).toBe(true);
    expect(motorData.state).toBe('FAULT_LOCKED');

    // Attempt to start motor during active leakage -> must be blocked (409)
    const blockedStart = await request('/motor/start', { method: 'POST' });
    expect(blockedStart.status).toBe(409);

    // Attempt to reset while leakage is still active -> must be blocked (409)
    const blockedReset = await request('/motor/reset', { method: 'POST' });
    expect(blockedReset.status).toBe(409);

    // Recover system
    const recoverRes = await request('/simulation/scenario', {
      method: 'POST',
      body: JSON.stringify({ scenario: 'SYSTEM_RECOVERY' }),
    });
    expect(recoverRes.status).toBe(200);

    // Reset should now succeed and keep motor OFF
    const resetRes = await request('/motor/reset', { method: 'POST' });
    expect(resetRes.status).toBe(200);
    const resetState = (resetRes.json as { data: { status: { faultLocked: boolean; state: string } } }).data.status;
    expect(resetState.faultLocked).toBe(false);
    expect(resetState.state).toBe('OFF');
  });

  it('restores clean filling Normal Flow condition and auto-starts motor when tank is low', async () => {
    // Inject a pipe leakage first to dirty the state
    await request('/simulation/scenario', {
      method: 'POST',
      body: JSON.stringify({ scenario: 'PIPE_LEAKAGE' }),
    });

    // Clicking Normal Flow should clear leak/fault lock, start motor, and pump INTO the tank
    const normalRes = await request('/simulation/scenario', {
      method: 'POST',
      body: JSON.stringify({ scenario: 'NORMAL_FLOW' }),
    });
    expect(normalRes.status).toBe(200);

    const overviewAfterNormal = await request('/dashboard/overview');
    const snap = (overviewAfterNormal.json as {
      data: {
        snapshot: {
          overallStatus: string;
          motor: { state: string; faultLocked: boolean };
          tank: { fillingState: string };
          flow: { flowRateLpm: number; flowDetected: boolean };
        };
      };
    }).data.snapshot;
    expect(snap.overallStatus).toBe('NORMAL');
    expect(snap.motor.faultLocked).toBe(false);
    expect(snap.motor.state).toBe('ON');
    expect(snap.tank.fillingState).toBe('FILLING');
    expect(snap.flow.flowDetected).toBe(true);
    expect(snap.flow.flowRateLpm).toBeGreaterThan(5);

    // Stop motor safely and simulate LOW_TANK -> motor must auto-start to refill without restarting demo
    await request('/motor/reset', { method: 'POST' });
    await request('/simulation/scenario', {
      method: 'POST',
      body: JSON.stringify({ scenario: 'LOW_TANK' }),
    });

    const motorAfterLow = await request('/motor/status');
    const lowMotorState = (motorAfterLow.json as { data: { status: { state: string } } }).data.status.state;
    expect(lowMotorState).toBe('ON');
  });

  it('smoothly decreases flow rate down to exact 0 during NO_FLOW', async () => {
    await request('/simulation/scenario', {
      method: 'POST',
      body: JSON.stringify({ scenario: 'NORMAL_FLOW' }),
    });
    const beforeNoFlow = await request('/flow/current');
    const initialRate = (beforeNoFlow.json as { data: { flowRateLpm: number } }).data.flowRateLpm;
    expect(initialRate).toBeGreaterThan(5);

    await request('/simulation/scenario', {
      method: 'POST',
      body: JSON.stringify({ scenario: 'NO_FLOW' }),
    });
    const firstDrop = (await request('/flow/current')).json as { data: { flowRateLpm: number } };
    expect(firstDrop.data.flowRateLpm).toBeLessThan(initialRate);
    expect(firstDrop.data.flowRateLpm).toBeGreaterThan(0);

    // Additional ticks decay flow rate smoothly all the way to exact 0
    await simulationEngine.tick();
    await simulationEngine.tick();
    await simulationEngine.tick();

    const finalFlow = (await request('/flow/current')).json as {
      data: { flowRateLpm: number; flowDetected: boolean };
    };
    expect(finalFlow.data.flowRateLpm).toBe(0);
    expect(finalFlow.data.flowDetected).toBe(false);
  });

  it('keeps tank level steady and never decreases while IDLE', async () => {
    await request('/simulation/scenario', {
      method: 'POST',
      body: JSON.stringify({ scenario: 'NORMAL_FLOW' }),
    });
    await request('/motor/stop', { method: 'POST' });
    await simulationEngine.tick();

    const before = (await request('/tank/current')).json as {
      data: { levelPercent: number; fillingState: string };
    };
    expect(before.data.fillingState).toBe('IDLE');

    await simulationEngine.tick();
    await simulationEngine.tick();

    const after = (await request('/tank/current')).json as {
      data: { levelPercent: number; fillingState: string };
    };
    expect(after.data.fillingState).toBe('IDLE');
    expect(after.data.levelPercent).toBe(before.data.levelPercent);
  });

  it('exports valid CSV analytics report', async () => {
    const csvRes = await request('/analytics/export?type=tank&range=daily');
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get('content-type')).toContain('text/csv');
    expect(csvRes.text).toContain('Level (%)');
  });

  it('protects hardware telemetry endpoint with x-device-api-key', async () => {
    const badRes = await request('/hardware/telemetry', {
      method: 'POST',
      body: JSON.stringify({
        deviceId: 'ESP32-TEST-01',
        tankLevelPercent: 55,
        flowRateLpm: 10,
      }),
    });
    expect(badRes.status).toBe(401);

    const okRes = await request('/hardware/telemetry', {
      method: 'POST',
      headers: { 'x-device-api-key': env.hardwareApiKey },
      body: JSON.stringify({
        deviceId: 'ESP32-TEST-01',
        deviceType: 'ESP32',
        tankLevelPercent: 55,
        flowRateLpm: 10,
        leakageSensors: { pipe: false, tankArea: false, surrounding: false },
      }),
    });
    expect(okRes.status).toBe(202);
    expect((okRes.json as { data: { accepted: boolean } }).data.accepted).toBe(true);

    // Clean up test device record so UI stays clean
    await prisma.tankReading.deleteMany({ where: { deviceId: 'ESP32-TEST-01' } });
    await prisma.flowReading.deleteMany({ where: { deviceId: 'ESP32-TEST-01' } });
    await prisma.leakageEvent.deleteMany({ where: { deviceId: 'ESP32-TEST-01' } });
    await prisma.deviceStatus.deleteMany({ where: { deviceId: 'ESP32-TEST-01' } });
  });
});
