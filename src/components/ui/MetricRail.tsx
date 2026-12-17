import type { ReactNode } from 'react';

export interface MetricRailItem {
  label: string;
  value: string | number;
  unit?: string;
  subtext?: ReactNode;
  tone?: 'default' | 'emerald' | 'amber' | 'crimson' | 'sky';
}

interface MetricRailProps {
  items: MetricRailItem[];
}

const TONE_CLASSES: Record<NonNullable<MetricRailItem['tone']>, string> = {
  default: 'text-[#0F172A] dark:text-white',
  emerald: 'text-emerald-700 dark:text-emerald-400',
  amber: 'text-amber-700 dark:text-amber-400',
  crimson: 'text-[#C81E1E] dark:text-rose-400',
  sky: 'text-[#334E61] dark:text-[#8FB5C9]',
};

export function MetricRail({ items }: MetricRailProps) {
  const lgCols =
    items.length === 5
      ? 'lg:grid-cols-5'
      : items.length === 3
      ? 'lg:grid-cols-3'
      : 'lg:grid-cols-4';
  return (
    <section
      className={`grid grid-cols-1 divide-y divide-[#D5DCE4] rounded-[4px] border border-[#C6D4DE] bg-white sm:grid-cols-2 sm:divide-y-0 ${lgCols} lg:divide-x dark:divide-[#263B4D] dark:border-[#263B4D] dark:bg-[#182633]`}
    >
      {items.map((item, idx) => (
        <div key={idx} className="px-4 py-3.5">
          <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#465B6B] dark:text-[#8FB5C9]">
            {item.label}
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span
              className={`font-mono-tabular text-2xl font-bold tracking-tight ${
                TONE_CLASSES[item.tone ?? 'default']
              }`}
            >
              {item.value}
            </span>
            {item.unit && (
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#465B6B] dark:text-slate-400">
                {item.unit}
              </span>
            )}
          </div>
          {item.subtext && (
            <div className="mt-1 text-[11px] font-medium text-[#465B6B] dark:text-slate-400">
              {item.subtext}
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
