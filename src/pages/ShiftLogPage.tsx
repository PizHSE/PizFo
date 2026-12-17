import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckSquare,
  ClipboardEdit,
  Flame,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { db, deleteShiftLog, generateId, saveShiftLog } from '../db/database';
import { useAppContext } from '../context/AppContext';
import { NERIS_INCIDENT_TYPES } from '../types/models';

const STANDARD_STATION_DUTIES = [
  'Apparatus Bay Washed & Swept',
  'Vehicles Washed & Wiped Down',
  'Fuel, DEF & Water Tanks Verified',
  'Living Quarters & Kitchen Cleaned',
  'Hose Tower / Gear Extractor Checked',
  'Station Compressor / Cascade Checked',
  'Hydrant & Road Closure Notices Reviewed',
  'Minor Station Maintenance Completed',
];

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function ShiftLogPage() {
  const { activeStationId, activeMember } = useAppContext();

  const stations = useLiveQuery(() => db.stations.orderBy('stationNumber').toArray(), []) ?? [];
  const incidents = useLiveQuery(() => db.incidents.toArray(), []) ?? [];
  const allLogs =
    useLiveQuery(
      () =>
        db.shiftLogs
          .toArray()
          .then((rows) => rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
      []
    ) ?? [];

  const [date, setDate] = useState(todayIso());
  const [shiftLabel, setShiftLabel] = useState('Day Shift (0700–1900)');
  const [stationId, setStationId] = useState(
    activeStationId === 'ALL' ? 'stn-1' : activeStationId
  );
  const [duties, setDuties] = useState<string[]>([
    'Apparatus Bay Washed & Swept',
    'Vehicles Washed & Wiped Down',
  ]);
  const [generalNotes, setGeneralNotes] = useState('');
  const [callsSummary, setCallsSummary] = useState('');
  const [linkedIncidentIds, setLinkedIncidentIds] = useState<string[]>([]);

  const stationMap = new Map(stations.map((s) => [s.id, s]));
  const typeMap = new Map(NERIS_INCIDENT_TYPES.map((t) => [t.code, t.label]));

  const visibleLogs = allLogs.filter(
    (l) => activeStationId === 'ALL' || l.stationId === activeStationId
  );

  const toggleDuty = (duty: string) => {
    setDuties((prev) =>
      prev.includes(duty) ? prev.filter((d) => d !== duty) : [...prev, duty]
    );
  };

  const handlePullCallsForShift = () => {
    const matching = incidents.filter(
      (inc) =>
        (stationId === 'ALL' || inc.stationId === stationId) &&
        inc.alarmAt.startsWith(date)
    );
    const list = matching.length > 0 ? matching : incidents.slice(0, 3);
    setLinkedIncidentIds(list.map((i) => i.id));
    if (list.length === 0) {
      setCallsSummary('No calls logged for this shift.');
      return;
    }
    const summaryLines = list.map(
      (i) => `#${i.incidentNumber} (${typeMap.get(i.nerisTypeCode) ?? i.nerisTypeCode} — ${i.locationAddress})`
    );
    setCallsSummary(`${list.length} call(s): ${summaryLines.join('; ')}.`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    await saveShiftLog({
      id: generateId('slog'),
      stationId: stationId === 'ALL' ? stations[0]?.id ?? 'stn-1' : stationId,
      date,
      shiftLabel,
      loggedBy: activeMember
        ? `${activeMember.rank} ${activeMember.firstName} ${activeMember.lastName}`
        : 'Station Officer',
      dutiesCompleted: duties,
      generalNotes,
      callsSummary,
      incidentIds: linkedIncidentIds,
      createdAt: now,
      updatedAt: now,
    });
    setGeneralNotes('');
    setCallsSummary('');
    setLinkedIncidentIds([]);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#C81E1E] dark:text-amber-400">
          <ClipboardEdit className="h-4 w-4" />
          <span>Station Duties, Apparatus Cleaning &amp; Shift Turnover Pass-On</span>
        </div>
        <h2 className="mt-1 text-2xl font-black tracking-tight text-[#0F172A] dark:text-white">
          Shift Pass-On &amp; Station Log
        </h2>
      </div>

      {/* New Shift Log Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-[#C6D4DE] bg-white p-5 shadow-sm dark:border-[#263B4D] dark:bg-[#182633]"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Shift</label>
            <select
              value={shiftLabel}
              onChange={(e) => setShiftLabel(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
            >
              <option value="Day Shift (0700–1900)">Day Shift (0700–1900)</option>
              <option value="Night Shift (1900–0700)">Night Shift (1900–0700)</option>
              <option value="A-Shift (24h)">A-Shift (24h)</option>
              <option value="B-Shift (24h)">B-Shift (24h)</option>
              <option value="C-Shift (24h)">C-Shift (24h)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Station</label>
            <select
              value={stationId}
              onChange={(e) => setStationId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
            >
              {stations.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Station Duty Checkboxes */}
        <div>
          <label className="mb-2 block text-[11px] font-bold uppercase text-slate-500">
            Completed Station Duties &amp; Vehicle Care
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {STANDARD_STATION_DUTIES.map((duty) => {
              const checked = duties.includes(duty);
              return (
                <label
                  key={duty}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    checked
                      ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                      : 'border-slate-200 bg-[#F4F6F8] text-slate-600 dark:border-[#263B4D] dark:bg-[#121D27] dark:text-slate-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleDuty(duty)}
                    className="h-4 w-4 rounded accent-emerald-600"
                  />
                  <span>{duty}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Shift Call Summary + Auto-Pull Button */}
        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="text-[11px] font-bold uppercase text-slate-500">
              Shift Summary of Calls Ran
            </label>
            <button
              type="button"
              onClick={handlePullCallsForShift}
              className="inline-flex items-center gap-1 rounded bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-700 hover:bg-sky-500/25 dark:text-sky-300"
            >
              <Sparkles className="h-3 w-3" /> Auto-Pull Calls from NERIS
            </button>
          </div>
          <input
            type="text"
            placeholder="Summary of incidents ran this shift..."
            value={callsSummary}
            onChange={(e) => setCallsSummary(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
          />
        </div>

        {/* General Pass-On Notes */}
        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
            General Pass-On Notes (Equipment, Road Closures, Oncoming Shift Handoff)
          </label>
          <textarea
            rows={3}
            required
            placeholder="Pass-on items for oncoming crew..."
            value={generalNotes}
            onChange={(e) => setGeneralNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#C81E1E] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#B91C1C]"
          >
            <Plus className="h-4 w-4" /> Log Shift Pass-On
          </button>
        </div>
      </form>

      {/* Recent Shift Logs */}
      <div className="space-y-4">
        {visibleLogs.map((log) => (
          <div
            key={log.id}
            className="rounded-2xl border border-[#C6D4DE] bg-white p-5 shadow-sm dark:border-[#263B4D] dark:bg-[#182633]"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular rounded bg-[#182633] px-2 py-0.5 text-xs font-black text-amber-400 dark:bg-[#121D27]">
                    {log.date}
                  </span>
                  <span className="text-xs font-bold text-[#C81E1E] dark:text-amber-300">
                    {log.shiftLabel}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {stationMap.get(log.stationId)?.name ?? log.stationId}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">Logged by {log.loggedBy}</p>
              </div>
              <button
                type="button"
                onClick={() => void deleteShiftLog(log.id)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            {log.dutiesCompleted.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {log.dutiesCompleted.map((d) => (
                  <span
                    key={d}
                    className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300"
                  >
                    <CheckSquare className="h-3 w-3" /> {d}
                  </span>
                ))}
              </div>
            )}

            {log.callsSummary && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-slate-800 dark:text-slate-200">
                <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C81E1E] dark:text-amber-400" />
                <span>
                  <strong>Calls Ran:</strong> {log.callsSummary}
                </span>
              </div>
            )}

            <p className="mt-3 whitespace-pre-line rounded-xl bg-[#F4F6F8] p-3 text-xs leading-relaxed text-slate-700 dark:bg-[#121D27] dark:text-slate-300">
              {log.generalNotes}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
