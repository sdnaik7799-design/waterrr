interface StatusBadgeProps {
  label: string;
  tone?: 'emerald' | 'amber' | 'rose' | 'aqua' | 'navy' | 'slate';
  pulse?: boolean;
  size?: 'sm' | 'md';
}

const TONE_MAP = {
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dot:bg-emerald-500',
  amber: 'bg-amber-50 text-amber-700 border-amber-200/80 dot:bg-amber-500',
  rose: 'bg-rose-50 text-rose-700 border-rose-200/80 dot:bg-rose-500',
  aqua: 'bg-aqua-50 text-aqua-700 border-aqua-200/80 dot:bg-aqua-500',
  navy: 'bg-navy-900 text-aqua-300 border-navy-700 dot:bg-aqua-400',
  slate: 'bg-slate-100 text-slate-700 border-slate-200 dot:bg-slate-400',
};

const DOT_MAP = {
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  aqua: 'bg-aqua-500',
  navy: 'bg-aqua-400',
  slate: 'bg-slate-400',
};

export function StatusBadge({ label, tone = 'slate', pulse = false, size = 'sm' }: StatusBadgeProps) {
  const padding = size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-[11px]';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tracking-wide whitespace-nowrap ${padding} ${TONE_MAP[tone]}`}
    >
      <span className="relative flex h-2 w-2">
        {pulse && (
          <span
            className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${DOT_MAP[tone]}`}
          />
        )}
        <span className={`relative inline-flex rounded-full h-2 w-2 ${DOT_MAP[tone]}`} />
      </span>
      {label}
    </span>
  );
}
