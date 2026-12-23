import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSystem } from '../hooks/useSystem';
import { apiRequest, downloadCsvReport } from '../services/api';
import { formatDateTime, formatShortTime } from '../utils/format';

interface AnalyticsData {
  range: 'daily' | 'weekly';
  kpis: {
    avgTankLevel: number;
    minTankLevel: number;
    maxTankLevel: number;
    avgFlowRate: number;
    peakFlowRate: number;
    totalVolumeMoved: number;
    leakageDetections: number;
    autoShutdowns: number;
    totalMotorEvents: number;
    totalAlerts: number;
  };
  tankHistory: Array<{ recordedAt: string; levelPercent: number }>;
  flowHistory: Array<{ recordedAt: string; flowRateLpm: number }>;
  leakageHistory: Array<{
    id: string;
    zone: string;
    status: string;
    moisturePct: number | null;
    recordedAt: string;
  }>;
  motorHistory: Array<{
    id: string;
    action: string;
    motorState: string;
    reason: string;
    recordedAt: string;
  }>;
}

export function AnalyticsPage() {
  const { pushToast } = useSystem();
  const [range, setRange] = useState<'daily' | 'weekly'>('daily');
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    void apiRequest<AnalyticsData>(`/analytics/summary?range=${range}`)
      .then(setData)
      .catch(() => {});
  }, [range]);

  const handleDownload = async (type: 'tank' | 'flow' | 'leakage' | 'motor' | 'alerts') => {
    try {
      await downloadCsvReport(type, range);
      pushToast({
        title: 'Report Downloaded',
        message: `Exported ${type} (${range}) CSV report.`,
        severity: 'SUCCESS',
      });
    } catch {
      pushToast({
        title: 'Export Failed',
        message: 'Could not generate CSV file.',
        severity: 'CRITICAL',
      });
    }
  };

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 tracking-tight">Analytics &amp; Reports</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Daily and weekly operational summaries with downloadable CSV reports.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
          {(['daily', 'weekly'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                range === r ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              {r} Summary
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="iot-card p-4">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Avg Tank Level</p>
          <p className="text-2xl font-bold text-navy-900 telemetry-num mt-1">
            {data?.kpis.avgTankLevel ?? 0}%
          </p>
        </div>
        <div className="iot-card p-4">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Volume Moved</p>
          <p className="text-2xl font-bold text-aqua-700 telemetry-num mt-1">
            {data?.kpis.totalVolumeMoved ?? 0} L
          </p>
        </div>
        <div className="iot-card p-4">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Peak Flow Rate</p>
          <p className="text-2xl font-bold text-navy-900 telemetry-num mt-1">
            {data?.kpis.peakFlowRate ?? 0} L/m
          </p>
        </div>
        <div className="iot-card p-4">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Leak Detections</p>
          <p className="text-2xl font-bold text-rose-600 telemetry-num mt-1">
            {data?.kpis.leakageDetections ?? 0}
          </p>
        </div>
        <div className="iot-card p-4">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">Auto Shutdowns</p>
          <p className="text-2xl font-bold text-amber-600 telemetry-num mt-1">
            {data?.kpis.autoShutdowns ?? 0}
          </p>
        </div>
      </div>

      {/* Export Buttons */}
      <div className="iot-card p-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-bold text-navy-900">Downloadable CSV Reports ({range}):</span>
        <div className="flex flex-wrap gap-2">
          {(['tank', 'flow', 'leakage', 'motor', 'alerts'] as const).map((t) => (
            <button key={t} onClick={() => void handleDownload(t)} className="iot-btn-outline text-xs py-1.5 px-3 capitalize">
              <Download className="w-3.5 h-3.5 text-aqua-600" />
              {t} CSV
            </button>
          ))}
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="iot-card p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-3">Water Level History</h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={(data?.tankHistory || []).slice(-48).map((p) => ({
                  time: formatShortTime(p.recordedAt),
                  level: p.levelPercent,
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} unit="%" />
                <Tooltip />
                <Area type="monotone" dataKey="level" stroke="#0284c7" fill="#bae6fd" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="iot-card p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-3">Water Flow History (L/min)</h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={(data?.flowHistory || []).slice(-32).map((p) => ({
                  time: formatShortTime(p.recordedAt),
                  rate: p.flowRateLpm,
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="rate" fill="#06b6d4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Logs Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="iot-card p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-3">Leakage Event Log</h2>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {(data?.leakageHistory || []).slice(0, 10).map((e) => (
              <div key={e.id} className="flex items-center justify-between text-xs border-b border-slate-100 pb-2">
                <div>
                  <span className="font-semibold text-navy-900">{e.zone.replace('_', ' ')}</span>
                  <span className="text-slate-500 ml-2 font-mono">{formatDateTime(e.recordedAt)}</span>
                </div>
                <span className={e.status === 'LEAKAGE_DETECTED' ? 'font-bold text-rose-600' : 'text-emerald-600 font-semibold'}>
                  {e.status === 'LEAKAGE_DETECTED' ? 'LEAK' : 'NORMAL'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="iot-card p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-3">Motor Activity Log</h2>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {(data?.motorHistory || []).slice(0, 10).map((m) => (
              <div key={m.id} className="text-xs border-b border-slate-100 pb-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-navy-900">{m.action}</span>
                  <span className="text-slate-500 font-mono">{formatDateTime(m.recordedAt)}</span>
                </div>
                <p className="text-slate-500 truncate mt-0.5">{m.reason}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
