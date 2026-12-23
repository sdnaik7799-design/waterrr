import { prisma } from '../config/prisma';
import { createAlert, resolveAlertsByTypes } from '../services/alertService';
import { buildLiveSnapshot } from '../services/dashboardService';
import { getCurrentFlow, recordFlowReading } from '../services/flowService';
import {
  hasActiveLeakage,
  recordLeakageEvent,
  resolveAllLeakages,
  ZONE_LABELS,
} from '../services/leakageService';
import { safetyEngine } from '../services/safetyService';
import { getSystemSettings } from '../services/settingsService';
import { getCurrentTank, recordTankReading } from '../services/tankService';
import { socketHub } from '../socket/socketHub';
import { FillingState, SimulationScenario } from '../types/domain';

class DemoSimulationEngine {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private scenario: SimulationScenario = 'NORMAL_FLOW';
  private intervalMs = 2500;
  private tickCount = 0;
  private startedAt: Date | null = null;
  private currentSessionId: string | null = null;
  private currentLevel = 58;
  private currentFlowRate = 0;
  private totalLiters = 1650;
  private busy = false;

  public getStatus() {
    return {
      running: this.running,
      scenario: this.scenario,
      intervalMs: this.intervalMs,
      tickCount: this.tickCount,
      startedAt: this.startedAt ? this.startedAt.toISOString() : null,
    };
  }

  public async start(userId?: string, scenario?: SimulationScenario) {
    const [settings, tank, flow] = await Promise.all([
      getSystemSettings(),
      getCurrentTank(),
      getCurrentFlow(),
    ]);

    this.intervalMs = Math.max(1500, settings.simulationIntervalMs || 2500);
    this.currentLevel = tank.levelPercent;
    this.currentFlowRate = flow.flowRateLpm;
    this.totalLiters = flow.totalLiters;

    if (scenario) {
      this.scenario = scenario;
    }

    if (this.running) {
      await this.setScenario(this.scenario, userId);
      return this.getStatus();
    }

    this.running = true;
    this.startedAt = new Date();
    this.tickCount = 0;

    await prisma.simulationSession.updateMany({
      where: { active: true },
      data: { active: false, endedAt: new Date() },
    });

    const session = await prisma.simulationSession.create({
      data: {
        scenario: this.scenario,
        active: true,
        startedBy: userId || null,
        notes: 'Demo simulation started by administrator.',
      },
    });
    this.currentSessionId = session.id;

    await prisma.deviceStatus.updateMany({
      where: { deviceId: 'DEMO-SIM-01' },
      data: { connectivity: 'SIMULATED', lastHeartbeatAt: new Date() },
    });

    await this.tick();
    this.timer = setInterval(() => {
      void this.tick();
    }, this.intervalMs);

    socketHub.emit('simulation:update', this.getStatus());
    return this.getStatus();
  }

  public async stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.running = false;
    if (this.currentSessionId) {
      await prisma.simulationSession.update({
        where: { id: this.currentSessionId },
        data: { active: false, endedAt: new Date() },
      });
      this.currentSessionId = null;
    }
    socketHub.emit('simulation:update', this.getStatus());
    return this.getStatus();
  }

  public async setScenario(scenario: SimulationScenario, userId?: string) {
    this.scenario = scenario;
    safetyEngine.resetNoFlowTimer();

    if (this.currentSessionId) {
      await prisma.simulationSession.update({
        where: { id: this.currentSessionId },
        data: { active: false, endedAt: new Date() },
      });
    }

    const session = await prisma.simulationSession.create({
      data: {
        scenario,
        active: this.running,
        startedBy: userId || null,
        notes: `Scenario switched to ${scenario}.`,
      },
    });
    this.currentSessionId = this.running ? session.id : null;

    // Auto-resume demo loop when user selects a scenario so they never need to restart manually
    if (!this.running && process.env.NODE_ENV !== 'test') {
      const settings = await getSystemSettings();
      this.intervalMs = Math.max(1500, settings.simulationIntervalMs || 2500);
      this.running = true;
      this.startedAt = new Date();
      this.timer = setInterval(() => {
        void this.tick();
      }, this.intervalMs);
    }

    await this.applyImmediateScenarioEffects(scenario);
    await this.tick();

    socketHub.emit('simulation:update', this.getStatus());
    return this.getStatus();
  }

  private async applyImmediateScenarioEffects(scenario: SimulationScenario) {
    if (scenario === 'SYSTEM_RECOVERY') {
      safetyEngine.setMotorFailureActive(false);
      await resolveAllLeakages('DEMO');
      await resolveAlertsByTypes(['LEAKAGE', 'NO_FLOW', 'NOT_FILLING', 'TANK_LOW', 'TANK_FULL']);
      if (this.currentLevel < 40) this.currentLevel = 52;
      if (this.currentLevel > 85) this.currentLevel = 62;
      await createAlert({
        type: 'SYSTEM_RECOVERY',
        severity: 'INFO',
        title: 'System Recovery Scenario Executed',
        message: 'All simulated leakage zones cleared. Tank level normalized. Perform manual Reset if motor is fault-locked.',
        soundKey: 'RECOVERY',
        source: 'DEMO',
        dedupeMs: 3000,
      });
      this.scenario = 'NORMAL_FLOW';
      return;
    }

    if (scenario === 'NORMAL_FLOW') {
      const settings = await getSystemSettings();
      await resolveAllLeakages('DEMO');
      await safetyEngine.prepareNormalFlowDemo('DEMO');

      // Ensure tank starts in a clean mid-fill band so water visibly flows INTO the tank right away
      if (
        this.currentLevel >= settings.highLevelThresholdPct - 5 ||
        this.currentLevel <= settings.lowLevelThresholdPct + 3
      ) {
        this.currentLevel = 48;
      }

      await recordTankReading({
        levelPercent: this.currentLevel,
        fillingState: 'FILLING',
        source: 'DEMO',
        deviceId: 'DEMO-SIM-01',
      });

      await safetyEngine.startMotor({
        triggeredBy: 'SIMULATION',
        source: 'DEMO',
        reason: 'Normal Flow selected: pumping water into the tank (clean normal condition).',
      });
      return;
    }

    if (scenario === 'PIPE_LEAKAGE') {
      await recordLeakageEvent({
        zone: 'PIPE',
        status: 'LEAKAGE_DETECTED',
        severity: 'CRITICAL',
        moisturePct: 82.4,
        description: 'Simulated pressurized pipe joint leak detected in Zone 1 (DEMO).',
        source: 'DEMO',
      });
      await createAlert({
        type: 'LEAKAGE',
        severity: 'CRITICAL',
        title: 'Pipe Leakage Detected (Zone 1)',
        message: 'Moisture sensor spiked to 82.4%. Safety engine initiating automatic motor shutdown.',
        soundKey: 'LEAKAGE',
        zone: 'PIPE',
        source: 'DEMO',
        dedupeMs: 5000,
      });
      return;
    }

    if (scenario === 'TANK_LEAKAGE') {
      await recordLeakageEvent({
        zone: 'TANK_AREA',
        status: 'LEAKAGE_DETECTED',
        severity: 'CRITICAL',
        moisturePct: 78.6,
        description: 'Simulated tank base seepage detected in Zone 2 (DEMO).',
        source: 'DEMO',
      });
      await createAlert({
        type: 'LEAKAGE',
        severity: 'CRITICAL',
        title: 'Tank Area Leakage Detected (Zone 2)',
        message: 'Tank area moisture sensor reached 78.6%. Safety engine stopping motor.',
        soundKey: 'LEAKAGE',
        zone: 'TANK_AREA',
        source: 'DEMO',
        dedupeMs: 5000,
      });
      return;
    }

    if (scenario === 'LOW_TANK') {
      const settings = await getSystemSettings();
      this.currentLevel = Math.max(12, Number((settings.lowLevelThresholdPct - 6).toFixed(1)));
      return;
    }

    if (scenario === 'FULL_TANK') {
      this.currentLevel = 95.5;
      return;
    }

    if (scenario === 'MOTOR_FAILURE') {
      safetyEngine.setMotorFailureActive(true);
      await createAlert({
        type: 'MOTOR_AUTO_STOP',
        severity: 'CRITICAL',
        title: 'Simulated Motor Failure Detected',
        message: 'Motor overload fault injected in DEMO mode. Automatic safety shutdown engaged.',
        soundKey: 'MOTOR_STOP',
        source: 'DEMO',
        dedupeMs: 4000,
      });
      return;
    }
  }

  public async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      await safetyEngine.initFromDatabase();
      const settings = await getSystemSettings();
      if (settings.dataSourceMode === 'HARDWARE') {
        return; // Do not overwrite live hardware data with demo simulation
      }

      const prevTank = await getCurrentTank();
      const previousLevel = this.currentLevel || prevTank.levelPercent;
      const motorOn = safetyEngine.isMotorOn();
      let flowRate = 0;
      let fillingState: FillingState = 'IDLE';

      const jitter = (Math.random() - 0.5) * 1.4;

      switch (this.scenario) {
        case 'NORMAL_FLOW':
          if (motorOn) {
            // Water ONLY flows into the tank during Normal Flow pumping
            flowRate = 14.5 + jitter;
            this.currentLevel = Math.min(98, this.currentLevel + 0.85);
            fillingState = 'FILLING';
          } else {
            // When IDLE (motor OFF), tank level stays constant and never decreases
            flowRate = 0;
            fillingState = 'IDLE';
          }
          break;
        case 'NO_FLOW': {
          // Smoothly decrease water flow rate until it settles cleanly at exact 0.00 L/min
          const decayed = this.currentFlowRate * 0.45 - 0.8;
          flowRate = decayed <= 0.15 ? 0 : decayed;
          fillingState = 'IDLE';
          break;
        }
        case 'PIPE_LEAKAGE':
        case 'TANK_LEAKAGE':
          flowRate = motorOn ? 19.2 + jitter : 3.8 + Math.abs(jitter);
          this.currentLevel = Math.max(8, this.currentLevel - 0.9);
          fillingState = 'DRAINING';
          break;
        case 'LOW_TANK':
          if (motorOn) {
            // Auto-refill active: pump water back into the tank
            flowRate = 13.5 + jitter;
            this.currentLevel = Math.min(95, this.currentLevel + 1.0);
            fillingState = 'FILLING';
          } else {
            // Hold steady when IDLE
            flowRate = 0;
            fillingState = 'IDLE';
          }
          break;
        case 'FULL_TANK':
          if (motorOn) {
            this.currentLevel = Math.min(99.5, Math.max(this.currentLevel + 0.4, 92));
            flowRate = 12.0 + jitter;
            fillingState = 'FILLING';
          } else {
            this.currentLevel = Math.max(this.currentLevel, 92);
            flowRate = 0;
            fillingState = 'IDLE';
          }
          break;
        case 'MOTOR_FAILURE':
          flowRate = 0;
          fillingState = 'IDLE';
          break;
        case 'SYSTEM_RECOVERY':
          flowRate = 5.0;
          fillingState = 'IDLE';
          break;
      }

      flowRate = Math.max(0, Number(flowRate.toFixed(2)));
      this.currentFlowRate = flowRate;
      this.currentLevel = Math.max(0, Math.min(100, Number(this.currentLevel.toFixed(1))));
      this.totalLiters = Number((this.totalLiters + flowRate * (this.intervalMs / 60000)).toFixed(1));
      this.tickCount += 1;

      await Promise.all([
        recordTankReading({
          levelPercent: this.currentLevel,
          fillingState,
          source: 'DEMO',
          deviceId: 'DEMO-SIM-01',
        }),
        recordFlowReading({
          flowRateLpm: flowRate,
          totalLiters: this.totalLiters,
          source: 'DEMO',
          deviceId: 'DEMO-SIM-01',
        }),
        prisma.deviceStatus.updateMany({
          where: { deviceId: 'DEMO-SIM-01' },
          data: { connectivity: 'SIMULATED', lastHeartbeatAt: new Date() },
        }),
      ]);

      const activeLeaks = await hasActiveLeakage();

      await safetyEngine.evaluateTelemetry({
        tankLevelPercent: this.currentLevel,
        previousTankLevelPercent: previousLevel,
        flowRateLpm: flowRate,
        activeLeaks: activeLeaks.map((l) => ({
          zone: l.zone,
          label: ZONE_LABELS[l.zone],
          moisturePct: l.moisturePct,
        })),
        intervalMs: this.intervalMs,
        source: 'DEMO',
        allowAutoRefill: this.scenario === 'NORMAL_FLOW' || this.scenario === 'LOW_TANK',
      });

      const snapshot = await buildLiveSnapshot();
      socketHub.emit('system:update', snapshot);
      socketHub.emit('tank:update', snapshot.tank);
      socketHub.emit('flow:update', snapshot.flow);
      socketHub.emit('leakage:update', snapshot.leakageZones);
    } catch (err) {
      console.error('[SimulationEngine] Tick error:', err);
    } finally {
      this.busy = false;
    }
  }
}

export const simulationEngine = new DemoSimulationEngine();
