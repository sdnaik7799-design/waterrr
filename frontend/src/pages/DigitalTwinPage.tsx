import { useState } from 'react';
import { Box, Columns2, Cpu, Play, RotateCcw, Square } from 'lucide-react';
import { CircuitDiagram } from '../components/CircuitDiagram';
import { DigitalTwin3D } from '../components/DigitalTwin3D';
import { SimulationToolbar } from '../components/SimulationToolbar';
import { StatusBadge } from '../components/StatusBadge';
import { useSystem } from '../hooks/useSystem';
import { apiRequest } from '../services/api';

type ViewMode = 'SPLIT' | '3D' | 'CIRCUIT';

export function DigitalTwinPage() {
  const { snapshot, refreshOverview, pushToast } = useSystem();
  const [view, setView] = useState<ViewMode>('SPLIT');
  const [pumpBusy, setPumpBusy] = useState(false);

  const motorOn = snapshot?.motor.state === 'ON';
  const faultLocked = snapshot?.motor.faultLocked ?? false;

  const handleMotor = async (action: 'start' | 'stop' | 'reset') => {
    setPumpBusy(true);
    try {
      await apiRequest(`/motor/${action}`, { method: 'POST' });
      if (action !== 'reset') {
        pushToast({
          title: `Motor Pump ${action === 'start' ? 'Started' : 'Stopped'}`,
          message:
            action === 'start'
              ? 'Watch the 3D impeller spin and relay contacts close!'
              : 'Pump stopped — flow drops to zero and relay opens.',
          severity: 'SUCCESS',
        });
      }
      await refreshOverview();
    } catch (err) {
      pushToast({
        title: 'Safety Interlock Blocked',
        message: err instanceof Error ? err.message : 'Unable to execute motor command.',
        severity: 'CRITICAL',
      });
      await refreshOverview();
    } finally {
      setPumpBusy(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 tracking-tight">
            3D Model Simulation &amp; Hardware Circuit
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Interactive real-life overhead tank twin paired with the live ESP32 wiring schematic.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
            {[
              { id: 'SPLIT' as ViewMode, label: 'Split View', icon: Columns2 },
              { id: '3D' as ViewMode, label: '3D Model', icon: Box },
              { id: 'CIRCUIT' as ViewMode, label: 'Circuit', icon: Cpu },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setView(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    view === item.id
                      ? 'bg-navy-900 text-white'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <StatusBadge
            label={faultLocked ? 'FAULT LOCKED' : motorOn ? 'PUMP RUNNING' : 'PUMP IDLE'}
            tone={faultLocked ? 'rose' : motorOn ? 'emerald' : 'slate'}
            pulse={faultLocked || motorOn}
            size="md"
          />
        </div>
      </div>

      {/* Live Demo + Motor Quick Strip */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-9">
          <SimulationToolbar />
        </div>
        <div className="xl:col-span-3 iot-card p-4 flex flex-col justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Live Pump Control
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Drives both the 3D motor impeller &amp; circuit relay switch.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => void handleMotor('start')}
              disabled={pumpBusy || motorOn}
              className="flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-45"
            >
              <Play className="w-3.5 h-3.5" /> Start
            </button>
            <button
              onClick={() => void handleMotor('stop')}
              disabled={pumpBusy || !motorOn}
              className="flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-45"
            >
              <Square className="w-3.5 h-3.5" /> Stop
            </button>
            <button
              onClick={() => void handleMotor('reset')}
              disabled={pumpBusy}
              className="flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-bold bg-navy-900 text-white hover:bg-navy-800 disabled:opacity-45"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>
      </div>

      {/* Main 3D + Circuit Workspace */}
      {view === 'SPLIT' && (
        <div className="grid grid-cols-1 2xl:grid-cols-12 gap-5 items-stretch">
          <div className="2xl:col-span-6">
            <DigitalTwin3D snapshot={snapshot} />
          </div>
          <div className="2xl:col-span-6">
            <CircuitDiagram snapshot={snapshot} />
          </div>
        </div>
      )}

      {view === '3D' && <DigitalTwin3D snapshot={snapshot} tall />}

      {view === 'CIRCUIT' && <CircuitDiagram snapshot={snapshot} />}
    </div>
  );
}
