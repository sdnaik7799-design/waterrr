import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BellRing,
  Droplets,
  Play,
  Power,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Square,
  Waves,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SimulationToolbar } from '../components/SimulationToolbar';
import { StatusBadge } from '../components/StatusBadge';
import { WaterTankVisual } from '../components/WaterTankVisual';
import { useSystem } from '../hooks/useSystem';
import { apiRequest } from '../services/api';
import { formatRelativeTime, formatShortTime } from '../utils/format';

export function DashboardPage() {
  const { overview, snapshot, connected, refreshOverview, pushToast } = useSystem();
  const [pumpBusy, setPumpBusy] = useState(false);

  const handleQuickMotor = async (action: 'start' | 'stop' | 'reset') => {
    setPumpBusy(true);
    try {
      await apiRequest(`/motor/${action}`, { method: 'POST' });
      if (action !== 'reset') {
        pushToast({
          title: `Motor Pump ${action === 'start' ? 'Started' : 'Stopped'}`,
          message:
            action === 'start'
              ? 'Pump is ON — water is flowing into the tank.'
              : 'Manual stop engaged. Press Turn ON to resume auto-refill.',
          severity: 'SUCCESS',
        });
      }
      await refreshOverview();
    } catch (err) {
      pushToast({
        title: 'Motor Action Blocked',
        message: err instanceof Error ? err.message : 'Safety interlock prevented this action.',
        severity: 'CRITICAL',
      });
      await refreshOverview();
    } finally {
      setPumpBusy(false);
    }
  };

  if (!snapshot || !overview) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 bg-white rounded-2xl border border-slate-200" />
        ))}
        <div className="md:col-span-2 lg:col-span-4 h-72 bg-white rounded-2xl border border-slate-200" />
      </div>
    );
  }

  const motorOn = snapshot.motor.state === 'ON';
  const faultLocked = snapshot.motor.faultLocked;
  const leakCount = snapshot.leakageZones.filter((z) => z.status === 'LEAKAGE_DETECTED').length;

  const overallTone =
    snapshot.overallStatus === 'CRITICAL'
      ? 'rose'
      : snapshot.overallStatus === 'FAULT_LOCKED' || snapshot.overallStatus === 'WARNING'
        ? 'amber'
        : 'emerald';

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 tracking-tight">System Overview</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time telemetry from backend database &amp; Socket.IO stream ({connected ? 'Connected' : 'Reconnecting'}).
          </p>
        </div>
        <StatusBadge
          label={`System ${snapshot.overallStatus.replace('_', ' ')}`}
          tone={overallTone}
          pulse={snapshot.overallStatus !== 'NORMAL'}
          size="md"
        />
      </div>

      {/* Fault Lock Banner */}
      {faultLocked && (
        <div className="rounded-2xl bg-rose-600 text-white p-4 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold">Automatic Safety Shutdown Active — Motor Fault Locked</p>
              <p className="text-xs text-rose-100 mt-0.5">
                {snapshot.motor.shutdownReason || 'Safety interlock prevented automatic restart.'}
              </p>
            </div>
          </div>
          <Link
            to="/motor"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-rose-700 text-xs font-bold hover:bg-rose-50 shrink-0"
          >
            Go to Motor Reset <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Demo Simulation Quick Bar */}
      <SimulationToolbar />

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="iot-card-hover p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Tank Level
            </span>
            <div className="w-9 h-9 rounded-xl bg-aqua-50 text-aqua-600 flex items-center justify-center">
              <Droplets className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-navy-900 telemetry-num">
              {snapshot.tank.levelPercent.toFixed(1)}%
            </span>
            <span className="text-xs text-slate-500 telemetry-num">
              {snapshot.tank.volumeLiters.toFixed(0)} L
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <StatusBadge
              label={snapshot.tank.fillingState}
              tone={
                snapshot.tank.fillingState === 'FILLING'
                  ? 'aqua'
                  : snapshot.tank.fillingState === 'DRAINING'
                    ? 'amber'
                    : 'slate'
              }
            />
            <span className="text-[11px] text-slate-400">
              Cap {snapshot.tank.capacityLiters} L
            </span>
          </div>
        </div>

        <div className="iot-card-hover p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Water Flow Rate
            </span>
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Waves className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-navy-900 telemetry-num">
              {snapshot.flow.flowRateLpm.toFixed(2)}
            </span>
            <span className="text-xs font-medium text-slate-500">L/min</span>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <StatusBadge
              label={snapshot.flow.flowDetected ? 'Flow Detected' : 'No Flow'}
              tone={snapshot.flow.flowDetected ? 'emerald' : 'amber'}
            />
            <span className="text-[11px] text-slate-400 telemetry-num whitespace-nowrap shrink-0">
              Avg {overview.consumption.avgFlowLpm} L/m
            </span>
          </div>
        </div>

        <div className="iot-card-hover p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Motor Pump
            </span>
            <Link to="/motor" className="text-[11px] font-semibold text-aqua-700 hover:underline">
              Controls →
            </Link>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  faultLocked
                    ? 'bg-rose-50 text-rose-600'
                    : motorOn
                      ? 'bg-emerald-50 text-emerald-600'
                      : 'bg-slate-100 text-slate-500'
                }`}
              >
                <Power className={`w-4 h-4 ${motorOn ? 'animate-pulse' : ''}`} />
              </div>
              <div>
                <span className="text-2xl font-bold text-navy-900 telemetry-num leading-none block">
                  {faultLocked ? 'LOCKED' : motorOn ? 'ON' : 'OFF'}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  {faultLocked
                    ? 'Safety Lock'
                    : snapshot.motor.manualStopped
                      ? 'Manual Hold'
                      : motorOn
                        ? 'Auto Pumping'
                        : 'Auto Ready'}
                </span>
              </div>
            </div>

            {faultLocked ? (
              <button
                onClick={() => void handleQuickMotor('reset')}
                disabled={pumpBusy}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-navy-900 text-white hover:bg-navy-800 disabled:opacity-50 shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            ) : motorOn ? (
              <button
                onClick={() => void handleQuickMotor('stop')}
                disabled={pumpBusy}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 shrink-0"
              >
                <Square className="w-3 h-3" />
                {pumpBusy ? '...' : 'Stop'}
              </button>
            ) : (
              <button
                onClick={() => void handleQuickMotor('start')}
                disabled={pumpBusy}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 shrink-0"
              >
                <Play className="w-3 h-3" />
                {pumpBusy ? '...' : 'Start'}
              </button>
            )}
          </div>
          <div className="mt-3">
            <StatusBadge
              label={faultLocked ? 'Resolve Fault First' : snapshot.motor.safeToStart ? 'Safe to Operate' : 'Interlock Active'}
              tone={faultLocked ? 'rose' : snapshot.motor.safeToStart ? 'emerald' : 'amber'}
            />
          </div>
        </div>

        <div className="iot-card-hover p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Alerts &amp; Warnings
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <BellRing className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-3">
            <span className="text-3xl font-bold text-navy-900 telemetry-num">
              {snapshot.alerts.totalAlerts}
            </span>
            <span className="text-xs text-slate-500">
              total · <strong className="text-rose-600">{snapshot.alerts.activeAlerts}</strong> active
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <StatusBadge
              label={`${snapshot.alerts.activeWarnings} warn · ${snapshot.alerts.criticalAlerts} crit`}
              tone={snapshot.alerts.criticalAlerts > 0 ? 'rose' : snapshot.alerts.activeWarnings > 0 ? 'amber' : 'emerald'}
            />
          </div>
        </div>
      </div>

      {/* Main Grid: Tank Visual + Trend Chart + Consumption */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 iot-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-bold text-navy-900">Overhead Tank Live Status</h2>
            <Link to="/tank" className="text-xs font-semibold text-aqua-700 hover:underline">
              Details
            </Link>
          </div>
          <WaterTankVisual
            levelPercent={snapshot.tank.levelPercent}
            volumeLiters={snapshot.tank.volumeLiters}
            capacityLiters={snapshot.tank.capacityLiters}
            status={snapshot.tank.status}
            fillingState={snapshot.tank.fillingState}
            compact
          />
        </div>

        <div className="lg:col-span-8 iot-card p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-navy-900">Recent Tank Level Trend</h2>
              <p className="text-xs text-slate-500">Live updates streamed from backend storage</p>
            </div>
            <div className="flex gap-4 text-xs">
              <div>
                <span className="text-slate-400">Today Vol: </span>
                <span className="font-bold text-navy-900 telemetry-num">
                  {overview.consumption.todayLiters.toFixed(1)} L
                </span>
              </div>
              <div>
                <span className="text-slate-400">Peak Flow: </span>
                <span className="font-bold text-aqua-700 telemetry-num">
                  {overview.consumption.peakFlowLpm.toFixed(1)} L/m
                </span>
              </div>
            </div>
          </div>

          <div className="flex-1 min-h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={overview.miniTrend.map((d) => ({
                  time: formatShortTime(d.time),
                  level: d.levelPercent,
                }))}
                margin={{ top: 10, right: 10, left: -18, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="dashTankGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} unit="%" />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #cbd5e1',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="level"
                  name="Tank Level (%)"
                  stroke="#0891b2"
                  strokeWidth={2.5}
                  fill="url(#dashTankGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: 3 Leakage Sensor Zones + Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 iot-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-navy-900">Leakage Sensor Zones (3)</h2>
              <StatusBadge
                label={leakCount > 0 ? `${leakCount} Leak` : 'All Clear'}
                tone={leakCount > 0 ? 'rose' : 'emerald'}
              />
            </div>
            <Link to="/leakage" className="text-xs font-semibold text-aqua-700 hover:underline">
              Inspect
            </Link>
          </div>

          <div className="space-y-3">
            {snapshot.leakageZones.map((zone) => {
              const isLeak = zone.status === 'LEAKAGE_DETECTED';
              return (
                <div
                  key={zone.zone}
                  className={`rounded-xl border p-3.5 transition-all ${
                    isLeak ? 'bg-rose-50 border-rose-200' : 'bg-slate-50/70 border-slate-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {isLeak ? (
                        <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                      <div>
                        <p className="text-xs font-bold text-navy-900">{zone.label}</p>
                        <p className="text-[11px] text-slate-500">
                          Updated {formatRelativeTime(zone.lastUpdatedAt)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <StatusBadge
                        label={isLeak ? 'LEAK' : 'NORMAL'}
                        tone={isLeak ? 'rose' : 'emerald'}
                        pulse={isLeak}
                      />
                      <p className="text-[11px] font-mono text-slate-500 mt-1">
                        {zone.moisturePct.toFixed(1)}% moisture
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 iot-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-navy-900">Recent System Activities</h2>
            <Link to="/alerts" className="text-xs font-semibold text-aqua-700 hover:underline">
              Full History
            </Link>
          </div>
          <div className="divide-y divide-slate-100 max-h-[290px] overflow-y-auto pr-1">
            {overview.recentActivities.map((item) => {
              const badgeColor =
                item.severity === 'CRITICAL'
                  ? 'bg-rose-100 text-rose-700'
                  : item.severity === 'WARNING'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-aqua-100 text-aqua-700';
              return (
                <div key={item.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`mt-0.5 px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${badgeColor}`}
                    >
                      {item.category}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-navy-900 truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-500 line-clamp-1">{item.detail}</p>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0 flex items-center gap-1">
                    <Activity className="w-3 h-3" />
                    {formatRelativeTime(item.timestamp)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
