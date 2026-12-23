import { Pause, Play, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useSystem } from '../hooks/useSystem';
import { SCENARIOS } from '../utils/format';

export function SimulationToolbar() {
  const { snapshot, setScenario, startSimulation, stopSimulation, pushToast } = useSystem();
  const [busy, setBusy] = useState<string | null>(null);

  const sim = snapshot?.simulation;
  const activeScenario = sim?.scenario || 'NORMAL_FLOW';

  const handleToggleRun = async () => {
    setBusy('toggle');
    try {
      if (sim?.running) await stopSimulation();
      else await startSimulation();
    } catch (err) {
      pushToast({
        title: 'Simulation Error',
        message: err instanceof Error ? err.message : 'Unable to toggle simulation.',
        severity: 'CRITICAL',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleScenario = async (id: (typeof SCENARIOS)[number]['id']) => {
    setBusy(id);
    try {
      await setScenario(id);
    } catch (err) {
      pushToast({
        title: 'Scenario Failed',
        message: err instanceof Error ? err.message : 'Could not change scenario.',
        severity: 'CRITICAL',
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="iot-card p-4 border-amber-200/70 bg-gradient-to-r from-amber-50/60 via-white to-aqua-50/40">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                DEMO Simulation Engine
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                Tick #{sim?.tickCount ?? 0}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Simulated telemetry only — no physical Arduino/ESP32 hardware connected.
            </p>
          </div>
        </div>

        <button
          onClick={handleToggleRun}
          disabled={busy === 'toggle'}
          className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shrink-0 ${
            sim?.running
              ? 'bg-navy-900 text-white hover:bg-navy-800'
              : 'bg-emerald-600 text-white hover:bg-emerald-700'
          }`}
        >
          {sim?.running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {sim?.running ? 'Pause Demo' : 'Start Demo'}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {SCENARIOS.map((s) => {
          const isActive = activeScenario === s.id;
          const activeStyles =
            s.tone === 'rose'
              ? 'bg-rose-600 text-white border-rose-600'
              : s.tone === 'amber'
                ? 'bg-amber-500 text-white border-amber-500'
                : s.tone === 'emerald'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-aqua-600 text-white border-aqua-600';
          return (
            <button
              key={s.id}
              onClick={() => handleScenario(s.id)}
              disabled={busy !== null}
              title={s.description}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-150 ${
                isActive
                  ? activeStyles
                  : 'bg-white text-navy-800 border-slate-200 hover:border-aqua-400 hover:bg-aqua-50/40'
              } disabled:opacity-60`}
            >
              {s.shortLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}
