import { FormEvent, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useSystem } from '../hooks/useSystem';
import { apiRequest } from '../services/api';
import { NotificationSettings, SystemSettings, UserProfile } from '../types/api';

interface SettingsPayload {
  system: SystemSettings;
  notifications: NotificationSettings;
  profile: UserProfile;
}

export function SettingsPage() {
  const { setNotificationsLocal, refreshProfile } = useAuth();
  const { pushToast, refreshOverview } = useSystem();
  const [form, setForm] = useState<SettingsPayload | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void apiRequest<SettingsPayload>('/settings')
      .then(setForm)
      .catch(() => {});
  }, []);

  if (!form) {
    return <div className="iot-card p-8 text-sm text-slate-500">Loading settings...</div>;
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await apiRequest<SettingsPayload>('/settings', {
        method: 'PUT',
        body: JSON.stringify({
          adminName: form.profile.name,
          tankCapacityLiters: Number(form.system.tankCapacityLiters),
          lowLevelThresholdPct: Number(form.system.lowLevelThresholdPct),
          highLevelThresholdPct: Number(form.system.highLevelThresholdPct),
          minFlowThresholdLpm: Number(form.system.minFlowThresholdLpm),
          noFlowTimeoutSec: Number(form.system.noFlowTimeoutSec),
          autoSafetyShutdown: form.system.autoSafetyShutdown,
          autoStopOnFullTank: form.system.autoStopOnFullTank,
          dataSourceMode: form.system.dataSourceMode,
          simulationIntervalMs: Number(form.system.simulationIntervalMs),
          notifications: {
            soundEnabled: form.notifications.soundEnabled,
            muted: form.notifications.muted,
            volume: Number(form.notifications.volume),
            leakageSound: form.notifications.leakageSound,
            noFlowSound: form.notifications.noFlowSound,
            lowTankSound: form.notifications.lowTankSound,
            fullTankSound: form.notifications.fullTankSound,
            motorShutdownSound: form.notifications.motorShutdownSound,
            recoverySound: form.notifications.recoverySound,
          },
        }),
      });
      setForm(updated);
      setNotificationsLocal(updated.notifications);
      await Promise.all([refreshProfile(), refreshOverview()]);
      pushToast({
        title: 'Settings Saved',
        message: 'System thresholds, safety rules, and audio preferences updated.',
        severity: 'SUCCESS',
      });
    } catch (err) {
      pushToast({
        title: 'Save Failed',
        message: err instanceof Error ? err.message : 'Unable to save settings.',
        severity: 'CRITICAL',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-5 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 tracking-tight">System Settings</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Configure administrator profile, tank thresholds, safety automation, sound alerts, and simulation mode.
          </p>
        </div>
        <button type="submit" disabled={saving} className="iot-btn-primary">
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Administrator Profile */}
        <div className="iot-card p-6 space-y-4">
          <h2 className="text-sm font-bold text-navy-900">Administrator Profile</h2>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Display Name</label>
            <input
              className="iot-input"
              value={form.profile.name}
              onChange={(e) => setForm({ ...form, profile: { ...form.profile, name: e.target.value } })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Email (read-only)</label>
            <input className="iot-input bg-slate-50 text-slate-500" value={form.profile.email} disabled />
          </div>
        </div>

        {/* Tank & Flow Thresholds */}
        <div className="iot-card p-6 space-y-4">
          <h2 className="text-sm font-bold text-navy-900">Tank &amp; Flow Thresholds</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Capacity (L)</label>
              <input
                type="number"
                className="iot-input"
                value={form.system.tankCapacityLiters}
                onChange={(e) =>
                  setForm({
                    ...form,
                    system: { ...form.system, tankCapacityLiters: Number(e.target.value) },
                  })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Low Level (%)</label>
              <input
                type="number"
                className="iot-input"
                value={form.system.lowLevelThresholdPct}
                onChange={(e) =>
                  setForm({
                    ...form,
                    system: { ...form.system, lowLevelThresholdPct: Number(e.target.value) },
                  })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">High Level (%)</label>
              <input
                type="number"
                className="iot-input"
                value={form.system.highLevelThresholdPct}
                onChange={(e) =>
                  setForm({
                    ...form,
                    system: { ...form.system, highLevelThresholdPct: Number(e.target.value) },
                  })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Min Flow Threshold (L/min)</label>
              <input
                type="number"
                step="0.1"
                className="iot-input"
                value={form.system.minFlowThresholdLpm}
                onChange={(e) =>
                  setForm({
                    ...form,
                    system: { ...form.system, minFlowThresholdLpm: Number(e.target.value) },
                  })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">No-Flow Timeout (sec)</label>
              <input
                type="number"
                className="iot-input"
                value={form.system.noFlowTimeoutSec}
                onChange={(e) =>
                  setForm({
                    ...form,
                    system: { ...form.system, noFlowTimeoutSec: Number(e.target.value) },
                  })
                }
              />
            </div>
          </div>
        </div>

        {/* Automatic Safety & Demo Mode */}
        <div className="iot-card p-6 space-y-4">
          <h2 className="text-sm font-bold text-navy-900">Safety &amp; Simulation Settings</h2>
          <label className="flex items-center justify-between text-sm text-navy-800 cursor-pointer">
            <span>Automatic safety shutdown on leak / dry-run</span>
            <input
              type="checkbox"
              checked={form.system.autoSafetyShutdown}
              onChange={(e) =>
                setForm({
                  ...form,
                  system: { ...form.system, autoSafetyShutdown: e.target.checked },
                })
              }
              className="w-4 h-4 accent-aqua-600"
            />
          </label>
          <label className="flex items-center justify-between text-sm text-navy-800 cursor-pointer">
            <span>Auto-stop motor when tank reaches high threshold</span>
            <input
              type="checkbox"
              checked={form.system.autoStopOnFullTank}
              onChange={(e) =>
                setForm({
                  ...form,
                  system: { ...form.system, autoStopOnFullTank: e.target.checked },
                })
              }
              className="w-4 h-4 accent-aqua-600"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Data Source Mode</label>
              <select
                className="iot-input h-[42px]"
                value={form.system.dataSourceMode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    system: {
                      ...form.system,
                      dataSourceMode: e.target.value as 'DEMO' | 'HARDWARE',
                    },
                  })
                }
              >
                <option value="DEMO">DEMO (Simulation)</option>
                <option value="HARDWARE">HARDWARE (ESP32)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Simulation Interval (ms)</label>
              <input
                type="number"
                step="500"
                min="1500"
                max="15000"
                className="iot-input"
                value={form.system.simulationIntervalMs}
                onChange={(e) =>
                  setForm({
                    ...form,
                    system: { ...form.system, simulationIntervalMs: Number(e.target.value) },
                  })
                }
              />
            </div>
          </div>
        </div>

        {/* Sound Notifications */}
        <div className="iot-card p-6 space-y-4">
          <h2 className="text-sm font-bold text-navy-900">Sound Notification Preferences</h2>
          <label className="flex items-center justify-between text-sm text-navy-800 cursor-pointer">
            <span>Enable browser audio alerts</span>
            <input
              type="checkbox"
              checked={form.notifications.soundEnabled}
              onChange={(e) =>
                setForm({
                  ...form,
                  notifications: { ...form.notifications, soundEnabled: e.target.checked },
                })
              }
              className="w-4 h-4 accent-aqua-600"
            />
          </label>
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1">
              <span>Volume</span>
              <span className="font-mono">{Math.round(form.notifications.volume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={form.notifications.volume}
              onChange={(e) =>
                setForm({
                  ...form,
                  notifications: { ...form.notifications, volume: Number(e.target.value) },
                })
              }
              className="w-full accent-aqua-600"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1 text-xs text-slate-700">
            {(
              [
                ['leakageSound', 'Leakage alarm'],
                ['noFlowSound', 'No-flow alert'],
                ['lowTankSound', 'Low tank chime'],
                ['fullTankSound', 'Full tank chime'],
                ['motorShutdownSound', 'Motor stop tone'],
                ['recoverySound', 'Recovery tone'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.notifications[field]}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      notifications: { ...form.notifications, [field]: e.target.checked },
                    })
                  }
                  className="accent-aqua-600"
                />
                {label}
              </label>
            ))}
          </div>
        </div>
      </div>
    </form>
  );
}
