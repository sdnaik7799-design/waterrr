import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Gauge,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Square,
  Waves,
  XCircle,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useSystem } from '../hooks/useSystem';
import { apiRequest } from '../services/api';
import { MotorEventItem } from '../types/api';
import { formatDateTime } from '../utils/format';

interface MotorApiResponse {
  status: {
    state: 'ON' | 'OFF' | 'FAULT_LOCKED';
    faultLocked: boolean;
    manualStopped?: boolean;
    shutdownReason: string | null;
    lastAction: string;
    lastChangedAt: string;
    safeToStart: boolean;
    blockingReasons: string[];
    checklist?: {
      leakageClear: boolean;
      noMotorFault: boolean;
      tankBelowHigh: boolean;
      faultUnlocked: boolean;
    };
  };
  history: MotorEventItem[];
}

export function MotorControlPage() {
  const { snapshot, refreshOverview, pushToast, setScenario } = useSystem();
  const [data, setData] = useState<MotorApiResponse | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMotor = useCallback(async () => {
    try {
      const res = await apiRequest<MotorApiResponse>('/motor/status');
      setData(res);
      if (res.status.safeToStart) {
        setError(null);
      }
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    void loadMotor();
  }, [
    loadMotor,
    snapshot?.motor.lastChangedAt,
    snapshot?.overallStatus,
    snapshot?.tank.levelPercent,
    snapshot?.leakageZones,
  ]);

  const execute = async (action: 'start' | 'stop' | 'reset') => {
    setBusy(action);
    setError(null);
    try {
      await apiRequest(`/motor/${action}`, { method: 'POST' });
      if (action !== 'reset') {
        pushToast({
          title: `Motor Pump ${action === 'start' ? 'Started' : 'Stopped'}`,
          message:
            action === 'start'
              ? 'Simulated pump is running — water is now flowing into the tank.'
              : 'Manual hold engaged. Auto-refill is paused until you press START.',
          severity: 'SUCCESS',
        });
      }
      await Promise.all([loadMotor(), refreshOverview()]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Motor ${action} blocked by safety rules.`;
      setError(msg);
      pushToast({
        title: 'Safety Interlock Blocked',
        message: msg,
        severity: 'CRITICAL',
      });
      await loadMotor();
    } finally {
      setBusy(null);
    }
  };

  const status = data?.status || snapshot?.motor;
  const motorOn = status?.state === 'ON';
  const faultLocked = status?.faultLocked ?? false;
  const manualStopped = Boolean(status?.manualStopped);
  const flowRate = snapshot?.flow.flowRateLpm ?? 0;
  const tankPct = snapshot?.tank.levelPercent ?? 0;
  const tankCap = snapshot?.tank.capacityLiters ?? 1000;
  const remainingLiters = Math.max(0, ((90 - tankPct) / 100) * tankCap);
  const estMinsToFull =
    motorOn && flowRate > 1 ? `${Math.ceil(remainingLiters / flowRate)} min` : '—';

  const checklist = data?.status.checklist ?? {
    leakageClear: !(snapshot?.leakageZones.some((z) => z.status === 'LEAKAGE_DETECTED') ?? false),
    noMotorFault: !faultLocked,
    tankBelowHigh: tankPct < 90,
    faultUnlocked: !faultLocked,
  };

  const checks = [
    { label: 'All 3 Leakage Zones Clear', ok: checklist.leakageClear },
    { label: 'No Motor Overload Fault', ok: checklist.noMotorFault },
    { label: 'Tank Below High Threshold', ok: checklist.tankBelowHigh },
    { label: 'Safety Lock Cleared', ok: checklist.faultUnlocked },
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 tracking-tight">Motor Pump Control</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Instant pump operation backed by centralized safety interlocks and automatic low-level refill.
          </p>
        </div>
        <StatusBadge
          label={
            faultLocked
              ? 'SAFETY LOCK ACTIVE'
              : manualStopped
                ? 'MANUAL HOLD'
                : 'AUTO REFILL ENABLED'
          }
          tone={faultLocked ? 'rose' : manualStopped ? 'amber' : 'emerald'}
          pulse={faultLocked || motorOn}
          size="md"
        />
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-rose-800">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-bold">Command Blocked by Centralized Safety Engine</p>
            <p className="text-rose-700 mt-0.5">{error}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Interactive Centrifugal Pump Control Card */}
        <div className="lg:col-span-6 iot-card p-6 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row items-center gap-6 mb-6">
            {/* Animated Pump Impeller Visual */}
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 120 120" className="w-full h-full">
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="#071326"
                  stroke={faultLocked ? '#f43f5e' : motorOn ? '#10b981' : '#94a3b8'}
                  strokeWidth="5"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="42"
                  fill="#0c1e3a"
                  stroke={faultLocked ? '#fb7185' : motorOn ? '#22d3ee' : '#334155'}
                  strokeWidth="1.5"
                  strokeDasharray="6 6"
                />
                <g className={motorOn ? 'animate-impeller-spin' : ''}>
                  {[0, 60, 120].map((deg) => (
                    <line
                      key={deg}
                      x1="60"
                      y1="26"
                      x2="60"
                      y2="94"
                      stroke={faultLocked ? '#fb7185' : motorOn ? '#22d3ee' : '#64748b'}
                      strokeWidth="6"
                      strokeLinecap="round"
                      transform={`rotate(${deg} 60 60)`}
                    />
                  ))}
                </g>
                <circle cx="60" cy="60" r="16" fill="#040b18" stroke="#cbd5e1" strokeWidth="2" />
                <text
                  x="60"
                  y="64"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="JetBrains Mono"
                  fill={faultLocked ? '#fb7185' : motorOn ? '#34d399' : '#94a3b8'}
                >
                  {faultLocked ? 'ERR' : motorOn ? 'ON' : 'OFF'}
                </text>
              </svg>
            </div>

            <div className="flex-1 text-center sm:text-left">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Simulated Centrifugal Pump
              </p>
              <h2 className="text-3xl font-bold text-navy-900 mt-1 telemetry-num">
                {faultLocked ? 'FAULT LOCKED' : motorOn ? 'RUNNING (ON)' : 'STOPPED (OFF)'}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {faultLocked
                  ? 'Clear fault and click RESET before restarting.'
                  : motorOn
                    ? 'Pumping water into overhead tank. Auto-stops at high threshold.'
                    : manualStopped
                      ? 'Manually paused. Press START to pump and resume auto-refill.'
                      : 'Standing by. Will auto-start when tank hits low threshold.'}
              </p>
            </div>
          </div>

          {/* Live Pump Telemetry Strip */}
          <div className="grid grid-cols-3 gap-3 mb-5">
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                <Waves className="w-3 h-3 text-aqua-600" /> Output Flow
              </p>
              <p className="text-base font-bold text-navy-900 telemetry-num mt-0.5">
                {flowRate.toFixed(2)} <span className="text-[11px] font-medium text-slate-500">L/m</span>
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                <Droplets className="w-3 h-3 text-sky-600" /> Tank Level
              </p>
              <p className="text-base font-bold text-navy-900 telemetry-num mt-0.5">
                {tankPct.toFixed(1)}%
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                <Gauge className="w-3 h-3 text-emerald-600" /> Est. To Full
              </p>
              <p className="text-base font-bold text-navy-900 telemetry-num mt-0.5">
                {estMinsToFull}
              </p>
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              onClick={() => void execute('start')}
              disabled={busy !== null || motorOn}
              className="flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed transition-all shadow-sm"
            >
              <Play className="w-4 h-4" />
              {busy === 'start' ? 'Starting...' : 'START'}
            </button>
            <button
              onClick={() => void execute('stop')}
              disabled={busy !== null || !motorOn}
              className="flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-45 disabled:cursor-not-allowed transition-all shadow-sm"
            >
              <Square className="w-4 h-4" />
              {busy === 'stop' ? 'Stopping...' : 'STOP'}
            </button>
            <button
              onClick={() => void execute('reset')}
              disabled={busy !== null}
              className="flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold bg-navy-900 text-white hover:bg-navy-800 disabled:opacity-45 disabled:cursor-not-allowed transition-all shadow-sm"
            >
              <RotateCcw className="w-4 h-4" />
              {busy === 'reset' ? 'Resetting...' : 'RESET'}
            </button>
          </div>

          <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs text-slate-600 flex flex-wrap justify-between gap-2">
            <span>
              Last action: <strong className="text-navy-900">{status?.lastAction ?? '—'}</strong>
            </span>
            <span className="font-mono">{formatDateTime(status?.lastChangedAt)}</span>
          </div>
        </div>

        {/* Pre-Flight Safety Checklist & Diagnostics */}
        <div className="lg:col-span-6 iot-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-4">
              {status?.safeToStart ? (
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              )}
              <h2 className="text-base font-bold text-navy-900">
                Pre-Flight Safety Interlock Checklist
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
              {checks.map((c) => (
                <div
                  key={c.label}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-semibold ${
                    c.ok
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {c.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{c.label}</span>
                </div>
              ))}
            </div>

            {status?.shutdownReason && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 mb-3 text-xs text-rose-800">
                <p className="font-bold uppercase tracking-wider text-[10px] mb-1">
                  Last Auto-Shutdown Reason
                </p>
                <p>{status.shutdownReason}</p>
              </div>
            )}

            {status?.blockingReasons && status.blockingReasons.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-navy-800">Active Blocking Reasons:</p>
                {status.blockingReasons.map((reason, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                    <span>{reason}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2.5 rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-800">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                All safety checks passed. Pump is cleared for manual or automatic low-level refill.
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>Auto-restart after fault is disabled by backend rules.</span>
            {faultLocked && (
              <button
                onClick={() => {
                  void setScenario('SYSTEM_RECOVERY').then(() => loadMotor());
                }}
                className="font-semibold text-aqua-700 hover:underline"
              >
                Run System Recovery first →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Motor Activity History */}
      <div className="iot-card p-5">
        <h2 className="text-sm font-bold text-navy-900">Motor Activity History</h2>
        <p className="text-xs text-slate-500 mb-4">
          Every manual command, automatic refill, safety shutdown, and blocked start attempt is logged in MotorEvents.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 pr-4">Timestamp</th>
                <th className="py-2.5 pr-4">Action</th>
                <th className="py-2.5 pr-4">State</th>
                <th className="py-2.5 pr-4">Triggered By</th>
                <th className="py-2.5">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.history || []).map((evt) => (
                <tr key={evt.id} className={evt.safetyBlocked ? 'bg-amber-50/40' : ''}>
                  <td className="py-3 pr-4 font-mono text-slate-600 whitespace-nowrap">
                    {formatDateTime(evt.recordedAt)}
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    <StatusBadge
                      label={evt.safetyBlocked ? `${evt.action} BLOCKED` : evt.action}
                      tone={
                        evt.action === 'AUTO_SHUTDOWN'
                          ? 'rose'
                          : evt.safetyBlocked
                            ? 'amber'
                            : evt.action === 'START'
                              ? 'emerald'
                              : evt.action === 'RESET'
                                ? 'aqua'
                                : 'slate'
                      }
                    />
                  </td>
                  <td className="py-3 pr-4 font-mono text-navy-800 whitespace-nowrap">
                    {evt.motorState}
                  </td>
                  <td className="py-3 pr-4 text-slate-600 whitespace-nowrap">
                    {evt.userName || evt.triggeredBy}
                  </td>
                  <td className="py-3 text-slate-700">{evt.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
