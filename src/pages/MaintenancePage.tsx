import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertOctagon,
  BellRing,
  CheckCircle2,
  Clock,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
  Wrench,
} from 'lucide-react';
import {
  db,
  deleteEquipmentAsset,
  deleteHoseTestRecord,
  deleteVehicleServiceLog,
  deleteWorkOrder,
  generateId,
  saveApparatus,
  saveEquipmentAsset,
  saveHoseTestRecord,
  saveVehicleServiceLog,
  saveWorkOrder,
} from '../db/database';
import { useAppContext } from '../context/AppContext';
import { dispatchNotification } from '../services/notificationService';
import type {
  EquipmentAsset,
  EquipmentCategory,
  HoseTestRecord,
  Member,
  VehicleServiceLog,
  VehicleServiceType,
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

const NFPA_EQUIPMENT_PRESETS: Record<
  EquipmentCategory,
  { label: string; standard: string; eolYears: number; testMonths: number; freqLabel: string }
> = {
  SCBA_CYLINDER: {
    label: 'SCBA Cylinder',
    standard: 'NFPA 1852 / DOT',
    eolYears: 15,
    testMonths: 60,
    freqLabel: '5-Yr Hydro Test / 15-Yr EOL',
  },
  SCBA_PACK: {
    label: 'SCBA Pack / Regulator',
    standard: 'NFPA 1852',
    eolYears: 15,
    testMonths: 12,
    freqLabel: 'Annual Bench / Flow Test',
  },
  BUNKER_GEAR: {
    label: 'Turnout / Bunker Gear',
    standard: 'NFPA 1851',
    eolYears: 10,
    testMonths: 12,
    freqLabel: 'Annual Advanced Inspection / 10-Yr EOL',
  },
  FIRE_HOSE: {
    label: 'Fire Hose',
    standard: 'NFPA 1962',
    eolYears: 15,
    testMonths: 12,
    freqLabel: 'Annual Service Pressure Test',
  },
  GROUND_LADDER: {
    label: 'Ground Ladders',
    standard: 'NFPA 1932',
    eolYears: 20,
    testMonths: 12,
    freqLabel: 'Annual Service & Heat Sensor Test',
  },
  HAZMAT_GEAR: {
    label: 'HazMat Suit / Decon',
    standard: 'NFPA 1991 / 1994',
    eolYears: 5,
    testMonths: 6,
    freqLabel: 'Semi-Annual Pressure Test / 5-Yr EOL',
  },
  EXTRICATION_RESCUE: {
    label: 'Extrication / Rescue Tools',
    standard: 'NFPA 1936',
    eolYears: 15,
    testMonths: 12,
    freqLabel: 'Annual Hydraulic / Battery PM',
  },
  GAS_MONITOR: {
    label: 'Portable Gas Detector',
    standard: 'OSHA / NFPA 1404',
    eolYears: 5,
    testMonths: 6,
    freqLabel: 'Semi-Annual Sensor Calibration & Bump Test',
  },
};

const PORTABLE_DETECTOR_SUBTYPES = [
  'Single-Gas CO (Carbon Monoxide)',
  'Single-Gas HCN (Hydrogen Cyanide)',
  '4-Gas Standard (O2 / LEL / CO / H2S)',
  '5-Gas HazMat (O2 / LEL / CO / H2S + PID / VOC)',
  'PID Photoionization Detector (VOC)',
  'Radiation / Radiological Pager (PRD)',
  'Combustible Gas Indicator (CGI / Natural Gas)',
  'Multi-Gas Toxic (NH3 / Cl2 / SO2)',
  'Custom / Other Portable Detector',
];

const VEHICLE_SERVICE_LABELS: Record<VehicleServiceType, string> = {
  OIL_CHANGE: 'Oil & Filter Change',
  TIRES: 'Tire Replacement (NFPA 1911 7-Yr)',
  PUMP_TEST: 'Annual Pump Test (NFPA 1911)',
  AERIAL_NDT: 'Aerial NDT / Waterway Test',
  BRAKES_DOT: 'Brakes & Annual DOT Inspection',
  FLUIDS_COOLANT: 'Transmission / Coolant / DEF',
  REPAIR: 'General Fleet Repair',
};

const STATUS_BADGES: Record<WorkOrderStatus, string> = {
  OPEN: 'bg-rose-500/15 text-rose-700 border-rose-500/40 dark:text-rose-300',
  IN_PROGRESS: 'bg-sky-500/15 text-sky-700 border-sky-500/40 dark:text-sky-300',
  AWAITING_PARTS: 'bg-amber-500/15 text-amber-800 border-amber-500/40 dark:text-amber-300',
  RESOLVED: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/40 dark:text-emerald-300',
};

function addMonthsIso(baseIso: string, months: number): string {
  const d = new Date(baseIso || new Date().toISOString().slice(0, 10));
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

function daysUntil(dateIso: string): number {
  if (!dateIso) return 9999;
  const target = new Date(`${dateIso}T00:00:00`).getTime();
  const now = new Date().setHours(0, 0, 0, 0);
  return Math.round((target - now) / 86400000);
}

function evaluateAssetCompliance(asset: EquipmentAsset): {
  level: 'OVERDUE' | 'DUE_SOON' | 'COMPLIANT';
  reason: string;
} {
  const eolDays = daysUntil(asset.endOfLifeDate);
  const testDays = daysUntil(asset.nextTestDueDate);

  if (eolDays < 0) return { level: 'OVERDUE', reason: `EOL expired ${Math.abs(eolDays)}d ago` };
  if (testDays < 0) return { level: 'OVERDUE', reason: `Test overdue ${Math.abs(testDays)}d` };
  if (eolDays <= 60) return { level: 'DUE_SOON', reason: `EOL in ${eolDays}d` };
  if (testDays <= 30) return { level: 'DUE_SOON', reason: `Test due in ${testDays}d` };
  return { level: 'COMPLIANT', reason: `Next test in ${testDays}d` };
}

type MaintTab = 'WORK_ORDERS' | 'NFPA_PM' | 'VEHICLE_HISTORY' | 'HOSE_TESTING';

export function MaintenancePage() {
  const { activeStationId, activeMember, canManageFleet } = useAppContext();

  const apparatus = useLiveQuery(() => db.apparatus.toArray(), []) ?? [];
  const members = useLiveQuery(() => db.members.orderBy('seniorityRank').toArray(), []) ?? [];
  const allWorkOrders =
    useLiveQuery(() => db.workOrders.orderBy('createdAt').reverse().toArray(), []) ?? [];
  const allAssets =
    useLiveQuery(
      () =>
        db.equipmentAssets
          .toArray()
          .then((rows) => rows.sort((a, b) => a.nextTestDueDate.localeCompare(b.nextTestDueDate))),
      []
    ) ?? [];
  const allServiceLogs =
    useLiveQuery(
      () =>
        db.vehicleServiceLogs
          .toArray()
          .then((rows) => rows.sort((a, b) => b.serviceDate.localeCompare(a.serviceDate))),
      []
    ) ?? [];
  const allHoseTests =
    useLiveQuery(
      () =>
        db.hoseTestLogs
          .toArray()
          .then((rows) => rows.sort((a, b) => b.testDate.localeCompare(a.testDate))),
      []
    ) ?? [];

  const [activeTab, setActiveTab] = useState<MaintTab>('WORK_ORDERS');
  const [statusFilter, setStatusFilter] = useState<'ALL' | WorkOrderStatus>('ALL');
  const [assetMemberFilter, setAssetMemberFilter] = useState<string>('ALL');
  const [showWoForm, setShowWoForm] = useState(false);
  const [woDraft, setWoDraft] = useState<WorkOrder | null>(null);
  const [showAssetForm, setShowAssetForm] = useState(false);
  const [assetDraft, setAssetDraft] = useState<EquipmentAsset | null>(null);
  const [showServiceForm, setShowServiceForm] = useState(false);
  const [serviceDraft, setServiceDraft] = useState<VehicleServiceLog | null>(null);
  const [showHoseForm, setShowHoseForm] = useState(false);
  const [hoseDraft, setHoseDraft] = useState<HoseTestRecord | null>(null);
  const [alertFeedback, setAlertFeedback] = useState<string | null>(null);

  const rigMap = new Map(apparatus.map((a) => [a.id, a]));
  const memberMap = new Map(members.map((m) => [m.id, m]));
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

  const visibleAssets = allAssets.filter(
    (a) =>
      (activeStationId === 'ALL' || a.stationId === activeStationId) &&
      (assetMemberFilter === 'ALL' || a.assignedMemberId === assetMemberFilter)
  );
  const visibleServiceLogs = allServiceLogs.filter(
    (l) => activeStationId === 'ALL' || l.stationId === activeStationId
  );
  const visibleHoseTests = allHoseTests.filter(
    (h) => activeStationId === 'ALL' || h.stationId === activeStationId
  );

  const openWoCount = stationWorkOrders.filter((w) => w.status !== 'RESOLVED').length;
  const overdueAssetsCount = visibleAssets.filter(
    (a) => evaluateAssetCompliance(a).level === 'OVERDUE'
  ).length;
  const dueSoonAssetsCount = visibleAssets.filter(
    (a) => evaluateAssetCompliance(a).level === 'DUE_SOON'
  ).length;

  // ---------- Compliance Automation Trigger ----------

  const handleRunComplianceNotifications = async () => {
    setAlertFeedback(null);
    const flaggedByOfficer = new Map<string, string[]>();

    for (const asset of visibleAssets) {
      const check = evaluateAssetCompliance(asset);
      if (check.level === 'OVERDUE' || check.level === 'DUE_SOON') {
        const officerId = asset.complianceOfficerId || members[0]?.id || 'mem-01';
        const list = flaggedByOfficer.get(officerId) ?? [];
        list.push(`${asset.assetTag} (${asset.nfpaStandard}): ${check.reason}`);
        flaggedByOfficer.set(officerId, list);
      }
    }

    // Also flag overdue 7-year NFPA 1911 tires or overdue oil changes
    const defaultFleetOfficer = members.find((m) => m.role === 'OFFICER' || m.role === 'ADMIN');
    for (const rig of visibleRigs) {
      if (rig.tireInstalledDate) {
        const tireExpire = addMonthsIso(rig.tireInstalledDate, 84); // 7 years
        if (daysUntil(tireExpire) <= 60 && defaultFleetOfficer) {
          const list = flaggedByOfficer.get(defaultFleetOfficer.id) ?? [];
          list.push(
            `${rig.unitDesignator} Tires (NFPA 1911 7-Yr): installed ${rig.tireInstalledDate} (${
              daysUntil(tireExpire) < 0 ? 'EXPIRED' : `due in ${daysUntil(tireExpire)}d`
            })`
          );
          flaggedByOfficer.set(defaultFleetOfficer.id, list);
        }
      }
      if (
        typeof rig.lastOilChangeMileage === 'number' &&
        rig.mileage - rig.lastOilChangeMileage >= (rig.oilChangeIntervalMiles ?? 5000) &&
        defaultFleetOfficer
      ) {
        const list = flaggedByOfficer.get(defaultFleetOfficer.id) ?? [];
        list.push(`${rig.unitDesignator} Oil Change overdue (${rig.mileage.toLocaleString()} mi)`);
        flaggedByOfficer.set(defaultFleetOfficer.id, list);
      }
    }

    if (flaggedByOfficer.size === 0) {
      setAlertFeedback('All tracked NFPA equipment and fleet PM intervals are currently compliant.');
      return;
    }

    let dispatched = 0;
    for (const [officerId, alerts] of flaggedByOfficer.entries()) {
      const officer = memberMap.get(officerId);
      const recipients: Member[] = officer ? [officer] : defaultFleetOfficer ? [defaultFleetOfficer] : [];
      await dispatchNotification({
        eventType: 'COMPLIANCE_EXPIRATION_ALERT',
        title: `NFPA Compliance Alert: ${alerts.length} Item(s) Overdue or Expiring`,
        body: alerts.slice(0, 4).join(' • '),
        recipients,
      });
      dispatched += 1;
    }

    setAlertFeedback(
      `Automated compliance notifications dispatched to ${dispatched} responsible Compliance Officer(s) (verifiable in Admin → Notification Outbox Log).`
    );
  };

  // ---------- Handlers ----------

  const openNewWo = () => {
    const firstRig = visibleRigs[0] ?? apparatus[0];
    setWoDraft({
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
    setShowWoForm(true);
  };

  const handleSaveWo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!woDraft) return;
    const rig = rigMap.get(woDraft.apparatusId);
    await saveWorkOrder({ ...woDraft, stationId: rig?.stationId ?? woDraft.stationId });
    if (woDraft.priority === 'CRITICAL_OOS' && rig && canManageFleet) {
      await saveApparatus({
        ...rig,
        status: 'OUT_OF_SERVICE',
        statusNote: `OOS Work Order: ${woDraft.title}`,
      });
    }
    setShowWoForm(false);
    setWoDraft(null);
  };

  const openNewAsset = () => {
    const today = new Date().toISOString().slice(0, 10);
    const preset = NFPA_EQUIPMENT_PRESETS.SCBA_CYLINDER;
    setAssetDraft({
      id: generateId('eq'),
      stationId: activeStationId === 'ALL' ? 'stn-1' : activeStationId,
      assetTag: '',
      name: '',
      category: 'SCBA_CYLINDER',
      detectorSubtype: undefined,
      nfpaStandard: preset.standard,
      serialNumber: '',
      assignedType: 'APPARATUS',
      assignedApparatusId: visibleRigs[0]?.id ?? apparatus[0]?.id,
      assignedMemberId: undefined,
      assignedDate: today,
      assignedTo: visibleRigs[0]?.unitDesignator ?? 'Station 1',
      manufactureDate: today,
      endOfLifeDate: addMonthsIso(today, preset.eolYears * 12),
      lastTestDate: today,
      nextTestDueDate: addMonthsIso(today, preset.testMonths),
      testFrequencyLabel: preset.freqLabel,
      complianceOfficerId: members.find((m) => m.role === 'OFFICER')?.id ?? members[0]?.id ?? 'mem-02',
      status: 'COMPLIANT',
      notes: '',
      updatedAt: new Date().toISOString(),
    });
    setShowAssetForm(true);
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetDraft) return;
    const check = evaluateAssetCompliance(assetDraft);
    await saveEquipmentAsset({ ...assetDraft, status: check.level });
    setShowAssetForm(false);
    setAssetDraft(null);
  };

  const handleLogAssetTestPassed = async (asset: EquipmentAsset) => {
    const today = new Date().toISOString().slice(0, 10);
    const preset = NFPA_EQUIPMENT_PRESETS[asset.category];
    const nextDue = addMonthsIso(today, preset.testMonths);
    await saveEquipmentAsset({
      ...asset,
      lastTestDate: today,
      nextTestDueDate: nextDue,
      status: 'COMPLIANT',
    });
  };

  const openNewServiceLog = () => {
    const firstRig = visibleRigs[0] ?? apparatus[0];
    const today = new Date().toISOString().slice(0, 10);
    setServiceDraft({
      id: generateId('vsl'),
      apparatusId: firstRig?.id ?? '',
      stationId: firstRig?.stationId ?? 'stn-1',
      serviceType: 'OIL_CHANGE',
      serviceDate: today,
      mileageAtService: firstRig?.mileage ?? 0,
      engineHoursAtService: firstRig?.engineHours ?? 0,
      nextDueDate: addMonthsIso(today, 6),
      nextDueMileage: (firstRig?.mileage ?? 0) + 5000,
      vendor: 'Station Fleet Shop',
      costUsd: 0,
      performedBy: activeMember ? `${activeMember.rank} ${activeMember.lastName}` : 'EVT Shop',
      notes: '',
      updatedAt: new Date().toISOString(),
    });
    setShowServiceForm(true);
  };

  const handleSaveServiceLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceDraft) return;
    const rig = rigMap.get(serviceDraft.apparatusId);
    await saveVehicleServiceLog({
      ...serviceDraft,
      stationId: rig?.stationId ?? serviceDraft.stationId,
    });
    setShowServiceForm(false);
    setServiceDraft(null);
  };

  const openNewHoseTest = () => {
    const firstRig = visibleRigs[0] ?? apparatus[0];
    setHoseDraft({
      id: generateId('ht'),
      stationId: firstRig?.stationId ?? 'stn-1',
      apparatusId: firstRig?.id ?? '',
      hoseId: `H-175-${String(allHoseTests.length + 10).padStart(2, '0')}`,
      diameterInches: '1.75',
      lengthFt: 50,
      couplingType: '1.5" NST',
      testDate: new Date().toISOString().slice(0, 10),
      testPsi: 300,
      result: 'PASS',
      failureReason: '',
      testedBy: activeMember ? `${activeMember.rank} ${activeMember.lastName}` : 'Station Crew',
      updatedAt: new Date().toISOString(),
    });
    setShowHoseForm(true);
  };

  const handleSaveHoseTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hoseDraft) return;
    const rig = rigMap.get(hoseDraft.apparatusId);
    await saveHoseTestRecord({
      ...hoseDraft,
      stationId: rig?.stationId ?? hoseDraft.stationId,
    });
    setShowHoseForm(false);
    setHoseDraft(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#C81E1E] dark:text-amber-400">
            <Wrench className="h-4 w-4" />
            <span>Work Orders, NFPA Equipment Lifecycle &amp; Fleet PM History</span>
          </div>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-[#0F172A] dark:text-white">
            Maintenance &amp; Compliance PM
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRunComplianceNotifications()}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C81E1E]/40 bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#991B1B] hover:bg-[#FEE2E2] dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
          >
            <BellRing className="h-4 w-4" />
            Notify Compliance Officers ({overdueAssetsCount + dueSoonAssetsCount})
          </button>

          {activeTab === 'WORK_ORDERS' && (
            <button
              type="button"
              onClick={openNewWo}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#C81E1E] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#B91C1C]"
            >
              <Plus className="h-4 w-4" /> New Work Order
            </button>
          )}
          {activeTab === 'NFPA_PM' && (
            <button
              type="button"
              onClick={openNewAsset}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#C81E1E] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#B91C1C]"
            >
              <Plus className="h-4 w-4" /> Track NFPA Asset
            </button>
          )}
          {activeTab === 'VEHICLE_HISTORY' && (
            <button
              type="button"
              onClick={openNewServiceLog}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#C81E1E] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#B91C1C]"
            >
              <Plus className="h-4 w-4" /> Log Fleet Service
            </button>
          )}
          {activeTab === 'HOSE_TESTING' && (
            <button
              type="button"
              onClick={openNewHoseTest}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#C81E1E] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#B91C1C]"
            >
              <Plus className="h-4 w-4" /> Log Hose Section Test
            </button>
          )}
        </div>
      </div>

      {/* Module Sub-Tabs */}
      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#C6D4DE] bg-white p-1.5 dark:border-[#263B4D] dark:bg-[#182633]">
        <button
          type="button"
          onClick={() => setActiveTab('WORK_ORDERS')}
          className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'WORK_ORDERS'
              ? 'bg-[#182633] text-white dark:bg-amber-500 dark:text-slate-950'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#121D27]'
          }`}
        >
          <Wrench className="h-4 w-4" />
          Work Orders ({openWoCount} Open)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('NFPA_PM')}
          className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'NFPA_PM'
              ? 'bg-[#182633] text-white dark:bg-amber-500 dark:text-slate-950'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#121D27]'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          NFPA Equipment PM &amp; EOL ({visibleAssets.length})
          {overdueAssetsCount > 0 && (
            <span className="font-mono-tabular rounded-full bg-rose-600 px-1.5 py-0.2 text-[10px] font-black text-white">
              {overdueAssetsCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('VEHICLE_HISTORY')}
          className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'VEHICLE_HISTORY'
              ? 'bg-[#182633] text-white dark:bg-amber-500 dark:text-slate-950'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#121D27]'
          }`}
        >
          <Truck className="h-4 w-4" />
          Vehicle Maintenance History ({visibleServiceLogs.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('HOSE_TESTING')}
          className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'HOSE_TESTING'
              ? 'bg-[#182633] text-white dark:bg-amber-500 dark:text-slate-950'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#121D27]'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          Hose Testing — NFPA 1962 ({visibleHoseTests.length})
        </button>
      </div>

      {alertFeedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-bold text-emerald-900 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{alertFeedback}</span>
        </div>
      )}

      {/* ==================== TAB 1: WORK ORDERS ==================== */}
      {activeTab === 'WORK_ORDERS' && (
        <div className="space-y-5">
          {showWoForm && woDraft && (
            <form
              onSubmit={handleSaveWo}
              className="rounded-2xl border border-amber-500/40 bg-white p-5 shadow-sm dark:bg-[#182633]"
            >
              <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-amber-400">
                Log Fleet Deficiency / Work Order
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Issue Title</label>
                  <input
                    type="text"
                    required
                    value={woDraft.title}
                    onChange={(e) => setWoDraft({ ...woDraft, title: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Apparatus</label>
                  <select
                    value={woDraft.apparatusId}
                    onChange={(e) => setWoDraft({ ...woDraft, apparatusId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  >
                    {visibleRigs.map((r) => (
                      <option key={r.id} value={r.id}>{r.unitDesignator}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Priority</label>
                  <select
                    value={woDraft.priority}
                    onChange={(e) => setWoDraft({ ...woDraft, priority: e.target.value as WorkOrderPriority })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  >
                    <option value="ROUTINE">Routine</option>
                    <option value="HIGH">High Priority</option>
                    <option value="CRITICAL_OOS">Critical (Places Rig OOS)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Category</label>
                  <select
                    value={woDraft.category}
                    onChange={(e) => setWoDraft({ ...woDraft, category: e.target.value as WorkOrderCategory })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Assigned Shop / EVT</label>
                  <input
                    type="text"
                    value={woDraft.assignedVendor}
                    onChange={(e) => setWoDraft({ ...woDraft, assignedVendor: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Description</label>
                  <input
                    type="text"
                    value={woDraft.description}
                    onChange={(e) => setWoDraft({ ...woDraft, description: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowWoForm(false)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:border-[#334E61] dark:text-slate-300"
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

          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'OPEN', 'IN_PROGRESS', 'AWAITING_PARTS', 'RESOLVED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-[4px] px-3 py-1.5 text-xs font-bold transition ${
                  statusFilter === st
                    ? 'bg-[#182633] text-white dark:bg-amber-500 dark:text-slate-950'
                    : 'border border-[#C6D4DE] bg-white text-slate-600 hover:bg-slate-100 dark:border-[#263B4D] dark:bg-[#182633] dark:text-slate-300'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {filteredWorkOrders.map((wo) => {
              const rig = rigMap.get(wo.apparatusId);
              return (
                <div
                  key={wo.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-[#C6D4DE] bg-white p-4 shadow-sm lg:flex-row lg:items-center dark:border-[#263B4D] dark:bg-[#182633]"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tabular rounded bg-[#E7EFF4] px-2 py-0.5 text-xs font-black text-[#182633] dark:bg-[#121D27] dark:text-amber-400">
                        {rig?.unitDesignator ?? wo.apparatusId}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_BADGES[wo.status]}`}>
                        {wo.status.replace('_', ' ')}
                      </span>
                      {wo.priority === 'CRITICAL_OOS' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                          <AlertOctagon className="h-3 w-3" /> Critical OOS
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-extrabold text-[#0F172A] dark:text-white">{wo.title}</h4>
                    {wo.description && <p className="text-xs text-slate-600 dark:text-slate-300">{wo.description}</p>}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span>Vendor: <strong>{wo.assignedVendor}</strong></span>
                      <span>•</span>
                      <span>Reported by {wo.reportedBy}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {new Date(wo.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Update work order status"
                      value={wo.status}
                      onChange={(e) => void saveWorkOrder({ ...wo, status: e.target.value as WorkOrderStatus })}
                      className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-bold dark:border-[#334E61] dark:bg-[#121D27]"
                    >
                      <option value="OPEN">Open</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="AWAITING_PARTS">Awaiting Parts</option>
                      <option value="RESOLVED">Resolved</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Delete this work order?')) {
                          void deleteWorkOrder(wo.id, wo.apparatusId);
                        }
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: NFPA EQUIPMENT PM & LIFECYCLE ==================== */}
      {activeTab === 'NFPA_PM' && (
        <div className="space-y-5">
          {/* View Gear Assigned to Individual Firefighter Filter */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#C6D4DE] bg-white px-4 py-3 sm:flex-row sm:items-center dark:border-[#263B4D] dark:bg-[#182633]">
            <div className="text-xs">
              <div className="font-extrabold uppercase tracking-wider text-[#334E61] dark:text-[#8FB5C9]">
                View Equipment by Firefighter / Member
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Inspect all PPE, SCBA, and portable detectors assigned to a specific employee with assignment &amp; service dates.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Filter equipment by firefighter"
                value={assetMemberFilter}
                onChange={(e) => setAssetMemberFilter(e.target.value)}
                className="rounded-[4px] border border-[#B5C7D3] bg-[#F4F6F8] px-3 py-1.5 text-xs font-bold text-[#0F172A] dark:border-[#334E61] dark:bg-[#121D27] dark:text-slate-100"
              >
                <option value="ALL">All Department Equipment ({allAssets.length})</option>
                {members
                  .filter((m) => m.isActive)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.rank} {m.firstName} {m.lastName} (#{m.badgeNumber})
                    </option>
                  ))}
              </select>
              {assetMemberFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setAssetMemberFilter('ALL')}
                  className="rounded-[4px] border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-600 dark:border-[#334E61] dark:text-slate-300"
                >
                  Show All
                </button>
              )}
            </div>
          </div>

          {showAssetForm && assetDraft && (
            <form
              onSubmit={handleSaveAsset}
              className="rounded-2xl border border-amber-500/40 bg-white p-5 shadow-sm dark:bg-[#182633]"
            >
              <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-amber-400">
                Track NFPA Equipment Asset (Hydro / Inspection / End-of-Life)
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    Equipment Category (Auto-fills NFPA)
                  </label>
                  <select
                    value={assetDraft.category}
                    onChange={(e) => {
                      const cat = e.target.value as EquipmentCategory;
                      const preset = NFPA_EQUIPMENT_PRESETS[cat];
                      setAssetDraft({
                        ...assetDraft,
                        category: cat,
                        detectorSubtype:
                          cat === 'GAS_MONITOR' ? PORTABLE_DETECTOR_SUBTYPES[2] : undefined,
                        nfpaStandard: preset.standard,
                        testFrequencyLabel: preset.freqLabel,
                        endOfLifeDate: addMonthsIso(assetDraft.manufactureDate, preset.eolYears * 12),
                        nextTestDueDate: addMonthsIso(assetDraft.lastTestDate, preset.testMonths),
                      });
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  >
                    {(Object.keys(NFPA_EQUIPMENT_PRESETS) as EquipmentCategory[]).map((k) => (
                      <option key={k} value={k}>
                        {NFPA_EQUIPMENT_PRESETS[k].label} ({NFPA_EQUIPMENT_PRESETS[k].standard})
                      </option>
                    ))}
                  </select>
                </div>
                {assetDraft.category === 'GAS_MONITOR' && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-bold uppercase text-amber-600 dark:text-amber-400">
                      Portable Detector Type / Gas Configuration
                    </label>
                    <select
                      value={assetDraft.detectorSubtype ?? PORTABLE_DETECTOR_SUBTYPES[2]}
                      onChange={(e) =>
                        setAssetDraft({ ...assetDraft, detectorSubtype: e.target.value })
                      }
                      className="w-full rounded-lg border border-amber-500/50 bg-amber-500/5 px-3 py-2 text-sm font-semibold dark:bg-[#121D27]"
                    >
                      {PORTABLE_DETECTOR_SUBTYPES.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Asset Tag / ID</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., CYL-105, PPE-118"
                    value={assetDraft.assetTag}
                    onChange={(e) => setAssetDraft({ ...assetDraft, assetTag: e.target.value })}
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Asset Description</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Scott 4500 PSI Carbon Cylinder"
                    value={assetDraft.name}
                    onChange={(e) => setAssetDraft({ ...assetDraft, name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Manufacture Date</label>
                  <input
                    type="date"
                    required
                    value={assetDraft.manufactureDate}
                    onChange={(e) => {
                      const mfg = e.target.value;
                      const preset = NFPA_EQUIPMENT_PRESETS[assetDraft.category];
                      setAssetDraft({
                        ...assetDraft,
                        manufactureDate: mfg,
                        endOfLifeDate: addMonthsIso(mfg, preset.eolYears * 12),
                      });
                    }}
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">End-of-Life (EOL) Date</label>
                  <input
                    type="date"
                    required
                    value={assetDraft.endOfLifeDate}
                    onChange={(e) => setAssetDraft({ ...assetDraft, endOfLifeDate: e.target.value })}
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Next Hydro / Test Due</label>
                  <input
                    type="date"
                    required
                    value={assetDraft.nextTestDueDate}
                    onChange={(e) => setAssetDraft({ ...assetDraft, nextTestDueDate: e.target.value })}
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    Responsible Compliance Officer
                  </label>
                  <select
                    value={assetDraft.complianceOfficerId}
                    onChange={(e) => setAssetDraft({ ...assetDraft, complianceOfficerId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.rank} {m.firstName} {m.lastName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    Assign To Type
                  </label>
                  <select
                    value={assetDraft.assignedType ?? 'APPARATUS'}
                    onChange={(e) => {
                      const nextType = e.target.value as 'APPARATUS' | 'MEMBER' | 'STATION';
                      if (nextType === 'MEMBER') {
                        const first = members[0];
                        setAssetDraft({
                          ...assetDraft,
                          assignedType: 'MEMBER',
                          assignedMemberId: first?.id,
                          assignedApparatusId: undefined,
                          assignedTo: first
                            ? `${first.rank} ${first.firstName} ${first.lastName}`
                            : '',
                        });
                      } else if (nextType === 'APPARATUS') {
                        const rig = apparatus[0];
                        setAssetDraft({
                          ...assetDraft,
                          assignedType: 'APPARATUS',
                          assignedApparatusId: rig?.id,
                          assignedMemberId: undefined,
                          assignedTo: rig?.unitDesignator ?? '',
                        });
                      } else {
                        setAssetDraft({
                          ...assetDraft,
                          assignedType: 'STATION',
                          assignedApparatusId: undefined,
                          assignedMemberId: undefined,
                          assignedTo: 'Station Reserve / Quartermaster',
                        });
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  >
                    <option value="APPARATUS">Apparatus / Vehicle</option>
                    <option value="MEMBER">Firefighter / Employee</option>
                    <option value="STATION">Station Reserve</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    {assetDraft.assignedType === 'MEMBER'
                      ? 'Select Firefighter'
                      : assetDraft.assignedType === 'APPARATUS'
                      ? 'Select Apparatus'
                      : 'Location / Reserve'}
                  </label>
                  {assetDraft.assignedType === 'MEMBER' ? (
                    <select
                      value={assetDraft.assignedMemberId ?? ''}
                      onChange={(e) => {
                        const m = memberMap.get(e.target.value);
                        setAssetDraft({
                          ...assetDraft,
                          assignedMemberId: e.target.value,
                          assignedTo: m ? `${m.rank} ${m.firstName} ${m.lastName}` : '',
                        });
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                    >
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.rank} {m.firstName} {m.lastName} (#{m.badgeNumber})
                        </option>
                      ))}
                    </select>
                  ) : assetDraft.assignedType === 'APPARATUS' ? (
                    <select
                      value={assetDraft.assignedApparatusId ?? ''}
                      onChange={(e) => {
                        const r = rigMap.get(e.target.value);
                        setAssetDraft({
                          ...assetDraft,
                          assignedApparatusId: e.target.value,
                          assignedTo: r?.unitDesignator ?? '',
                        });
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                    >
                      {apparatus.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.unitDesignator} ({r.type})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={assetDraft.assignedTo}
                      onChange={(e) => setAssetDraft({ ...assetDraft, assignedTo: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                    />
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    Date of Assignment
                  </label>
                  <input
                    type="date"
                    value={assetDraft.assignedDate ?? ''}
                    onChange={(e) => setAssetDraft({ ...assetDraft, assignedDate: e.target.value })}
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Notes</label>
                  <input
                    type="text"
                    value={assetDraft.notes}
                    onChange={(e) => setAssetDraft({ ...assetDraft, notes: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAssetForm(false)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:border-[#334E61] dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  Save NFPA Asset
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {visibleAssets.map((asset) => {
              const check = evaluateAssetCompliance(asset);
              const officer = memberMap.get(asset.complianceOfficerId);
              return (
                <div
                  key={asset.id}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 shadow-sm lg:flex-row lg:items-center ${
                    check.level === 'OVERDUE'
                      ? 'border-rose-500/50 bg-rose-500/5 dark:bg-rose-950/20'
                      : check.level === 'DUE_SOON'
                      ? 'border-amber-500/50 bg-amber-500/5 dark:bg-amber-950/15'
                      : 'border-[#C6D4DE] bg-white dark:border-[#263B4D] dark:bg-[#182633]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tabular rounded bg-[#182633] px-2 py-0.5 text-xs font-black text-amber-400 dark:bg-[#121D27]">
                        {asset.assetTag}
                      </span>
                      <span className="rounded bg-[#E7EFF4] px-2 py-0.5 text-[10px] font-bold uppercase text-[#182633] dark:bg-[#121D27] dark:text-[#8FB5C9]">
                        {asset.nfpaStandard}
                      </span>
                      {asset.detectorSubtype && (
                        <span className="rounded bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-800 dark:text-sky-300">
                          {asset.detectorSubtype}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                          check.level === 'OVERDUE'
                            ? 'bg-rose-600 text-white'
                            : check.level === 'DUE_SOON'
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {check.level.replace('_', ' ')} • {check.reason}
                      </span>
                    </div>

                    <h4 className="text-sm font-extrabold text-[#0F172A] dark:text-white">
                      {asset.name}
                    </h4>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                      <span>
                        Assigned: <strong>{asset.assignedTo}</strong>
                        {asset.assignedDate && (
                          <span className="font-mono-tabular text-[11px] text-slate-500">
                            {' '}(since {asset.assignedDate})
                          </span>
                        )}
                      </span>
                      <span>•</span>
                      <span className="font-mono-tabular">Last Service: {asset.lastTestDate}</span>
                      <span>•</span>
                      <span className="font-mono-tabular">Mfg: {asset.manufactureDate}</span>
                      <span>•</span>
                      <span className="font-mono-tabular font-bold text-rose-700 dark:text-rose-300">
                        EOL: {asset.endOfLifeDate}
                      </span>
                      <span>•</span>
                      <span className="font-mono-tabular font-bold">
                        Next Test: {asset.nextTestDueDate}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {asset.testFrequencyLabel} • Compliance Officer:{' '}
                      <strong>
                        {officer ? `${officer.rank} ${officer.firstName} ${officer.lastName}` : 'Unassigned'}
                      </strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleLogAssetTestPassed(asset)}
                      className="inline-flex items-center gap-1 rounded-[4px] bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Log Test Passed
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Remove ${asset.assetTag}?`)) {
                          void deleteEquipmentAsset(asset.id);
                        }
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: VEHICLE MAINTENANCE HISTORY & FLEET PM ==================== */}
      {activeTab === 'VEHICLE_HISTORY' && (
        <div className="space-y-5">
          {/* Per-Apparatus PM Status Strip (Oil Change & NFPA 1911 7-Yr Tire Age) */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibleRigs.map((rig) => {
              const oilInterval = rig.oilChangeIntervalMiles ?? 5000;
              const milesSinceOil =
                typeof rig.lastOilChangeMileage === 'number'
                  ? rig.mileage - rig.lastOilChangeMileage
                  : null;
              const oilDueSoon = milesSinceOil !== null && milesSinceOil >= oilInterval - 750;
              const tireExpire = rig.tireInstalledDate
                ? addMonthsIso(rig.tireInstalledDate, 84)
                : null;
              const tireDays = tireExpire ? daysUntil(tireExpire) : 9999;

              return (
                <div
                  key={rig.id}
                  className="rounded-xl border border-[#C6D4DE] bg-white p-4 shadow-sm dark:border-[#263B4D] dark:bg-[#182633]"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-black text-[#0F172A] dark:text-white">
                      {rig.unitDesignator}{' '}
                      <span className="font-mono-tabular text-xs font-normal text-slate-500">
                        ({rig.mileage.toLocaleString()} mi • {rig.engineHours.toFixed(1)} hrs)
                      </span>
                    </h4>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                    <div
                      className={`rounded-lg border p-2.5 ${
                        oilDueSoon
                          ? 'border-amber-500/50 bg-amber-500/10'
                          : 'border-slate-200 bg-[#F4F6F8] dark:border-[#263B4D] dark:bg-[#121D27]'
                      }`}
                    >
                      <div className="text-[10px] font-bold uppercase text-slate-500">Last Oil Change</div>
                      <div className="font-mono-tabular mt-0.5 font-bold text-[#0F172A] dark:text-white">
                        {rig.lastOilChangeDate || 'Not logged'}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-slate-500">
                        {milesSinceOil !== null
                          ? `${milesSinceOil.toLocaleString()} / ${oilInterval.toLocaleString()} mi`
                          : 'Log mileage'}
                      </div>
                    </div>
                    <div
                      className={`rounded-lg border p-2.5 ${
                        tireDays < 0
                          ? 'border-rose-500/50 bg-rose-500/10'
                          : tireDays <= 90
                          ? 'border-amber-500/50 bg-amber-500/10'
                          : 'border-slate-200 bg-[#F4F6F8] dark:border-[#263B4D] dark:bg-[#121D27]'
                      }`}
                    >
                      <div className="text-[10px] font-bold uppercase text-slate-500">
                        Tires (NFPA 1911 7-Yr)
                      </div>
                      <div className="font-mono-tabular mt-0.5 font-bold text-[#0F172A] dark:text-white">
                        {rig.tireInstalledDate || 'Not logged'}
                      </div>
                      <div
                        className={`font-mono-tabular text-[11px] font-bold ${
                          tireDays < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500'
                        }`}
                      >
                        {tireExpire
                          ? tireDays < 0
                            ? `EXPIRED (${tireExpire})`
                            : `Retire ${tireExpire}`
                          : 'Log install date'}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {showServiceForm && serviceDraft && (
            <form
              onSubmit={handleSaveServiceLog}
              className="rounded-2xl border border-amber-500/40 bg-white p-5 shadow-sm dark:bg-[#182633]"
            >
              <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-amber-400">
                Log Vehicle Maintenance / Service History
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Apparatus</label>
                  <select
                    value={serviceDraft.apparatusId}
                    onChange={(e) => {
                      const r = rigMap.get(e.target.value);
                      setServiceDraft({
                        ...serviceDraft,
                        apparatusId: e.target.value,
                        mileageAtService: r?.mileage ?? serviceDraft.mileageAtService,
                        engineHoursAtService: r?.engineHours ?? serviceDraft.engineHoursAtService,
                      });
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  >
                    {visibleRigs.map((r) => (
                      <option key={r.id} value={r.id}>{r.unitDesignator}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Service Type</label>
                  <select
                    value={serviceDraft.serviceType}
                    onChange={(e) =>
                      setServiceDraft({
                        ...serviceDraft,
                        serviceType: e.target.value as VehicleServiceType,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  >
                    {(Object.keys(VEHICLE_SERVICE_LABELS) as VehicleServiceType[]).map((k) => (
                      <option key={k} value={k}>{VEHICLE_SERVICE_LABELS[k]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Service Date</label>
                  <input
                    type="date"
                    required
                    value={serviceDraft.serviceDate}
                    onChange={(e) => setServiceDraft({ ...serviceDraft, serviceDate: e.target.value })}
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Mileage at Service</label>
                  <input
                    type="number"
                    min={0}
                    value={serviceDraft.mileageAtService}
                    onChange={(e) =>
                      setServiceDraft({ ...serviceDraft, mileageAtService: Number(e.target.value) })
                    }
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Vendor / Shop</label>
                  <input
                    type="text"
                    value={serviceDraft.vendor}
                    onChange={(e) => setServiceDraft({ ...serviceDraft, vendor: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Cost (USD)</label>
                  <input
                    type="number"
                    min={0}
                    value={serviceDraft.costUsd ?? 0}
                    onChange={(e) => setServiceDraft({ ...serviceDraft, costUsd: Number(e.target.value) })}
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Service Notes</label>
                  <input
                    type="text"
                    placeholder="Parts replaced, tire DOT codes, oil weight, pump GPM pass..."
                    value={serviceDraft.notes}
                    onChange={(e) => setServiceDraft({ ...serviceDraft, notes: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowServiceForm(false)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:border-[#334E61] dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  Save Service Record
                </button>
              </div>
            </form>
          )}

          {/* Service History Table */}
          <div className="overflow-x-auto rounded-2xl border border-[#C6D4DE] bg-white shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-3 py-3">Apparatus</th>
                  <th className="px-3 py-3">Service Type</th>
                  <th className="px-3 py-3 text-right">Mileage</th>
                  <th className="px-3 py-3">Vendor &amp; Notes</th>
                  <th className="px-3 py-3 text-right">Cost</th>
                  <th className="px-3 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#263B4D]">
                {visibleServiceLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-[#121D27]/60">
                    <td className="font-mono-tabular px-4 py-3 font-bold text-[#0F172A] dark:text-white">
                      {log.serviceDate}
                    </td>
                    <td className="px-3 py-3 font-bold text-[#182633] dark:text-amber-400">
                      {rigMap.get(log.apparatusId)?.unitDesignator ?? log.apparatusId}
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-700 dark:text-slate-200">
                      {VEHICLE_SERVICE_LABELS[log.serviceType]}
                    </td>
                    <td className="font-mono-tabular px-3 py-3 text-right font-semibold">
                      {log.mileageAtService.toLocaleString()} mi
                    </td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                      <div className="font-semibold">{log.vendor}</div>
                      <div className="text-[11px] text-slate-500">{log.notes}</div>
                    </td>
                    <td className="font-mono-tabular px-3 py-3 text-right font-semibold">
                      {log.costUsd ? `$${log.costUsd.toLocaleString()}` : '—'}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void deleteVehicleServiceLog(log.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: NFPA 1962 HOSE TESTING WORKSHEET ==================== */}
      {activeTab === 'HOSE_TESTING' && (
        <div className="space-y-5">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#C6D4DE] bg-white p-4 dark:border-[#263B4D] dark:bg-[#182633]">
              <div className="text-[11px] font-bold uppercase text-slate-500">Sections Tested</div>
              <div className="font-mono-tabular mt-1 text-2xl font-black text-[#0F172A] dark:text-white">
                {visibleHoseTests.length}
              </div>
            </div>
            <div className="rounded-xl border border-[#C6D4DE] bg-white p-4 dark:border-[#263B4D] dark:bg-[#182633]">
              <div className="text-[11px] font-bold uppercase text-slate-500">Total Footage</div>
              <div className="font-mono-tabular mt-1 text-2xl font-black text-sky-600 dark:text-sky-400">
                {visibleHoseTests.reduce((s, h) => s + h.lengthFt, 0).toLocaleString()} ft
              </div>
            </div>
            <div className="rounded-xl border border-[#C6D4DE] bg-white p-4 dark:border-[#263B4D] dark:bg-[#182633]">
              <div className="text-[11px] font-bold uppercase text-emerald-600">Passed</div>
              <div className="font-mono-tabular mt-1 text-2xl font-black text-emerald-600 dark:text-emerald-400">
                {visibleHoseTests.filter((h) => h.result === 'PASS').length}
              </div>
            </div>
            <div className="rounded-xl border border-[#C6D4DE] bg-white p-4 dark:border-[#263B4D] dark:bg-[#182633]">
              <div className="text-[11px] font-bold uppercase text-rose-600">Failed / OOS</div>
              <div className="font-mono-tabular mt-1 text-2xl font-black text-rose-600 dark:text-rose-400">
                {visibleHoseTests.filter((h) => h.result === 'FAIL').length}
              </div>
            </div>
          </div>

          {showHoseForm && hoseDraft && (
            <form
              onSubmit={handleSaveHoseTest}
              className="rounded-2xl border border-amber-500/40 bg-white p-5 shadow-sm dark:bg-[#182633]"
            >
              <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-amber-400">
                Log NFPA 1962 Annual Hose Service Test
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Hose Section ID</label>
                  <input
                    type="text"
                    required
                    value={hoseDraft.hoseId}
                    onChange={(e) => setHoseDraft({ ...hoseDraft, hoseId: e.target.value })}
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Apparatus</label>
                  <select
                    value={hoseDraft.apparatusId}
                    onChange={(e) => setHoseDraft({ ...hoseDraft, apparatusId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  >
                    {visibleRigs.map((r) => (
                      <option key={r.id} value={r.id}>{r.unitDesignator}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Diameter (in)</label>
                  <select
                    value={hoseDraft.diameterInches}
                    onChange={(e) => {
                      const d = e.target.value as HoseTestRecord['diameterInches'];
                      const isLdh = d === '4.0' || d === '5.0';
                      setHoseDraft({
                        ...hoseDraft,
                        diameterInches: d,
                        testPsi: isLdh ? 200 : 300,
                        lengthFt: isLdh ? 100 : 50,
                        couplingType: isLdh ? `${d}" Storz` : '1.5" / 2.5" NST',
                      });
                    }}
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-[#334E61] dark:bg-[#121D27]"
                  >
                    <option value="1.0">1.0&quot; Booster / Wildland</option>
                    <option value="1.75">1.75&quot; Attack</option>
                    <option value="2.5">2.5&quot; Attack / Supply</option>
                    <option value="3.0">3.0&quot; Supply</option>
                    <option value="4.0">4.0&quot; LDH Supply</option>
                    <option value="5.0">5.0&quot; LDH Supply</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Length (ft)</label>
                    <input
                      type="number"
                      min={10}
                      step={5}
                      value={hoseDraft.lengthFt}
                      onChange={(e) => setHoseDraft({ ...hoseDraft, lengthFt: Number(e.target.value) })}
                      className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-sm font-bold dark:border-[#334E61] dark:bg-[#121D27]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Test PSI</label>
                    <input
                      type="number"
                      min={100}
                      step={50}
                      value={hoseDraft.testPsi}
                      onChange={(e) => setHoseDraft({ ...hoseDraft, testPsi: Number(e.target.value) })}
                      className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-sm font-bold dark:border-[#334E61] dark:bg-[#121D27]"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Test Date</label>
                  <input
                    type="date"
                    required
                    value={hoseDraft.testDate}
                    onChange={(e) => setHoseDraft({ ...hoseDraft, testDate: e.target.value })}
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Result</label>
                  <select
                    value={hoseDraft.result}
                    onChange={(e) =>
                      setHoseDraft({ ...hoseDraft, result: e.target.value as 'PASS' | 'FAIL' })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-[#334E61] dark:bg-[#121D27]"
                  >
                    <option value="PASS">PASS (3-Min Hold Verified)</option>
                    <option value="FAIL">FAIL (Remove from Service)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    Failure Reason / Coupling Notes
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Coupling slippage, pinhole jacket leak..."
                    value={hoseDraft.failureReason ?? ''}
                    onChange={(e) => setHoseDraft({ ...hoseDraft, failureReason: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowHoseForm(false)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:border-[#334E61] dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  Save Hose Test
                </button>
              </div>
            </form>
          )}

          {/* Hose Testing Worksheet Table */}
          <div className="overflow-x-auto rounded-2xl border border-[#C6D4DE] bg-white shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                  <th className="px-4 py-3">Hose ID</th>
                  <th className="px-3 py-3">Apparatus</th>
                  <th className="px-3 py-3">Size &amp; Coupling</th>
                  <th className="px-3 py-3 text-right">Test PSI</th>
                  <th className="px-3 py-3">Test Date</th>
                  <th className="px-3 py-3">Result</th>
                  <th className="px-3 py-3">Tested By / Notes</th>
                  <th className="px-3 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#263B4D]">
                {visibleHoseTests.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50 dark:hover:bg-[#121D27]/60">
                    <td className="font-mono-tabular px-4 py-3 font-black text-[#0F172A] dark:text-white">
                      {h.hoseId}
                    </td>
                    <td className="px-3 py-3 font-bold text-[#182633] dark:text-amber-400">
                      {rigMap.get(h.apparatusId)?.unitDesignator ?? h.apparatusId}
                    </td>
                    <td className="font-mono-tabular px-3 py-3 font-semibold">
                      {h.diameterInches}&quot; × {h.lengthFt}ft ({h.couplingType})
                    </td>
                    <td className="font-mono-tabular px-3 py-3 text-right font-bold">
                      {h.testPsi} PSI
                    </td>
                    <td className="font-mono-tabular px-3 py-3">{h.testDate}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                          h.result === 'PASS'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {h.result}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                      <div className="font-semibold">{h.testedBy}</div>
                      {h.failureReason && (
                        <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                          {h.failureReason}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void deleteHoseTestRecord(h.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
