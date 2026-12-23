import { useCallback, useEffect, useState } from 'react';
import { BellRing, CheckCheck, Volume2, VolumeX } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { useSystem } from '../hooks/useSystem';
import { apiRequest } from '../services/api';
import { soundEngine } from '../services/soundEngine';
import { SoundKey, SystemAlertItem } from '../types/api';
import { formatDateTime } from '../utils/format';

const SOUND_PATTERNS: Array<{ key: SoundKey; label: string; desc: string }> = [
  { key: 'LEAKAGE', label: 'Leakage Alert', desc: 'Urgent high-low triple alarm' },
  { key: 'NO_FLOW', label: 'No-Flow Alert', desc: 'Double warning chime' },
  { key: 'TANK_LOW', label: 'Low Tank Level', desc: 'Descending two-tone signal' },
  { key: 'TANK_FULL', label: 'Full Tank', desc: 'Ascending bell chime' },
  { key: 'MOTOR_STOP', label: 'Motor Shutdown', desc: 'Step-down power-off tone' },
  { key: 'RECOVERY', label: 'System Recovery', desc: 'Uplifting triad chime' },
];

export function AlertsPage() {
  const { notifications } = useAuth();
  const { snapshot, toggleMute, refreshOverview, pushToast } = useSystem();
  const [alerts, setAlerts] = useState<SystemAlertItem[]>([]);
  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'CRITICAL' | 'WARNING' | 'INFO'>('ALL');
  const [onlyActive, setOnlyActive] = useState(false);

  const loadAlerts = useCallback(async () => {
    const params = new URLSearchParams();
    if (severityFilter !== 'ALL') params.set('severity', severityFilter);
    if (onlyActive) params.set('active', 'true');
    const data = await apiRequest<{ items: SystemAlertItem[] }>(`/alerts?${params.toString()}`);
    setAlerts(data.items);
  }, [severityFilter, onlyActive]);

  useEffect(() => {
    void loadAlerts();
  }, [loadAlerts, snapshot?.alerts.totalAlerts, snapshot?.alerts.unacknowledgedAlerts]);

  const handleAcknowledge = async (alertIds?: string[]) => {
    try {
      await apiRequest('/alerts/acknowledge', {
        method: 'POST',
        body: JSON.stringify(alertIds ? { alertIds } : {}),
      });
      pushToast({
        title: alertIds ? 'Alert Acknowledged' : 'All Alerts Acknowledged',
        message: 'Database updated and live counters synced.',
        severity: 'SUCCESS',
      });
      await Promise.all([loadAlerts(), refreshOverview()]);
    } catch {
      pushToast({
        title: 'Action Failed',
        message: 'Could not acknowledge alerts.',
        severity: 'CRITICAL',
      });
    }
  };

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 tracking-tight">
            Alerts &amp; Sound Notifications
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Visual warnings, alert acknowledgement log, and distinct Web Audio notification patterns.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => void toggleMute()} className="iot-btn-outline text-xs">
            {notifications?.muted ? (
              <VolumeX className="w-4 h-4 text-slate-500" />
            ) : (
              <Volume2 className="w-4 h-4 text-aqua-600" />
            )}
            {notifications?.muted ? 'Unmute Sounds' : 'Mute Sounds'}
          </button>
          <button
            onClick={() => void handleAcknowledge()}
            className="iot-btn-primary text-xs"
            disabled={(snapshot?.alerts.unacknowledgedAlerts ?? 0) === 0}
          >
            <CheckCheck className="w-4 h-4" />
            Acknowledge All
          </button>
        </div>
      </div>

      {/* Sound Pattern Tester */}
      <div className="iot-card p-5">
        <div className="flex items-center gap-2 mb-3">
          <BellRing className="w-4 h-4 text-aqua-600" />
          <h2 className="text-sm font-bold text-navy-900">Distinct Audio Pattern Preview</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {SOUND_PATTERNS.map((p) => (
            <button
              key={p.key}
              onClick={() => soundEngine.play(p.key, notifications, true)}
              className="flex items-center justify-between text-left rounded-xl border border-slate-200 hover:border-aqua-400 hover:bg-aqua-50/40 px-3.5 py-2.5 transition-all"
            >
              <div>
                <p className="text-xs font-bold text-navy-900">{p.label}</p>
                <p className="text-[11px] text-slate-500">{p.desc}</p>
              </div>
              <Volume2 className="w-4 h-4 text-aqua-600 shrink-0" />
            </button>
          ))}
        </div>
      </div>

      {/* Alert History Table */}
      <div className="iot-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'CRITICAL', 'WARNING', 'INFO'] as const).map((sev) => (
              <button
                key={sev}
                onClick={() => setSeverityFilter(sev)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  severityFilter === sev
                    ? 'bg-navy-900 text-white border-navy-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyActive}
              onChange={(e) => setOnlyActive(e.target.checked)}
              className="rounded border-slate-300 text-aqua-600 focus:ring-aqua-500"
            />
            Show active alerts only
          </label>
        </div>

        <div className="space-y-2.5">
          {alerts.length === 0 ? (
            <p className="text-center text-sm text-slate-500 py-8">
              No alerts match the selected filter.
            </p>
          ) : (
            alerts.map((alert) => {
              const borderTone =
                alert.severity === 'CRITICAL'
                  ? 'border-l-rose-500 bg-rose-50/40'
                  : alert.severity === 'WARNING'
                    ? 'border-l-amber-500 bg-amber-50/40'
                    : 'border-l-aqua-500 bg-slate-50/60';
              return (
                <div
                  key={alert.id}
                  className={`rounded-xl border border-slate-200 border-l-4 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${borderTone}`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        label={alert.severity}
                        tone={
                          alert.severity === 'CRITICAL'
                            ? 'rose'
                            : alert.severity === 'WARNING'
                              ? 'amber'
                              : 'aqua'
                        }
                        pulse={alert.active && alert.severity === 'CRITICAL'}
                      />
                      <span className="text-xs font-mono text-slate-500">
                        {formatDateTime(alert.createdAt)}
                      </span>
                      {!alert.active && (
                        <span className="text-[11px] font-semibold text-emerald-700">Resolved</span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-navy-900 mt-1.5">{alert.title}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">{alert.message}</p>
                  </div>

                  <div className="shrink-0">
                    {alert.acknowledged ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCheck className="w-4 h-4" /> Ack
                      </span>
                    ) : (
                      <button
                        onClick={() => void handleAcknowledge([alert.id])}
                        className="iot-btn-outline text-xs py-1.5 px-3"
                      >
                        Acknowledge
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
