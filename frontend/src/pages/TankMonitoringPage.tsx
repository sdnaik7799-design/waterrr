import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Droplets, Gauge } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../components/StatusBadge';
import { WaterTankVisual } from '../components/WaterTankVisual';
import { useSystem } from '../hooks/useSystem';
import { apiRequest } from '../services/api';
import { formatShortTime } from '../utils/format';

interface TankHistoryPoint {
  id: string;
  levelPercent: number;
  volumeLiters: number;
  capacityL: number;
  status: string;
  fillingState: string;
  recordedAt: string;
}

export function TankMonitoringPage() {
  const { snapshot } = useSystem();
  const [history, setHistory] = useState<TankHistoryPoint[]>([]);
  const [thresholds, setThresholds] = useState({ low: 25, high: 90 });

  useEffect(() => {
    const load = async () => {
      try {
        const [hist, cur] = await Promise.all([
          apiRequest<TankHistoryPoint[]>('/tank/history?limit=60'),
          apiRequest<{ thresholds: { low: number; high: number } }>('/tank/current'),
        ]);
        setHistory(hist);
        if (cur.thresholds) setThresholds(cur.thresholds);
      } catch {
        // ignore transient errors
      }
    };
    void load();
  }, [snapshot?.tank.recordedAt]);

  const tank = snapshot?.tank;
  const isLow = tank && tank.levelPercent <= thresholds.low;
  const isHigh = tank && tank.levelPercent >= thresholds.high;

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 tracking-tight">Tank Monitoring</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Live overhead tank visualization, filling state, thresholds, and historical level log.
          </p>
        </div>
        {tank && (
          <StatusBadge
            label={tank.status.replace('_', ' ')}
            tone={isLow ? 'amber' : isHigh ? 'aqua' : 'emerald'}
            size="md"
            pulse={Boolean(isLow || isHigh)}
          />
        )}
      </div>

      {/* Warning Banners */}
      {isLow && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-center gap-3 text-amber-800">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <p className="text-sm font-medium">
            <strong>Low Water Warning:</strong> Tank level ({tank.levelPercent.toFixed(1)}%) is at or
            below the configured low-level threshold ({thresholds.low}%).
          </p>
        </div>
      )}
      {isHigh && (
        <div className="rounded-2xl bg-aqua-50 border border-aqua-200 p-4 flex items-center gap-3 text-aqua-900">
          <CheckCircle2 className="w-5 h-5 text-aqua-600 shrink-0" />
          <p className="text-sm font-medium">
            <strong>High / Full Tank Notice:</strong> Tank level ({tank.levelPercent.toFixed(1)}%)
            reached the high-level threshold ({thresholds.high}%). Auto-stop protection is ready.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Animated Tank Hero */}
        <div className="lg:col-span-5 iot-card p-6 flex flex-col items-center justify-center">
          <h2 className="text-sm font-bold text-navy-900 self-start mb-4">
            Animated Tank Level (DEMO)
          </h2>
          {tank && (
            <WaterTankVisual
              levelPercent={tank.levelPercent}
              volumeLiters={tank.volumeLiters}
              capacityLiters={tank.capacityLiters}
              status={tank.status}
              fillingState={tank.fillingState}
              lowThreshold={thresholds.low}
              highThreshold={thresholds.high}
            />
          )}

          <div className="w-full grid grid-cols-2 gap-3 mt-6">
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">Low Threshold</p>
              <p className="text-lg font-bold text-amber-600 telemetry-num">{thresholds.low}%</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">High Threshold</p>
              <p className="text-lg font-bold text-aqua-700 telemetry-num">{thresholds.high}%</p>
            </div>
          </div>
        </div>

        {/* Historical Chart & Telemetry */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="iot-card p-4">
              <div className="flex items-center gap-2 text-xs text-slate-500 font-semibold">
                <Droplets className="w-4 h-4 text-aqua-600" /> Current Volume
              </div>
              <p className="text-2xl font-bold text-navy-900 telemetry-num mt-2">
                {tank?.volumeLiters.toFixed(1) ?? '—'} L
              </p>
            </div>
            <div className="iot-card p-4">
              <div className="flex items-center gap-2 text-xs text-slate-500 font-semibold">
                <Gauge className="w-4 h-4 text-navy-700" /> Tank Capacity
              </div>
              <p className="text-2xl font-bold text-navy-900 telemetry-num mt-2">
                {tank?.capacityLiters.toFixed(0) ?? '—'} L
              </p>
            </div>
            <div className="iot-card p-4">
              <div className="text-xs text-slate-500 font-semibold">Filling Status</div>
              <p className="text-2xl font-bold text-aqua-700 mt-2">
                {tank?.fillingState ?? 'IDLE'}
              </p>
            </div>
          </div>

          <div className="iot-card p-5 flex-1">
            <h2 className="text-sm font-bold text-navy-900 mb-1">Historical Tank Level Graph</h2>
            <p className="text-xs text-slate-500 mb-4">
              Latest 60 readings persisted in SQLite (TankReadings).
            </p>
            <div className="h-[290px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={history.map((h) => ({
                    time: formatShortTime(h.recordedAt),
                    level: h.levelPercent,
                  }))}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="tankHistGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0284c7" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#0284c7" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #cbd5e1',
                      fontSize: 12,
                    }}
                  />
                  <ReferenceLine
                    y={thresholds.high}
                    stroke="#0284c7"
                    strokeDasharray="4 4"
                    label={{ value: `High ${thresholds.high}%`, fill: '#0369a1', fontSize: 10 }}
                  />
                  <ReferenceLine
                    y={thresholds.low}
                    stroke="#d97706"
                    strokeDasharray="4 4"
                    label={{ value: `Low ${thresholds.low}%`, fill: '#b45309', fontSize: 10 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="level"
                    name="Level (%)"
                    stroke="#0284c7"
                    strokeWidth={2.5}
                    fill="url(#tankHistGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
