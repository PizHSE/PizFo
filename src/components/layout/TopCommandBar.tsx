import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Building2,
  Cloud,
  CloudOff,
  Flame,
  KeyRound,
  Moon,
  RefreshCw,
  Sun,
  WifiOff,
} from 'lucide-react';
import { db } from '../../db/database';
import { useAppContext } from '../../context/AppContext';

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
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-md sm:px-5 dark:border-slate-800/90 dark:bg-slate-950/95">
      {/* Left: Dept Name + Station Selector */}
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
        <div className="flex items-center gap-2 md:hidden">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-rose-600 to-amber-500 text-white">
            <Flame className="h-4 w-4" />
          </div>
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-sm font-extrabold tracking-tight text-slate-900 sm:text-base dark:text-white">
              {settings?.departmentName ?? 'Pine Valley Fire District'}
            </h1>
            {settings?.fdid && (
              <span className="font-mono-tabular hidden rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 lg:inline-block dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                FDID {settings.fdid}
              </span>
            )}
          </div>
        </div>

        {/* Station Filter Dropdown */}
        <div className="hidden items-center gap-1.5 sm:flex">
          <Building2 className="h-4 w-4 text-slate-400" />
          <select
            aria-label="Active Station Filter"
            value={activeStationId}
            onChange={(e) => setActiveStationId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="ALL">All Stations ({stations.length})</option>
            {stations.map((stn) => (
              <option key={stn.id} value={stn.id}>
                {stn.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Right: Military Clock, Sync Pill, Theme Toggle, Quick Crew PIN Switcher */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* Live 24-Hour Military Clock */}
        <div
          className="font-mono-tabular hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs font-bold tracking-wider text-slate-900 md:flex dark:border-slate-800 dark:bg-slate-900 dark:text-amber-400"
          title="24-Hour Military Operations Clock"
        >
          <span>{clock}</span>
          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">HRS</span>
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
              : `Local Offline Mode (IndexedDB) — ${pendingOutboxCount} local changes queued for optional cloud sync`
          }
          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
            !isOnline
              ? 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300'
              : isCloudEnabled
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300'
              : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          {isSyncing ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          ) : !isOnline ? (
            <WifiOff className="h-3.5 w-3.5" />
          ) : isCloudEnabled ? (
            <Cloud className="h-3.5 w-3.5" />
          ) : (
            <CloudOff className="h-3.5 w-3.5" />
          )}

          <span className="hidden lg:inline">
            {!isOnline
              ? 'Offline'
              : isCloudEnabled
              ? 'Cloud Synced'
              : 'Local Offline Mode'}
          </span>

          {pendingOutboxCount > 0 && (
            <span className="font-mono-tabular rounded-full bg-amber-500/20 px-1.5 py-0.2 text-[10px] font-extrabold text-amber-700 dark:text-amber-300">
              {pendingOutboxCount}
            </span>
          )}
        </button>

        {/* Tactical Dark / Daylight Mode Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-700 transition hover:bg-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-amber-400 dark:hover:bg-slate-800"
          title={theme === 'dark' ? 'Switch to Daylight Mode' : 'Switch to Tactical Dark Mode'}
          aria-label={theme === 'dark' ? 'Switch to Daylight Mode' : 'Switch to Tactical Dark Mode'}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {/* Quick Crew PIN Switcher Button */}
        <button
          type="button"
          onClick={() => setPinModalOpen(true)}
          className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-left transition hover:bg-amber-500/20 dark:border-amber-500/40 dark:bg-amber-500/15"
          title="Quick Crew PIN Switcher"
        >
          <KeyRound className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="hidden leading-tight sm:block">
            <div className="max-w-[120px] truncate text-xs font-bold text-slate-900 dark:text-slate-100">
              {activeMember ? `${activeMember.rank.split(' ')[0]} ${activeMember.lastName}` : 'Switch Crew'}
            </div>
            <div className="font-mono-tabular text-[10px] font-semibold text-amber-700 dark:text-amber-400">
              {activeMember ? `#${activeMember.badgeNumber} • ${activeMember.role}` : 'PIN Switch'}
            </div>
          </div>
        </button>
      </div>
    </header>
  );
}
