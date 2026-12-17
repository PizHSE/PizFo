import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, Building2, Download, X } from 'lucide-react';
import { db } from '../../db/database';
import { exportDatabaseBackup, triggerJsonDownload } from '../../db/backup';
import { useAppContext } from '../../context/AppContext';
import { PIZFO_BRAND } from '../../config/brand';
import { Sidebar } from './Sidebar';
import { TopCommandBar } from './TopCommandBar';
import { MobileBottomNav } from './MobileBottomNav';
import { PinSwitcherModal } from '../modals/PinSwitcherModal';

export function AppShell() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const { activeStationId, setActiveStationId, syncConfig } = useAppContext();
  const stations = useLiveQuery(() => db.stations.orderBy('stationNumber').toArray(), []) ?? [];

  const handleQuickBackup = async () => {
    const payload = await exportDatabaseBackup();
    triggerJsonDownload(payload);
  };

  return (
    <div className="flex min-h-screen pizfo-topo-canvas text-[#0F172A] dark:text-slate-100">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Dismissible Pilot Mode Warning Strip (mirrors Cairn Suite) */}
        {!syncConfig.enabled && !bannerDismissed && (
          <div className="border-b border-[#B9CBD7] bg-[#D6E2EA] text-[#182633] dark:border-[#263B4D] dark:bg-[#13202B] dark:text-slate-200">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#C81E1E] dark:text-amber-400" />
                <span className="font-medium">{PIZFO_BRAND.pilotModeWarning}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleQuickBackup()}
                  className="inline-flex items-center gap-1 rounded-[3px] border border-[#9FB5C4] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1E2F3D] hover:bg-[#F2F6F9] dark:border-[#334E61] dark:bg-[#182633] dark:text-slate-100 dark:hover:bg-[#1E2F3D]"
                >
                  <Download className="h-3 w-3" />
                  Export JSON
                </button>
                <button
                  type="button"
                  onClick={() => setBannerDismissed(true)}
                  className="rounded p-0.5 text-[#334E61] hover:bg-[#C3D4E0] hover:text-[#182633] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                  aria-label="Dismiss pilot mode warning"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        <TopCommandBar />

        {/* Mobile Station Filter Strip */}
        <div className="flex items-center gap-2 border-b border-[#BFCFD9] bg-[#E1EAF0]/90 px-3 py-2 sm:hidden dark:border-[#263B4D] dark:bg-[#16232F]/90">
          <Building2 className="h-4 w-4 text-[#4A7C9B]" />
          <select
            aria-label="Mobile Active Station Filter"
            value={activeStationId}
            onChange={(e) => setActiveStationId(e.target.value)}
            className="w-full rounded-[4px] border border-[#B5C7D3] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] dark:border-[#334E61] dark:bg-[#121D27] dark:text-slate-100"
          >
            <option value="ALL">All Stations ({stations.length})</option>
            {stations.map((stn) => (
              <option key={stn.id} value={stn.id}>
                {stn.name}
              </option>
            ))}
          </select>
        </div>

        <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-5 pb-8 sm:px-6">
          <Outlet />
        </main>

        {/* Persistent Operational & Compliance Disclaimer Footer (mirrors Cairn Suite) */}
        <footer className="mt-auto border-t border-[#BFCFD9] bg-[#E1EAF0]/90 px-4 py-2.5 pb-20 text-center text-[11px] text-[#334E61] md:pb-2.5 dark:border-[#263B4D] dark:bg-[#121D27]/95 dark:text-[#8FB5C9]">
          <p className="mx-auto max-w-5xl">{PIZFO_BRAND.footerDisclaimer}</p>
        </footer>
      </div>

      <MobileBottomNav />
      <PinSwitcherModal />
    </div>
  );
}
