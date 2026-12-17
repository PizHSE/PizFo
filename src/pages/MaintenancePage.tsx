import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertOctagon,
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  Wrench,
} from 'lucide-react';
import { db, deleteWorkOrder, generateId, saveApparatus, saveWorkOrder } from '../db/database';
import { useAppContext } from '../context/AppContext';
import type {
  WorkOrder,
  WorkOrderCategory,
  WorkOrderPriority,
  WorkOrderStatus,
} from '../types/models';

const CATEGORY_OPTIONS: { value: WorkOrderCategory; label: string }[] = [
  { value: 'ENGINE_DRIVETRAIN', label: 'Engine & Drivetrain' },
  { value: 'PUMP_AERIAL', label: 'Pump & Aerial' },
  { value: 'ELECTRICAL_LIGHTS', label: 'Electrical & Lights' },
  { value: 'SCBA_EQUIPMENT', label: 'SCBA & Equipment' },
  { value: 'BODY_COMPARTMENT', label: 'Body & Compartments' },
  { value: 'PM_SERVICE', label: 'Preventive Maintenance' },
];

const STATUS_BADGES: Record<WorkOrderStatus, string> = {
  OPEN: 'bg-rose-500/15 text-rose-700 border-rose-500/40 dark:text-rose-300',
  IN_PROGRESS: 'bg-sky-500/15 text-sky-700 border-sky-500/40 dark:text-sky-300',
  AWAITING_PARTS: 'bg-amber-500/15 text-amber-800 border-amber-500/40 dark:text-amber-300',
  RESOLVED: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/40 dark:text-emerald-300',
};

export function MaintenancePage() {
  const { activeStationId, activeMember, canManageFleet } = useAppContext();

  const apparatus = useLiveQuery(() => db.apparatus.toArray(), []) ?? [];
  const allWorkOrders =
    useLiveQuery(() => db.workOrders.orderBy('createdAt').reverse().toArray(), []) ?? [];

  const [statusFilter, setStatusFilter] = useState<'ALL' | WorkOrderStatus>('ALL');
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState<WorkOrder | null>(null);

  const rigMap = new Map(apparatus.map((a) => [a.id, a]));
  const visibleRigs = apparatus.filter(
    (a) => activeStationId === 'ALL' || a.stationId === activeStationId
  );

  const stationWorkOrders = allWorkOrders.filter(
    (wo) => activeStationId === 'ALL' || wo.stationId === activeStationId
  );
  const filteredWorkOrders =
    statusFilter === 'ALL'
      ? stationWorkOrders
      : stationWorkOrders.filter((wo) => wo.status === statusFilter);

  const openCount = stationWorkOrders.filter((w) => w.status !== 'RESOLVED').length;
  const criticalCount = stationWorkOrders.filter(
    (w) => w.status !== 'RESOLVED' && w.priority === 'CRITICAL_OOS'
  ).length;
  const partsCount = stationWorkOrders.filter((w) => w.status === 'AWAITING_PARTS').length;
  const resolvedCount = stationWorkOrders.filter((w) => w.status === 'RESOLVED').length;

  const openNewTicket = () => {
    const firstRig = visibleRigs[0] ?? apparatus[0];
    setDraft({
      id: generateId('wo'),
      apparatusId: firstRig?.id ?? '',
      stationId: firstRig?.stationId ?? 'stn-1',
      title: '',
      description: '',
      category: 'PM_SERVICE',
      priority: 'ROUTINE',
      status: 'OPEN',
      reportedBy: activeMember
        ? `${activeMember.rank} ${activeMember.firstName} ${activeMember.lastName}`
        : 'Station Crew',
      assignedVendor: 'Station Fleet Shop',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const rig = rigMap.get(draft.apparatusId);
    await saveWorkOrder({
      ...draft,
      stationId: rig?.stationId ?? draft.stationId,
    });
    if (draft.priority === 'CRITICAL_OOS' && rig && canManageFleet) {
      await saveApparatus({
        ...rig,
        status: 'OUT_OF_SERVICE',
        statusNote: `OOS Work Order: ${draft.title}`,
      });
    }
    setShowForm(false);
    setDraft(null);
  };

  const handleStatusUpdate = async (wo: WorkOrder, nextStatus: WorkOrderStatus) => {
    await saveWorkOrder({ ...wo, status: nextStatus });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
            <Wrench className="h-4 w-4" />
            <span>Fleet Deficiencies &amp; EVT Shop Tracking</span>
          </div>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Maintenance &amp; Work Orders
          </h2>
        </div>

        <button
          type="button"
          onClick={openNewTicket}
          className="inline-flex items-center gap-1.5 self-start rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
        >
          <Plus className="h-4 w-4" />
          New Work Order
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="text-[11px] font-bold uppercase text-slate-500">Active Tickets</div>
          <div className="font-mono-tabular mt-1 text-2xl font-black text-slate-900 dark:text-white">
            {openCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="text-[11px] font-bold uppercase text-rose-500">Critical / OOS</div>
          <div className="font-mono-tabular mt-1 text-2xl font-black text-rose-600 dark:text-rose-400">
            {criticalCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="text-[11px] font-bold uppercase text-amber-500">Awaiting Parts</div>
          <div className="font-mono-tabular mt-1 text-2xl font-black text-amber-600 dark:text-amber-400">
            {partsCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="text-[11px] font-bold uppercase text-emerald-500">Resolved</div>
          <div className="font-mono-tabular mt-1 text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {resolvedCount}
          </div>
        </div>
      </div>

      {/* New Work Order Form */}
      {showForm && draft && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-amber-500/40 bg-white p-5 shadow-sm dark:bg-slate-900"
        >
          <h3 className="mb-3 text-sm font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            Log Fleet Deficiency / Work Order
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                Issue Title
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Tank-to-pump valve actuator sticking"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                Apparatus
              </label>
              <select
                value={draft.apparatusId}
                onChange={(e) => setDraft({ ...draft, apparatusId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {visibleRigs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.unitDesignator} ({r.radioId})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                Priority
              </label>
              <select
                value={draft.priority}
                onChange={(e) =>
                  setDraft({ ...draft, priority: e.target.value as WorkOrderPriority })
                }
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="ROUTINE">Routine</option>
                <option value="HIGH">High Priority</option>
                <option value="CRITICAL_OOS">Critical (Places Rig OOS)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                Category
              </label>
              <select
                value={draft.category}
                onChange={(e) =>
                  setDraft({ ...draft, category: e.target.value as WorkOrderCategory })
                }
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                Assigned Shop / EVT Vendor
              </label>
              <input
                type="text"
                value={draft.assignedVendor}
                onChange={(e) => setDraft({ ...draft, assignedVendor: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                Description &amp; Notes
              </label>
              <input
                type="text"
                placeholder="Parts needed, symptoms, safety impact..."
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setDraft(null);
              }}
              className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              Create Work Order
            </button>
          </div>
        </form>
      )}

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {(['ALL', 'OPEN', 'IN_PROGRESS', 'AWAITING_PARTS', 'RESOLVED'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              statusFilter === st
                ? 'bg-amber-500 text-slate-950'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {st.replace('_', ' ')}
          </button>
        ))}
      </div>

      {/* Work Orders List */}
      <div className="space-y-3">
        {filteredWorkOrders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/60">
            No work orders matching this filter.
          </div>
        ) : (
          filteredWorkOrders.map((wo) => {
            const rig = rigMap.get(wo.apparatusId);
            return (
              <div
                key={wo.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center dark:border-slate-800 dark:bg-slate-900/90"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-black text-amber-700 dark:text-amber-400">
                      {rig?.unitDesignator ?? wo.apparatusId}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_BADGES[wo.status]}`}
                    >
                      {wo.status.replace('_', ' ')}
                    </span>
                    {wo.priority === 'CRITICAL_OOS' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        <AlertOctagon className="h-3 w-3" />
                        Critical OOS
                      </span>
                    )}
                    <span className="text-[11px] font-semibold text-slate-500">
                      {wo.category.replace('_', ' ')}
                    </span>
                  </div>

                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {wo.title}
                  </h4>
                  {wo.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">{wo.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Vendor: <strong>{wo.assignedVendor}</strong></span>
                    <span>•</span>
                    <span>Reported by {wo.reportedBy}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(wo.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {/* Status Action Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Update work order status"
                    value={wo.status}
                    onChange={(e) =>
                      void handleStatusUpdate(wo, e.target.value as WorkOrderStatus)
                    }
                    className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="OPEN">Open</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="AWAITING_PARTS">Awaiting Parts</option>
                    <option value="RESOLVED">Resolved</option>
                  </select>

                  {wo.status !== 'RESOLVED' && (
                    <button
                      type="button"
                      onClick={() => void handleStatusUpdate(wo, 'RESOLVED')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Resolve
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Delete this work order?')) {
                        void deleteWorkOrder(wo.id, wo.apparatusId);
                      }
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                    title="Delete Work Order"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
