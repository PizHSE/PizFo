import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  Database,
  History,
  LayoutGrid,
  Plus,
  Send,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  db,
  generateId,
  saveCompartmentConfig,
  submitTruckCheck,
} from '../db/database';
import { useAppContext } from '../context/AppContext';
import { ApparatusDiagramSvg } from '../components/apparatus/ApparatusDiagramSvg';
import { getEffectiveApparatusZones } from '../components/apparatus/apparatusLayouts';
import type {
  Apparatus,
  CheckItemResult,
  CheckItemStatus,
  CustomCompartmentZone,
  ScbaPakCheckEntry,
  TruckCheckSubmission,
} from '../types/models';

const DEFAULT_ITEMS_BY_ZONE: Record<string, Omit<CheckItemResult, 'status' | 'note' | 'zone'>[]> = {
  CAB_CHASSIS: [
    { id: 'cab-1', category: 'CAB_CHASSIS', label: 'Fluid Levels, Air Brakes (120 PSI) & Shoreline Auto-Eject' },
    { id: 'cab-2', category: 'LIGHTS_COMMS', label: 'Warning Lights, Q-Siren, Mobile Radio & MDT Tablet' },
    { id: 'cab-3', category: 'SCBA_PPE', label: 'Thermal Imager (TIC), Cab Chargers & Seat Belts' },
  ],
  PUMP_PANEL: [
    { id: 'pmp-1', category: 'PUMP_AERIAL', label: 'Pump Shift Engagement, Primer Oil & Tank-to-Pump Valve' },
    { id: 'pmp-2', category: 'PUMP_AERIAL', label: 'Discharge Gauges, Intake Screens & Pressure Governor' },
  ],
  DRIVER_SIDE: [
    { id: 'drv-1', category: 'COMPARTMENTS', label: 'Chainsaw & K12 Rotary Saw — Fresh Fuel, Bar Oil & Starts Clean' },
    { id: 'drv-2', category: 'COMPARTMENTS', label: 'Set of Irons (Halligan/Axe), Sledge, Bolt Cutters & Cribbing' },
    { id: 'drv-3', category: 'SCBA_PPE', label: 'Spare SCBA Cylinders, RIT Pack & 4-Gas Meter Calibrated' },
  ],
  OFFICER_SIDE: [
    { id: 'off-1', category: 'BLS_SEAL', label: 'Standard BLS Medical Jump Bag — Exterior Tamper Seal Intact' },
    { id: 'off-2', category: 'BLS_SEAL', label: 'AED Readiness Indicator Green, Battery OK & Pad Seal Intact' },
    { id: 'off-3', category: 'COMPARTMENTS', label: 'Salvage Covers, Extinguishers (ABC/Water Can) & Hand Lights' },
  ],
  REAR_HOSEBED: [
    { id: 'hos-1', category: 'COMPARTMENTS', label: 'Crosslays / Preconnects / Booster Reel — Clean Load & Nozzle Bail Free' },
    { id: 'hos-2', category: 'COMPARTMENTS', label: 'Supply Hose, Hydrant Wrench Bag, Wye & Adapters' },
  ],
  ROOF_LADDERS: [
    { id: 'lad-1', category: 'COMPARTMENTS', label: 'Ground / Aerial Ladders — Halyards, Heat Sensors & Locks' },
    { id: 'lad-2', category: 'COMPARTMENTS', label: 'Pike Poles, Roof Hooks & Hard Suction Strainer' },
  ],
};

function buildChecklistForZones(zones: CustomCompartmentZone[]): CheckItemResult[] {
  const result: CheckItemResult[] = [];
  for (const z of zones) {
    const preset = DEFAULT_ITEMS_BY_ZONE[z.id];
    if (preset) {
      for (const p of preset) {
        result.push({ ...p, zone: z.id, status: 'PASS', note: '' });
      }
    } else {
      result.push({
        id: `${z.id}-1`,
        zone: z.id,
        category: 'COMPARTMENTS',
        label: `${z.label} — Inventory Complete, Clean & Staged Properly`,
        status: 'PASS',
        note: '',
      });
    }
  }
  return result;
}

function buildScbaEntriesForRig(rig: Apparatus | null): ScbaPakCheckEntry[] {
  const assigned = rig?.assignedScbaPaks ?? [];
  if (assigned.length === 0) {
    return [
      {
        seatPosition: 'Officer Seat',
        defaultPakNumber: 'PAK-001',
        inspectedPakNumber: 'PAK-001',
        psi: 4500,
        passDeviceOk: true,
        status: 'PASS',
        note: '',
      },
    ];
  }
  return assigned.map((p) => ({
    seatPosition: p.seatPosition,
    defaultPakNumber: p.pakNumber,
    inspectedPakNumber: p.pakNumber,
    psi: 4500,
    passDeviceOk: true,
    status: 'PASS',
    note: '',
  }));
}

export function ApparatusChecksPage() {
  const { activeStationId, activeMember } = useAppContext();

  const stations = useLiveQuery(() => db.stations.toArray(), []) ?? [];
  const allApparatus = useLiveQuery(() => db.apparatus.toArray(), []) ?? [];
  const recentChecks =
    useLiveQuery(() => db.truckCheckSubmissions.orderBy('submittedAt').reverse().toArray(), []) ?? [];
  const compartmentConfigs = useLiveQuery(() => db.compartmentConfigs.toArray(), []) ?? [];

  const filteredApparatus = allApparatus
    .filter((a) => activeStationId === 'ALL' || a.stationId === activeStationId)
    .sort((a, b) => a.unitDesignator.localeCompare(b.unitDesignator));

  const filteredChecks = recentChecks.filter(
    (c) => activeStationId === 'ALL' || c.stationId === activeStationId
  );

  const [selectedRigId, setSelectedRigId] = useState<string>('');
  const selectedRig =
    filteredApparatus.find((r) => r.id === selectedRigId) ?? filteredApparatus[0] ?? null;

  const activeZones = getEffectiveApparatusZones(selectedRig);

  const [selectedZoneId, setSelectedZoneId] = useState<string>(activeZones[0]?.id ?? 'CAB_CHASSIS');
  const [checkType, setCheckType] = useState<TruckCheckSubmission['checkType']>('DAILY');
  const [mileage, setMileage] = useState(0);
  const [engineHours, setEngineHours] = useState(0);
  const [pumpHours, setPumpHours] = useState(0);
  const [fuelLevelPct, setFuelLevelPct] = useState(95);
  const [waterTankPct, setWaterTankPct] = useState(100);
  const [items, setItems] = useState<CheckItemResult[]>(() => buildChecklistForZones(activeZones));
  const [scbaEntries, setScbaEntries] = useState<ScbaPakCheckEntry[]>(() =>
    buildScbaEntriesForRig(selectedRig)
  );
  const [verifiedZones, setVerifiedZones] = useState<Set<string>>(() => new Set());
  const [autoCreateWO, setAutoCreateWO] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (selectedRig) {
      const rigZones = getEffectiveApparatusZones(selectedRig);
      setSelectedRigId(selectedRig.id);
      setSelectedZoneId(rigZones[0]?.id ?? 'CAB_CHASSIS');
      setMileage(selectedRig.mileage);
      setEngineHours(selectedRig.engineHours);
      setPumpHours(selectedRig.pumpHours);
      setItems(buildChecklistForZones(rigZones));
      setScbaEntries(buildScbaEntriesForRig(selectedRig));
      setVerifiedZones(new Set());
    }
  }, [selectedRig?.id, selectedRig?.customLayoutZones?.length, selectedRig?.assignedScbaPaks?.length]);

  const zoneItems = items.filter((i) => i.zone === selectedZoneId);
  const activeZoneMeta = activeZones.find((z) => z.id === selectedZoneId) ?? activeZones[0];

  const activeCompartmentConfig = selectedRig
    ? compartmentConfigs.find((c) => c.id === `${selectedRig.id}::${selectedZoneId}`)
    : undefined;

  const getZoneState = (zoneId: string): 'DEFICIENT' | 'VERIFIED' | 'PENDING' => {
    const zItems = items.filter((i) => i.zone === zoneId);
    if (zItems.some((i) => i.status === 'DEFICIENT')) return 'DEFICIENT';
    if (verifiedZones.has(zoneId)) return 'VERIFIED';
    return 'PENDING';
  };

  const handlePassAllInCompartment = () => {
    setItems((prev) =>
      prev.map((it) => (it.zone === selectedZoneId ? { ...it, status: 'PASS', note: '' } : it))
    );
    setVerifiedZones((prev) => {
      const next = new Set(prev);
      next.add(selectedZoneId);
      return next;
    });

    const idx = activeZones.findIndex((z) => z.id === selectedZoneId);
    const nextZone = activeZones[(idx + 1) % activeZones.length];
    if (nextZone) setSelectedZoneId(nextZone.id);
  };

  const updateItemStatus = (id: string, status: CheckItemStatus) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, status } : it)));
    setVerifiedZones((prev) => {
      const next = new Set(prev);
      next.add(selectedZoneId);
      return next;
    });
  };

  const updateItemNote = (id: string, note: string) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, note } : it)));
  };

  const handleUploadStagingPhoto = (file: File) => {
    if (!selectedRig || !activeZoneMeta) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      await saveCompartmentConfig({
        id: `${selectedRig.id}::${selectedZoneId}`,
        apparatusId: selectedRig.id,
        zone: selectedZoneId,
        stagingPhotoUrl: dataUrl,
        stagingNotes: activeCompartmentConfig?.stagingNotes ?? activeZoneMeta.stagingGuide,
        updatedAt: new Date().toISOString(),
      });
    };
    reader.readAsDataURL(file);
  };

  const scbaDeficiencies = scbaEntries.filter((s) => s.status === 'DEFICIENT').length;
  const deficiencyCount =
    items.filter((i) => i.status === 'DEFICIENT').length + scbaDeficiencies;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRig) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const now = new Date().toISOString();
      const scbaDeficiencyItems: CheckItemResult[] = scbaEntries
        .filter((s) => s.status === 'DEFICIENT')
        .map((s, idx) => ({
          id: `scba-def-${idx}`,
          zone: 'CAB_CHASSIS',
          category: 'SCBA_PPE',
          label: `SCBA ${s.inspectedPakNumber} (${s.seatPosition})`,
          status: 'DEFICIENT',
          note: s.note || `PSI: ${s.psi} • PASS OK: ${s.passDeviceOk ? 'Yes' : 'No'}`,
        }));

      const submission: TruckCheckSubmission = {
        id: generateId('chk'),
        apparatusId: selectedRig.id,
        stationId: selectedRig.stationId,
        inspectorMemberId: activeMember?.id ?? 'unknown',
        inspectorName: activeMember
          ? `${activeMember.rank} ${activeMember.firstName} ${activeMember.lastName}`
          : 'Station Crew',
        checkType,
        submittedAt: now,
        mileage,
        engineHours,
        pumpHours,
        fuelLevelPct,
        waterTankPct,
        items: [...items, ...scbaDeficiencyItems],
        scbaInspections: scbaEntries,
        deficiencyCount,
        overallStatus: deficiencyCount > 0 ? 'DEFICIENCIES_LOGGED' : 'PASSED',
        updatedAt: now,
      };

      const { createdWorkOrders } = await submitTruckCheck(submission, autoCreateWO);
      setFeedback(
        `${selectedRig.unitDesignator} ${checkType.toLowerCase()} check saved offline (${scbaEntries.length} SCBA PAK #s logged)${
          createdWorkOrders > 0
            ? ` and ${createdWorkOrders} maintenance work order(s) auto-created.`
            : ' with zero deficiencies.'
        }`
      );
      setItems(buildChecklistForZones(activeZones));
      setScbaEntries(buildScbaEntriesForRig(selectedRig));
      setVerifiedZones(new Set());
    } finally {
      setSubmitting(false);
    }
  };

  const rigMap = new Map(allApparatus.map((a) => [a.id, a]));
  const stationMap = new Map(stations.map((s) => [s.id, s]));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#C81E1E] dark:text-amber-400">
            <ClipboardCheck className="h-4 w-4" />
            <span>Apparatus-Specific Layouts, SCBA PAK # Notation &amp; BLS Seal Check</span>
          </div>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-[#0F172A] dark:text-white">
            Apparatus Checks
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin?tab=fleet"
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#B5C7D3] bg-white px-3 py-1.5 text-xs font-bold text-[#182633] hover:bg-[#F2F6F9] dark:border-[#334E61] dark:bg-[#182633] dark:text-slate-100"
          >
            <LayoutGrid className="h-3.5 w-3.5 text-[#4A7C9B]" />
            Customize Rig Layouts &amp; PAKs
          </Link>
          <div className="inline-flex items-center gap-1.5 rounded-[4px] border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
            <Database className="h-3.5 w-3.5" />
            <span>Offline IndexedDB</span>
          </div>
        </div>
      </div>

      {/* Quick 1-Tap Rig Pill Selector */}
      <div className="flex flex-wrap items-center gap-2">
        {filteredApparatus.map((rig) => (
          <button
            key={rig.id}
            type="button"
            onClick={() => setSelectedRigId(rig.id)}
            className={`inline-flex items-center gap-2 rounded-[4px] border px-3.5 py-2 text-xs font-extrabold transition ${
              selectedRig?.id === rig.id
                ? 'border-[#C81E1E] bg-[#C81E1E] text-white shadow-xs'
                : 'border-[#B5C7D3] bg-white text-[#182633] hover:border-[#C81E1E]/50 dark:border-[#334E61] dark:bg-[#182633] dark:text-slate-200'
            }`}
          >
            <Truck className="h-4 w-4" />
            <span>{rig.unitDesignator}</span>
            <span className="font-mono-tabular opacity-80">({rig.type})</span>
          </button>
        ))}

        <div className="ml-auto flex gap-1 rounded-[4px] border border-[#B5C7D3] bg-white p-1 dark:border-[#334E61] dark:bg-[#182633]">
          {(['DAILY', 'WEEKLY', 'POST_INCIDENT'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setCheckType(t)}
              className={`rounded-[3px] px-2.5 py-1 text-[11px] font-bold transition ${
                checkType === t
                  ? 'bg-[#182633] text-white dark:bg-amber-500 dark:text-slate-950'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {t === 'POST_INCIDENT' ? 'Post-Run' : t}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-bold text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Apparatus-Specific Interactive SVG Schematic */}
        <div className="rounded-2xl border border-[#C6D4DE] bg-white p-5 shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#0F172A] dark:text-white">
                {selectedRig?.unitDesignator} ({selectedRig?.type}) — Interactive Compartment Map
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tailored {selectedRig?.type.toLowerCase()} layout ({verifiedZones.size}/{activeZones.length} zones verified). Customize in Admin → Fleet Setup.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Verified
              </span>
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Active
              </span>
              <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Deficient
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-[#0F172A] p-4 lg:col-span-5 dark:border-[#263B4D]">
              <ApparatusDiagramSvg
                apparatusType={selectedRig?.type ?? 'ENGINE'}
                zones={activeZones}
                selectedZoneId={selectedZoneId}
                onSelectZone={setSelectedZoneId}
                getZoneState={getZoneState}
              />

              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {activeZones.map((z) => {
                  const st = getZoneState(z.id);
                  return (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setSelectedZoneId(z.id)}
                      className={`rounded px-2 py-1 text-[10px] font-bold transition ${
                        selectedZoneId === z.id
                          ? 'bg-amber-500 text-slate-950'
                          : st === 'DEFICIENT'
                          ? 'bg-rose-500/20 text-rose-300'
                          : st === 'VERIFIED'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-[#1E2F3D] text-slate-200 hover:bg-[#334E61]'
                      }`}
                    >
                      {z.short}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Compartment Checklist + Proper Staging Reference Photo */}
            <div className="space-y-4 lg:col-span-7">
              {activeZoneMeta && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F4F6F8] px-4 py-3 dark:border-[#263B4D] dark:bg-[#121D27]">
                    <div>
                      <h4 className="text-sm font-black text-[#0F172A] dark:text-white">
                        {activeZoneMeta.label}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {zoneItems.length} checklist item(s)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handlePassAllInCompartment}
                      className="inline-flex items-center gap-1.5 rounded-[4px] bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-emerald-500"
                    >
                      <CheckCheck className="h-4 w-4" />
                      1-Tap Pass All in Compartment
                    </button>
                  </div>

                  {/* Staging Reference Photo */}
                  <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-[#F4F6F8] p-3.5 sm:flex-row sm:items-center dark:border-[#263B4D] dark:bg-[#121D27]">
                    <div className="relative flex h-24 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-300 bg-[#0F172A] sm:w-36 dark:border-[#334E61]">
                      {activeCompartmentConfig?.stagingPhotoUrl ? (
                        <img
                          src={activeCompartmentConfig.stagingPhotoUrl}
                          alt={`${activeZoneMeta.label} proper staging`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center p-2 text-center text-[10px] font-bold text-slate-400">
                          <ShieldCheck className="mb-1 h-6 w-6 text-amber-400" />
                          <span>Staging Reference</span>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-amber-400">
                          Proper Staging Reference
                        </span>
                        <button
                          type="button"
                          onClick={() => photoInputRef.current?.click()}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100 dark:border-[#334E61] dark:bg-[#182633] dark:text-slate-200"
                        >
                          <Camera className="h-3 w-3" />
                          Upload Bay Photo
                        </button>
                        <input
                          ref={photoInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleUploadStagingPhoto(file);
                            e.target.value = '';
                          }}
                        />
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {activeCompartmentConfig?.stagingNotes || activeZoneMeta.stagingGuide}
                      </p>
                    </div>
                  </div>
                </>
              )}

              {/* Checklist Items */}
              <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 dark:divide-[#263B4D] dark:border-[#263B4D]">
                {zoneItems.map((item) => (
                  <div key={item.id} className="space-y-2 bg-white p-3.5 dark:bg-[#121D27]/70">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-2">
                        {item.category === 'BLS_SEAL' && (
                          <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-black uppercase text-sky-700 dark:text-sky-300">
                            BLS Seal
                          </span>
                        )}
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                          {item.label}
                        </span>
                      </div>
                      <div className="inline-flex shrink-0 rounded-lg border border-slate-300 bg-slate-50 p-0.5 dark:border-[#334E61] dark:bg-[#0F172A]">
                        {(['PASS', 'DEFICIENT', 'NA'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => updateItemStatus(item.id, st)}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                              item.status === st
                                ? st === 'PASS'
                                  ? 'bg-emerald-500 text-slate-950'
                                  : st === 'DEFICIENT'
                                  ? 'bg-rose-500 text-white'
                                  : 'bg-slate-500 text-white'
                                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                    {item.status === 'DEFICIENT' && (
                      <input
                        type="text"
                        required
                        placeholder="Describe deficiency (auto-creates Maintenance Work Order)..."
                        value={item.note}
                        onChange={(e) => updateItemNote(item.id, e.target.value)}
                        className="w-full rounded-lg border border-rose-500/50 bg-rose-500/5 px-3 py-1.5 text-xs text-slate-900 placeholder:text-rose-400 focus:border-rose-500 focus:outline-none dark:text-slate-100"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Texas / TCFP Individual SCBA PAK # Inspection Matrix */}
        <div className="rounded-2xl border border-[#C6D4DE] bg-white p-5 shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-amber-400">
                Individual SCBA PAK # Verification (Texas / TCFP &amp; NFPA 1852 Notation)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pre-loaded with Admin-assigned default PAK #s for {selectedRig?.unitDesignator}. Manually override any PAK # if a spare pack is on the truck today.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setScbaEntries((prev) => [
                  ...prev,
                  {
                    seatPosition: `Extra / Spare Pack ${prev.length + 1}`,
                    defaultPakNumber: '',
                    inspectedPakNumber: `PAK-SPARE-${prev.length + 1}`,
                    psi: 4500,
                    passDeviceOk: true,
                    status: 'PASS',
                    note: '',
                  },
                ])
              }
              className="inline-flex items-center gap-1 rounded-[4px] border border-[#B5C7D3] bg-[#F4F6F8] px-2.5 py-1.5 text-xs font-bold text-[#182633] hover:bg-white dark:border-[#334E61] dark:bg-[#121D27] dark:text-slate-200"
            >
              <Plus className="h-3.5 w-3.5" /> Add Pack Row
            </button>
          </div>

          <div className="space-y-2">
            {scbaEntries.map((entry, idx) => {
              const isOverridden =
                entry.defaultPakNumber &&
                entry.inspectedPakNumber.trim() !== entry.defaultPakNumber.trim();
              return (
                <div
                  key={idx}
                  className="grid grid-cols-1 items-center gap-2.5 rounded-xl border border-slate-200 bg-[#F4F6F8] p-3 md:grid-cols-12 dark:border-[#263B4D] dark:bg-[#121D27]"
                >
                  <div className="md:col-span-3">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      Seat / Bracket
                    </div>
                    <div className="text-xs font-bold text-[#0F172A] dark:text-white">
                      {entry.seatPosition}
                    </div>
                  </div>

                  <div className="md:col-span-3">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-bold uppercase text-slate-500">
                        Inspected PAK #
                      </label>
                      {isOverridden && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.2 text-[9px] font-black uppercase text-amber-800 dark:text-amber-300">
                          Override (Def: {entry.defaultPakNumber})
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      required
                      value={entry.inspectedPakNumber}
                      onChange={(e) =>
                        setScbaEntries((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, inspectedPakNumber: e.target.value } : row
                          )
                        )
                      }
                      className="font-mono-tabular mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold dark:border-[#334E61] dark:bg-[#182633]"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-bold uppercase text-slate-500">
                      Bottle PSI
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={6000}
                      step={100}
                      value={entry.psi}
                      onChange={(e) =>
                        setScbaEntries((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, psi: Number(e.target.value) } : row
                          )
                        )
                      }
                      className="font-mono-tabular mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-bold dark:border-[#334E61] dark:bg-[#182633]"
                    />
                  </div>

                  <div className="flex items-center gap-2 md:col-span-2">
                    <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={entry.passDeviceOk}
                        onChange={(e) =>
                          setScbaEntries((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, passDeviceOk: e.target.checked } : row
                            )
                          )
                        }
                        className="h-4 w-4 rounded accent-emerald-500"
                      />
                      PASS / HUD OK
                    </label>
                  </div>

                  <div className="flex justify-end gap-1 md:col-span-2">
                    {(['PASS', 'DEFICIENT'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          setScbaEntries((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, status: st } : row))
                          )
                        }
                        className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                          entry.status === st
                            ? st === 'PASS'
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-rose-500 text-white'
                            : 'border border-slate-300 bg-white text-slate-500 dark:border-[#334E61] dark:bg-[#182633] dark:text-slate-400'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Telemetry & Submit Bar */}
        <div className="rounded-2xl border border-[#C6D4DE] bg-white p-5 shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">Odometer (mi)</label>
              <input
                type="number"
                min={0}
                value={mileage}
                onChange={(e) => setMileage(Number(e.target.value))}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-[#F4F6F8] px-2.5 py-1.5 text-sm font-bold dark:border-[#334E61] dark:bg-[#121D27]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">Engine Hrs</label>
              <input
                type="number"
                step="0.1"
                min={0}
                value={engineHours}
                onChange={(e) => setEngineHours(Number(e.target.value))}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-[#F4F6F8] px-2.5 py-1.5 text-sm font-bold dark:border-[#334E61] dark:bg-[#121D27]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">Pump Hrs</label>
              <input
                type="number"
                step="0.1"
                min={0}
                value={pumpHours}
                onChange={(e) => setPumpHours(Number(e.target.value))}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-[#F4F6F8] px-2.5 py-1.5 text-sm font-bold dark:border-[#334E61] dark:bg-[#121D27]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">Fuel ({fuelLevelPct}%)</label>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={fuelLevelPct}
                onChange={(e) => setFuelLevelPct(Number(e.target.value))}
                className="mt-2 w-full accent-amber-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">Water Tank ({waterTankPct}%)</label>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={waterTankPct}
                onChange={(e) => setWaterTankPct(Number(e.target.value))}
                className="mt-2 w-full accent-sky-500"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-col items-start justify-between gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center dark:border-[#263B4D]">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={autoCreateWO}
                onChange={(e) => setAutoCreateWO(e.target.checked)}
                className="h-4 w-4 rounded accent-amber-500"
              />
              Auto-create Maintenance Work Orders for {deficiencyCount} deficient item(s)
            </label>

            <button
              type="submit"
              disabled={!selectedRig || submitting}
              className="inline-flex items-center gap-2 rounded-[4px] bg-[#C81E1E] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-[#B91C1C] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Save {selectedRig?.unitDesignator ?? 'Apparatus'} Check Offline
            </button>
          </div>
        </div>
      </form>

      {/* Recent Inspection History (with SCBA PAK # audit trail) */}
      <div className="rounded-2xl border border-[#C6D4DE] bg-white p-5 shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-5 w-5 text-[#C81E1E] dark:text-amber-400" />
          <h3 className="text-base font-extrabold text-[#0F172A] dark:text-white">
            Recent Apparatus Inspections ({filteredChecks.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-[#263B4D]">
          {filteredChecks.slice(0, 8).map((chk) => {
            const rig = rigMap.get(chk.apparatusId);
            const stn = stationMap.get(chk.stationId);
            return (
              <div
                key={chk.id}
                className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      chk.deficiencyCount > 0
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {chk.deficiencyCount > 0 ? (
                      <AlertTriangle className="h-4 w-4" />
                    ) : (
                      <Truck className="h-4 w-4" />
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#0F172A] dark:text-white">
                      {rig?.unitDesignator ?? chk.apparatusId}{' '}
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-700 dark:bg-[#121D27] dark:text-slate-300">
                        {chk.checkType}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {chk.inspectorName} • {stn?.name ?? ''} •{' '}
                      {new Date(chk.submittedAt).toLocaleString()}
                    </div>
                    {chk.scbaInspections && chk.scbaInspections.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {chk.scbaInspections.map((s, i) => (
                          <span
                            key={i}
                            className="font-mono-tabular rounded bg-[#E7EFF4] px-1.5 py-0.5 text-[10px] font-bold text-[#182633] dark:bg-[#121D27] dark:text-[#8FB5C9]"
                          >
                            {s.inspectedPakNumber} ({s.psi} PSI)
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono-tabular text-slate-600 dark:text-slate-300">
                    {chk.mileage.toLocaleString()} mi • {chk.engineHours.toFixed(1)} eng
                  </span>
                  <span
                    className={`rounded-[3px] px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      chk.deficiencyCount > 0
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {chk.deficiencyCount > 0 ? `${chk.deficiencyCount} Deficiencies` : 'All Passed'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
