import { useState } from 'react';
import { Cpu, Info, Zap } from 'lucide-react';
import { LiveSystemSnapshot } from '../types/api';

interface CircuitDiagramProps {
  snapshot: LiveSystemSnapshot | null;
}

type WireFilter = 'ALL' | 'SENSORS' | 'ACTUATORS' | 'POWER';

type ComponentId =
  | 'ESP32'
  | 'ULTRASONIC'
  | 'FLOW'
  | 'LEAK_PIPE'
  | 'LEAK_TANK'
  | 'LEAK_SURR'
  | 'RELAY_PUMP'
  | 'BUZZER';

interface ComponentSpec {
  id: ComponentId;
  name: string;
  model: string;
  voltage: string;
  wiring: Array<{ from: string; to: string; color: string }>;
  role: string;
}

const COMPONENT_SPECS: Record<ComponentId, ComponentSpec> = {
  ESP32: {
    id: 'ESP32',
    name: 'ESP32 DevKit V1 Controller',
    model: 'ESP-WROOM-32 (Wi-Fi + BLE)',
    voltage: '5V VIN (3.3V Logic)',
    wiring: [
      { from: 'USB / 5V Adapter', to: 'VIN / GND', color: 'Red / Slate' },
      { from: 'Internal Wi-Fi', to: 'POST /api/hardware/telemetry', color: 'Cyan' },
    ],
    role: 'Central microcontroller reading all water sensors, enforcing fail-safe relay cutoff, and streaming authenticated telemetry to the AquaSentinel backend.',
  },
  ULTRASONIC: {
    id: 'ULTRASONIC',
    name: 'Ultrasonic Tank Level Sensor',
    model: 'HC-SR04 (or JSN-SR04T Waterproof)',
    voltage: '5V VCC (ECHO divided to 3.3V)',
    wiring: [
      { from: 'VCC / GND', to: '5V VIN / GND', color: 'Red / Slate' },
      { from: 'TRIG', to: 'GPIO 5', color: 'Cyan' },
      { from: 'ECHO (1kΩ/2kΩ divider)', to: 'GPIO 18', color: 'Sky Blue' },
    ],
    role: 'Mounted at the top cap of the overhead tank. Measures distance to the water surface without touching the water to calculate tank level percentage and volume.',
  },
  FLOW: {
    id: 'FLOW',
    name: 'Hall-Effect Water Flow Sensor',
    model: 'YF-S201 Inline Turbine',
    voltage: '5V VCC',
    wiring: [
      { from: 'Red / Black', to: '5V VIN / GND', color: 'Red / Slate' },
      { from: 'Yellow (Pulse Signal)', to: 'GPIO 19 (Interrupt)', color: 'Emerald' },
    ],
    role: 'Counts magnetic impeller pulses per second to measure exact water flow rate (L/min) and detect dry-run no-flow conditions while the motor is running.',
  },
  LEAK_PIPE: {
    id: 'LEAK_PIPE',
    name: 'Leakage Probe — Zone 1 (Pipe)',
    model: 'Analog Water / Moisture Sensor',
    voltage: '3.3V VCC',
    wiring: [
      { from: 'VCC / GND', to: '3V3 / GND', color: 'Orange / Slate' },
      { from: 'A0 (Analog Out)', to: 'GPIO 32 (ADC1_CH4)', color: 'Rose' },
    ],
    role: 'Positioned beneath high-pressure pipe joints to detect early seepage. Triggers immediate automatic pump shutdown and fault lock when moisture exceeds threshold.',
  },
  LEAK_TANK: {
    id: 'LEAK_TANK',
    name: 'Leakage Probe — Zone 2 (Tank Area)',
    model: 'Analog Water / Moisture Sensor',
    voltage: '3.3V VCC',
    wiring: [
      { from: 'VCC / GND', to: '3V3 / GND', color: 'Orange / Slate' },
      { from: 'A0 (Analog Out)', to: 'GPIO 33 (ADC1_CH5)', color: 'Amber' },
    ],
    role: 'Monitors the overhead tank base and outlet fittings for cracks, overflow drips, or valve seepage.',
  },
  LEAK_SURR: {
    id: 'LEAK_SURR',
    name: 'Leakage Probe — Zone 3 (Floor)',
    model: 'Analog Water / Moisture Sensor',
    voltage: '3.3V VCC',
    wiring: [
      { from: 'VCC / GND', to: '3V3 / GND', color: 'Orange / Slate' },
      { from: 'A0 (Analog Out)', to: 'GPIO 34 (ADC1_CH6)', color: 'Violet' },
    ],
    role: 'Watches the surrounding pump-room floor continuously for pooled water or unexpected flooding.',
  },
  RELAY_PUMP: {
    id: 'RELAY_PUMP',
    name: 'Optocoupled Relay & Water Pump',
    model: '5V 1-Channel Relay + Centrifugal Pump',
    voltage: '5V Coil / External Pump Supply',
    wiring: [
      { from: 'VCC / GND', to: '5V VIN / GND', color: 'Red / Slate' },
      { from: 'IN (Control)', to: 'GPIO 26', color: 'Emerald' },
      { from: 'COM / NO Contacts', to: 'Pump Live Line', color: 'Yellow' },
    ],
    role: 'Electrically isolates the microcontroller from pump power. Opens instantly when the centralized Safety Engine commands auto-shutdown.',
  },
  BUZZER: {
    id: 'BUZZER',
    name: 'Local Piezo Buzzer & Status LED',
    model: '5V Active Buzzer + Red LED (220Ω)',
    voltage: '3.3V Logic Drive',
    wiring: [
      { from: 'Positive (+)', to: 'GPIO 27', color: 'Amber' },
      { from: 'Negative (-)', to: 'GND', color: 'Slate' },
    ],
    role: 'Provides an audible and visual fail-safe alarm directly on the hardware enclosure even if Wi-Fi disconnects.',
  },
};

export function CircuitDiagram({ snapshot }: CircuitDiagramProps) {
  const [selected, setSelected] = useState<ComponentId>('ESP32');
  const [filter, setFilter] = useState<WireFilter>('ALL');

  const motorOn = snapshot?.motor.state === 'ON';
  const faultLocked = snapshot?.motor.faultLocked ?? false;
  const flowDetected = snapshot?.flow.flowDetected ?? false;
  const tankPct = snapshot?.tank.levelPercent ?? 0;
  const flowRate = snapshot?.flow.flowRateLpm ?? 0;
  const activeAlerts = snapshot?.alerts.activeAlerts ?? 0;

  const pipeZone = snapshot?.leakageZones.find((z) => z.zone === 'PIPE');
  const tankZone = snapshot?.leakageZones.find((z) => z.zone === 'TANK_AREA');
  const surrZone = snapshot?.leakageZones.find((z) => z.zone === 'SURROUNDING');

  const pipeLeak = pipeZone?.status === 'LEAKAGE_DETECTED';
  const tankLeak = tankZone?.status === 'LEAKAGE_DETECTED';
  const surrLeak = surrZone?.status === 'LEAKAGE_DETECTED';

  const showPower = filter === 'ALL' || filter === 'POWER';
  const showSensors = filter === 'ALL' || filter === 'SENSORS';
  const showActuators = filter === 'ALL' || filter === 'ACTUATORS';

  const spec = COMPONENT_SPECS[selected];

  const liveReadout = (id: ComponentId): string => {
    switch (id) {
      case 'ULTRASONIC':
        return `${tankPct.toFixed(1)}% (${snapshot?.tank.fillingState || 'IDLE'})`;
      case 'FLOW':
        return `${flowRate.toFixed(2)} L/min (${flowDetected ? 'Active' : 'No Flow'})`;
      case 'LEAK_PIPE':
        return `${(pipeZone?.moisturePct ?? 0).toFixed(1)}% — ${pipeLeak ? 'LEAK!' : 'Normal'}`;
      case 'LEAK_TANK':
        return `${(tankZone?.moisturePct ?? 0).toFixed(1)}% — ${tankLeak ? 'LEAK!' : 'Normal'}`;
      case 'LEAK_SURR':
        return `${(surrZone?.moisturePct ?? 0).toFixed(1)}% — ${surrLeak ? 'LEAK!' : 'Normal'}`;
      case 'RELAY_PUMP':
        return faultLocked ? 'OPEN (Fault Locked)' : motorOn ? 'CLOSED (Pump ON)' : 'OPEN (Pump OFF)';
      case 'BUZZER':
        return activeAlerts > 0 || faultLocked ? 'ALARM ACTIVE' : 'Standby (Silent)';
      default:
        return `${snapshot?.dataSourceMode || 'DEMO'} · ${snapshot?.overallStatus || 'NORMAL'}`;
    }
  };

  const nodeOutline = (id: ComponentId, base: string) =>
    selected === id ? '#22d3ee' : base;

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-navy-800 bg-navy-950 rounded-t-2xl">
        <div className="flex items-center gap-2 text-white">
          <Cpu className="w-4 h-4 text-aqua-400" />
          <span className="text-xs font-bold tracking-wide uppercase">
            ESP32 Hardware Wiring Schematic
          </span>
          <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-400/15 text-amber-300 border border-amber-400/30">
            Reference Schematic · Live Signal Preview
          </span>
        </div>

        <div className="flex flex-wrap gap-1">
          {(['ALL', 'SENSORS', 'ACTUATORS', 'POWER'] as WireFilter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors ${
                filter === f
                  ? 'bg-aqua-500 text-navy-950'
                  : 'bg-navy-900 text-slate-300 hover:text-white border border-navy-700'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive SVG Blueprint Canvas */}
      <div
        className="relative w-full overflow-x-auto bg-[#040b18] border-x border-navy-800"
        style={{
          backgroundImage: 'radial-gradient(rgba(34,211,238,0.12) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        <svg viewBox="0 0 920 510" className="w-full min-w-[680px] h-auto select-none">
          {/* POWER RAILS (Top 5V/3.3V & Bottom GND) */}
          <g opacity={showPower ? 1 : 0.14} className="transition-opacity duration-200">
            <line x1="60" y1="30" x2="860" y2="30" stroke="#ef4444" strokeWidth="3" />
            <text x="64" y="22" fontSize="10" fontWeight="700" fill="#f87171" fontFamily="JetBrains Mono">
              +5V DC SUPPLY RAIL (VIN)
            </text>
            <line x1="60" y1="50" x2="860" y2="50" stroke="#f97316" strokeWidth="2.5" strokeDasharray="6 3" />
            <text x="64" y="45" fontSize="9.5" fontWeight="700" fill="#fb923c" fontFamily="JetBrains Mono">
              +3.3V REGULATED RAIL (ESP32 3V3)
            </text>
            <line x1="60" y1="482" x2="860" y2="482" stroke="#64748b" strokeWidth="3" />
            <text x="64" y="497" fontSize="10" fontWeight="700" fill="#94a3b8" fontFamily="JetBrains Mono">
              COMMON GROUND RAIL (GND)
            </text>
            {/* Vertical rail drops */}
            <line x1="140" y1="30" x2="140" y2="100" stroke="#ef4444" strokeWidth="1.8" />
            <line x1="140" y1="205" x2="140" y2="482" stroke="#64748b" strokeWidth="1.8" />
            <line x1="140" y1="265" x2="140" y2="30" stroke="#ef4444" strokeWidth="1.3" opacity="0.45" />
            <line x1="460" y1="30" x2="460" y2="125" stroke="#ef4444" strokeWidth="2" />
            <line x1="460" y1="395" x2="460" y2="482" stroke="#64748b" strokeWidth="2" />
            <line x1="775" y1="30" x2="775" y2="105" stroke="#ef4444" strokeWidth="1.8" />
            <line x1="775" y1="245" x2="775" y2="482" stroke="#64748b" strokeWidth="1.8" />
          </g>

          {/* SENSOR SIGNAL WIRES */}
          <g opacity={showSensors ? 1 : 0.12} className="transition-opacity duration-200">
            {/* HC-SR04 TRIG -> GPIO 5 */}
            <path d="M 235 135 H 315 V 178 H 370" fill="none" stroke="#06b6d4" strokeWidth="2.5" />
            {/* HC-SR04 ECHO -> Voltage Divider -> GPIO 18 */}
            <path d="M 235 170 H 268" fill="none" stroke="#38bdf8" strokeWidth="2.5" />
            <rect x="268" y="160" width="42" height="20" rx="4" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
            <text x="289" y="173" textAnchor="middle" fontSize="8" fontFamily="JetBrains Mono" fill="#7dd3fc">
              1k/2kΩ
            </text>
            <path d="M 310 170 H 335 V 204 H 370" fill="none" stroke="#38bdf8" strokeWidth="2.5" />

            {/* YF-S201 Flow -> GPIO 19 */}
            <path
              d="M 235 288 H 330 V 232 H 370"
              fill="none"
              stroke="#10b981"
              strokeWidth="2.8"
              strokeDasharray={flowDetected ? '8 6' : undefined}
              className={flowDetected ? 'animate-pipe-flow' : ''}
            />

            {/* Zone 1 Pipe Leak -> GPIO 32 */}
            <path
              d="M 235 375 H 305 V 298 H 370"
              fill="none"
              stroke={pipeLeak ? '#f43f5e' : '#fda4af'}
              strokeWidth={pipeLeak ? 3.5 : 2.2}
              strokeDasharray={pipeLeak ? '8 6' : undefined}
              className={pipeLeak ? 'animate-pipe-flow' : ''}
            />

            {/* Zone 2 Tank Leak -> GPIO 33 */}
            <path
              d="M 235 422 H 322 V 326 H 370"
              fill="none"
              stroke={tankLeak ? '#f43f5e' : '#fcd34d'}
              strokeWidth={tankLeak ? 3.5 : 2.2}
              strokeDasharray={tankLeak ? '8 6' : undefined}
              className={tankLeak ? 'animate-pipe-flow' : ''}
            />

            {/* Zone 3 Surrounding Leak -> GPIO 34 */}
            <path
              d="M 235 458 H 340 V 354 H 370"
              fill="none"
              stroke={surrLeak ? '#f43f5e' : '#c4b5fd'}
              strokeWidth={surrLeak ? 3.5 : 2.2}
              strokeDasharray={surrLeak ? '8 6' : undefined}
              className={surrLeak ? 'animate-pipe-flow' : ''}
            />
          </g>

          {/* ACTUATOR SIGNAL WIRES */}
          <g opacity={showActuators ? 1 : 0.12} className="transition-opacity duration-200">
            {/* GPIO 26 -> Relay IN */}
            <path
              d="M 550 205 H 625 V 162 H 675"
              fill="none"
              stroke={motorOn ? '#10b981' : '#64748b'}
              strokeWidth={motorOn ? 3.2 : 2.2}
              strokeDasharray={motorOn ? '8 6' : undefined}
              className={motorOn ? 'animate-pipe-flow' : ''}
            />
            {/* Relay NO -> Water Pump */}
            <path
              d="M 805 200 H 835 V 290 H 805"
              fill="none"
              stroke={motorOn ? '#facc15' : '#475569'}
              strokeWidth={motorOn ? 3.2 : 2.2}
              strokeDasharray={motorOn ? '8 6' : undefined}
              className={motorOn ? 'animate-pipe-flow' : ''}
            />
            {/* GPIO 27 -> Buzzer */}
            <path
              d="M 550 278 H 625 V 382 H 675"
              fill="none"
              stroke={activeAlerts > 0 || faultLocked ? '#f59e0b' : '#94a3b8'}
              strokeWidth={activeAlerts > 0 || faultLocked ? 3.2 : 2.2}
              strokeDasharray={activeAlerts > 0 || faultLocked ? '8 6' : undefined}
              className={activeAlerts > 0 || faultLocked ? 'animate-pipe-flow' : ''}
            />
          </g>

          {/* ESP32 CENTER BOARD */}
          <g className="cursor-pointer" onClick={() => setSelected('ESP32')}>
            <rect
              x="370"
              y="125"
              width="180"
              height="270"
              rx="14"
              fill="#0c1e3a"
              stroke={nodeOutline('ESP32', '#1e40af')}
              strokeWidth={selected === 'ESP32' ? 3 : 2}
            />
            {/* RF Shield */}
            <rect x="415" y="148" width="90" height="72" rx="6" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
            <text x="460" y="182" textAnchor="middle" fontSize="11" fontWeight="700" fill="#e2e8f0" fontFamily="JetBrains Mono">
              ESP32
            </text>
            <text x="460" y="198" textAnchor="middle" fontSize="8.5" fill="#38bdf8" fontFamily="JetBrains Mono">
              WROOM-32
            </text>
            {/* Status LED */}
            <circle cx="460" cy="248" r="6" fill={faultLocked ? '#f43f5e' : '#10b981'} />
            <text x="460" y="268" textAnchor="middle" fontSize="8.5" fill="#94a3b8" fontFamily="Inter">
              Wi-Fi Telemetry MCU
            </text>
            <text x="460" y="370" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#22d3ee" fontFamily="JetBrains Mono">
              {snapshot?.dataSourceMode || 'DEMO'}
            </text>

            {/* Left GPIO Pin Labels */}
            {[
              { y: 178, label: 'GPIO 5', sub: 'TRIG' },
              { y: 204, label: 'GPIO 18', sub: 'ECHO' },
              { y: 232, label: 'GPIO 19', sub: 'FLOW' },
              { y: 298, label: 'GPIO 32', sub: 'Z1' },
              { y: 326, label: 'GPIO 33', sub: 'Z2' },
              { y: 354, label: 'GPIO 34', sub: 'Z3' },
            ].map((p) => (
              <g key={p.label}>
                <circle cx="370" cy={p.y} r="4.5" fill="#facc15" />
                <text x="380" y={p.y + 3} fontSize="8.5" fontFamily="JetBrains Mono" fill="#e2e8f0">
                  {p.label}
                </text>
              </g>
            ))}

            {/* Right GPIO Pin Labels */}
            {[
              { y: 205, label: 'GPIO 26' },
              { y: 278, label: 'GPIO 27' },
            ].map((p) => (
              <g key={p.label}>
                <circle cx="550" cy={p.y} r="4.5" fill="#facc15" />
                <text x="540" y={p.y + 3} textAnchor="end" fontSize="8.5" fontFamily="JetBrains Mono" fill="#e2e8f0">
                  {p.label}
                </text>
              </g>
            ))}
          </g>

          {/* HC-SR04 ULTRASONIC */}
          <g className="cursor-pointer" onClick={() => setSelected('ULTRASONIC')}>
            <rect
              x="55"
              y="100"
              width="180"
              height="105"
              rx="12"
              fill="#0c2647"
              stroke={nodeOutline('ULTRASONIC', '#06b6d4')}
              strokeWidth={selected === 'ULTRASONIC' ? 3 : 2}
            />
            <circle cx="105" cy="142" r="20" fill="#1e293b" stroke="#94a3b8" strokeWidth="2.5" />
            <circle cx="165" cy="142" r="20" fill="#1e293b" stroke="#94a3b8" strokeWidth="2.5" />
            <text x="145" y="180" textAnchor="middle" fontSize="10" fontWeight="700" fill="#e2e8f0" fontFamily="Inter">
              HC-SR04 Ultrasonic
            </text>
            <text x="145" y="194" textAnchor="middle" fontSize="9.5" fill="#67e8f9" fontFamily="JetBrains Mono">
              {tankPct.toFixed(1)}% level
            </text>
          </g>

          {/* YF-S201 FLOW SENSOR */}
          <g className="cursor-pointer" onClick={() => setSelected('FLOW')}>
            <rect
              x="55"
              y="246"
              width="180"
              height="82"
              rx="12"
              fill="#062c2b"
              stroke={nodeOutline('FLOW', '#10b981')}
              strokeWidth={selected === 'FLOW' ? 3 : 2}
            />
            <circle cx="95" cy="287" r="14" fill="#041b1a" stroke={flowDetected ? '#34d399' : '#64748b'} strokeWidth="2.5" />
            <text x="158" y="280" textAnchor="middle" fontSize="10" fontWeight="700" fill="#e2e8f0" fontFamily="Inter">
              YF-S201 Flow
            </text>
            <text x="158" y="298" textAnchor="middle" fontSize="10" fontWeight="700" fill={flowDetected ? '#34d399' : '#94a3b8'} fontFamily="JetBrains Mono">
              {flowRate.toFixed(2)} L/min
            </text>
          </g>

          {/* 3 LEAKAGE ZONES */}
          {[
            { id: 'LEAK_PIPE' as ComponentId, y: 356, label: 'Zone 1: Pipe Probe', leak: pipeLeak, pct: pipeZone?.moisturePct ?? 0, base: '#fb7185' },
            { id: 'LEAK_TANK' as ComponentId, y: 400, label: 'Zone 2: Tank Probe', leak: tankLeak, pct: tankZone?.moisturePct ?? 0, base: '#fbbf24' },
            { id: 'LEAK_SURR' as ComponentId, y: 442, label: 'Zone 3: Floor Probe', leak: surrLeak, pct: surrZone?.moisturePct ?? 0, base: '#a78bfa' },
          ].map((z) => (
            <g key={z.id} className="cursor-pointer" onClick={() => setSelected(z.id)}>
              <rect
                x="55"
                y={z.y}
                width="180"
                height="34"
                rx="8"
                fill={z.leak ? '#4c0519' : '#0f172a'}
                stroke={nodeOutline(z.id, z.leak ? '#f43f5e' : z.base)}
                strokeWidth={selected === z.id || z.leak ? 2.5 : 1.5}
              />
              <circle cx="72" cy={z.y + 17} r="5" fill={z.leak ? '#f43f5e' : '#10b981'} />
              <text x="84" y={z.y + 15} fontSize="9" fontWeight="700" fill="#f1f5f9" fontFamily="Inter">
                {z.label}
              </text>
              <text x="84" y={z.y + 27} fontSize="8" fill={z.leak ? '#fda4af' : '#94a3b8'} fontFamily="JetBrains Mono">
                {z.pct.toFixed(1)}% · {z.leak ? 'LEAK DETECTED' : 'NORMAL'}
              </text>
            </g>
          ))}

          {/* RELAY MODULE */}
          <g className="cursor-pointer" onClick={() => setSelected('RELAY_PUMP')}>
            <rect
              x="675"
              y="105"
              width="130"
              height="140"
              rx="12"
              fill="#0c1e3a"
              stroke={nodeOutline('RELAY_PUMP', faultLocked ? '#f43f5e' : motorOn ? '#10b981' : '#64748b')}
              strokeWidth={selected === 'RELAY_PUMP' ? 3 : 2}
            />
            <text x="740" y="132" textAnchor="middle" fontSize="10" fontWeight="700" fill="#e2e8f0" fontFamily="Inter">
              5V Relay Module
            </text>
            {/* Animated Relay Contact Switch */}
            <circle cx="712" cy="180" r="5" fill="#facc15" />
            <circle cx="768" cy="180" r="5" fill="#facc15" />
            <line
              x1="712"
              y1="180"
              x2={motorOn ? '768' : '760'}
              y2={motorOn ? '180' : '156'}
              stroke={motorOn ? '#34d399' : '#f87171'}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <text x="740" y="218" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={faultLocked ? '#fb7185' : motorOn ? '#34d399' : '#94a3b8'} fontFamily="JetBrains Mono">
              {faultLocked ? 'FAULT LOCKED' : motorOn ? 'CONTACT CLOSED' : 'CONTACT OPEN'}
            </text>
          </g>

          {/* AC WATER PUMP */}
          <g className="cursor-pointer" onClick={() => setSelected('RELAY_PUMP')}>
            <rect
              x="675"
              y="265"
              width="130"
              height="70"
              rx="12"
              fill={motorOn ? '#052e16' : '#0f172a'}
              stroke={nodeOutline('RELAY_PUMP', motorOn ? '#10b981' : '#475569')}
              strokeWidth="2"
            />
            <text x="740" y="294" textAnchor="middle" fontSize="10" fontWeight="700" fill="#f8fafc" fontFamily="Inter">
              Water Pump Motor
            </text>
            <text x="740" y="314" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={motorOn ? '#34d399' : '#94a3b8'} fontFamily="JetBrains Mono">
              {motorOn ? 'RUNNING (ON)' : 'STOPPED (OFF)'}
            </text>
          </g>

          {/* PIEZO BUZZER & ALARM LED */}
          <g className="cursor-pointer" onClick={() => setSelected('BUZZER')}>
            <rect
              x="675"
              y="358"
              width="130"
              height="82"
              rx="12"
              fill={activeAlerts > 0 || faultLocked ? '#451a03' : '#0f172a'}
              stroke={nodeOutline('BUZZER', activeAlerts > 0 || faultLocked ? '#f59e0b' : '#475569')}
              strokeWidth={selected === 'BUZZER' ? 3 : 2}
            />
            <circle
              cx="740"
              cy="388"
              r="14"
              fill="#1e293b"
              stroke={activeAlerts > 0 || faultLocked ? '#fbbf24' : '#64748b'}
              strokeWidth="2.5"
            />
            <text x="740" y="421" textAnchor="middle" fontSize="10" fontWeight="700" fill="#f1f5f9" fontFamily="Inter">
              Piezo Buzzer / LED
            </text>
            <text x="740" y="434" textAnchor="middle" fontSize="8" fill={activeAlerts > 0 || faultLocked ? '#fbbf24' : '#94a3b8'} fontFamily="JetBrains Mono">
              {activeAlerts > 0 || faultLocked ? 'ACTIVE ALARM' : 'STANDBY'}
            </text>
          </g>
        </svg>
      </div>

      {/* Selected Component Inspector */}
      <div className="rounded-b-2xl bg-navy-900 text-white border border-t-0 border-navy-800 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-aqua-500/20 text-aqua-300 flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold leading-none">{spec.name}</h3>
              <p className="text-[11px] text-slate-400 mt-1">
                {spec.model} · {spec.voltage}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono font-bold bg-white/10 text-aqua-200 border border-white/10">
            <Info className="w-3 h-3" />
            {liveReadout(selected)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3 text-xs">
          <p className="md:col-span-6 text-slate-300 leading-relaxed">{spec.role}</p>
          <div className="md:col-span-6 space-y-1.5">
            {spec.wiring.map((w, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-2 rounded-lg bg-navy-950/70 border border-white/10 px-2.5 py-1.5 font-mono text-[11px]"
              >
                <span className="text-slate-300">{w.from}</span>
                <span className="text-aqua-400">→ {w.to}</span>
                <span className="text-slate-500 text-[10px]">{w.color}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
