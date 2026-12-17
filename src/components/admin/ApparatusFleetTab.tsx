import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { LayoutGrid, Pencil, Plus, Trash2, Truck } from 'lucide-react';
import { db, deleteApparatus, generateId, saveApparatus } from '../../db/database';
import { StatusBadge } from '../ui/StatusBadge';
import { ApparatusLayoutBuilderModal } from './ApparatusLayoutBuilderModal';
import { APPARATUS_TYPES, type Apparatus, type ApparatusStatus } from '../../types/models';

export function ApparatusFleetTab() {
  const stations = useLiveQuery(() => db.stations.orderBy('stationNumber').toArray(), []) ?? [];
  const apparatus = useLiveQuery(() => db.apparatus.toArray(), []) ?? [];

  const [editingRig, setEditingRig] = useState<Apparatus | null>(null);
  const [layoutRig, setLayoutRig] = useState<Apparatus | null>(null);
  const [showForm, setShowForm] = useState(false);

  const stationMap = new Map(stations.map((s) => [s.id, s]));

  const openNewRig = () => {
    setEditingRig({
      id: generateId('app'),
      stationId: stations[0]?.id ?? 'stn-1',
      unitDesignator: '',
      radioId: '',
      type: 'ENGINE',
      makeModel: '',
      year: new Date().getFullYear(),
      status: 'IN_SERVICE',
      statusNote: '',
      mileage: 0,
      engineHours: 0,
      pumpHours: 0,
      openDeficiencies: 0,
      isFrontLine: true,
      updatedAt: new Date().toISOString(),
    });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRig) return;
    await saveApparatus(editingRig);
    setShowForm(false);
    setEditingRig(null);
  };

  const handleDelete = async (rig: Apparatus) => {
    if (!window.confirm(`Remove ${rig.unitDesignator} from fleet registry?`)) return;
    await deleteApparatus(rig.id);
  };

  const sortedApparatus = [...apparatus].sort((a, b) =>
    a.unitDesignator.localeCompare(b.unitDesignator)
  );

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-amber-500" />
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Apparatus Fleet Registry ({apparatus.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage apparatus assignments, odometer/hour meters, and readiness status.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openNewRig}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            <Plus className="h-4 w-4" />
            Add Apparatus
          </button>
        </div>

        {showForm && editingRig && (
          <form
            onSubmit={handleSave}
            className="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 dark:bg-slate-950/80"
          >
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              {apparatus.some((a) => a.id === editingRig.id) ? 'Edit Apparatus' : 'New Apparatus'}
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Unit Designator
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Engine 1"
                  value={editingRig.unitDesignator}
                  onChange={(e) => setEditingRig({ ...editingRig, unitDesignator: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Radio ID
                </label>
                <input
                  type="text"
                  placeholder="e.g., E-1"
                  value={editingRig.radioId}
                  onChange={(e) => setEditingRig({ ...editingRig, radioId: e.target.value })}
                  className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Apparatus Type
                </label>
                <select
                  value={editingRig.type}
                  onChange={(e) =>
                    setEditingRig({ ...editingRig, type: e.target.value as Apparatus['type'] })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  {APPARATUS_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Assigned Station
                </label>
                <select
                  value={editingRig.stationId}
                  onChange={(e) => setEditingRig({ ...editingRig, stationId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  {stations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Make / Model / Spec
                </label>
                <input
                  type="text"
                  placeholder="e.g., Pierce Enforcer 1500 GPM"
                  value={editingRig.makeModel}
                  onChange={(e) => setEditingRig({ ...editingRig, makeModel: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Model Year
                </label>
                <input
                  type="number"
                  min={1970}
                  max={2035}
                  value={editingRig.year}
                  onChange={(e) => setEditingRig({ ...editingRig, year: Number(e.target.value) })}
                  className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Readiness Status
                </label>
                <select
                  value={editingRig.status}
                  onChange={(e) =>
                    setEditingRig({ ...editingRig, status: e.target.value as ApparatusStatus })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="IN_SERVICE">In Service</option>
                  <option value="LIMITED_SERVICE">Limited Service</option>
                  <option value="OUT_OF_SERVICE">Out of Service</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Mileage
                </label>
                <input
                  type="number"
                  min={0}
                  value={editingRig.mileage}
                  onChange={(e) =>
                    setEditingRig({ ...editingRig, mileage: Math.max(0, Number(e.target.value)) })
                  }
                  className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Engine Hours
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={editingRig.engineHours}
                  onChange={(e) =>
                    setEditingRig({
                      ...editingRig,
                      engineHours: Math.max(0, Number(e.target.value)),
                    })
                  }
                  className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Pump Hours
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={editingRig.pumpHours}
                  onChange={(e) =>
                    setEditingRig({
                      ...editingRig,
                      pumpHours: Math.max(0, Number(e.target.value)),
                    })
                  }
                  className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Open Deficiencies
                </label>
                <input
                  type="number"
                  min={0}
                  value={editingRig.openDeficiencies}
                  onChange={(e) =>
                    setEditingRig({
                      ...editingRig,
                      openDeficiencies: Math.max(0, Number(e.target.value)),
                    })
                  }
                  className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Status Note
                </label>
                <input
                  type="text"
                  placeholder="Operational note or limitation details"
                  value={editingRig.statusNote}
                  onChange={(e) => setEditingRig({ ...editingRig, statusNote: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div className="flex items-end justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={editingRig.isFrontLine}
                    onChange={(e) => setEditingRig({ ...editingRig, isFrontLine: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 accent-amber-500"
                  />
                  Front-Line
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(false);
                      setEditingRig(null);
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        {/* Fleet Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-3">Unit</th>
                <th className="px-3 py-2.5">Station</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Mileage</th>
                <th className="px-3 py-2.5 text-right">Engine Hrs</th>
                <th className="px-3 py-2.5 text-right">Pump Hrs</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {sortedApparatus.map((rig) => (
                <tr key={rig.id} className="hover:bg-slate-50 dark:hover:bg-slate-950/50">
                  <td className="py-3 pr-3">
                    <div className="font-bold text-slate-900 dark:text-white">
                      {rig.unitDesignator}{' '}
                      <span className="font-mono-tabular text-xs font-normal text-slate-500">
                        ({rig.type})
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {rig.year} {rig.makeModel}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {stationMap.get(rig.stationId)?.name ?? 'Unassigned'}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={rig.status} size="sm" />
                  </td>
                  <td className="font-mono-tabular px-3 py-3 text-right font-semibold text-slate-800 dark:text-slate-200">
                    {rig.mileage.toLocaleString()}
                  </td>
                  <td className="font-mono-tabular px-3 py-3 text-right font-semibold text-slate-800 dark:text-slate-200">
                    {rig.engineHours.toFixed(1)}
                  </td>
                  <td className="font-mono-tabular px-3 py-3 text-right font-semibold text-slate-800 dark:text-slate-200">
                    {rig.pumpHours.toFixed(1)}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setLayoutRig(rig)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#334E61] bg-[#182633] px-2 py-1 text-[11px] font-bold text-white hover:bg-[#334E61] dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                        title="Customize Apparatus SVG Layout & Assigned SCBA PAK #s"
                      >
                        <LayoutGrid className="h-3.5 w-3.5" />
                        Layout &amp; PAKs
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRig(rig);
                          setShowForm(true);
                        }}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                        title="Edit Apparatus"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(rig)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
                        title="Delete Apparatus"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {layoutRig && (
        <ApparatusLayoutBuilderModal rig={layoutRig} onClose={() => setLayoutRig(null)} />
      )}
    </div>
  );
}
