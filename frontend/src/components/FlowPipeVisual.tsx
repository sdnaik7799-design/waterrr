interface FlowPipeVisualProps {
  flowRateLpm: number;
  flowDetected: boolean;
  motorOn: boolean;
  leakageDetected?: boolean;
}

export function FlowPipeVisual({
  flowRateLpm,
  flowDetected,
  motorOn,
  leakageDetected = false,
}: FlowPipeVisualProps) {
  const animDuration = flowRateLpm > 12 ? '0.6s' : flowRateLpm > 5 ? '1.1s' : '2.0s';

  return (
    <div className="w-full overflow-hidden rounded-xl bg-navy-950 border border-navy-700/80 p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-aqua-300">
          Live Conduit Telemetry (DEMO)
        </span>
        <span className="font-mono text-xs text-slate-300">
          {flowDetected ? `${flowRateLpm.toFixed(2)} L/min active` : 'No Flow Detected'}
        </span>
      </div>

      <svg viewBox="0 0 640 120" className="w-full h-24">
        {/* Main horizontal pipe casing */}
        <rect x="20" y="42" width="600" height="36" rx="18" fill="#132c52" stroke="#1e40af" strokeWidth="1.5" />
        {/* Inner water channel */}
        <rect x="26" y="48" width="588" height="24" rx="12" fill="#071326" />

        {/* Animated flow stream */}
        {flowDetected ? (
          <line
            x1="40"
            y1="60"
            x2="600"
            y2="60"
            stroke={leakageDetected ? '#f43f5e' : '#22d3ee'}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray="18 30"
            className="animate-pipe-flow"
            style={{ animationDuration: animDuration }}
          />
        ) : (
          <line
            x1="40"
            y1="60"
            x2="600"
            y2="60"
            stroke="#334155"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray="4 12"
          />
        )}

        {/* Pump Unit Node */}
        <g transform="translate(86, 60)">
          <circle
            r="25"
            fill="#0c1e3a"
            stroke={leakageDetected ? '#f43f5e' : motorOn ? '#10b981' : '#64748b'}
            strokeWidth="3"
          />
          {motorOn && (
            <g className="animate-impeller-spin" opacity="0.55">
              <line x1="-14" y1="0" x2="14" y2="0" stroke="#34d399" strokeWidth="3" strokeLinecap="round" />
              <line x1="0" y1="-14" x2="0" y2="14" stroke="#34d399" strokeWidth="3" strokeLinecap="round" />
            </g>
          )}
          <circle r="11" fill="#071326" />
          <text
            y="3.5"
            textAnchor="middle"
            fontSize="8"
            fontWeight="700"
            fontFamily="JetBrains Mono"
            fill={motorOn ? '#34d399' : '#94a3b8'}
          >
            {motorOn ? 'ON' : 'OFF'}
          </text>
          <text y="42" textAnchor="middle" fontSize="10" fill="#cbd5e1" fontFamily="Inter">
            Motor Pump
          </text>
        </g>

        {/* Flow Sensor Node */}
        <g transform="translate(320, 60)">
          <rect
            x="-38"
            y="-22"
            width="76"
            height="44"
            rx="10"
            fill="#0c1e3a"
            stroke={flowDetected ? '#22d3ee' : '#f59e0b'}
            strokeWidth="2.5"
          />
          <text
            y="4"
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fontFamily="JetBrains Mono"
            fill="#e2e8f0"
          >
            {flowRateLpm.toFixed(1)}
          </text>
          <text y="42" textAnchor="middle" fontSize="10" fill="#cbd5e1" fontFamily="Inter">
            YF-S201 Flow (L/m)
          </text>
        </g>

        {/* Outlet Valve / Tank Feed */}
        <g transform="translate(550, 60)">
          <circle
            r="22"
            fill="#0c1e3a"
            stroke={leakageDetected ? '#f43f5e' : '#38bdf8'}
            strokeWidth="2.5"
          />
          <text
            y="4"
            textAnchor="middle"
            fontSize="9"
            fontWeight="700"
            fontFamily="JetBrains Mono"
            fill={leakageDetected ? '#fb7185' : '#7dd3fc'}
          >
            {leakageDetected ? 'LEAK' : 'TANK'}
          </text>
          <text y="42" textAnchor="middle" fontSize="10" fill="#cbd5e1" fontFamily="Inter">
            Zone Feed
          </text>
        </g>
      </svg>
    </div>
  );
}
