import { useEffect, useState } from 'react';
import { CheckCircle2, Droplet, ShieldAlert, ShieldCheck } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useSystem } from '../hooks/useSystem';
import { apiRequest } from '../services/api';
import { LeakageZone } from '../types/api';
import { formatDateTime, formatRelativeTime } from '../utils/format';

interface LeakageHistoryItem {
  id: string;
  zone: LeakageZone;
  label: string;
  status: string;
  severity: string;
  moisturePct: number | null;
  description: string;
  resolved: boolean;
  recordedAt: string;
}

export function LeakageDetectionPage() {
  const { snapshot, setScenario, pushToast } = useSystem();
  const [history, setHistory] = useState<LeakageHistoryItem[]>([]);
  const [zoneFilter, setZoneFilter] = useState<'ALL' | LeakageZone>('ALL');

  useEffect(() => {
    const query = zoneFilter === 'ALL' ? '' : `?zone=${zoneFilter}`;
    void apiRequest<LeakageHistoryItem[]>(`/leakage/history${query}`)
      .then(setHistory)
      .catch(() => {});
  }, [zoneFilter, snapshot?.timestamp]);

  const zones = snapshot?.leakageZones || [];
  const anyLeak = zones.some((z) => z.status === 'LEAKAGE_DETECTED');

  const handleTestZone = async (zone: LeakageZone) => {
    try {
      if (zone === 'PIPE') await setScenario('PIPE_LEAKAGE');
      else if (zone === 'TANK_AREA') await setScenario('TANK_LEAKAGE');
      else {
        pushToast({
          title: 'Surrounding Zone Info',
          message: 'Use System Recovery or Pipe/Tank Leak scenarios to test automated shutdown.',
          severity: 'INFO',
        });
      }
    } catch (err) {
      pushToast({
        title: 'Test Failed',
        message: err instanceof Error ? err.message : 'Unable to trigger zone simulation.',
        severity: 'CRITICAL',
      });
    }
  };

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 tracking-tight">Leakage Detection</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Three independent moisture monitoring zones with automatic safety shutdown protection.
          </p>
        </div>
        {anyLeak ? (
          <button
            onClick={() => void setScenario('SYSTEM_RECOVERY')}
            className="iot-btn-cyan text-xs"
          >
            <CheckCircle2 className="w-4 h-4" />
            Resolve &amp; Recover Zones (DEMO)
          </button>
        ) : (
          <StatusBadge label="All 3 Zones Normal" tone="emerald" size="md" />
        )}
      </div>

      {/* Three Separate Zone Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {zones.map((zone, idx) => {
          const isLeak = zone.status === 'LEAKAGE_DETECTED';
          const pct = Math.max(0, Math.min(100, zone.moisturePct));
          return (
            <div
              key={zone.zone}
              className={`iot-card p-6 border-2 transition-all ${
                isLeak ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200/80'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-4">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
                    isLeak ? 'bg-rose-100 text-rose-600' : 'bg-emerald-50 text-emerald-600'
                  }`}
                >
                  {isLeak ? (
                    <ShieldAlert className="w-5 h-5" />
                  ) : (
                    <ShieldCheck className="w-5 h-5" />
                  )}
                </div>
                <StatusBadge
                  label={isLeak ? 'LEAKAGE DETECTED' : 'NORMAL'}
                  tone={isLeak ? 'rose' : 'emerald'}
                  pulse={isLeak}
                />
              </div>

              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Zone {idx + 1}
              </p>
              <h2 className="text-base font-bold text-navy-900 mt-0.5">{zone.label}</h2>
              <p className="text-xs text-slate-600 mt-1.5 min-h-[34px]">{zone.description}</p>

              {/* Moisture Bar */}
              <div className="mt-5">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-slate-600 flex items-center gap-1">
                    <Droplet className="w-3.5 h-3.5 text-aqua-600" />
                    Moisture Reading
                  </span>
                  <span className="font-mono font-bold text-navy-900">{pct.toFixed(1)}%</span>
                </div>
                <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isLeak ? 'bg-rose-500' : pct > 40 ? 'bg-amber-500' : 'bg-aqua-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between">
                <span className="text-[11px] text-slate-500">
                  Updated {formatRelativeTime(zone.lastUpdatedAt)}
                </span>
                {zone.zone !== 'SURROUNDING' ? (
                  <button
                    onClick={() => void handleTestZone(zone.zone)}
                    className="text-[11px] font-semibold text-rose-600 hover:underline"
                  >
                    Simulate Leak
                  </button>
                ) : (
                  <span className="text-[11px] font-medium text-slate-400">
                    Continuous Watch
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* History Table */}
      <div className="iot-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm font-bold text-navy-900">Zone Alert &amp; Sensor History</h2>
            <p className="text-xs text-slate-500">All readings stored in LeakageEvents table.</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'PIPE', 'TANK_AREA', 'SURROUNDING'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setZoneFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  zoneFilter === f
                    ? 'bg-navy-900 text-white border-navy-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {f === 'ALL' ? 'All Zones' : f.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 pr-4">Time</th>
                <th className="py-2.5 pr-4">Zone</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4">Moisture</th>
                <th className="py-2.5 pr-4">Description</th>
                <th className="py-2.5">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-4 font-mono text-slate-600 whitespace-nowrap">
                    {formatDateTime(row.recordedAt)}
                  </td>
                  <td className="py-3 pr-4 font-semibold text-navy-900 whitespace-nowrap">
                    {row.zone.replace('_', ' ')}
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    <StatusBadge
                      label={row.status === 'LEAKAGE_DETECTED' ? 'LEAKAGE' : 'NORMAL'}
                      tone={row.status === 'LEAKAGE_DETECTED' ? 'rose' : 'emerald'}
                    />
                  </td>
                  <td className="py-3 pr-4 font-mono text-slate-700">
                    {row.moisturePct !== null ? `${row.moisturePct.toFixed(1)}%` : '—'}
                  </td>
                  <td className="py-3 pr-4 text-slate-600">{row.description}</td>
                  <td className="py-3 whitespace-nowrap">
                    <span className={row.resolved ? 'text-emerald-600 font-semibold' : 'text-rose-600 font-semibold'}>
                      {row.resolved ? 'Resolved' : 'Active'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
