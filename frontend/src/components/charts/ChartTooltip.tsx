interface TooltipPayloadItem {
  name?: string | number;
  value?: number | string;
  color?: string;
  dataKey?: string;
  payload?: {
    fill?: string;
    color?: string;
    [key: string]: unknown;
  };
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
  suffix?: string;
  labelFormatter?: (label: string) => string;
}

/** Shared dark tooltip for every Recharts chart in DevTrack. */
export function ChartTooltip({ active, payload, label, suffix = '', labelFormatter }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const heading = label !== undefined && label !== null ? (labelFormatter ? labelFormatter(String(label)) : String(label)) : null;

  return (
    <div className="min-w-[150px] rounded-xl border border-white/10 bg-[#0B1222]/95 px-3.5 py-3 shadow-2xl backdrop-blur-xl">
      {heading && <p className="mb-2 text-xs font-semibold text-slate-100">{heading}</p>}
      <div className="space-y-1.5">
        {payload.map((entry, index) => {
          const color = entry.color ?? entry.payload?.fill ?? entry.payload?.color ?? '#4F8CFF';
          const rawValue = entry.value;
          const displayValue = typeof rawValue === 'number' ? rawValue.toLocaleString() : rawValue;
          return (
            <div key={`${entry.dataKey ?? entry.name ?? index}`} className="flex items-center justify-between gap-5 text-xs">
              <span className="flex items-center gap-2 text-slate-400">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                {entry.name}
              </span>
              <span className="font-semibold text-slate-100">
                {displayValue}
                {suffix}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
