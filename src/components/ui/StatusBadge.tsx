import type { ApparatusStatus } from '../../types/models';

interface StatusBadgeProps {
  status: ApparatusStatus;
  size?: 'sm' | 'md';
}

const STATUS_CONFIG: Record<
  ApparatusStatus,
  { label: string; dot: string; classes: string }
> = {
  IN_SERVICE: {
    label: 'In Service',
    dot: 'bg-emerald-400',
    classes:
      'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
  },
  LIMITED_SERVICE: {
    label: 'Limited Service',
    dot: 'bg-amber-400',
    classes:
      'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40',
  },
  OUT_OF_SERVICE: {
    label: 'Out of Service',
    dot: 'bg-rose-500',
    classes:
      'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40',
  },
};

export function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tracking-wide uppercase ${
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
      } ${cfg.classes}`}
    >
      <span className={`h-2 w-2 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}
