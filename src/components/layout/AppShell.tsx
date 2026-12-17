import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Building2 } from 'lucide-react';
import { db } from '../../db/database';
import { useAppContext } from '../../context/AppContext';
import { Sidebar } from './Sidebar';
import { TopCommandBar } from './TopCommandBar';
import { MobileBottomNav } from './MobileBottomNav';
import { PinSwitcherModal } from '../modals/PinSwitcherModal';

export function AppShell() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { activeStationId, setActiveStationId } = useAppContext();
  const stations = useLiveQuery(() => db.stations.orderBy('stationNumber').toArray(), []) ?? [];

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-900 dark:bg-[#0b0f14] dark:text-slate-100">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopCommandBar />

        {/* Mobile Station Filter Strip */}
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 sm:hidden dark:border-slate-800/80 dark:bg-slate-950/80">
          <Building2 className="h-4 w-4 text-slate-400" />
          <select
            aria-label="Mobile Active Station Filter"
            value={activeStationId}
            onChange={(e) => setActiveStationId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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

        {/* Persistent Operational & Compliance Disclaimer Footer */}
        <footer className="mt-auto border-t border-slate-200 bg-slate-50/90 px-4 py-2.5 pb-20 text-center text-[11px] text-slate-500 md:pb-2.5 dark:border-slate-800/90 dark:bg-slate-950/90 dark:text-slate-400">
          <p className="mx-auto max-w-5xl">
            PizFö by PIZ HSE • Open Source (MIT) • Provided &ldquo;AS IS&rdquo; without warranty — Non-PHI operational readiness tool only (not a 911 CAD or clinical ePCR). Departments must independently validate standards, rotate default PINs, and maintain verified backups.
          </p>
        </footer>
      </div>

      <MobileBottomNav />
      <PinSwitcherModal />
    </div>
  );
}
