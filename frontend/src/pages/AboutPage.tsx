import { Cpu, Droplets, Gauge, Leaf, Radio, ShieldCheck, Waves } from 'lucide-react';

const COMPONENTS = [
  { name: 'ESP32 / Arduino Uno', role: 'Microcontroller collecting sensor readings and relaying pump status over Wi-Fi/Serial.' },
  { name: 'HC-SR04 / Waterproof Ultrasonic Sensor', role: 'Measures overhead tank water height accurately without direct water contact.' },
  { name: 'YF-S201 Hall-Effect Flow Sensor', role: 'Tracks real-time water flow rate (L/min) and cumulative volume for dry-run protection.' },
  { name: '3x Moisture / Leakage Probes', role: 'Independent sensors monitoring Pipe Line, Tank Area, and Surrounding Floor zones.' },
  { name: '5V Optocoupled Relay Module', role: 'Safely switches the AC water pump ON/OFF under centralized safety interlock rules.' },
  { name: 'Buzzer & Status LEDs', role: 'Local hardware fail-safe alarm complementing browser Web Audio notifications.' },
];

export function AboutPage() {
  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="rounded-3xl bg-navy-950 text-white p-8 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(circle at 85% 20%, #06b6d4 0%, transparent 45%)',
          }}
        />
        <div className="relative z-10 max-w-3xl">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-aqua-500/20 text-aqua-300 border border-aqua-400/30 mb-4">
            <Gauge className="w-3.5 h-3.5" /> Science Exhibition Engineering Project
          </span>
          <h1 className="text-3xl font-bold tracking-tight">About AquaSentinel</h1>
          <p className="text-slate-300 mt-3 text-sm leading-relaxed">
            AquaSentinel is a full-stack Smart Water Flow, Tank Monitoring, and Leakage Detection
            System built to prevent water wastage, detect pipe seepage early, protect water pump
            motors from dry-run damage, and transition smoothly from DEMO simulation to real
            Arduino Uno / ESP32 IoT hardware.
          </p>
        </div>
      </div>

      {/* How It Works */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="iot-card p-5">
          <Waves className="w-6 h-6 text-aqua-600 mb-3" />
          <h2 className="text-sm font-bold text-navy-900">1. Sense &amp; Simulate</h2>
          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
            In DEMO MODE, the backend simulation engine produces realistic tank levels, flow rates,
            and multi-zone moisture data persisted directly in SQLite via Prisma ORM.
          </p>
        </div>
        <div className="iot-card p-5">
          <ShieldCheck className="w-6 h-6 text-emerald-600 mb-3" />
          <h2 className="text-sm font-bold text-navy-900">2. Analyze &amp; Protect</h2>
          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
            A centralized backend Safety Engine enforces interlocks — immediately locking the motor
            OFF on leakage or dry-run and requiring manual reset after fault resolution.
          </p>
        </div>
        <div className="iot-card p-5">
          <Radio className="w-6 h-6 text-sky-600 mb-3" />
          <h2 className="text-sm font-bold text-navy-900">3. Broadcast &amp; Alert</h2>
          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
            Socket.IO streams every telemetry reading and alert instantly to the dashboard while the
            Web Audio engine plays distinct sound patterns for each event type.
          </p>
        </div>
      </div>

      {/* Electronic Components */}
      <div className="iot-card p-6">
        <div className="flex items-center gap-2 mb-4">
          <Cpu className="w-5 h-5 text-navy-900" />
          <h2 className="text-base font-bold text-navy-900">Hardware Components (Future Integration)</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {COMPONENTS.map((c) => (
            <div key={c.name} className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
              <p className="text-sm font-bold text-navy-900">{c.name}</p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{c.role}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Conservation & Future Protocol */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="iot-card p-6">
          <div className="flex items-center gap-2 mb-3">
            <Leaf className="w-5 h-5 text-emerald-600" />
            <h2 className="text-base font-bold text-navy-900">Water Conservation Impact</h2>
          </div>
          <ul className="space-y-2 text-xs text-slate-600 list-disc pl-5 leading-relaxed">
            <li>Eliminates tank overflow wastage via automatic high-level shutoff.</li>
            <li>Catches hidden pipe and tank-base leaks within seconds instead of hours.</li>
            <li>Protects pump motors from costly dry-run burnout during empty supply lines.</li>
            <li>Provides CSV audit logs to track daily and weekly consumption trends.</li>
          </ul>
        </div>

        <div className="iot-card p-6">
          <div className="flex items-center gap-2 mb-3">
            <Droplets className="w-5 h-5 text-aqua-600" />
            <h2 className="text-base font-bold text-navy-900">ESP32 Ingestion Endpoint</h2>
          </div>
          <p className="text-xs text-slate-600 mb-3">
            Future microcontrollers authenticate with header <code className="font-mono text-navy-900">x-device-api-key</code> and POST JSON to <code className="font-mono text-navy-900">/api/hardware/telemetry</code>:
          </p>
          <pre className="rounded-xl bg-navy-950 text-aqua-200 p-4 text-[11px] font-mono overflow-x-auto">{`{
  "deviceId": "ESP32-MAIN-01",
  "tankLevelPercent": 68.4,
  "flowRateLpm": 13.8,
  "leakageSensors": {
    "pipe": 8,
    "tankArea": 11,
    "surrounding": 6
  }
}`}</pre>
        </div>
      </div>
    </div>
  );
}
