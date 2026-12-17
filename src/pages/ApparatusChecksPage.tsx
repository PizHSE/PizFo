import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  Camera,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  Database,
  History,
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
import type {
  CheckItemResult,
  CheckItemStatus,
  CompartmentZone,
  TruckCheckSubmission,
} from '../types/models';

const ZONES: {
  id: CompartmentZone;
  label: string;
  short: string;
  stagingGuide: string;
}[] = [
  {
    id: 'CAB_CHASSIS',
    label: 'Cab & Chassis / SCBA',
    short: 'Cab & SCBA',
    stagingGuide: '4x SCBA packs in seat brackets (>4,200 PSI), TIC on officer dash charger, portable radios seated.',
  },
  {
    id: 'PUMP_PANEL',
    label: 'Pump Panel & Gauges',
    short: 'Pump Panel',
    stagingGuide: 'Caps hand-tight, relief valve set, primer oil full, tank-to-pump & drain valves closed.',
  },
  {
    id: 'DRIVER_SIDE',
    label: 'Driver Side — Saws & Forcible Entry',
    short: 'Driver Side',
    stagingGuide: 'L1: Irons (Halligan + Flathead), sledge, bolt cutters. L2: K12 & Chainsaw (full 50:1 mix & bar oil), spare blades.',
  },
  {
    id: 'OFFICER_SIDE',
    label: 'Officer Side — BLS Jump Bag & AED Seal',
    short: 'Officer / BLS',
    stagingGuide: 'R1: Standard BLS Jump Bag (red tamper seal intact), AED (green Ready indicator & seal intact), spare pads. Non-clinical inventory only.',
  },
  {
    id: 'REAR_HOSEBED',
    label: 'Rear Hosebed & Crosslays',
    short: 'Hosebed',
    stagingGuide: 'Crosslays 1 & 2 (200ft 1-3/4") flat-loaded w/ fog nozzles, 5" LDH supply bed dry & coupled, hydrant bag on tailboard.',
  },
  {
    id: 'ROOF_LADDERS',
    label: 'Ground Ladders & Roof Tools',
    short: 'Ladders',
    stagingGuide: '24ft Extension, 14ft Roof Ladder, 10ft Attic Ladder locked in rack; 6ft & 10ft pike poles latched.',
  },
];

const DEFAULT_CHECKLIST_ITEMS: Omit<CheckItemResult, 'status' | 'note'>[] = [
  // CAB & CHASSIS
  { id: 'cab-1', zone: 'CAB_CHASSIS', category: 'CAB_CHASSIS', label: 'Fluid Levels, Air Brakes (120 PSI) & Shoreline Auto-Eject' },
  { id: 'cab-2', zone: 'CAB_CHASSIS', category: 'LIGHTS_COMMS', label: 'Warning Lights, Q-Siren, Mobile Radio & MDT Tablet' },
  { id: 'cab-3', zone: 'CAB_CHASSIS', category: 'SCBA_PPE', label: 'SCBA Cylinders (>4,200 PSI), PASS Devices & Thermal Imager (TIC)' },
  // PUMP PANEL
  { id: 'pmp-1', zone: 'PUMP_PANEL', category: 'PUMP_AERIAL', label: 'Pump Shift Engagement, Primer Oil & Tank-to-Pump Valve' },
  { id: 'pmp-2', zone: 'PUMP_PANEL', category: 'PUMP_AERIAL', label: 'Discharge Gauges, Intake Screens & Pressure Governor' },
  // DRIVER SIDE
  { id: 'drv-1', zone: 'DRIVER_SIDE', category: 'COMPARTMENTS', label: 'Chainsaw & K12 Rotary Saw — Fresh Fuel, Bar Oil & Starts Clean' },
  { id: 'drv-2', zone: 'DRIVER_SIDE', category: 'COMPARTMENTS', label: 'Set of Irons (Halligan/Axe), Sledge, Bolt Cutters & Cribbing' },
  { id: 'drv-3', zone: 'DRIVER_SIDE', category: 'SCBA_PPE', label: 'Spare SCBA Cylinders, RIT Pack & 4-Gas Meter Calibrated' },
  // OFFICER SIDE (BLS Jump Bag & AED Seal ONLY — No Controlled Substances)
  { id: 'off-1', zone: 'OFFICER_SIDE', category: 'BLS_SEAL', label: 'Standard BLS Medical Jump Bag — Exterior Tamper Seal Intact' },
  { id: 'off-2', zone: 'OFFICER_SIDE', category: 'BLS_SEAL', label: 'AED Readiness Indicator Green, Battery OK & Pad Seal Intact' },
  { id: 'off-3', zone: 'OFFICER_SIDE', category: 'COMPARTMENTS', label: 'Salvage Covers, Extinguishers (ABC/Water Can) & Hand Lights' },
  // REAR HOSEBED
  { id: 'hos-1', zone: 'REAR_HOSEBED', category: 'COMPARTMENTS', label: 'Crosslays & Rear Preconnects — Clean Load & Nozzle Bail Free' },
  { id: 'hos-2', zone: 'REAR_HOSEBED', category: 'COMPARTMENTS', label: '5" LDH Supply Hose, Hydrant Wrench Bag, Wye & Storz Adapters' },
  // ROOF & LADDERS
  { id: 'lad-1', zone: 'ROOF_LADDERS', category: 'COMPARTMENTS', label: '24ft Extension, 14ft Roof & 10ft Attic Ladders — Halyards & Locks' },
  { id: 'lad-2', zone: 'ROOF_LADDERS', category: 'COMPARTMENTS', label: 'Pike Poles, New York Roof Hooks & Hard Suction Strainer' },
];

function makeFreshChecklist(): CheckItemResult[] {
  return DEFAULT_CHECKLIST_ITEMS.map((item) => ({
    ...item,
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
  const [selectedZone, setSelectedZone] = useState<CompartmentZone>('CAB_CHASSIS');
  const [checkType, setCheckType] = useState<TruckCheckSubmission['checkType']>('DAILY');
  const [mileage, setMileage] = useState(0);
  const [engineHours, setEngineHours] = useState(0);
  const [pumpHours, setPumpHours] = useState(0);
  const [fuelLevelPct, setFuelLevelPct] = useState(95);
  const [waterTankPct, setWaterTankPct] = useState(100);
  const [items, setItems] = useState<CheckItemResult[]>(() => makeFreshChecklist());
  const [verifiedZones, setVerifiedZones] = useState<Set<CompartmentZone>>(() => new Set());
  const [autoCreateWO, setAutoCreateWO] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const photoInputRef = useRef<HTMLInputElement>(null);

  const selectedRig =
    filteredApparatus.find((r) => r.id === selectedRigId) ?? filteredApparatus[0] ?? null;

  useEffect(() => {
    if (selectedRig) {
      setSelectedRigId(selectedRig.id);
      setMileage(selectedRig.mileage);
      setEngineHours(selectedRig.engineHours);
      setPumpHours(selectedRig.pumpHours);
      setVerifiedZones(new Set());
    }
  }, [selectedRig?.id]);

  const zoneItems = items.filter((i) => i.zone === selectedZone);
  const activeZoneMeta = ZONES.find((z) => z.id === selectedZone) ?? ZONES[0];

  const activeCompartmentConfig = selectedRig
    ? compartmentConfigs.find((c) => c.id === `${selectedRig.id}::${selectedZone}`)
    : undefined;

  const getZoneState = (zone: CompartmentZone): 'DEFICIENT' | 'VERIFIED' | 'PENDING' => {
    const zItems = items.filter((i) => i.zone === zone);
    if (zItems.some((i) => i.status === 'DEFICIENT')) return 'DEFICIENT';
    if (verifiedZones.has(zone)) return 'VERIFIED';
    return 'PENDING';
  };

  const getZoneFill = (zone: CompartmentZone, isSelected: boolean): string => {
    const st = getZoneState(zone);
    if (st === 'DEFICIENT') return isSelected ? '#e11d48' : '#be123c';
    if (st === 'VERIFIED') return isSelected ? '#10b981' : '#059669';
    return isSelected ? '#f59e0b' : '#334155';
  };

  const handlePassAllInCompartment = () => {
    setItems((prev) =>
      prev.map((it) => (it.zone === selectedZone ? { ...it, status: 'PASS', note: '' } : it))
    );
    setVerifiedZones((prev) => {
      const next = new Set(prev);
      next.add(selectedZone);
      return next;
    });

    // Auto-advance to next unverified zone for fast bay walk-around
    const idx = ZONES.findIndex((z) => z.id === selectedZone);
    const nextZone = ZONES[(idx + 1) % ZONES.length];
    if (nextZone) setSelectedZone(nextZone.id);
  };

  const updateItemStatus = (id: string, status: CheckItemStatus) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, status } : it)));
    setVerifiedZones((prev) => {
      const next = new Set(prev);
      next.add(selectedZone);
      return next;
    });
  };

  const updateItemNote = (id: string, note: string) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, note } : it)));
  };

  const handleUploadStagingPhoto = (file: File) => {
    if (!selectedRig) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      await saveCompartmentConfig({
        id: `${selectedRig.id}::${selectedZone}`,
        apparatusId: selectedRig.id,
        zone: selectedZone,
        stagingPhotoUrl: dataUrl,
        stagingNotes: activeCompartmentConfig?.stagingNotes ?? activeZoneMeta.stagingGuide,
        updatedAt: new Date().toISOString(),
      });
    };
    reader.readAsDataURL(file);
  };

  const deficiencyCount = items.filter((i) => i.status === 'DEFICIENT').length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRig) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const now = new Date().toISOString();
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
        items,
        deficiencyCount,
        overallStatus: deficiencyCount > 0 ? 'DEFICIENCIES_LOGGED' : 'PASSED',
        updatedAt: now,
      };

      const { createdWorkOrders } = await submitTruckCheck(submission, autoCreateWO);
      setFeedback(
        `${selectedRig.unitDesignator} ${checkType.toLowerCase()} check saved offline in IndexedDB! Meters updated${
          createdWorkOrders > 0
            ? ` and ${createdWorkOrders} maintenance work order(s) auto-created.`
            : ' with zero deficiencies.'
        }`
      );
      setItems(makeFreshChecklist());
      setVerifiedZones(new Set());
    } finally {
      setSubmitting(false);
    }
  };

  const rigMap = new Map(allApparatus.map((a) => [a.id, a]));
  const stationMap = new Map(stations.map((s) => [s.id, s]));

  return (
    <div className="space-y-6">
      {/* Header + Offline Bay Guarantee Badge */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
            <ClipboardCheck className="h-4 w-4" />
            <span>Zero-Click Compartment Staging &amp; BLS Seal Check</span>
          </div>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Apparatus Checks
          </h2>
        </div>

        <div className="inline-flex items-center gap-2 self-start rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          <Database className="h-4 w-4" />
          <span>100% Offline IndexedDB Bay Storage</span>
        </div>
      </div>

      {/* Quick 1-Tap Rig Pill Selector (No Buried Dropdowns) */}
      <div className="flex flex-wrap items-center gap-2">
        {filteredApparatus.map((rig) => (
          <button
            key={rig.id}
            type="button"
            onClick={() => setSelectedRigId(rig.id)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition ${
              selectedRig?.id === rig.id
                ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-sm'
                : 'border-slate-300 bg-white text-slate-700 hover:border-amber-500/50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <Truck className="h-4 w-4" />
            <span>{rig.unitDesignator}</span>
            <span className="font-mono-tabular opacity-75">({rig.radioId})</span>
          </button>
        ))}

        <div className="ml-auto flex gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          {(['DAILY', 'WEEKLY', 'POST_INCIDENT'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setCheckType(t)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                checkType === t
                  ? 'bg-amber-500 text-slate-950'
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
        {/* Interactive SVG Apparatus Diagram (Immediate Entry Point) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                Interactive Apparatus Compartment Map — {selectedRig?.unitDesignator}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tap any zone on the schematic to inspect items &amp; view proper staging reference photos ({verifiedZones.size}/{ZONES.length} zones verified).
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 text-emerald-500">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Verified
              </span>
              <span className="inline-flex items-center gap-1 text-amber-500">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Active
              </span>
              <span className="inline-flex items-center gap-1 text-rose-500">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Deficient
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Top-Down SVG Schematic */}
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-950 p-4 lg:col-span-5 dark:border-slate-800">
              <svg
                viewBox="0 0 460 220"
                className="h-auto w-full max-w-md select-none"
                role="img"
                aria-label="Interactive Fire Apparatus Compartment Diagram"
              >
                {/* Chassis Outline */}
                <rect x="16" y="34" width="428" height="152" rx="18" fill="#0f172a" stroke="#475569" strokeWidth="2.5" />
                {/* Wheels */}
                <rect x="78" y="22" width="44" height="12" rx="4" fill="#1e293b" />
                <rect x="78" y="186" width="44" height="12" rx="4" fill="#1e293b" />
                <rect x="310" y="22" width="54" height="12" rx="4" fill="#1e293b" />
                <rect x="310" y="186" width="54" height="12" rx="4" fill="#1e293b" />

                {/* 1. CAB & CHASSIS (Front Left) */}
                <g onClick={() => setSelectedZone('CAB_CHASSIS')} className="cursor-pointer">
                  <rect
                    x="24"
                    y="44"
                    width="112"
                    height="132"
                    rx="12"
                    fill={getZoneFill('CAB_CHASSIS', selectedZone === 'CAB_CHASSIS')}
                    stroke="#f8fafc"
                    strokeWidth={selectedZone === 'CAB_CHASSIS' ? 3 : 1}
                    opacity="0.92"
                  />
                  <text x="80" y="106" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="800">
                    CAB &amp; SCBA
                  </text>
                  <text x="80" y="122" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontWeight="600">
                    Brakes • TIC • PASS
                  </text>
                </g>

                {/* 2. PUMP PANEL (Mid) */}
                <g onClick={() => setSelectedZone('PUMP_PANEL')} className="cursor-pointer">
                  <rect
                    x="144"
                    y="44"
                    width="58"
                    height="132"
                    rx="8"
                    fill={getZoneFill('PUMP_PANEL', selectedZone === 'PUMP_PANEL')}
                    stroke="#f8fafc"
                    strokeWidth={selectedZone === 'PUMP_PANEL' ? 3 : 1}
                    opacity="0.92"
                  />
                  <text
                    x="173"
                    y="112"
                    textAnchor="middle"
                    fill="#fff"
                    fontSize="11"
                    fontWeight="800"
                    transform="rotate(-90 173 112)"
                  >
                    PUMP PANEL
                  </text>
                </g>

                {/* 3. DRIVER SIDE COMPARTMENTS (Top Side) */}
                <g onClick={() => setSelectedZone('DRIVER_SIDE')} className="cursor-pointer">
                  <rect
                    x="210"
                    y="44"
                    width="156"
                    height="40"
                    rx="7"
                    fill={getZoneFill('DRIVER_SIDE', selectedZone === 'DRIVER_SIDE')}
                    stroke="#f8fafc"
                    strokeWidth={selectedZone === 'DRIVER_SIDE' ? 3 : 1}
                    opacity="0.92"
                  />
                  <text x="288" y="68" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="800">
                    DRIVER SIDE • SAWS / IRONS
                  </text>
                </g>

                {/* 4. ROOF & LADDERS (Center Spine) */}
                <g onClick={() => setSelectedZone('ROOF_LADDERS')} className="cursor-pointer">
                  <rect
                    x="210"
                    y="90"
                    width="156"
                    height="40"
                    rx="7"
                    fill={getZoneFill('ROOF_LADDERS', selectedZone === 'ROOF_LADDERS')}
                    stroke="#f8fafc"
                    strokeWidth={selectedZone === 'ROOF_LADDERS' ? 3 : 1}
                    opacity="0.92"
                  />
                  <text x="288" y="114" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="800">
                    LADDERS &amp; ROOF TOOLS
                  </text>
                </g>

                {/* 5. OFFICER SIDE COMPARTMENTS (Bottom Side — BLS Seal) */}
                <g onClick={() => setSelectedZone('OFFICER_SIDE')} className="cursor-pointer">
                  <rect
                    x="210"
                    y="136"
                    width="156"
                    height="40"
                    rx="7"
                    fill={getZoneFill('OFFICER_SIDE', selectedZone === 'OFFICER_SIDE')}
                    stroke="#f8fafc"
                    strokeWidth={selectedZone === 'OFFICER_SIDE' ? 3 : 1}
                    opacity="0.92"
                  />
                  <text x="288" y="160" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="800">
                    OFFICER • BLS BAG / AED SEAL
                  </text>
                </g>

                {/* 6. REAR HOSEBED & TAILBOARD */}
                <g onClick={() => setSelectedZone('REAR_HOSEBED')} className="cursor-pointer">
                  <rect
                    x="374"
                    y="44"
                    width="62"
                    height="132"
                    rx="10"
                    fill={getZoneFill('REAR_HOSEBED', selectedZone === 'REAR_HOSEBED')}
                    stroke="#f8fafc"
                    strokeWidth={selectedZone === 'REAR_HOSEBED' ? 3 : 1}
                    opacity="0.92"
                  />
                  <text
                    x="405"
                    y="112"
                    textAnchor="middle"
                    fill="#fff"
                    fontSize="11"
                    fontWeight="800"
                    transform="rotate(-90 405 112)"
                  >
                    HOSEBED
                  </text>
                </g>
              </svg>

              {/* Quick Zone Pills Below SVG */}
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {ZONES.map((z) => {
                  const st = getZoneState(z.id);
                  return (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setSelectedZone(z.id)}
                      className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                        selectedZone === z.id
                          ? 'bg-amber-500 text-slate-950'
                          : st === 'DEFICIENT'
                          ? 'bg-rose-500/20 text-rose-300'
                          : st === 'VERIFIED'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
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
              {/* Compartment Header + 1-Tap Pass All */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/70">
                <div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white">
                    {activeZoneMeta.label}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {zoneItems.length} items in this compartment
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handlePassAllInCompartment}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400"
                >
                  <CheckCheck className="h-4 w-4" />
                  1-Tap Pass All in Compartment
                </button>
              </div>

              {/* Proper Staging Reference Photo Card */}
              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950/60">
                <div className="relative flex h-24 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-300 bg-slate-900 sm:w-36 dark:border-slate-700">
                  {activeCompartmentConfig?.stagingPhotoUrl ? (
                    <img
                      src={activeCompartmentConfig.stagingPhotoUrl}
                      alt={`${activeZoneMeta.label} proper staging reference`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center p-2 text-center text-[10px] font-bold text-slate-400">
                      <ShieldCheck className="mb-1 h-6 w-6 text-amber-400" />
                      <span>Staging Reference</span>
                      <span className="text-[9px] font-normal text-slate-500">Default Guide</span>
                    </div>
                  )}
                </div>
                <div className="flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      Proper Staging Reference (Probationary / Fill-In Guide)
                    </span>
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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

              {/* Compartment Checklist Items */}
              <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {zoneItems.map((item) => (
                  <div key={item.id} className="space-y-2 bg-white p-3.5 dark:bg-slate-900/70">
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
                      <div className="inline-flex shrink-0 rounded-lg border border-slate-300 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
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

        {/* Telemetry & Submit Bar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                Odometer (mi)
              </label>
              <input
                type="number"
                min={0}
                value={mileage}
                onChange={(e) => setMileage(Number(e.target.value))}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                Engine Hrs
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                value={engineHours}
                onChange={(e) => setEngineHours(Number(e.target.value))}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                Pump Hrs
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                value={pumpHours}
                onChange={(e) => setPumpHours(Number(e.target.value))}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                Fuel ({fuelLevelPct}%)
              </label>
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
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                Water Tank ({waterTankPct}%)
              </label>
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

          <div className="mt-4 flex flex-col items-start justify-between gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center dark:border-slate-800">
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
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Save {selectedRig?.unitDesignator ?? 'Apparatus'} Check Offline
            </button>
          </div>
        </div>
      </form>

      {/* Recent Inspection History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-5 w-5 text-amber-500" />
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            Recent Apparatus Inspections ({filteredChecks.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {filteredChecks.slice(0, 8).map((chk) => {
            const rig = rigMap.get(chk.apparatusId);
            const stn = stationMap.get(chk.stationId);
            return (
              <div
                key={chk.id}
                className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3">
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
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {rig?.unitDesignator ?? chk.apparatusId}{' '}
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {chk.checkType}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {chk.inspectorName} • {stn?.name ?? ''} •{' '}
                      {new Date(chk.submittedAt).toLocaleString()}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono-tabular text-slate-600 dark:text-slate-300">
                    {chk.mileage.toLocaleString()} mi • {chk.engineHours.toFixed(1)} eng
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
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
