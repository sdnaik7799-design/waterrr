import { SimulationScenario } from '../types/api';

export function formatTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatShortTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatRelativeTime(iso?: string | null): string {
  if (!iso) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

export interface ScenarioMeta {
  id: SimulationScenario;
  label: string;
  shortLabel: string;
  description: string;
  tone: 'aqua' | 'emerald' | 'amber' | 'rose';
}

export const SCENARIOS: ScenarioMeta[] = [
  {
    id: 'NORMAL_FLOW',
    label: 'Normal Water Flow',
    shortLabel: 'Normal Flow',
    description: 'Clean normal condition: motor pumps into tank & auto-refills when low',
    tone: 'emerald',
  },
  {
    id: 'NO_FLOW',
    label: 'No Water Flow',
    shortLabel: 'No Flow',
    description: 'Tests dry-run detection & auto motor shutdown',
    tone: 'amber',
  },
  {
    id: 'PIPE_LEAKAGE',
    label: 'Pipe Leakage (Zone 1)',
    shortLabel: 'Pipe Leak',
    description: 'Simulates high moisture in supply pipe zone',
    tone: 'rose',
  },
  {
    id: 'TANK_LEAKAGE',
    label: 'Tank Leakage (Zone 2)',
    shortLabel: 'Tank Leak',
    description: 'Simulates seepage around the tank base',
    tone: 'rose',
  },
  {
    id: 'LOW_TANK',
    label: 'Low Tank Level',
    shortLabel: 'Low Tank',
    description: 'Drops simulated water level below warning threshold',
    tone: 'amber',
  },
  {
    id: 'FULL_TANK',
    label: 'Full Tank',
    shortLabel: 'Full Tank',
    description: 'Raises water level to trigger auto-stop safeguard',
    tone: 'aqua',
  },
  {
    id: 'MOTOR_FAILURE',
    label: 'Motor Failure',
    shortLabel: 'Motor Fault',
    description: 'Injects motor overload fault and safety lockout',
    tone: 'rose',
  },
  {
    id: 'SYSTEM_RECOVERY',
    label: 'System Recovery',
    shortLabel: 'Recover',
    description: 'Clears simulated faults and normalizes zones',
    tone: 'emerald',
  },
];
