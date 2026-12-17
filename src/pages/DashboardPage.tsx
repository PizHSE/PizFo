import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  Cloud,
  Database,
  Gauge,
  HardHat,
  Lock,
  Settings,
  ShieldAlert,
  Siren,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';
import { db, saveApparatus } from '../db/database';
import { useAppContext } from '../context/AppContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { PLUGIN_MODULE_SLOTS } from '../config/modules';
import type { Apparatus, ApparatusStatus } from '../types/models';

const STATUS_OPTIONS: { value: ApparatusStatus; label: string; short: string; activeClass: string }[] = [
  {
    value: 'IN_SERVICE',
    label: 'In Service',
    short: 'In Svc',
    activeClass: 'bg-emerald-500 text-slate-950 border-emerald-400',
  },
  {
    value: 'LIMITED_SERVICE',
    label: 'Limited Service',
    short: 'Limited',
    activeClass: 'bg-amber-400 text-slate-950 border-amber-300',
  },
  {
    value: 'OUT_OF_SERVICE',
    label: 'Out of Service',
    short: 'OOS',
    activeClass: 'bg-rose-500 text-white border-rose-400',
  },
];

export function DashboardPage() {
  const {
    activeStationId,
    canManageFleet,
    activeMember,
    setPinModalOpen,
    syncConfig,
    isOnline,
    pendingOutboxCount,
  } = useAppContext();

  const stations = useLiveQuery(() => db.stations.orderBy('stationNumber').toArray(), []) ?? [];
  const apparatus = useLiveQuery(() => db.apparatus.toArray(), []) ?? [];
  const members = useLiveQuery(() => db.members.toArray(), []) ?? [];
  const checks = useLiveQuery(() => db.truckCheckSubmissions.toArray(), []) ?? [];
  const workOrders = useLiveQuery(() => db.workOrders.toArray(), []) ?? [];
  const shifts = useLiveQuery(() => db.shiftAssignments.toArray(), []) ?? [];
  const incidents = useLiveQuery(() => db.incidents.toArray(), []) ?? [];
  const preplans = useLiveQuery(() => db.preplans.toArray(), []) ?? [];
  const activeDispatches = useLiveQuery(() => db.activeDispatches.toArray(), []) ?? [];
  const trainingAssignments = useLiveQuery(() => db.trainingAssignments.toArray(), []) ?? [];
  const shiftLogs = useLiveQuery(() => db.shiftLogs.toArray(), []) ?? [];

  const liveCadAlert = activeDispatches.find(
    (d) =>
      d.status !== 'CLEARED' &&
      (activeStationId === 'ALL' || d.stationId === activeStationId)
  );

  const filteredStations =
    activeStationId === 'ALL'
      ? stations.filter((s) => s.isActive)
      : stations.filter((s) => s.id === activeStationId);

  const visibleStationIds = new Set(filteredStations.map((s) => s.id));
  const filteredApparatus = apparatus.filter((a) => visibleStationIds.has(a.stationId));
  const filteredMembers = members.filter(
    (m) => m.isActive && (activeStationId === 'ALL' || m.stationId === activeStationId)
  );

  // KPI 1: Front-Line Apparatus In Service
  const frontLineRigs = filteredApparatus.filter((a) => a.isFrontLine);
  const frontLineInService = frontLineRigs.filter((a) => a.status === 'IN_SERVICE').length;
  const frontLineLimited = frontLineRigs.filter((a) => a.status === 'LIMITED_SERVICE').length;
  const frontLineOos = frontLineRigs.filter((a) => a.status === 'OUT_OF_SERVICE').length;

  // KPI 2: Active Station Staffing Status
  const minStaffingTotal = filteredStations.reduce((sum, s) => sum + s.minStaffing, 0);
  const onDutyCount = filteredMembers.filter((m) => m.onDuty).length;
  const staffingMet = onDutyCount >= minStaffingTotal;

  // KPI 3: Open Deficiencies / Work Orders
  const totalDeficiencies = filteredApparatus.reduce((sum, a) => sum + a.openDeficiencies, 0);
  const rigsWithDeficiencies = filteredApparatus.filter((a) => a.openDeficiencies > 0).length;

  // Quick status toggle handler
  const handleStatusChange = async (rig: Apparatus, nextStatus: ApparatusStatus) => {
    if (!canManageFleet || rig.status === nextStatus) return;
    await saveApparatus({
      ...rig,
      status: nextStatus,
      statusNote:
        nextStatus === 'IN_SERVICE'
          ? `Marked In Service by ${activeMember?.rank ?? 'Officer'} ${activeMember?.lastName ?? ''}`
          : nextStatus === 'LIMITED_SERVICE'
          ? `Limited Service set by ${activeMember?.rank ?? 'Officer'} ${activeMember?.lastName ?? ''}`
          : `Placed Out of Service by ${activeMember?.rank ?? 'Officer'} ${activeMember?.lastName ?? ''}`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Live CAD Dispatch Alert Banner */}
      {liveCadAlert && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border-2 border-[#C81E1E] bg-[#FEF2F2] px-4 py-3 shadow-sm sm:flex-row sm:items-center dark:border-[#DC2626] dark:bg-[#2A1418]">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#C81E1E] text-white">
              <Siren className="h-5 w-5 animate-pulse" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-tabular rounded bg-[#C81E1E] px-1.5 py-0.5 text-[10px] font-black uppercase text-white">
                  ACTIVE CAD • #{liveCadAlert.incidentNumber}
                </span>
                <span className="text-xs font-bold text-[#991B1B] dark:text-amber-300">
                  {liveCadAlert.districtZone}
                </span>
              </div>
              <div className="mt-0.5 text-sm font-black text-[#0F172A] dark:text-white">
                {liveCadAlert.callType} — {liveCadAlert.address}
              </div>
            </div>
          </div>
          <Link
            to="/modules/active-response"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[4px] bg-[#C81E1E] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#B91C1C]"
          >
            Open Tactical Map &amp; Preplan →
          </Link>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#C81E1E] dark:text-amber-400">
            <Gauge className="h-4 w-4" />
            <span>Station Readiness Overview</span>
          </div>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-[#0F172A] dark:text-white">
            Command Dashboard
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!canManageFleet && (
            <button
              type="button"
              onClick={() => setPinModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-500/20 dark:text-amber-300"
            >
              <Lock className="h-3.5 w-3.5" />
              Switch to Officer/Admin PIN to toggle rig status
            </button>
          )}
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Settings className="h-3.5 w-3.5" />
            Manage Fleet &amp; Roster
          </Link>
        </div>
      </div>

      {/* 4 Summary KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Front-Line Apparatus */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Front-Line Apparatus
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Truck className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono-tabular text-3xl font-black text-slate-900 dark:text-white">
              {frontLineInService}/{frontLineRigs.length}
            </span>
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              In Service
            </span>
          </div>
          <div className="mt-2 flex items-center gap-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span className="text-amber-600 dark:text-amber-400">{frontLineLimited} Limited</span>
            <span>•</span>
            <span className={frontLineOos > 0 ? 'text-rose-600 dark:text-rose-400 font-bold' : ''}>
              {frontLineOos} Out of Service
            </span>
          </div>
        </div>

        {/* KPI 2: Active Station Staffing */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Active Staffing
            </span>
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                staffingMet
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              }`}
            >
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono-tabular text-3xl font-black text-slate-900 dark:text-white">
              {onDutyCount}/{minStaffingTotal}
            </span>
            <span
              className={`text-xs font-semibold ${
                staffingMet
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {staffingMet ? 'Minimum Met' : 'Below Min'}
            </span>
          </div>
          <div className="mt-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {filteredMembers.length} active roster members across {filteredStations.length}{' '}
            {filteredStations.length === 1 ? 'station' : 'stations'}
          </div>
        </div>

        {/* KPI 3: Open Deficiencies / Work Orders */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Open Deficiencies
            </span>
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                totalDeficiencies > 0
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
              }`}
            >
              <Wrench className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono-tabular text-3xl font-black text-slate-900 dark:text-white">
              {totalDeficiencies}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Work Orders
            </span>
          </div>
          <div className="mt-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {rigsWithDeficiencies === 0
              ? 'Zero fleet discrepancies logged'
              : `Logged across ${rigsWithDeficiencies} ${rigsWithDeficiencies === 1 ? 'unit' : 'units'}`}
          </div>
        </div>

        {/* KPI 4: Sync / Backup Health */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Sync &amp; Storage Health
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
              {syncConfig.enabled ? <Cloud className="h-4 w-4" /> : <Database className="h-4 w-4" />}
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-lg font-black text-slate-900 dark:text-white">
              {!isOnline
                ? 'Offline Safe'
                : syncConfig.enabled
                ? 'Supabase Sync'
                : 'Local-Only DB'}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span className="font-mono-tabular">{pendingOutboxCount} queued</span>
            <Link
              to="/admin?tab=sync"
              className="font-semibold text-amber-600 hover:underline dark:text-amber-400"
            >
              Backup / Sync →
            </Link>
          </div>
        </div>
      </section>

      {/* Live Apparatus Readiness Grid Grouped by Station */}
      <section className="space-y-6">
        {filteredStations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900/50">
            <ShieldAlert className="mx-auto h-10 w-10 text-slate-400" />
            <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
              No Stations Configured
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Add a station and apparatus in Admin &amp; Fleet Setup to begin tracking readiness.
            </p>
          </div>
        ) : (
          filteredStations.map((station) => {
            const stationRigs = filteredApparatus
              .filter((a) => a.stationId === station.id)
              .sort((a, b) => a.unitDesignator.localeCompare(b.unitDesignator));
            const stationOnDuty = members.filter(
              (m) => m.isActive && m.onDuty && m.stationId === station.id
            );

            return (
              <div
                key={station.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/70"
              >
                {/* Station Group Header */}
                <div className="flex flex-col gap-2 border-b border-[#C6D4DE] bg-[#E7EFF4]/85 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#263B4D] dark:bg-[#16232F]/90">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#C81E1E]/35 bg-[#C81E1E]/10 font-mono-tabular text-sm font-black text-[#C81E1E] dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-400">
                      S{station.stationNumber}
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                        {station.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {station.address || 'No street address set'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-semibold ${
                        stationOnDuty.length >= station.minStaffing
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      <HardHat className="h-3.5 w-3.5" />
                      Crew On Duty: <strong className="font-mono-tabular">{stationOnDuty.length}/{station.minStaffing}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                      <Building2 className="h-3.5 w-3.5 text-slate-400" />
                      {stationRigs.length} {stationRigs.length === 1 ? 'Unit' : 'Units'}
                    </span>
                  </div>
                </div>

                {/* Apparatus Cards Grid */}
                {stationRigs.length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                    No apparatus assigned to {station.name}.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-2">
                    {stationRigs.map((rig) => (
                      <div
                        key={rig.id}
                        className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                          rig.status === 'OUT_OF_SERVICE'
                            ? 'border-rose-500/50 bg-rose-500/5 dark:border-rose-500/40 dark:bg-rose-950/20'
                            : rig.status === 'LIMITED_SERVICE'
                            ? 'border-amber-500/50 bg-amber-500/5 dark:border-amber-500/40 dark:bg-amber-950/15'
                            : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60'
                        }`}
                      >
                        <div>
                          {/* Top Row: Designator + Status Badge */}
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-lg font-black tracking-tight text-slate-900 dark:text-white">
                                  {rig.unitDesignator}
                                </h4>
                                <span className="font-mono-tabular rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  {rig.radioId || rig.type}
                                </span>
                                <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800/80 dark:text-slate-400">
                                  {rig.type}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                {rig.year} {rig.makeModel}
                              </p>
                            </div>
                            <StatusBadge status={rig.status} />
                          </div>

                          {/* Status Note & Deficiency Alert */}
                          {rig.statusNote && (
                            <p className="mt-3 rounded-lg bg-white/80 px-3 py-2 text-xs text-slate-700 ring-1 ring-slate-200/80 dark:bg-slate-900/80 dark:text-slate-300 dark:ring-slate-800">
                              {rig.statusNote}
                            </p>
                          )}

                          {/* Telemetry Metrics */}
                          <div className="mt-3.5 grid grid-cols-3 gap-2">
                            <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 dark:border-slate-800 dark:bg-slate-900">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Mileage
                              </div>
                              <div className="font-mono-tabular mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                                {rig.mileage.toLocaleString()}
                              </div>
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 dark:border-slate-800 dark:bg-slate-900">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Engine Hrs
                              </div>
                              <div className="font-mono-tabular mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                                {rig.engineHours.toFixed(1)}
                              </div>
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 dark:border-slate-800 dark:bg-slate-900">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Pump Hrs
                              </div>
                              <div className="font-mono-tabular mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                                {rig.pumpHours.toFixed(1)}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Footer: Open Deficiencies + Officer Quick Status Toggle */}
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-800">
                          <div className="flex items-center gap-1.5 text-xs font-semibold">
                            {rig.openDeficiencies > 0 ? (
                              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                {rig.openDeficiencies} open{' '}
                                {rig.openDeficiencies === 1 ? 'deficiency' : 'deficiencies'}
                              </span>
                            ) : (
                              <span className="text-slate-500 dark:text-slate-400">
                                No open deficiencies
                              </span>
                            )}
                          </div>

                          {/* Quick Status Toggle for Officers / Admins */}
                          <div
                            className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900"
                            title={
                              canManageFleet
                                ? 'Quick Readiness Status Toggle'
                                : 'Officer or Admin PIN required to change status'
                            }
                          >
                            {STATUS_OPTIONS.map((opt) => {
                              const selected = rig.status === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  disabled={!canManageFleet}
                                  onClick={() => void handleStatusChange(rig, opt.value)}
                                  className={`rounded-md px-2 py-1 text-[11px] font-bold transition ${
                                    selected
                                      ? opt.activeClass
                                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                                  } ${!canManageFleet ? 'cursor-not-allowed opacity-50' : ''}`}
                                >
                                  {opt.short}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* Operational Modules Quick-Launch Strip */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/70">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Operations Suite Modules
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All 5 modules share live IndexedDB storage, Active Station filtering, and offline sync.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {PLUGIN_MODULE_SLOTS.map((mod) => {
            const Icon = mod.icon;
            const badgeText =
              mod.id === 'active-response'
                ? `${activeDispatches.filter((d) => d.status !== 'CLEARED' && (activeStationId === 'ALL' || d.stationId === activeStationId)).length} Active`
                : mod.id === 'apparatus-checks'
                ? `${checks.filter((c) => activeStationId === 'ALL' || c.stationId === activeStationId).length} Logs`
                : mod.id === 'maintenance'
                ? `${workOrders.filter((w) => w.status !== 'RESOLVED' && (activeStationId === 'ALL' || w.stationId === activeStationId)).length} Open`
                : mod.id === 'scheduling'
                ? `${shifts.filter((s) => (!s.memberId || s.status === 'OPEN_BID') && (activeStationId === 'ALL' || s.stationId === activeStationId)).length} Open Bids`
                : mod.id === 'neris-incidents'
                ? `${incidents.filter((i) => activeStationId === 'ALL' || i.stationId === activeStationId).length} Logged`
                : mod.id === 'tactical-preplans'
                ? `${preplans.filter((p) => activeStationId === 'ALL' || p.stationId === activeStationId).length} Hazards`
                : mod.id === 'training'
                ? `${trainingAssignments.filter((t) => t.status !== 'COMPLETED' && (activeStationId === 'ALL' || t.stationId === activeStationId)).length} Due`
                : mod.id === 'shift-log'
                ? `${shiftLogs.filter((l) => activeStationId === 'ALL' || l.stationId === activeStationId).length} Entries`
                : 'XLSX / PDF';

            return (
              <Link
                key={mod.id}
                to={mod.path}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:border-amber-500/50 hover:bg-amber-500/5 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-amber-500/50"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-4 w-4 text-slate-500 group-hover:text-amber-500 dark:text-slate-400" />
                  <span className="font-mono-tabular rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    {badgeText}
                  </span>
                </div>
                <div className="mt-2.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                  {mod.label}
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
