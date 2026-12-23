import { FillingState, TankStatus } from '../types/api';

interface WaterTankVisualProps {
  levelPercent: number;
  volumeLiters: number;
  capacityLiters: number;
  status: TankStatus;
  fillingState: FillingState;
  lowThreshold?: number;
  highThreshold?: number;
  compact?: boolean;
}

export function WaterTankVisual({
  levelPercent,
  volumeLiters,
  capacityLiters,
  status,
  fillingState,
  lowThreshold = 25,
  highThreshold = 90,
  compact = false,
}: WaterTankVisualProps) {
  const clamped = Math.max(0, Math.min(100, levelPercent));
  const tankTop = 28;
  const tankHeight = 204;
  const waterY = tankTop + tankHeight * (1 - clamped / 100);
  const lowLineY = tankTop + tankHeight * (1 - lowThreshold / 100);
  const highLineY = tankTop + tankHeight * (1 - highThreshold / 100);

  const isCritical = status === 'CRITICAL_LOW';
  const isLow = status === 'LOW';
  const isHigh = status === 'HIGH' || status === 'FULL';

  const waterFront = isCritical
    ? '#ef4444'
    : isLow
      ? '#f59e0b'
      : isHigh
        ? '#0ea5e9'
        : '#06b6d4';
  const waterBack = isCritical
    ? '#fca5a5'
    : isLow
      ? '#fcd34d'
      : isHigh
        ? '#38bdf8'
        : '#22d3ee';

  const heightClass = compact ? 'h-56' : 'h-72';

  return (
    <div className="flex flex-col items-center">
      <div className={`relative w-full max-w-[260px] ${heightClass}`}>
        <svg viewBox="0 0 220 260" className="w-full h-full drop-shadow-sm">
          <defs>
            <clipPath id={`tankClip-${compact ? 'c' : 'f'}`}>
              <rect x="34" y={tankTop} width="152" height={tankHeight} rx="16" />
            </clipPath>
            <linearGradient id={`waterGrad-${compact ? 'c' : 'f'}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={waterFront} stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0c4a6e" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="glassSheen" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
              <stop offset="22%" stopColor="#ffffff" stopOpacity="0.06" />
              <stop offset="85%" stopColor="#0f172a" stopOpacity="0.04" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0.14" />
            </linearGradient>
          </defs>

          {/* Tank Top Cap / Sensor Mount */}
          <rect x="82" y="10" width="56" height="18" rx="6" fill="#0c1e3a" />
          <rect x="98" y="20" width="24" height="8" rx="3" fill="#22d3ee" opacity="0.85" />

          {/* Tank Background Cavity */}
          <rect
            x="34"
            y={tankTop}
            width="152"
            height={tankHeight}
            rx="16"
            fill="#f1f5f9"
            stroke="#0c1e3a"
            strokeWidth="3.5"
          />

          {/* Clipped Water Body */}
          <g clipPath={`url(#tankClip-${compact ? 'c' : 'f'})`}>
            {/* Back wave */}
            <g
              className="animate-wave-slow"
              style={{
                transformOrigin: '0 0',
                transition: 'transform 0.4s ease',
              }}
            >
              <path
                d={`M 0 ${waterY - 2} Q 28 ${waterY - 12} 55 ${waterY - 2} T 110 ${waterY - 2} T 165 ${waterY - 2} T 220 ${waterY - 2} T 275 ${waterY - 2} T 330 ${waterY - 2} T 385 ${waterY - 2} T 440 ${waterY - 2} V 250 H 0 Z`}
                fill={waterBack}
                opacity="0.55"
              />
            </g>

            {/* Front wave */}
            <g className="animate-wave-fast">
              <path
                d={`M 0 ${waterY + 2} Q 28 ${waterY + 10} 55 ${waterY + 2} T 110 ${waterY + 2} T 165 ${waterY + 2} T 220 ${waterY + 2} T 275 ${waterY + 2} T 330 ${waterY + 2} T 385 ${waterY + 2} T 440 ${waterY + 2} V 250 H 0 Z`}
                fill={`url(#waterGrad-${compact ? 'c' : 'f'})`}
              />
            </g>

            {/* Rising bubbles when filling */}
            {fillingState === 'FILLING' && (
              <g fill="#cffafe">
                <circle cx="72" cy="222" r="3" className="animate-bubble" style={{ animationDelay: '0s' }} />
                <circle cx="112" cy="226" r="4" className="animate-bubble" style={{ animationDelay: '0.9s' }} />
                <circle cx="148" cy="218" r="2.6" className="animate-bubble" style={{ animationDelay: '1.7s' }} />
                <circle cx="94" cy="224" r="2.2" className="animate-bubble" style={{ animationDelay: '2.3s' }} />
              </g>
            )}

            {/* Glass reflection overlay */}
            <rect x="34" y={tankTop} width="152" height={tankHeight} fill="url(#glassSheen)" />
          </g>

          {/* Threshold markers */}
          <line
            x1="34"
            y1={highLineY}
            x2="186"
            y2={highLineY}
            stroke="#0284c7"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            opacity="0.8"
          />
          <text x="192" y={highLineY + 3} fontSize="9" fontFamily="JetBrains Mono" fill="#0369a1">
            HI
          </text>

          <line
            x1="34"
            y1={lowLineY}
            x2="186"
            y2={lowLineY}
            stroke="#d97706"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            opacity="0.85"
          />
          <text x="192" y={lowLineY + 3} fontSize="9" fontFamily="JetBrains Mono" fill="#b45309">
            LO
          </text>

          {/* Graduation Ticks */}
          {[25, 50, 75].map((pct) => {
            const ty = tankTop + tankHeight * (1 - pct / 100);
            return (
              <g key={pct}>
                <line x1="25" y1={ty} x2="34" y2={ty} stroke="#64748b" strokeWidth="1.5" />
                <text
                  x="22"
                  y={ty + 3}
                  textAnchor="end"
                  fontSize="9"
                  fontFamily="JetBrains Mono"
                  fill="#64748b"
                >
                  {pct}
                </text>
              </g>
            );
          })}

          {/* Tank Structural Base */}
          <rect x="26" y="232" width="168" height="10" rx="5" fill="#0c1e3a" />

          {/* Crisp centered percentage readout */}
          <rect x="67" y="106" width="86" height="44" rx="12" fill="rgba(7,19,38,0.78)" />
          <text
            x="110"
            y="135"
            textAnchor="middle"
            fontSize="24"
            fontWeight="700"
            fontFamily="JetBrains Mono"
            fill="#ffffff"
          >
            {clamped.toFixed(1)}%
          </text>
        </svg>
      </div>

      <div className="mt-2 text-center">
        <p className="text-sm font-semibold text-navy-900 telemetry-num">
          {volumeLiters.toFixed(0)} / {capacityLiters.toFixed(0)} L
        </p>
        <p className="text-xs text-slate-500 mt-0.5">
          State: <span className="font-semibold text-navy-800">{fillingState}</span> · Status:{' '}
          <span className="font-semibold text-navy-800">{status.replace('_', ' ')}</span>
        </p>
      </div>
    </div>
  );
}
