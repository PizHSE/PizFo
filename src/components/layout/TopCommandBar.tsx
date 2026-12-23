import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Building2,
  Cloud,
  Database,
  Flame,
  Globe,
  KeyRound,
  Moon,
  RefreshCw,
  Sun,
  WifiOff,
} from 'lucide-react';
import { db } from '../../db/database';
import { useAppContext } from '../../context/AppContext';
import { useI18n } from '../../i18n/I18nContext';
import { SUPPORTED_LOCALES, type SupportedLocale } from '../../i18n/translations';
import { PIZFO_BRAND } from '../../config/brand';

function formatMilitaryTime(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function TopCommandBar() {
  const {
    theme,
    toggleTheme,
    activeStationId,
    setActiveStationId,
    activeMember,
    setPinModalOpen,
    isOnline,
    syncConfig,
    pendingOutboxCount,
    isSyncing,
    triggerSync,
  } = useAppContext();
  const { preference, browserLocale, setPreference, t } = useI18n();

  const [clock, setClock] = useState(() => formatMilitaryTime(new Date()));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClock(formatMilitaryTime(new Date()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const settings = useLiveQuery(() => db.departmentSettings.get('default'), []);
  const stations = useLiveQuery(() => db.stations.orderBy('stationNumber').toArray(), []) ?? [];

  const isCloudEnabled = syncConfig.enabled;

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-[#BFCFD9] bg-[#E1EAF0]/95 backdrop-blur-md dark:border-[#263B4D] dark:bg-[#16232F]/95">
      {/* Fire Department Engine-Red & Apparatus-Brass Top Accent Stripe */}
      <div className="h-[3px] w-full pizfo-fire-stripe" />

      <div className="flex h-15 items-center justify-between gap-2 px-3 sm:px-5">
        {/* Left: Dept Name + Station Selector */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
          <div className="flex items-center gap-2 md:hidden">
            <img
              src={PIZFO_BRAND.logoPath}
              alt={PIZFO_BRAND.suiteName}
              className="h-8 w-auto shrink-0 object-contain"
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="hidden h-5 w-1 rounded-full bg-[#C81E1E] sm:inline-block" />
              <h1 className="truncate text-sm font-bold tracking-tight text-[#0F172A] sm:text-base dark:text-white">
                {settings?.departmentName ?? 'Pine Valley Fire District'}
              </h1>
              {settings?.fdid && (
                <span className="font-mono-tabular hidden rounded-[3px] border border-[#B5C7D3] bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-[#334E61] lg:inline-block dark:border-[#334E61] dark:bg-[#121D27] dark:text-[#8FB5C9]">
                  FDID {settings.fdid}
                </span>
              )}
            </div>
          </div>

          {/* Station Filter Dropdown */}
          <div className="hidden items-center gap-1.5 sm:flex">
            <Building2 className="h-4 w-4 text-[#4A7C9B] dark:text-[#8FB5C9]" />
            <select
              aria-label="Active Station Filter"
              value={activeStationId}
              onChange={(e) => setActiveStationId(e.target.value)}
              className="rounded-[4px] border border-[#B5C7D3] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F172A] focus:border-[#4A7C9B] focus:outline-none dark:border-[#334E61] dark:bg-[#121D27] dark:text-slate-100"
            >
              <option value="ALL">
                {t('topbar.allStations')} ({stations.length})
              </option>
              {stations.map((stn) => (
                <option key={stn.id} value={stn.id}>
                  {stn.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Right: Military Clock, Sync Pill, Theme Toggle, Quick Crew PIN Switcher */}
        <div className="flex items-center gap-2">
          {/* Live 24-Hour Military Clock */}
          <div
            className="font-mono-tabular hidden items-center gap-1.5 rounded-[4px] border border-[#B5C7D3] bg-[#182633] px-2.5 py-1 text-xs font-bold tracking-wider text-amber-400 shadow-xs md:flex dark:border-[#334E61] dark:bg-[#0E171F]"
            title="24-Hour Military Operations Clock"
          >
            <Flame className="h-3.5 w-3.5 text-[#DC2626]" />
            <span>{clock}</span>
            <span className="text-[10px] font-semibold text-[#8FB5C9]">HRS</span>
          </div>

          {/* Online/Offline Sync Status Pill */}
          <button
            type="button"
            onClick={() => {
              void triggerSync();
            }}
            disabled={isSyncing}
            title={
              isCloudEnabled
                ? `Cloud Sync Active — Click to sync now (${pendingOutboxCount} pending)`
                : `Local Offline Mode (IndexedDB) — ${pendingOutboxCount} local changes queued`
            }
            className={`flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1 font-mono-tabular text-[11px] font-semibold transition ${
              !isOnline
                ? 'border-rose-500/40 bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                : isCloudEnabled
                ? 'border-emerald-500/40 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-[#B5C7D3] bg-white text-[#1E2F3D] hover:bg-[#F2F6F9] dark:border-[#334E61] dark:bg-[#121D27] dark:text-[#8FB5C9] dark:hover:bg-[#182633]'
            }`}
          >
            {isSyncing ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : !isOnline ? (
              <WifiOff className="h-3.5 w-3.5" />
            ) : isCloudEnabled ? (
              <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Database className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            )}

            <span className="hidden lg:inline">
              {!isOnline
                ? t('topbar.offline')
                : isCloudEnabled
                ? t('topbar.cloudSynced')
                : t('topbar.localIndexedDb')}
            </span>

            {pendingOutboxCount > 0 && (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.2 text-[10px] font-extrabold text-amber-800 dark:text-amber-300">
                {pendingOutboxCount}
              </span>
            )}
          </button>

          {/* Language Selector (Auto-detected from Browser + 10 Languages) */}
          <div className="flex items-center gap-1 rounded-[4px] border border-[#B5C7D3] bg-white px-2 py-1 dark:border-[#334E61] dark:bg-[#121D27]">
            <Globe className="h-3.5 w-3.5 shrink-0 text-[#4A7C9B] dark:text-[#8FB5C9]" />
            <select
              aria-label="Language"
              value={preference}
              onChange={(e) => setPreference(e.target.value as SupportedLocale | 'AUTO')}
              title={`Language (${preference === 'AUTO' ? `Auto: ${browserLocale.toUpperCase()}` : preference.toUpperCase()})`}
              className="bg-transparent font-mono-tabular text-[11px] font-bold text-[#0F172A] focus:outline-none dark:bg-[#121D27] dark:text-slate-100"
            >
              <option value="AUTO">
                {t('topbar.languageAuto')} ({browserLocale.toUpperCase()})
              </option>
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.shortCode} — {loc.nativeName}
                </option>
              ))}
            </select>
          </div>

          {/* Alpine Daylight / Night-Shift Tactical Dark Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#B5C7D3] bg-white text-[#1E2F3D] transition hover:bg-[#F2F6F9] dark:border-[#334E61] dark:bg-[#121D27] dark:text-amber-400 dark:hover:bg-[#182633]"
            title={theme === 'dark' ? t('topbar.switchToLight') : t('topbar.switchToDark')}
            aria-label={theme === 'dark' ? t('topbar.switchToLight') : t('topbar.switchToDark')}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Quick Crew PIN Switcher Button */}
          <button
            type="button"
            onClick={() => setPinModalOpen(true)}
            className="flex items-center gap-2 rounded-[4px] border border-[#C81E1E]/40 bg-white px-2.5 py-1 text-left transition hover:bg-[#FEF2F2] dark:border-[#DC2626]/50 dark:bg-[#121D27] dark:hover:bg-[#1E2F3D]"
            title={t('pin.title')}
          >
            <KeyRound className="h-4 w-4 shrink-0 text-[#C81E1E] dark:text-amber-400" />
            <div className="hidden leading-tight sm:block">
              <div className="max-w-[120px] truncate text-xs font-bold text-[#0F172A] dark:text-slate-100">
                {activeMember
                  ? `${activeMember.rank.split(' ')[0]} ${activeMember.lastName}`
                  : t('topbar.switchCrew')}
              </div>
              <div className="font-mono-tabular text-[10px] font-semibold text-[#C81E1E] dark:text-amber-400">
                {activeMember
                  ? `#${activeMember.badgeNumber} • ${activeMember.role}`
                  : t('topbar.pinSwitch')}
              </div>
            </div>
          </button>
        </div>
      </div>
    </header>
  );
}
