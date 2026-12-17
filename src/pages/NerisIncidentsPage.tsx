import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Flame,
  Keyboard,
  Plus,
  Radio,
  ShieldAlert,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { db, deleteIncident, generateId, saveIncident } from '../db/database';
import { useAppContext } from '../context/AppContext';
import { CadImportModal } from '../components/modals/CadImportModal';
import type { ParsedCadPayload } from '../services/cadParser';
import {
  DEFAULT_NERIS_REQUIRED_FIELDS,
  NERIS_INCIDENT_TYPES,
  type NerisIncident,
  type NerisIncidentType,
} from '../types/models';

const COMMON_ACTIONS = [
  '11 - Extinguishment',
  '22 - Extrication',
  '44 - HazMat Fluid Control',
  '51 - Ventilate',
  '71 - Assist EMS (Non-PHI)',
  '81 - Traffic Control',
  '86 - Investigate',
  '93 - Cancelled En Route',
];

const BREAD_AND_BUTTER_PRESETS: {
  id: string;
  label: string;
  nerisTypeCode: NerisIncidentType;
  dispositionCode: string;
  actionsTaken: string[];
  narrativeTemplate: string;
}[] = [
  {
    id: 'false-alarm',
    label: 'False Alarm / System Malfunction',
    nerisTypeCode: 'FALSE_ALARM_MALFUNCTION',
    dispositionCode: 'ALARM_RESET_NO_HAZARD',
    actionsTaken: ['86 - Investigate'],
    narrativeTemplate:
      'Responded for automatic fire alarm activation. Conducted exterior & interior 360 check with TIC; zero smoke or heat found. Panel indicated detector malfunction; system reset and turned over to occupant/keyholder.',
  },
  {
    id: 'mva-fluid',
    label: 'MVA Fluid Cleanup / Hazard Control',
    nerisTypeCode: 'RESCUE_MVC',
    dispositionCode: 'HAZARD_MITIGATED',
    actionsTaken: ['44 - HazMat Fluid Control', '81 - Traffic Control'],
    narrativeTemplate:
      'Responded for motor vehicle collision. Established scene traffic protection, checked vehicle stability/batteries, and applied absorbent to roadway fluid spill. Scene cleared and released to law enforcement. (Non-PHI operational record.)',
  },
  {
    id: 'lift-assist',
    label: 'Service Call / Lift Assist',
    nerisTypeCode: 'SERVICE_LIFT_ASSIST',
    dispositionCode: 'PUBLIC_ASSIST_COMPLETE',
    actionsTaken: ['71 - Assist EMS (Non-PHI)'],
    narrativeTemplate:
      'Responded for non-emergent public lift assist. Assisted occupant safely without injury or clinical intervention. Units returned to service. (Non-PHI operational record.)',
  },
  {
    id: 'cancelled-enroute',
    label: 'Good Intent / Cancelled En Route',
    nerisTypeCode: 'GOOD_INTENT_CANCELLED',
    dispositionCode: 'CANCELLED_PRIOR_TO_ARRIVAL',
    actionsTaken: ['93 - Cancelled En Route'],
    narrativeTemplate:
      'Units responded as dispatched and were cancelled en route by dispatch/command prior to arrival. Returned to station in service.',
  },
  {
    id: 'brush-rubbish',
    label: 'Brush / Rubbish Fire',
    nerisTypeCode: 'FIRE_RUBBISH',
    dispositionCode: 'EXTINGUISHED_OVERHAULED',
    actionsTaken: ['11 - Extinguishment', '86 - Investigate'],
    narrativeTemplate:
      'Responded for outside brush/rubbish fire. Stretched booster/trash line, extinguished active flame, thoroughly wetted perimeter, and confirmed zero hot spots with TIC.',
  },
];

function nowLocalInput(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function calcSecondsDiff(start: string, end: string): number | null {
  if (!start || !end) return null;
  const diffMs = new Date(end).getTime() - new Date(start).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return null;
  return Math.floor(diffMs / 1000);
}

function formatDuration(secs: number | null): string | null {
  if (secs === null) return null;
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function NerisIncidentsPage() {
  const { activeStationId, activeMember } = useAppContext();

  const settings = useLiveQuery(() => db.departmentSettings.get('default'), []);
  const stations = useLiveQuery(() => db.stations.orderBy('stationNumber').toArray(), []) ?? [];
  const apparatus = useLiveQuery(() => db.apparatus.toArray(), []) ?? [];
  const members = useLiveQuery(() => db.members.orderBy('seniorityRank').toArray(), []) ?? [];
  const allIncidents =
    useLiveQuery(() => db.incidents.orderBy('alarmAt').reverse().toArray(), []) ?? [];

  const [showForm, setShowForm] = useState(false);
  const [cadModalOpen, setCadModalOpen] = useState(false);
  const [draft, setDraft] = useState<NerisIncident | null>(null);
  const [codeQuery, setCodeQuery] = useState('');
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const rigMap = new Map(apparatus.map((a) => [a.id, a]));
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const typeMap = new Map(NERIS_INCIDENT_TYPES.map((t) => [t.code, t]));

  const visibleIncidents = allIncidents.filter(
    (inc) => activeStationId === 'ALL' || inc.stationId === activeStationId
  );

  const requiredFields = settings?.nerisRequiredFields ?? DEFAULT_NERIS_REQUIRED_FIELDS;

  const openNewIncident = () => {
    const year = new Date().getFullYear();
    const seq = String(allIncidents.length + 422).padStart(5, '0');
    setDraft({
      id: generateId('inc'),
      incidentNumber: `${year}-${seq}`,
      stationId: activeStationId === 'ALL' ? stations[0]?.id ?? 'stn-1' : activeStationId,
      nerisTypeCode: 'FIRE_STRUCTURE',
      dispositionCode: '',
      locationAddress: '',
      districtZone: '',
      alarmAt: nowLocalInput(),
      enrouteAt: '',
      onSceneAt: '',
      waterOnFireAt: '',
      controlledAt: '',
      clearedAt: '',
      respondingUnitIds: [],
      respondingMemberIds: activeMember ? [activeMember.id] : [],
      commandOfficer: activeMember
        ? `${activeMember.rank} ${activeMember.firstName} ${activeMember.lastName}`
        : '',
      actionsTaken: [],
      narrative: '',
      nfpaBenchmark: 'NFPA_1720',
      status: 'DRAFT',
      updatedAt: new Date().toISOString(),
    });
    setCodeQuery('');
    setValidationErrors([]);
    setShowForm(true);
  };

  const handleCadImport = (parsed: ParsedCadPayload) => {
    setDraft({
      id: generateId('inc'),
      incidentNumber: parsed.incidentNumber,
      stationId: activeStationId === 'ALL' ? stations[0]?.id ?? 'stn-1' : activeStationId,
      nerisTypeCode: parsed.nerisTypeCode,
      dispositionCode: '',
      locationAddress: parsed.locationAddress,
      districtZone: parsed.districtZone,
      alarmAt: parsed.alarmAt || nowLocalInput(),
      enrouteAt: parsed.enrouteAt,
      onSceneAt: parsed.onSceneAt,
      waterOnFireAt: '',
      controlledAt: '',
      clearedAt: '',
      respondingUnitIds: parsed.respondingUnitIds,
      respondingMemberIds: activeMember ? [activeMember.id] : [],
      commandOfficer: activeMember
        ? `${activeMember.rank} ${activeMember.firstName} ${activeMember.lastName}`
        : '',
      actionsTaken: [],
      narrative: parsed.narrativeSeed,
      nfpaBenchmark: 'NFPA_1720',
      status: 'DRAFT',
      updatedAt: new Date().toISOString(),
    });
    setCodeQuery('');
    setValidationErrors([]);
    setShowForm(true);
  };

  const applyPreset = (preset: (typeof BREAD_AND_BUTTER_PRESETS)[number]) => {
    if (!draft) return;
    setDraft({
      ...draft,
      nerisTypeCode: preset.nerisTypeCode,
      dispositionCode: preset.dispositionCode,
      actionsTaken: preset.actionsTaken,
      narrative: preset.narrativeTemplate,
    });
  };

  // Single-Entry Timestamp Propagation -> generates narrative header & unit timeline
  const buildNarrativeHeader = (d: NerisIncident): string => {
    const units = d.respondingUnitIds
      .map((id) => rigMap.get(id)?.radioId || rigMap.get(id)?.unitDesignator || id)
      .join(', ');
    const turnout = formatDuration(calcSecondsDiff(d.alarmAt, d.enrouteAt));
    const response = formatDuration(calcSecondsDiff(d.alarmAt, d.onSceneAt));
    const parts = [
      `[INC #${d.incidentNumber} | ${typeMap.get(d.nerisTypeCode)?.nerisGroup ?? d.nerisTypeCode}]`,
      `Units: ${units || 'TBD'}`,
      d.alarmAt ? `Alarm ${d.alarmAt.slice(11, 16)}` : '',
      d.enrouteAt ? `EnRoute ${d.enrouteAt.slice(11, 16)}` : '',
      d.onSceneAt ? `OnScene ${d.onSceneAt.slice(11, 16)}` : '',
      d.waterOnFireAt ? `WaterOnFire ${d.waterOnFireAt.slice(11, 16)}` : '',
      d.controlledAt ? `UnderControl ${d.controlledAt.slice(11, 16)}` : '',
      d.clearedAt ? `Available ${d.clearedAt.slice(11, 16)}` : '',
      turnout ? `Turnout ${turnout}` : '',
      response ? `Response ${response}` : '',
    ].filter(Boolean);
    return parts.join(' • ');
  };

  const propagateTimestampsToNarrative = () => {
    if (!draft) return;
    const header = buildNarrativeHeader(draft);
    const cleanedBody = draft.narrative.replace(/^\[INC #[^\n]+\n*/i, '');
    setDraft({
      ...draft,
      narrative: `${header}\n${cleanedBody}`.trim(),
    });
  };

  const handleKeyboardEnterAdvance = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
      const target = e.target as HTMLElement;
      if (target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON') return;
      e.preventDefault();
      const form = e.currentTarget;
      const focusables = Array.from(
        form.querySelectorAll<HTMLElement>(
          'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])'
        )
      );
      const idx = focusables.indexOf(target);
      if (idx !== -1 && idx + 1 < focusables.length) {
        focusables[idx + 1].focus();
      }
    }
  };

  const validateForCompletion = (d: NerisIncident): string[] => {
    const missing: string[] = [];
    for (const field of requiredFields) {
      if (field === 'respondingUnitIds') {
        if (d.respondingUnitIds.length === 0) missing.push('Responding Units');
      } else {
        const val = (d as unknown as Record<string, unknown>)[field];
        if (!val || String(val).trim() === '') {
          missing.push(field);
        }
      }
    }
    return missing;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;

    if (draft.status === 'COMPLETED' || draft.status === 'FINALIZED') {
      const missing = validateForCompletion(draft);
      if (missing.length > 0) {
        setValidationErrors(missing);
        return;
      }
    }

    setValidationErrors([]);
    await saveIncident(draft);
    setShowForm(false);
    setDraft(null);
  };

  const handleExportNerisJson = () => {
    const payload = {
      schema: 'USFA_NERIS_OPERATIONAL_V1',
      nonPhiCertified: true,
      exportedAt: new Date().toISOString(),
      incidentCount: visibleIncidents.length,
      incidents: visibleIncidents,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pizfo-neris-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const filteredCodeOptions = NERIS_INCIDENT_TYPES.filter((t) => {
    if (!codeQuery.trim()) return true;
    const q = codeQuery.toLowerCase();
    return (
      t.label.toLowerCase().includes(q) ||
      t.nerisGroup.toLowerCase().includes(q) ||
      t.code.toLowerCase().includes(q)
    );
  });

  // Live KPI benchmark calculation for active draft
  const draftTurnoutSecs = draft ? calcSecondsDiff(draft.alarmAt, draft.enrouteAt) : null;
  const draftResponseSecs = draft ? calcSecondsDiff(draft.alarmAt, draft.onSceneAt) : null;
  const turnoutMet1710 = draftTurnoutSecs !== null && draftTurnoutSecs <= 80;
  const responseMet1720 = draftResponseSecs !== null && draftResponseSecs <= 540; // 9 min suburban NFPA 1720

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
            <Flame className="h-4 w-4" />
            <span>Keyboard-First NERIS Reporting &amp; CAD Ingestion</span>
          </div>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            NERIS Incidents
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCadModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-bold text-sky-700 hover:bg-sky-500/25 dark:text-sky-300"
          >
            <Radio className="h-4 w-4" />
            Import from CAD / Dispatch
          </button>
          <button
            type="button"
            onClick={handleExportNerisJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Export NERIS JSON
          </button>
          <button
            type="button"
            onClick={openNewIncident}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
          >
            <Plus className="h-4 w-4" />
            New Report
          </button>
        </div>
      </div>

      {/* Non-PHI Guardrail */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
        <span className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          Operational Fire/Rescue Data Only — Do <strong>not</strong> enter patient names, DOBs, or
          HIPAA PHI.
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] opacity-85">
          <Keyboard className="h-3.5 w-3.5" />
          Tab / Enter to fast-advance fields
        </span>
      </div>

      {/* Incident Form */}
      {showForm && draft && (
        <form
          onSubmit={handleSave}
          onKeyDown={handleKeyboardEnterAdvance}
          className="space-y-5 rounded-2xl border border-amber-500/40 bg-white p-5 shadow-sm dark:bg-slate-900"
        >
          {/* 1-Tap Bread-and-Butter Presets */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/70">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              <Zap className="h-3.5 w-3.5" />
              1-Tap Bread-and-Butter Presets (Pre-fills NERIS Code, Disposition &amp; Narrative)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BREAD_AND_BUTTER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-amber-500 hover:bg-amber-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {validationErrors.length > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs font-bold text-rose-700 dark:text-rose-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                Cannot mark report COMPLETED — Admin Required Field Rules missing:{' '}
                <span className="font-mono-tabular">{validationErrors.join(', ')}</span>
              </div>
            </div>
          )}

          {/* Core Fields + Searchable Type-Ahead NERIS Code Selector */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                Incident # *
              </label>
              <input
                type="text"
                autoFocus
                required
                value={draft.incidentNumber}
                onChange={(e) => setDraft({ ...draft, incidentNumber: e.target.value })}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                Searchable NERIS Type Code (Type e.g. "111", "MVA", "Alarm")
              </label>
              <div className="space-y-1.5">
                <input
                  type="text"
                  placeholder="Type to filter NERIS codes..."
                  value={codeQuery}
                  onChange={(e) => {
                    setCodeQuery(e.target.value);
                    const match = NERIS_INCIDENT_TYPES.find(
                      (t) =>
                        t.label.toLowerCase().includes(e.target.value.toLowerCase()) ||
                        t.nerisGroup.toLowerCase().includes(e.target.value.toLowerCase())
                    );
                    if (match && e.target.value.trim().length > 0) {
                      setDraft({ ...draft, nerisTypeCode: match.code });
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <select
                  value={draft.nerisTypeCode}
                  onChange={(e) =>
                    setDraft({ ...draft, nerisTypeCode: e.target.value as NerisIncidentType })
                  }
                  className="w-full rounded-lg border border-amber-500/40 bg-white px-3 py-1.5 text-xs font-bold dark:bg-slate-950"
                >
                  {filteredCodeOptions.map((t) => (
                    <option key={t.code} value={t.code}>
                      {t.nerisGroup} — {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                Report Status
              </label>
              <select
                value={draft.status}
                onChange={(e) =>
                  setDraft({ ...draft, status: e.target.value as NerisIncident['status'] })
                }
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active Incident</option>
                <option value="COMPLETED">Completed (Enforces Required Rules)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                Location Address
              </label>
              <input
                type="text"
                placeholder="Street address or intersection"
                value={draft.locationAddress}
                onChange={(e) => setDraft({ ...draft, locationAddress: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                District / Box Zone
              </label>
              <input
                type="text"
                placeholder="Box 1-2"
                value={draft.districtZone}
                onChange={(e) => setDraft({ ...draft, districtZone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                Command Officer
              </label>
              <input
                type="text"
                value={draft.commandOfficer}
                onChange={(e) => setDraft({ ...draft, commandOfficer: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          {/* Single-Entry Timestamp Propagation + NFPA 1710/1720 Benchmark KPIs */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Single-Entry Timestamp Propagation (NFPA 1710 / 1720 Benchmarked)
              </span>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {draftTurnoutSecs !== null && (
                  <span
                    className={`font-mono-tabular rounded-[3px] px-2.5 py-0.5 font-bold ${
                      turnoutMet1710
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    Turnout: {formatDuration(draftTurnoutSecs)} (NFPA 1710 ≤ 80s)
                  </span>
                )}
                {draftResponseSecs !== null && (
                  <span
                    className={`font-mono-tabular rounded-[3px] px-2.5 py-0.5 font-bold ${
                      responseMet1720
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    Response: {formatDuration(draftResponseSecs)} (NFPA 1720 ≤ 9m)
                  </span>
                )}
                <button
                  type="button"
                  onClick={propagateTimestampsToNarrative}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-500/15 px-2.5 py-1 font-bold text-sky-700 hover:bg-sky-500/25 dark:text-sky-300"
                >
                  <Sparkles className="h-3 w-3" />
                  Propagate to Narrative Header
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
              {(
                [
                  ['alarmAt', 'Alarm'],
                  ['enrouteAt', 'En Route'],
                  ['onSceneAt', 'On Scene'],
                  ['waterOnFireAt', 'Water on Fire'],
                  ['controlledAt', 'Under Control'],
                  ['clearedAt', 'Available'],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[10px] font-bold uppercase text-slate-500">{label}</label>
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, [field]: nowLocalInput() })}
                      className="text-[10px] font-bold text-amber-600 hover:underline dark:text-amber-400"
                    >
                      Now
                    </button>
                  </div>
                  <input
                    type="datetime-local"
                    value={draft[field] ?? ''}
                    onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Responding Units & Actions */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase text-slate-500">
                Responding Apparatus
              </label>
              <div className="flex flex-wrap gap-1.5">
                {apparatus.map((rig) => {
                  const selected = draft.respondingUnitIds.includes(rig.id);
                  return (
                    <button
                      key={rig.id}
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          respondingUnitIds: selected
                            ? draft.respondingUnitIds.filter((id) => id !== rig.id)
                            : [...draft.respondingUnitIds, rig.id],
                        })
                      }
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                        selected
                          ? 'border-amber-500 bg-amber-500/20 text-amber-800 dark:text-amber-300'
                          : 'border-slate-300 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400'
                      }`}
                    >
                      {rig.unitDesignator} ({rig.radioId})
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase text-slate-500">
                NERIS Actions Taken
              </label>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_ACTIONS.map((act) => {
                  const selected = draft.actionsTaken.includes(act);
                  return (
                    <button
                      key={act}
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          actionsTaken: selected
                            ? draft.actionsTaken.filter((a) => a !== act)
                            : [...draft.actionsTaken, act],
                        })
                      }
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        selected
                          ? 'border-sky-500 bg-sky-500/20 text-sky-800 dark:text-sky-300'
                          : 'border-slate-300 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400'
                      }`}
                    >
                      {act}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Responding Firefighters (Feeds Stipend & Call-Response Reports) */}
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase text-slate-500">
              Responding Firefighters ({(draft.respondingMemberIds ?? []).length} selected — feeds Stipend Report)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {members
                .filter((m) => m.isActive)
                .map((m) => {
                  const list = draft.respondingMemberIds ?? [];
                  const selected = list.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          respondingMemberIds: selected
                            ? list.filter((id) => id !== m.id)
                            : [...list, m.id],
                        })
                      }
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                        selected
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                          : 'border-slate-300 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400'
                      }`}
                    >
                      #{m.badgeNumber} {m.lastName}
                    </button>
                  );
                })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
              Operational Narrative (Non-PHI)
            </label>
            <textarea
              rows={4}
              value={draft.narrative}
              onChange={(e) => setDraft({ ...draft, narrative: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setDraft(null);
              }}
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
            >
              <CheckCircle2 className="h-4 w-4" />
              Save NERIS Report
            </button>
          </div>
        </form>
      )}

      {/* Incident List */}
      <div className="space-y-4">
        {visibleIncidents.map((inc) => {
          const typeInfo = typeMap.get(inc.nerisTypeCode);
          const turnout = formatDuration(calcSecondsDiff(inc.alarmAt, inc.enrouteAt));
          const response = formatDuration(calcSecondsDiff(inc.alarmAt, inc.onSceneAt));

          return (
            <div
              key={inc.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular rounded-md bg-rose-500/15 px-2 py-0.5 text-xs font-black text-rose-700 dark:text-rose-300">
                      #{inc.incidentNumber}
                    </span>
                    <span className="font-mono-tabular rounded bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {typeInfo?.nerisGroup ?? inc.nerisTypeCode}
                    </span>
                    <span
                      className={`rounded-[3px] px-2 py-0.5 text-[10px] font-bold uppercase ${
                        inc.status === 'COMPLETED' || inc.status === 'FINALIZED'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : inc.status === 'ACTIVE'
                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {inc.status}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-base font-extrabold text-slate-900 dark:text-white">
                    {typeInfo?.label} — {inc.locationAddress}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {inc.districtZone || 'District General'} • IC: {inc.commandOfficer || 'Unassigned'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(inc);
                      setValidationErrors([]);
                      setShowForm(true);
                    }}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Delete incident #${inc.incidentNumber}?`)) {
                        void deleteIncident(inc.id);
                      }
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                {inc.respondingUnitIds.map((uid) => (
                  <span
                    key={uid}
                    className="font-mono-tabular rounded-md bg-amber-500/15 px-2 py-0.5 font-bold text-amber-800 dark:text-amber-300"
                  >
                    {rigMap.get(uid)?.unitDesignator ?? uid}
                  </span>
                ))}
                {(inc.respondingMemberIds ?? []).length > 0 && (
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-800 dark:text-emerald-300">
                    Crew ({inc.respondingMemberIds!.length}):{' '}
                    {inc.respondingMemberIds!
                      .map((mid) => memberMap.get(mid)?.lastName ?? mid)
                      .join(', ')}
                  </span>
                )}
                {turnout && (
                  <span className="font-mono-tabular inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <Clock className="h-3 w-3 text-sky-500" />
                    Turnout: {turnout}
                  </span>
                )}
                {response && (
                  <span className="font-mono-tabular inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <Clock className="h-3 w-3 text-emerald-500" />
                    Response: {response}
                  </span>
                )}
              </div>

              {inc.narrative && (
                <p className="mt-3 whitespace-pre-line rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-950/60 dark:text-slate-300">
                  {inc.narrative}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <CadImportModal
        open={cadModalOpen}
        fleet={apparatus}
        onClose={() => setCadModalOpen(false)}
        onImport={handleCadImport}
      />
    </div>
  );
}
