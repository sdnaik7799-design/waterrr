import { useEffect, useState } from 'react';
import { Activity, Droplets, Gauge, Waves } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FlowPipeVisual } from '../components/FlowPipeVisual';
import { StatusBadge } from '../components/StatusBadge';
import { useSystem } from '../hooks/useSystem';
import { apiRequest } from '../services/api';
import { formatShortTime } from '../utils/format';

interface FlowPoint {
  id: string;
  flowRateLpm: number;
  flowDetected: boolean;
  totalLiters: number;
  recordedAt: string;
}

export function FlowMonitoringPage() {
  const { snapshot } = useSystem();
  const [history, setHistory] = useState<FlowPoint[]>([]);

  useEffect(() => {
    void apiRequest<FlowPoint[]>('/flow/history?limit=60')
      .then(setHistory)
      .catch(() => {});
  }, [snapshot?.flow.recordedAt]);

  const flow = snapshot?.flow;
  const motorOn = snapshot?.motor.state === 'ON';
  const hasLeak = Boolean(
    snapshot?.leakageZones.some((z) => z.status === 'LEAKAGE_DETECTED')
  );

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 tracking-tight">Water Flow Monitoring</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Simulated YF-S201 inline flow sensor telemetry, water movement visualization, and trend chart.
          </p>
        </div>
        <StatusBadge
          label={flow?.flowDetected ? 'FLOW DETECTED' : 'NO FLOW'}
          tone={flow?.flowDetected ? 'emerald' : 'amber'}
          pulse={Boolean(flow?.flowDetected)}
          size="md"
        />
      </div>

      {/* Animated Conduit Visualization */}
      <FlowPipeVisual
        flowRateLpm={flow?.flowRateLpm ?? 0}
        flowDetected={flow?.flowDetected ?? false}
        motorOn={motorOn}
        leakageDetected={hasLeak}
      />

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="iot-card p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase">
            <Waves className="w-4 h-4 text-aqua-600" /> Flow Rate
          </div>
          <p className="text-3xl font-bold text-navy-900 telemetry-num mt-2">
            {flow?.flowRateLpm.toFixed(2) ?? '0.00'}{' '}
            <span className="text-sm font-medium text-slate-500">L/min</span>
          </p>
        </div>
        <div className="iot-card p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase">
            <Droplets className="w-4 h-4 text-sky-600" /> Cumulative Volume
          </div>
          <p className="text-3xl font-bold text-navy-900 telemetry-num mt-2">
            {flow?.totalLiters.toFixed(1) ?? '0.0'}{' '}
            <span className="text-sm font-medium text-slate-500">L</span>
          </p>
        </div>
        <div className="iot-card p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase">
            <Activity className="w-4 h-4 text-emerald-600" /> Detection State
          </div>
          <p className="text-xl font-bold text-navy-900 mt-3">
            {flow?.flowDetected ? 'Active Flow' : 'No Flow Detected'}
          </p>
        </div>
        <div className="iot-card p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase">
            <Gauge className="w-4 h-4 text-navy-700" /> Feed Motor
          </div>
          <p className="text-xl font-bold text-navy-900 mt-3">
            {snapshot?.motor.state.replace('_', ' ') ?? 'OFF'}
          </p>
        </div>
      </div>

      {/* Flow History Line Chart */}
      <div className="iot-card p-5">
        <h2 className="text-sm font-bold text-navy-900">Flow Rate History (L/min)</h2>
        <p className="text-xs text-slate-500 mb-4">
          Real-time simulated readings fetched from /api/flow/history.
        </p>
        <div className="h-[310px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={history.map((p) => ({
                time: formatShortTime(p.recordedAt),
                rate: p.flowRateLpm,
              }))}
              margin={{ top: 10, right: 16, left: 8, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
              <YAxis width={58} tick={{ fontSize: 11, fill: '#64748b' }} unit=" L/m" />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid #cbd5e1',
                  fontSize: 12,
                }}
              />
              <Line
                type="monotone"
                dataKey="rate"
                name="Flow Rate (L/min)"
                stroke="#06b6d4"
                strokeWidth={2.5}
                dot={{ r: 2, fill: '#0891b2' }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
