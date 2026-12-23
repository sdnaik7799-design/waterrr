import { prisma } from '../config/prisma';
import { socketHub } from '../socket/socketHub';
import { AppError } from '../utils/errors';
import { createAlert, resolveAlertsByTypes } from './alertService';
import { hasActiveLeakage, ZONE_LABELS } from './leakageService';
import { getSystemSettings } from './settingsService';
import { getCurrentTank } from './tankService';
import { DataSourceMode, MotorAction, MotorState } from '../types/domain';

interface SafetyState {
  motorState: MotorState;
  faultLocked: boolean;
  shutdownReason: string | null;
  lastAction: MotorAction;
  lastChangedAt: Date;
  noFlowSeconds: number;
  notFillingTicks: number;
  motorFailureActive: boolean;
  manualStopped: boolean;
}

class CentralizedSafetyManager {
  private state: SafetyState = {
    motorState: 'OFF',
    faultLocked: false,
    shutdownReason: null,
    lastAction: 'STOP',
    lastChangedAt: new Date(),
    noFlowSeconds: 0,
    notFillingTicks: 0,
    motorFailureActive: false,
    manualStopped: false,
  };

  private initialized = false;

  public async initFromDatabase() {
    if (this.initialized) return;
    const latest = await prisma.motorEvent.findFirst({ orderBy: { recordedAt: 'desc' } });
    if (latest) {
      this.state.motorState = latest.motorState as MotorState;
      this.state.faultLocked = latest.motorState === 'FAULT_LOCKED';
      this.state.lastAction = latest.action as MotorAction;
      this.state.lastChangedAt = latest.recordedAt;
      this.state.shutdownReason = latest.motorState === 'FAULT_LOCKED' ? latest.reason : null;
    }
    this.initialized = true;
  }

  public isMotorOn() {
    return this.state.motorState === 'ON';
  }

  public isFaultLocked() {
    return this.state.faultLocked;
  }

  public isManuallyStopped() {
    return this.state.manualStopped;
  }

  public setMotorFailureActive(active: boolean) {
    this.state.motorFailureActive = active;
  }

  /**
   * Used exclusively when the administrator selects the NORMAL_FLOW demo scenario
   * so the exhibition returns directly to a clean filling condition without needing a restart.
   */
  public async prepareNormalFlowDemo(source: DataSourceMode = 'DEMO') {
    await this.initFromDatabase();
    this.state.motorFailureActive = false;
    this.state.faultLocked = false;
    this.state.shutdownReason = null;
    this.state.manualStopped = false;
    this.state.motorState = 'OFF';
    this.state.lastAction = 'RESET';
    this.state.lastChangedAt = new Date();
    this.resetNoFlowTimer();

    await resolveAlertsByTypes([
      'LEAKAGE',
      'NO_FLOW',
      'NOT_FILLING',
      'TANK_LOW',
      'TANK_FULL',
      'MOTOR_AUTO_STOP',
    ]);

    const status = await this.getStatus();
    socketHub.emit('motor:update', { status, source });
    return status;
  }

  public resetNoFlowTimer() {
    this.state.noFlowSeconds = 0;
    this.state.notFillingTicks = 0;
  }

  public async getBlockingReasons(): Promise<string[]> {
    const reasons: string[] = [];
    const [activeLeaks, tank, settings] = await Promise.all([
      hasActiveLeakage(),
      getCurrentTank(),
      getSystemSettings(),
    ]);

    if (this.state.faultLocked) {
      reasons.push(
        this.state.shutdownReason || 'Motor is fault-locked. Perform a manual safety RESET first.'
      );
    }
    if (this.state.motorFailureActive) {
      reasons.push('Active motor fault detected. Clear fault or run System Recovery before restarting.');
    }
    for (const leak of activeLeaks) {
      reasons.push(`Active leakage in ${ZONE_LABELS[leak.zone]} (${leak.moisturePct}% moisture).`);
    }
    if (settings.autoStopOnFullTank && tank.levelPercent >= settings.highLevelThresholdPct) {
      reasons.push(
        `Tank level (${tank.levelPercent}%) is at or above the high-level threshold (${settings.highLevelThresholdPct}%).`
      );
    }

    return reasons;
  }

  public async getStatus() {
    await this.initFromDatabase();
    const [blockingReasons, activeLeaks, tank, settings] = await Promise.all([
      this.getBlockingReasons(),
      hasActiveLeakage(),
      getCurrentTank(),
      getSystemSettings(),
    ]);
    return {
      state: this.state.motorState,
      faultLocked: this.state.faultLocked,
      manualStopped: this.state.manualStopped,
      shutdownReason: this.state.shutdownReason,
      lastAction: this.state.lastAction,
      lastChangedAt: this.state.lastChangedAt.toISOString(),
      safeToStart: blockingReasons.length === 0,
      blockingReasons,
      noFlowSeconds: this.state.noFlowSeconds,
      motorFailureActive: this.state.motorFailureActive,
      checklist: {
        leakageClear: activeLeaks.length === 0,
        noMotorFault: !this.state.motorFailureActive,
        tankBelowHigh:
          !settings.autoStopOnFullTank || tank.levelPercent < settings.highLevelThresholdPct,
        faultUnlocked: !this.state.faultLocked,
      },
    };
  }

  public async startMotor(options: {
    userId?: string;
    triggeredBy?: 'USER' | 'SIMULATION' | 'HARDWARE';
    source?: DataSourceMode;
    reason?: string;
  }) {
    await this.initFromDatabase();
    const blockingReasons = await this.getBlockingReasons();
    if (blockingReasons.length > 0) {
      await prisma.motorEvent.create({
        data: {
          action: 'START',
          motorState: this.state.motorState,
          triggeredBy: options.triggeredBy || 'USER',
          reason: `START blocked by Safety Engine: ${blockingReasons.join(' ')}`,
          safetyBlocked: true,
          userId: options.userId || null,
          source: options.source || 'DEMO',
        },
      });
      throw new AppError(
        `Cannot start motor: ${blockingReasons[0]}`,
        409,
        'SAFETY_INTERLOCK_BLOCKED',
        { blockingReasons }
      );
    }

    this.state.motorState = 'ON';
    this.state.faultLocked = false;
    this.state.shutdownReason = null;
    this.state.manualStopped = false;
    this.state.lastAction = 'START';
    this.state.lastChangedAt = new Date();
    this.resetNoFlowTimer();

    const event = await prisma.motorEvent.create({
      data: {
        action: 'START',
        motorState: 'ON',
        triggeredBy: options.triggeredBy || 'USER',
        reason: options.reason || 'Manual motor start initiated by administrator (DEMO).',
        userId: options.userId || null,
        source: options.source || 'DEMO',
      },
    });

    const status = await this.getStatus();
    socketHub.emit('motor:update', { status, event });
    return { status, event };
  }

  public async stopMotor(options: {
    userId?: string;
    triggeredBy?: 'USER' | 'SIMULATION' | 'HARDWARE';
    source?: DataSourceMode;
    reason?: string;
  }) {
    await this.initFromDatabase();
    const nextState: MotorState = this.state.faultLocked ? 'FAULT_LOCKED' : 'OFF';
    this.state.motorState = nextState;
    if ((options.triggeredBy || 'USER') === 'USER') {
      this.state.manualStopped = true;
    }
    this.state.lastAction = 'STOP';
    this.state.lastChangedAt = new Date();
    this.resetNoFlowTimer();

    const event = await prisma.motorEvent.create({
      data: {
        action: 'STOP',
        motorState: nextState,
        triggeredBy: options.triggeredBy || 'USER',
        reason: options.reason || 'Manual motor stop initiated by administrator (DEMO).',
        userId: options.userId || null,
        source: options.source || 'DEMO',
      },
    });

    const status = await this.getStatus();
    socketHub.emit('motor:update', { status, event });
    return { status, event };
  }

  public async triggerAutoShutdown(options: {
    reason: string;
    source?: DataSourceMode;
    zone?: string;
    lockFault?: boolean;
  }) {
    await this.initFromDatabase();
    const shouldLock = options.lockFault !== false;
    const wasAlreadyStoppedWithSameReason =
      this.state.motorState === (shouldLock ? 'FAULT_LOCKED' : 'OFF') &&
      this.state.shutdownReason === options.reason;

    if (wasAlreadyStoppedWithSameReason) {
      return this.getStatus();
    }

    this.state.motorState = shouldLock ? 'FAULT_LOCKED' : 'OFF';
    this.state.faultLocked = shouldLock;
    this.state.shutdownReason = options.reason;
    this.state.lastAction = 'AUTO_SHUTDOWN';
    this.state.lastChangedAt = new Date();
    this.resetNoFlowTimer();

    const event = await prisma.motorEvent.create({
      data: {
        action: 'AUTO_SHUTDOWN',
        motorState: this.state.motorState,
        triggeredBy: 'SAFETY_ENGINE',
        reason: options.reason,
        userId: null,
        source: options.source || 'DEMO',
      },
    });

    await createAlert({
      type: 'MOTOR_AUTO_STOP',
      severity: shouldLock ? 'CRITICAL' : 'WARNING',
      title: shouldLock ? 'Automatic Safety Shutdown (Fault Locked)' : 'Motor Automatically Stopped',
      message: options.reason,
      soundKey: 'MOTOR_STOP',
      zone: options.zone,
      source: options.source || 'DEMO',
      dedupeMs: 10000,
    });

    const status = await this.getStatus();
    socketHub.emit('motor:update', { status, event });
    return status;
  }

  public async resetFault(options: {
    userId?: string;
    source?: DataSourceMode;
    reason?: string;
  }) {
    await this.initFromDatabase();
    const activeLeaks = await hasActiveLeakage();
    if (activeLeaks.length > 0) {
      throw new AppError(
        `Cannot reset safety lock while leakage is active in ${ZONE_LABELS[activeLeaks[0].zone]}. Resolve the leakage first.`,
        409,
        'ACTIVE_LEAKAGE_BLOCKS_RESET',
        { activeLeaks }
      );
    }
    if (this.state.motorFailureActive) {
      throw new AppError(
        'Cannot reset safety lock while motor failure condition is active. Run System Recovery first.',
        409,
        'MOTOR_FAULT_ACTIVE'
      );
    }

    this.state.faultLocked = false;
    this.state.motorState = 'OFF';
    this.state.shutdownReason = null;
    this.state.manualStopped = false;
    this.state.lastAction = 'RESET';
    this.state.lastChangedAt = new Date();
    this.resetNoFlowTimer();

    const event = await prisma.motorEvent.create({
      data: {
        action: 'RESET',
        motorState: 'OFF',
        triggeredBy: 'USER',
        reason: options.reason || 'Manual safety reset completed. Motor remains OFF until manually started.',
        userId: options.userId || null,
        source: options.source || 'DEMO',
      },
    });

    await resolveAlertsByTypes(['MOTOR_AUTO_STOP', 'NO_FLOW', 'NOT_FILLING']);

    await createAlert({
      type: 'SYSTEM_RECOVERY',
      severity: 'INFO',
      title: 'Safety Lock Reset Complete',
      message: 'All safety interlocks cleared. Motor is OFF and ready for authorized start.',
      soundKey: 'RECOVERY',
      source: options.source || 'DEMO',
      dedupeMs: 5000,
    });

    const status = await this.getStatus();
    socketHub.emit('motor:update', { status, event });
    return { status, event };
  }

  /**
   * Called on every telemetry tick (simulation or hardware) to enforce safety invariants.
   */
  public async evaluateTelemetry(input: {
    tankLevelPercent: number;
    previousTankLevelPercent: number;
    flowRateLpm: number;
    activeLeaks: Array<{ zone: string; label: string; moisturePct: number }>;
    intervalMs: number;
    source: DataSourceMode;
    allowAutoRefill?: boolean;
  }) {
    await this.initFromDatabase();
    const settings = await getSystemSettings();

    // Rule 1: Leakage detection triggers immediate auto-shutdown + fault lock
    if (input.activeLeaks.length > 0 && settings.autoSafetyShutdown) {
      const leak = input.activeLeaks[0];
      await this.triggerAutoShutdown({
        reason: `Automatic safety shutdown: ${leak.label} detected (${leak.moisturePct}% moisture). Manual reset required after clearing fault.`,
        source: input.source,
        zone: leak.zone,
        lockFault: true,
      });
      return;
    }

    // Rule 2: Motor failure active -> lock fault
    if (this.state.motorFailureActive && settings.autoSafetyShutdown) {
      await this.triggerAutoShutdown({
        reason: 'Automatic safety shutdown: Simulated motor overload / failure detected.',
        source: input.source,
        lockFault: true,
      });
      return;
    }

    // Rule 3: Full tank auto-stop (without fault lock so it can safely restart when drained)
    if (
      this.state.motorState === 'ON' &&
      settings.autoStopOnFullTank &&
      input.tankLevelPercent >= settings.highLevelThresholdPct
    ) {
      await createAlert({
        type: 'TANK_FULL',
        severity: 'INFO',
        title: 'Tank Level High / Full',
        message: `Tank reached ${input.tankLevelPercent.toFixed(1)}% (threshold ${settings.highLevelThresholdPct}%). Auto-stop engaged.`,
        soundKey: 'TANK_FULL',
        source: input.source,
        dedupeMs: 30000,
      });
      await this.triggerAutoShutdown({
        reason: `Tank full auto-stop: level reached ${input.tankLevelPercent.toFixed(1)}%.`,
        source: input.source,
        lockFault: false,
      });
      return;
    }

    // Rule 4: Unexpected no-flow while motor is ON
    if (this.state.motorState === 'ON') {
      if (input.flowRateLpm < settings.minFlowThresholdLpm) {
        this.state.noFlowSeconds += input.intervalMs / 1000;
        if (this.state.noFlowSeconds >= settings.noFlowTimeoutSec) {
          await createAlert({
            type: 'NO_FLOW',
            severity: 'CRITICAL',
            title: 'Water Flow Stopped Unexpectedly',
            message: `Flow dropped to ${input.flowRateLpm.toFixed(2)} L/min while motor was running for ${Math.round(this.state.noFlowSeconds)}s.`,
            soundKey: 'NO_FLOW',
            source: input.source,
            dedupeMs: 12000,
          });
          if (settings.autoSafetyShutdown) {
            await this.triggerAutoShutdown({
              reason: `Automatic safety shutdown: No water flow detected while motor was ON (dry-run protection).`,
              source: input.source,
              lockFault: true,
            });
          }
        }
      } else {
        this.state.noFlowSeconds = 0;

        // Rule 5: Flow detected but tank not filling
        const delta = input.tankLevelPercent - input.previousTankLevelPercent;
        if (delta <= 0.01 && input.tankLevelPercent < settings.highLevelThresholdPct - 2) {
          this.state.notFillingTicks += 1;
          if (this.state.notFillingTicks >= 4) {
            await createAlert({
              type: 'NOT_FILLING',
              severity: 'WARNING',
              title: 'Tank Not Filling Despite Flow',
              message: `Flow is ${input.flowRateLpm.toFixed(1)} L/min, yet tank level stayed at ${input.tankLevelPercent.toFixed(1)}%. Check supply line.`,
              soundKey: 'NO_FLOW',
              source: input.source,
              dedupeMs: 25000,
            });
          }
        } else {
          this.state.notFillingTicks = 0;
        }
      }
    }

    // Rule 6: Low tank level warning + automatic safe refill when enabled
    if (input.tankLevelPercent <= settings.lowLevelThresholdPct) {
      await createAlert({
        type: 'TANK_LOW',
        severity: input.tankLevelPercent <= 15 ? 'CRITICAL' : 'WARNING',
        title: 'Low Water Tank Level',
        message: `Tank dropped to ${input.tankLevelPercent.toFixed(1)}% (threshold ${settings.lowLevelThresholdPct}%).`,
        soundKey: 'TANK_LOW',
        source: input.source,
        dedupeMs: 30000,
      });

      // Automatically turn motor ON when tank is low, ONLY if all safety conditions are clear
      if (
        input.allowAutoRefill &&
        this.state.motorState === 'OFF' &&
        !this.state.faultLocked &&
        !this.state.motorFailureActive &&
        !this.state.manualStopped &&
        input.activeLeaks.length === 0
      ) {
        await this.startMotor({
          triggeredBy: 'SIMULATION',
          source: input.source,
          reason: `Automatic refill: Tank level reached ${input.tankLevelPercent.toFixed(1)}% (low threshold ${settings.lowLevelThresholdPct}%).`,
        });
      }
    } else if (input.tankLevelPercent > settings.lowLevelThresholdPct + 3) {
      await resolveAlertsByTypes(['TANK_LOW']);
    }

    if (input.tankLevelPercent < settings.highLevelThresholdPct - 3) {
      await resolveAlertsByTypes(['TANK_FULL']);
      if (!this.state.faultLocked && this.state.motorState === 'OFF') {
        await resolveAlertsByTypes(['MOTOR_AUTO_STOP']);
      }
    }
  }
}

export const safetyEngine = new CentralizedSafetyManager();
