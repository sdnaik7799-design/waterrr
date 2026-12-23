import { NotificationSettings, SoundKey } from '../types/api';

class AquaSoundEngine {
  private ctx: AudioContext | null = null;
  private lastPlayed = new Map<SoundKey, number>();
  private cooldownMs = 5000;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    ctx: AudioContext,
    freq: number,
    startOffset: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'sine'
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.01, volume * 0.28), ctx.currentTime + startOffset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + startOffset);
    osc.stop(ctx.currentTime + startOffset + duration + 0.02);
  }

  private isKeyEnabled(key: SoundKey, settings?: NotificationSettings | null): boolean {
    if (!settings) return true;
    if (!settings.soundEnabled || settings.muted) return false;
    switch (key) {
      case 'LEAKAGE':
        return settings.leakageSound;
      case 'NO_FLOW':
        return settings.noFlowSound;
      case 'TANK_LOW':
        return settings.lowTankSound;
      case 'TANK_FULL':
        return settings.fullTankSound;
      case 'MOTOR_STOP':
        return settings.motorShutdownSound;
      case 'RECOVERY':
        return settings.recoverySound;
      default:
        return true;
    }
  }

  public play(key: SoundKey, settings?: NotificationSettings | null, force = false) {
    if (!force && !this.isKeyEnabled(key, settings)) return;

    const now = Date.now();
    const prev = this.lastPlayed.get(key) || 0;
    if (!force && now - prev < this.cooldownMs) return;
    this.lastPlayed.set(key, now);

    const ctx = this.ensureContext();
    if (!ctx) return;

    const vol = settings?.volume ?? 0.7;

    switch (key) {
      case 'LEAKAGE':
        // Urgent high-low triple alarm
        this.playTone(ctx, 980, 0.0, 0.16, vol, 'sawtooth');
        this.playTone(ctx, 740, 0.19, 0.16, vol, 'sawtooth');
        this.playTone(ctx, 980, 0.38, 0.16, vol, 'sawtooth');
        this.playTone(ctx, 740, 0.57, 0.18, vol, 'sawtooth');
        break;
      case 'NO_FLOW':
        // Double alert chime
        this.playTone(ctx, 640, 0.0, 0.18, vol, 'triangle');
        this.playTone(ctx, 480, 0.24, 0.24, vol, 'triangle');
        break;
      case 'TANK_LOW':
        // Descending two-tone warning
        this.playTone(ctx, 560, 0.0, 0.22, vol, 'sine');
        this.playTone(ctx, 390, 0.26, 0.32, vol, 'sine');
        break;
      case 'TANK_FULL':
        // Crisp ascending bell chime
        this.playTone(ctx, 587, 0.0, 0.16, vol, 'sine');
        this.playTone(ctx, 784, 0.18, 0.16, vol, 'sine');
        this.playTone(ctx, 1046, 0.36, 0.35, vol, 'sine');
        break;
      case 'MOTOR_STOP':
        // Industrial shutdown step-down
        this.playTone(ctx, 420, 0.0, 0.22, vol, 'square');
        this.playTone(ctx, 260, 0.26, 0.36, vol * 0.85, 'triangle');
        break;
      case 'RECOVERY':
        // Warm uplifting triad
        this.playTone(ctx, 523, 0.0, 0.15, vol, 'sine');
        this.playTone(ctx, 659, 0.16, 0.15, vol, 'sine');
        this.playTone(ctx, 784, 0.32, 0.32, vol, 'sine');
        break;
      default:
        this.playTone(ctx, 660, 0.0, 0.16, vol * 0.6, 'sine');
        break;
    }
  }
}

export const soundEngine = new AquaSoundEngine();
