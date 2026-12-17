import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Building2, Check, Pencil, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import {
  db,
  deleteStation,
  generateId,
  saveDepartmentSettings,
  saveStation,
} from '../../db/database';
import { resetDemoData } from '../../db/seed';
import {
  DEFAULT_NERIS_REQUIRED_FIELDS,
  type DepartmentSettings,
  type Station,
} from '../../types/models';

const CONFIGURABLE_NERIS_FIELDS: { key: string; label: string }[] = [
  { key: 'incidentNumber', label: 'Incident #' },
  { key: 'locationAddress', label: 'Location Address' },
  { key: 'districtZone', label: 'District / Box Zone' },
  { key: 'alarmAt', label: 'Alarm Timestamp' },
  { key: 'enrouteAt', label: 'En Route Timestamp' },
  { key: 'onSceneAt', label: 'On Scene Timestamp' },
  { key: 'controlledAt', label: 'Under Control Timestamp' },
  { key: 'clearedAt', label: 'Available / Cleared' },
  { key: 'respondingUnitIds', label: 'Responding Units' },
  { key: 'commandOfficer', label: 'Command Officer' },
  { key: 'narrative', label: 'Operational Narrative' },
];

export function DepartmentStationsTab() {
  const settings = useLiveQuery(() => db.departmentSettings.get('default'), []);
  const stations = useLiveQuery(() => db.stations.orderBy('stationNumber').toArray(), []) ?? [];

  const [deptForm, setDeptForm] = useState<DepartmentSettings>({
    id: 'default',
    departmentName: '',
    fdid: '',
    city: '',
    state: '',
    timezone: 'America/Chicago',
    shiftPattern: '',
    updatedAt: '',
  });
  const [deptSaved, setDeptSaved] = useState(false);

  const [editingStation, setEditingStation] = useState<Station | null>(null);
  const [showStationForm, setShowStationForm] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  useEffect(() => {
    if (settings) {
      setDeptForm(settings);
    }
  }, [settings]);

  const handleSaveDept = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveDepartmentSettings(deptForm);
    setDeptSaved(true);
    window.setTimeout(() => setDeptSaved(false), 2500);
  };

  const openNewStation = () => {
    setEditingStation({
      id: generateId('stn'),
      stationNumber: String(stations.length + 1),
      name: `Station ${stations.length + 1}`,
      address: '',
      minStaffing: 2,
      activeStaffing: 0,
      isActive: true,
      updatedAt: new Date().toISOString(),
    });
    setShowStationForm(true);
  };

  const handleSaveStation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStation) return;
    await saveStation(editingStation);
    setShowStationForm(false);
    setEditingStation(null);
  };

  const handleDeleteStation = async (station: Station) => {
    if (!window.confirm(`Delete ${station.name}? Apparatus assigned to it should be reassigned.`)) {
      return;
    }
    await deleteStation(station.id);
  };

  const handleResetDemo = async () => {
    if (
      !window.confirm(
        'Reset all local data to the Pine Valley Fire District demo dataset? Current local edits will be replaced.'
      )
    ) {
      return;
    }
    await resetDemoData();
    setResetMessage('Demo data restored (Pine Valley Fire District: 2 stations, 4 rigs, 12 crew).');
    window.setTimeout(() => setResetMessage(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Department Profile Card */}
      <form
        onSubmit={handleSaveDept}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Department Identity &amp; Configuration
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Displayed in the Top Command Bar and stamped on exports &amp; future NERIS reports.
            </p>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
          >
            {deptSaved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            {deptSaved ? 'Saved' : 'Save Department'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Department Name
            </label>
            <input
              type="text"
              required
              value={deptForm.departmentName}
              onChange={(e) => setDeptForm({ ...deptForm, departmentName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              FDID (Fire Dept ID)
            </label>
            <input
              type="text"
              value={deptForm.fdid}
              onChange={(e) => setDeptForm({ ...deptForm, fdid: e.target.value })}
              placeholder="e.g., WI-54210"
              className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Shift Pattern
            </label>
            <input
              type="text"
              value={deptForm.shiftPattern}
              onChange={(e) => setDeptForm({ ...deptForm, shiftPattern: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              City / District
            </label>
            <input
              type="text"
              value={deptForm.city}
              onChange={(e) => setDeptForm({ ...deptForm, city: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              State
            </label>
            <input
              type="text"
              maxLength={4}
              value={deptForm.state}
              onChange={(e) => setDeptForm({ ...deptForm, state: e.target.value.toUpperCase() })}
              className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Timezone
            </label>
            <input
              type="text"
              value={deptForm.timezone}
              onChange={(e) => setDeptForm({ ...deptForm, timezone: e.target.value })}
              className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Operational Policies: Auto-Approve Routine Swaps & NERIS Required Field Rules */}
        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 lg:grid-cols-2 dark:border-slate-800">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Shift Swap Approval Policy
            </h4>
            <label className="mt-2.5 flex cursor-pointer items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={Boolean(deptForm.autoApproveRoutineSwaps)}
                onChange={(e) =>
                  setDeptForm({ ...deptForm, autoApproveRoutineSwaps: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded accent-amber-500"
              />
              <span>
                <strong>Auto-Approve Routine Lateral Swaps:</strong> Instantly approve peer-accepted
                swaps when qualification gates pass and weekly part-time hour caps are not exceeded
                (over-cap swaps still require Officer sign-off).
              </span>
            </label>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              NERIS Required Field Rules (Completion Lock)
            </h4>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Reports cannot be marked COMPLETED until all checked fields are populated.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {CONFIGURABLE_NERIS_FIELDS.map((field) => {
                const activeList = deptForm.nerisRequiredFields ?? DEFAULT_NERIS_REQUIRED_FIELDS;
                const locked = activeList.includes(field.key);
                return (
                  <button
                    key={field.key}
                    type="button"
                    onClick={() => {
                      const next = locked
                        ? activeList.filter((f) => f !== field.key)
                        : [...activeList, field.key];
                      setDeptForm({ ...deptForm, nerisRequiredFields: next });
                    }}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                      locked
                        ? 'border-amber-500 bg-amber-500/20 text-amber-800 dark:text-amber-300'
                        : 'border-slate-300 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {locked ? '✓ ' : ''}
                    {field.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </form>

      {/* Stations Registry */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-amber-500" />
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Fire Stations ({stations.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure station houses and minimum on-duty staffing thresholds.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openNewStation}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
          >
            <Plus className="h-4 w-4" />
            Add Station
          </button>
        </div>

        {showStationForm && editingStation && (
          <form
            onSubmit={handleSaveStation}
            className="mb-5 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 dark:bg-slate-950/80"
          >
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              {stations.some((s) => s.id === editingStation.id) ? 'Edit Station' : 'New Station'}
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Station #
                </label>
                <input
                  type="text"
                  required
                  value={editingStation.stationNumber}
                  onChange={(e) =>
                    setEditingStation({ ...editingStation, stationNumber: e.target.value })
                  }
                  className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Station Name
                </label>
                <input
                  type="text"
                  required
                  value={editingStation.name}
                  onChange={(e) => setEditingStation({ ...editingStation, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Min Staffing
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={editingStation.minStaffing}
                  onChange={(e) =>
                    setEditingStation({
                      ...editingStation,
                      minStaffing: Math.max(0, Number(e.target.value)),
                    })
                  }
                  className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Street Address
                </label>
                <input
                  type="text"
                  value={editingStation.address}
                  onChange={(e) => setEditingStation({ ...editingStation, address: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="flex items-end justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowStationForm(false);
                    setEditingStation(null);
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  Save Station
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {stations.map((stn) => (
            <div
              key={stn.id}
              className="flex items-start justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-black text-amber-700 dark:text-amber-400">
                    S{stn.stationNumber}
                  </span>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{stn.name}</h4>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {stn.address || 'No address'}
                </p>
                <p className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Minimum Staffing: <span className="font-mono-tabular">{stn.minStaffing}</span> personnel
                </p>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditingStation(stn);
                    setShowStationForm(true);
                  }}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                  title="Edit Station"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteStation(stn)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
                  title="Delete Station"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Demo Data Reset Utility */}
      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900/90">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Demo Environment Reset
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Restore Pine Valley Fire District (2 stations, 4 apparatus, 12 combination members).
          </p>
          {resetMessage && (
            <p className="mt-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {resetMessage}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void handleResetDemo()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
        >
          <RotateCcw className="h-4 w-4" />
          Reset Demo Data
        </button>
      </div>
    </div>
  );
}
