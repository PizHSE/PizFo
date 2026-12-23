import type { ApparatusStatus } from '../../types/models';
import { useI18n } from '../../i18n/I18nContext';
import type { TranslationKey } from '../../i18n/translations';

interface StatusBadgeProps {
  status: ApparatusStatus;
  size?: 'sm' | 'md';
}

const STATUS_CONFIG: Record<
  ApparatusStatus,
  { key: TranslationKey; dot: string; classes: string }
> = {
  IN_SERVICE: {
    key: 'status.IN_SERVICE',
    dot: 'bg-emerald-600 dark:bg-emerald-400',
    classes:
      'bg-emerald-50 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-500/40',
  },
  LIMITED_SERVICE: {
    key: 'status.LIMITED_SERVICE',
    dot: 'bg-amber-600 dark:bg-amber-400',
    classes:
      'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-500/40',
  },
  OUT_OF_SERVICE: {
    key: 'status.OUT_OF_SERVICE',
    dot: 'bg-[#C81E1E] dark:bg-rose-400',
    classes:
      'bg-rose-50 text-[#991B1B] border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-500/40',
  },
};

export function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const { t } = useI18n();
  const cfg = STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[3px] border font-mono-tabular font-bold tracking-[0.04em] uppercase ${
        size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[10px]'
      } ${cfg.classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {t(cfg.key)}
    </span>
  );
}
