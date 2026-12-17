import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import * as XLSX from 'xlsx';
import {
  Activity,
  BarChart3,
  Building2,
  Check,
  ClipboardCheck,
  Clock,
  Copy,
  DollarSign,
  Download,
  FileSpreadsheet,
  Filter,
  Flame,
  GraduationCap,
  Printer,
  RotateCcw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { db } from '../db/database';
import { useAppContext } from '../context/AppContext';
import { MetricRail } from '../components/ui/MetricRail';
import {
  NERIS_INCIDENT_TYPES,
  type EquipmentCategory,
  type NerisIncident,
  type NerisIncidentType,
} from '../types/models';

type ReportView =
  | 'EXECUTIVE'
  | 'CALL_ANALYSIS'
  | 'STIPEND'
  | 'FLEET_COMPLIANCE'
  | 'NFPA_COMPLIANCE'
  | 'TRAINING_CE';

type CallCategoryKey = 'FIRE' | 'RESCUE' | 'HAZMAT' | 'EMS_ASSIST' | 'SERVICE_ALARM';

const CALL_CATEGORY_META: Record<
  CallCategoryKey,
  { label: string; barClass: string; badgeClass: string }
> = {
  FIRE: {
    label: 'Fire Suppression',
    barClass: 'bg-[#C81E1E]',
    badgeClass:
      'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200',
  },
  RESCUE: {
    label: 'Rescue & MVC',
    barClass: 'bg-amber-500',
    badgeClass:
      'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200',
  },
  HAZMAT: {
    label: 'HazMat & Gas',
    barClass: 'bg-orange-600',
    badgeClass:
      'border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-500/40 dark:bg-orange-500/15 dark:text-orange-200',
  },
  EMS_ASSIST: {
    label: 'EMS Manpower Assist',
    barClass: 'bg-sky-600',
    badgeClass:
      'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-200',
  },
  SERVICE_ALARM: {
    label: 'Alarms, Service & Good Intent',
    barClass: 'bg-slate-500',
    badgeClass:
      'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200',
  },
};

function getCallCategory(code: NerisIncidentType): CallCategoryKey {
  if (
    code === 'FIRE_STRUCTURE' ||
    code === 'FIRE_WILDLAND' ||
    code === 'FIRE_VEHICLE' ||
    code === 'FIRE_RUBBISH'
  ) {
    return 'FIRE';
  }
  if (code === 'RESCUE_MVC' || code === 'RESCUE_TECH') return 'RESCUE';
  if (code === 'HAZMAT_GAS') return 'HAZMAT';
  if (code === 'EMS_ASSIST') return 'EMS_ASSIST';
  return 'SERVICE_ALARM';
}

function diffSeconds(start?: string, end?: string): number | null {
  if (!start || !end) return null;
  const a = new Date(start).getTime();
  const b = new Date(end).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return null;
  return Math.round((b - a) / 1000);
}

function average(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return Math.round(nums.reduce((s, n) => s + n, 0) / nums.length);
}

function percentile(nums: number[], p: number): number | null {
  if (nums.length === 0) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function formatDuration(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return '—';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function getHourOfDay(iso?: string): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.getHours();
}

function getDayOfWeek(iso?: string): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.getDay();
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIME_BLOCKS = [
  { label: '00–04', min: 0, max: 3 },
  { label: '04–08', min: 4, max: 7 },
  { label: '08–12', min: 8, max: 11 },
  { label: '12–16', min: 12, max: 15 },
  { label: '16–20', min: 16, max: 19 },
  { label: '20–24', min: 20, max: 23 },
];

export function ReportsPage() {
  const { activeStationId } = useAppContext();

  const settings = useLiveQuery(() => db.departmentSettings.get('default'), []);
  const stations = useLiveQuery(() => db.stations.toArray(), []) ?? [];
  const apparatus = useLiveQuery(() => db.apparatus.toArray(), []) ?? [];
  const members = useLiveQuery(() => db.members.orderBy('seniorityRank').toArray(), []) ?? [];
  const checks = useLiveQuery(() => db.truckCheckSubmissions.toArray(), []) ?? [];
  const workOrders = useLiveQuery(() => db.workOrders.toArray(), []) ?? [];
  const incidents = useLiveQuery(() => db.incidents.toArray(), []) ?? [];
  const assets = useLiveQuery(() => db.equipmentAssets.toArray(), []) ?? [];
  const hoseTests = useLiveQuery(() => db.hoseTestLogs.toArray(), []) ?? [];
  const serviceLogs = useLiveQuery(() => db.vehicleServiceLogs.toArray(), []) ?? [];
  const courses = useLiveQuery(() => db.trainingCourses.toArray(), []) ?? [];
  const assignments = useLiveQuery(() => db.trainingAssignments.toArray(), []) ?? [];

  const [view, setView] = useState<ReportView>('EXECUTIVE');

  // Shared Reporting Period & Station Filters
  const [datePreset, setDatePreset] = useState<'ALL' | '30D' | '90D' | 'YTD' | 'CUSTOM'>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [stationFilter, setStationFilter] = useState<string>('GLOBAL');

  // Call Analysis Drill-Down Filters
  const [callCategoryFilter, setCallCategoryFilter] = useState<'ALL' | CallCategoryKey>('ALL');
  const [nerisTypeFilter, setNerisTypeFilter] = useState<'ALL' | NerisIncidentType>('ALL');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [unitFilter, setUnitFilter] = useState<string>('ALL');
  const [shiftWindowFilter, setShiftWindowFilter] = useState<'ALL' | 'DAY' | 'NIGHT'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | NerisIncident['status']>('ALL');

  // Stipend Config
  const [ratePerCall, setRatePerCall] = useState<number>(25);
  const [officerBonus, setOfficerBonus] = useState<number>(10);
  const [minResponsePct, setMinResponsePct] = useState<number>(25);

  // Compliance & Training Filters
  const [equipStatusFilter, setEquipStatusFilter] = useState<
    'ALL' | 'OVERDUE' | 'DUE_SOON' | 'COMPLIANT'
  >('ALL');
  const [equipCategoryFilter, setEquipCategoryFilter] = useState<'ALL' | EquipmentCategory>('ALL');
  const [annualCeTarget, setAnnualCeTarget] = useState<number>(20);

  // Council Narrative Copy State
  const [copiedSummary, setCopiedSummary] = useState(false);

  const effectiveStationId = stationFilter === 'GLOBAL' ? activeStationId : stationFilter;

  const applyDatePreset = (preset: 'ALL' | '30D' | '90D' | 'YTD') => {
    setDatePreset(preset);
    if (preset === 'ALL') {
      setStartDate('');
      setEndDate('');
      return;
    }
    const now = new Date();
    const endIso = now.toISOString().slice(0, 10);
    if (preset === 'YTD') {
      setStartDate(`${now.getFullYear()}-01-01`);
      setEndDate(endIso);
      return;
    }
    const days = preset === '30D' ? 30 : 90;
    const from = new Date(now.getTime() - days * 86400000).toISOString().slice(0, 10);
    setStartDate(from);
    setEndDate(endIso);
  };

  const resetCallFilters = () => {
    setCallCategoryFilter('ALL');
    setNerisTypeFilter('ALL');
    setZoneFilter('ALL');
    setUnitFilter('ALL');
    setShiftWindowFilter('ALL');
    setStatusFilter('ALL');
  };

  const stationMap = useMemo(() => new Map(stations.map((s) => [s.id, s])), [stations]);
  const rigMap = useMemo(() => new Map(apparatus.map((a) => [a.id, a])), [apparatus]);
  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const typeMap = useMemo(
    () => new Map(NERIS_INCIDENT_TYPES.map((t) => [t.code, t.label])),
    []
  );

  const availableZones = useMemo(() => {
    const set = new Set<string>();
    incidents.forEach((i) => {
      if (i.districtZone?.trim()) set.add(i.districtZone.trim());
    });
    return Array.from(set).sort();
  }, [incidents]);

  // Base date & station filtered datasets
  const periodIncidents = useMemo(() => {
    return incidents
      .filter((inc) => {
        if (effectiveStationId !== 'ALL' && inc.stationId !== effectiveStationId) return false;
        const d = inc.alarmAt.slice(0, 10);
        if (startDate && d < startDate) return false;
        if (endDate && d > endDate) return false;
        return true;
      })
      .sort((a, b) => b.alarmAt.localeCompare(a.alarmAt));
  }, [incidents, effectiveStationId, startDate, endDate]);

  // Call Analysis multi-filter dataset
  const analyzedIncidents = useMemo(() => {
    return periodIncidents.filter((inc) => {
      if (callCategoryFilter !== 'ALL' && getCallCategory(inc.nerisTypeCode) !== callCategoryFilter)
        return false;
      if (nerisTypeFilter !== 'ALL' && inc.nerisTypeCode !== nerisTypeFilter) return false;
      if (zoneFilter !== 'ALL' && inc.districtZone !== zoneFilter) return false;
      if (unitFilter !== 'ALL' && !inc.respondingUnitIds.includes(unitFilter)) return false;
      if (statusFilter !== 'ALL' && inc.status !== statusFilter) return false;
      if (shiftWindowFilter !== 'ALL') {
        const hr = getHourOfDay(inc.alarmAt);
        if (hr !== null) {
          const isDay = hr >= 7 && hr < 19;
          if (shiftWindowFilter === 'DAY' && !isDay) return false;
          if (shiftWindowFilter === 'NIGHT' && isDay) return false;
        }
      }
      return true;
    });
  }, [
    periodIncidents,
    callCategoryFilter,
    nerisTypeFilter,
    zoneFilter,
    unitFilter,
    statusFilter,
    shiftWindowFilter,
  ]);

  const filteredMembers = useMemo(
    () =>
      members.filter(
        (m) => m.isActive && (effectiveStationId === 'ALL' || m.stationId === effectiveStationId)
      ),
    [members, effectiveStationId]
  );

  const filteredApparatus = useMemo(
    () =>
      apparatus.filter(
        (a) => effectiveStationId === 'ALL' || a.stationId === effectiveStationId
      ),
    [apparatus, effectiveStationId]
  );

  const filteredChecks = useMemo(
    () =>
      checks
        .filter((c) => {
          if (effectiveStationId !== 'ALL' && c.stationId !== effectiveStationId) return false;
          const d = c.submittedAt.slice(0, 10);
          if (startDate && d < startDate) return false;
          if (endDate && d > endDate) return false;
          return true;
        })
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
    [checks, effectiveStationId, startDate, endDate]
  );

  const filteredWorkOrders = useMemo(
    () =>
      workOrders.filter(
        (wo) => effectiveStationId === 'ALL' || wo.stationId === effectiveStationId
      ),
    [workOrders, effectiveStationId]
  );

  const filteredServiceLogs = useMemo(
    () =>
      serviceLogs
        .filter((s) => {
          if (effectiveStationId !== 'ALL' && s.stationId !== effectiveStationId) return false;
          if (startDate && s.serviceDate < startDate) return false;
          if (endDate && s.serviceDate > endDate) return false;
          return true;
        })
        .sort((a, b) => b.serviceDate.localeCompare(a.serviceDate)),
    [serviceLogs, effectiveStationId, startDate, endDate]
  );

  const filteredAssets = useMemo(
    () =>
      assets.filter(
        (a) => effectiveStationId === 'ALL' || a.stationId === effectiveStationId
      ),
    [assets, effectiveStationId]
  );

  const filteredHose = useMemo(
    () =>
      hoseTests.filter(
        (h) => effectiveStationId === 'ALL' || h.stationId === effectiveStationId
      ),
    [hoseTests, effectiveStationId]
  );

  // ---------- Response Time & Call Analysis Metrics ----------
  const computeResponseMetrics = (list: NerisIncident[]) => {
    const turnouts: number[] = [];
    const travels: number[] = [];
    const totals: number[] = [];
    const onScenes: number[] = [];
    let totalResponders = 0;

    list.forEach((inc) => {
      const tOut = diffSeconds(inc.alarmAt, inc.enrouteAt);
      const tTrav = diffSeconds(inc.enrouteAt, inc.onSceneAt);
      const tTot = diffSeconds(inc.alarmAt, inc.onSceneAt);
      const tScene = diffSeconds(inc.onSceneAt, inc.clearedAt);
      if (tOut !== null) turnouts.push(tOut);
      if (tTrav !== null) travels.push(tTrav);
      if (tTot !== null) totals.push(tTot);
      if (tScene !== null) onScenes.push(tScene);
      totalResponders += (inc.respondingMemberIds ?? []).length;
    });

    return {
      count: list.length,
      avgTurnoutSec: average(turnouts),
      p90TurnoutSec: percentile(turnouts, 90),
      avgTravelSec: average(travels),
      p90TravelSec: percentile(travels, 90),
      avgTotalSec: average(totals),
      p90TotalSec: percentile(totals, 90),
      avgOnSceneSec: average(onScenes),
      avgResponders: list.length > 0 ? (totalResponders / list.length).toFixed(1) : '0.0',
    };
  };

  const execMetrics = useMemo(() => computeResponseMetrics(periodIncidents), [periodIncidents]);
  const analysisMetrics = useMemo(
    () => computeResponseMetrics(analyzedIncidents),
    [analyzedIncidents]
  );

  // Category Breakdown (for Executive + Call Analysis)
  const categoryBreakdown = useMemo(() => {
    const source = view === 'CALL_ANALYSIS' ? analyzedIncidents : periodIncidents;
    const total = source.length || 1;
    const keys: CallCategoryKey[] = ['FIRE', 'RESCUE', 'HAZMAT', 'EMS_ASSIST', 'SERVICE_ALARM'];
    return keys.map((key) => {
      const matches = source.filter((i) => getCallCategory(i.nerisTypeCode) === key);
      return {
        key,
        ...CALL_CATEGORY_META[key],
        count: matches.length,
        pct: Math.round((matches.length / total) * 100),
      };
    });
  }, [view, analyzedIncidents, periodIncidents]);

  // Detailed NERIS Type Breakdown (Call Analysis)
  const nerisTypeBreakdown = useMemo(() => {
    const map = new Map<NerisIncidentType, NerisIncident[]>();
    analyzedIncidents.forEach((inc) => {
      const arr = map.get(inc.nerisTypeCode) ?? [];
      arr.push(inc);
      map.set(inc.nerisTypeCode, arr);
    });
    const total = analyzedIncidents.length || 1;
    return Array.from(map.entries())
      .map(([code, list]) => {
        const m = computeResponseMetrics(list);
        return {
          code,
          label: typeMap.get(code) ?? code,
          category: getCallCategory(code),
          count: list.length,
          pct: Math.round((list.length / total) * 100),
          avgTurnout: formatDuration(m.avgTurnoutSec),
          avgResponse: formatDuration(m.avgTotalSec),
          p90Response: formatDuration(m.p90TotalSec),
          avgResponders: m.avgResponders,
        };
      })
      .sort((a, b) => b.count - a.count);
  }, [analyzedIncidents, typeMap]);

  // District / Zone Breakdown
  const zoneBreakdown = useMemo(() => {
    const map = new Map<string, NerisIncident[]>();
    analyzedIncidents.forEach((inc) => {
      const key = inc.districtZone?.trim() || 'Unassigned Zone';
      const arr = map.get(key) ?? [];
      arr.push(inc);
      map.set(key, arr);
    });
    const total = analyzedIncidents.length || 1;
    return Array.from(map.entries())
      .map(([zone, list]) => {
        const m = computeResponseMetrics(list);
        return {
          zone,
          count: list.length,
          pct: Math.round((list.length / total) * 100),
          avgResponse: formatDuration(m.avgTotalSec),
        };
      })
      .sort((a, b) => b.count - a.count);
  }, [analyzedIncidents]);

  // Apparatus Utilization Breakdown
  const apparatusUtilization = useMemo(() => {
    const total = analyzedIncidents.length || 1;
    return filteredApparatus
      .map((rig) => {
        const runs = analyzedIncidents.filter((inc) => inc.respondingUnitIds.includes(rig.id));
        const m = computeResponseMetrics(runs);
        return {
          id: rig.id,
          unit: rig.unitDesignator,
          type: rig.type,
          stationName: stationMap.get(rig.stationId)?.name ?? rig.stationId,
          runs: runs.length,
          pct: Math.round((runs.length / total) * 100),
          avgOnScene: formatDuration(m.avgOnSceneSec),
        };
      })
      .sort((a, b) => b.runs - a.runs);
  }, [filteredApparatus, analyzedIncidents, stationMap]);

  // Time-of-Day & Day-of-Week Demand
  const timeOfDayData = useMemo(() => {
    const counts = TIME_BLOCKS.map((b) => {
      const count = analyzedIncidents.filter((inc) => {
        const h = getHourOfDay(inc.alarmAt);
        return h !== null && h >= b.min && h <= b.max;
      }).length;
      return { ...b, count };
    });
    const max = Math.max(1, ...counts.map((c) => c.count));
    return counts.map((c) => ({ ...c, heightPct: Math.round((c.count / max) * 100) }));
  }, [analyzedIncidents]);

  const dayOfWeekData = useMemo(() => {
    const counts = DAY_LABELS.map((label, idx) => {
      const count = analyzedIncidents.filter((inc) => getDayOfWeek(inc.alarmAt) === idx).length;
      return { label, count };
    });
    const max = Math.max(1, ...counts.map((c) => c.count));
    return counts.map((c) => ({ ...c, heightPct: Math.round((c.count / max) * 100) }));
  }, [analyzedIncidents]);

  // ---------- Compliance, Fleet & Training Rollups ----------
  const todayIso = new Date().toISOString().slice(0, 10);

  const fleetInServiceCount = filteredApparatus.filter((a) => a.status === 'IN_SERVICE').length;
  const fleetReadinessPct =
    filteredApparatus.length > 0
      ? Math.round((fleetInServiceCount / filteredApparatus.length) * 100)
      : 100;
  const openWorkOrdersCount = filteredWorkOrders.filter((w) => w.status !== 'RESOLVED').length;
  const criticalWorkOrdersCount = filteredWorkOrders.filter(
    (w) => w.status !== 'RESOLVED' && w.priority === 'CRITICAL_OOS'
  ).length;
  const totalMaintenanceSpend = filteredServiceLogs.reduce((sum, s) => sum + (s.costUsd ?? 0), 0);

  const overdueAssetsCount = filteredAssets.filter(
    (a) => a.status === 'OVERDUE' || a.nextTestDueDate < todayIso || a.endOfLifeDate < todayIso
  ).length;
  const dueSoonAssetsCount = filteredAssets.filter((a) => a.status === 'DUE_SOON').length;
  const compliantAssetsCount = Math.max(
    0,
    filteredAssets.length - overdueAssetsCount - dueSoonAssetsCount
  );
  const equipCompliancePct =
    filteredAssets.length > 0
      ? Math.round(((filteredAssets.length - overdueAssetsCount) / filteredAssets.length) * 100)
      : 100;

  const passedHoseCount = filteredHose.filter((h) => h.result === 'PASS').length;
  const totalHoseFeet = filteredHose.reduce((sum, h) => sum + h.lengthFt, 0);
  const hosePassPct =
    filteredHose.length > 0 ? Math.round((passedHoseCount / filteredHose.length) * 100) : 100;

  // Stipend Rows
  const stipendRows = useMemo(() => {
    return filteredMembers.map((m) => {
      const respondedCalls = periodIncidents.filter((inc) =>
        (inc.respondingMemberIds ?? []).includes(m.id)
      );
      const fireCalls = respondedCalls.filter(
        (inc) => getCallCategory(inc.nerisTypeCode) === 'FIRE'
      ).length;
      const otherCalls = respondedCalls.length - fireCalls;
      const isOfficer = m.qualifications.includes('OFFICER') || m.role === 'OFFICER' || m.role === 'ADMIN';
      const callsResponded = respondedCalls.length;
      const pct =
        periodIncidents.length > 0
          ? Math.round((callsResponded / periodIncidents.length) * 100)
          : 0;
      const basePay = callsResponded * ratePerCall;
      const bonusPay = isOfficer ? callsResponded * officerBonus : 0;
      return {
        id: m.id,
        Badge: `#${m.badgeNumber}`,
        Member: `${m.firstName} ${m.lastName}`,
        Rank: m.rank,
        IsOfficer: isOfficer,
        FireCalls: fireCalls,
        OtherCalls: otherCalls,
        CallsResponded: callsResponded,
        TotalDeptCalls: periodIncidents.length,
        ResponsePctNum: pct,
        ResponsePct: `${pct}%`,
        MeetsThreshold: pct >= minResponsePct,
        RatePerCall: ratePerCall,
        OfficerBonusUsd: bonusPay,
        StipendPayoutUsd: basePay + bonusPay,
      };
    });
  }, [filteredMembers, periodIncidents, ratePerCall, officerBonus, minResponsePct]);

  const totalStipendPayout = stipendRows.reduce((sum, r) => sum + r.StipendPayoutUsd, 0);
  const avgResponseRatePct =
    stipendRows.length > 0
      ? Math.round(stipendRows.reduce((s, r) => s + r.ResponsePctNum, 0) / stipendRows.length)
      : 0;

  // Training CE Matrix Rows
  const trainingRows = useMemo(() => {
    return filteredMembers.map((m) => {
      const mAssign = assignments.filter((a) => a.memberId === m.id);
      const completed = mAssign.filter((a) => a.status === 'COMPLETED');
      const ceHours = completed.reduce(
        (sum, a) => sum + (courseMap.get(a.courseId)?.ceHours ?? 0),
        0
      );
      const overdue = mAssign.filter((a) => a.status !== 'COMPLETED' && a.dueDate < todayIso).length;
      const pctTarget =
        annualCeTarget > 0 ? Math.min(100, Math.round((ceHours / annualCeTarget) * 100)) : 100;
      return {
        id: m.id,
        Badge: `#${m.badgeNumber}`,
        Member: `${m.firstName} ${m.lastName}`,
        Rank: m.rank,
        AssignedCourses: mAssign.length,
        CompletedCourses: completed.length,
        EarnedCeHours: ceHours,
        TargetCeHours: annualCeTarget,
        TargetPct: pctTarget,
        OverdueCourses: overdue,
        Status: overdue > 0 ? 'OVERDUE' : ceHours >= annualCeTarget ? 'COMPLIANT' : 'IN_PROGRESS',
      };
    });
  }, [filteredMembers, assignments, courseMap, todayIso, annualCeTarget]);

  const totalCeHoursEarned = trainingRows.reduce((s, r) => s + r.EarnedCeHours, 0);
  const totalOverdueTraining = trainingRows.reduce((s, r) => s + r.OverdueCourses, 0);
  const rosterTrainingCompliantPct =
    trainingRows.length > 0
      ? Math.round(
          (trainingRows.filter((r) => r.OverdueCourses === 0).length / trainingRows.length) * 100
        )
      : 100;

  // Filtered Equipment Assets for NFPA Compliance Tab
  const visibleComplianceAssets = useMemo(() => {
    return filteredAssets.filter((a) => {
      if (equipCategoryFilter !== 'ALL' && a.category !== equipCategoryFilter) return false;
      if (equipStatusFilter !== 'ALL') {
        const isOverdue =
          a.status === 'OVERDUE' || a.nextTestDueDate < todayIso || a.endOfLifeDate < todayIso;
        if (equipStatusFilter === 'OVERDUE' && !isOverdue) return false;
        if (equipStatusFilter === 'DUE_SOON' && (isOverdue || a.status !== 'DUE_SOON')) return false;
        if (equipStatusFilter === 'COMPLIANT' && (isOverdue || a.status === 'DUE_SOON'))
          return false;
      }
      return true;
    });
  }, [filteredAssets, equipCategoryFilter, equipStatusFilter, todayIso]);

  // Executive Narrative Summary (for City Council Agenda Packets)
  const councilBriefText = useMemo(() => {
    const dept = settings?.departmentName ?? 'Pine Valley Fire District';
    const scopeLabel =
      effectiveStationId === 'ALL'
        ? 'All Stations'
        : stationMap.get(effectiveStationId)?.name ?? effectiveStationId;
    const periodLabel =
      startDate || endDate ? `${startDate || 'Start'} to ${endDate || 'Present'}` : 'All Recorded Dates';
    const fireCount = categoryBreakdown.find((c) => c.key === 'FIRE')?.count ?? 0;
    const rescueCount = categoryBreakdown.find((c) => c.key === 'RESCUE')?.count ?? 0;

    return [
      `${dept} — Operational & Compliance Briefing (${scopeLabel} | ${periodLabel})`,
      `• Incident Volume: ${periodIncidents.length} total dispatches (${fireCount} Fire Suppression, ${rescueCount} Rescue/MVC), averaging ${execMetrics.avgResponders} personnel per incident.`,
      `• Response Performance (NFPA 1710/1720): Average turnout ${formatDuration(execMetrics.avgTurnoutSec)} (90th pct: ${formatDuration(execMetrics.p90TurnoutSec)}); 90th-percentile total response time ${formatDuration(execMetrics.p90TotalSec)}.`,
      `• Fleet Readiness & Maintenance: ${fleetInServiceCount}/${filteredApparatus.length} front-line apparatus in service (${fleetReadinessPct}%), ${openWorkOrdersCount} open work orders (${criticalWorkOrdersCount} critical OOS), $${totalMaintenanceSpend.toLocaleString()} logged fleet maintenance spend.`,
      `• NFPA Equipment & Hose Compliance: ${equipCompliancePct}% of tracked NFPA assets current (${overdueAssetsCount} overdue/EOL); NFPA 1962 hose testing at ${hosePassPct}% pass rate across ${totalHoseFeet.toLocaleString()} ft.`,
      `• Training & CE Readiness: ${rosterTrainingCompliantPct}% of active roster with zero overdue assignments; ${totalCeHoursEarned} total CE hours logged.`,
    ].join('\n');
  }, [
    settings,
    effectiveStationId,
    stationMap,
    startDate,
    endDate,
    categoryBreakdown,
    periodIncidents.length,
    execMetrics,
    fleetInServiceCount,
    filteredApparatus.length,
    fleetReadinessPct,
    openWorkOrdersCount,
    criticalWorkOrdersCount,
    totalMaintenanceSpend,
    equipCompliancePct,
    overdueAssetsCount,
    hosePassPct,
    totalHoseFeet,
    rosterTrainingCompliantPct,
    totalCeHoursEarned,
  ]);

  const handleCopyCouncilBrief = async () => {
    try {
      await navigator.clipboard.writeText(councilBriefText);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
  };

  // ---------- Excel Export Builders ----------
  const buildCallAnalysisSheetRows = (list: NerisIncident[]) =>
    list.map((i) => ({
      IncidentNumber: i.incidentNumber,
      Category: CALL_CATEGORY_META[getCallCategory(i.nerisTypeCode)].label,
      NerisType: typeMap.get(i.nerisTypeCode) ?? i.nerisTypeCode,
      Station: stationMap.get(i.stationId)?.name ?? i.stationId,
      DistrictZone: i.districtZone,
      Address: i.locationAddress,
      AlarmAt: i.alarmAt,
      TurnoutTime: formatDuration(diffSeconds(i.alarmAt, i.enrouteAt)),
      TravelTime: formatDuration(diffSeconds(i.enrouteAt, i.onSceneAt)),
      TotalResponse: formatDuration(diffSeconds(i.alarmAt, i.onSceneAt)),
      OnSceneDuration: formatDuration(diffSeconds(i.onSceneAt, i.clearedAt)),
      Units: i.respondingUnitIds.map((u) => rigMap.get(u)?.unitDesignator ?? u).join(', '),
      ResponderCount: (i.respondingMemberIds ?? []).length,
      CommandOfficer: i.commandOfficer,
      Benchmark: i.nfpaBenchmark ?? 'NFPA_1720',
      Status: i.status,
    }));

  const handleExportCurrentReport = () => {
    const wb = XLSX.utils.book_new();
    const stamp = new Date().toISOString().slice(0, 10);

    if (view === 'EXECUTIVE') {
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet([
          { Metric: 'Department', Value: settings?.departmentName ?? 'Pine Valley Fire District' },
          { Metric: 'Total Incidents', Value: periodIncidents.length },
          { Metric: 'Avg Turnout Time', Value: formatDuration(execMetrics.avgTurnoutSec) },
          { Metric: '90th-Pct Total Response', Value: formatDuration(execMetrics.p90TotalSec) },
          { Metric: 'Fleet Readiness %', Value: `${fleetReadinessPct}%` },
          { Metric: 'Open Work Orders', Value: openWorkOrdersCount },
          { Metric: 'Maintenance Spend (USD)', Value: totalMaintenanceSpend },
          { Metric: 'NFPA Equipment Compliance %', Value: `${equipCompliancePct}%` },
          { Metric: 'NFPA 1962 Hose Pass %', Value: `${hosePassPct}%` },
          { Metric: 'Training Roster Compliance %', Value: `${rosterTrainingCompliantPct}%` },
        ]),
        'Executive_Summary'
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          categoryBreakdown.map((c) => ({ Category: c.label, Calls: c.count, SharePct: `${c.pct}%` }))
        ),
        'Call_Categories'
      );
      XLSX.writeFile(wb, `pizfo-city-council-brief-${stamp}.xlsx`);
      return;
    }

    if (view === 'CALL_ANALYSIS') {
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          nerisTypeBreakdown.length
            ? nerisTypeBreakdown.map((r) => ({
                CallType: r.label,
                Count: r.count,
                PctOfTotal: `${r.pct}%`,
                AvgTurnout: r.avgTurnout,
                AvgResponse: r.avgResponse,
                P90Response: r.p90Response,
                AvgResponders: r.avgResponders,
              }))
            : [{ Note: 'No matching calls' }]
        ),
        'By_Call_Type'
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          apparatusUtilization.map((u) => ({
            Unit: u.unit,
            Type: u.type,
            Station: u.stationName,
            Runs: u.runs,
            SharePct: `${u.pct}%`,
            AvgOnScene: u.avgOnScene,
          }))
        ),
        'Unit_Utilization'
      );
      const detail = buildCallAnalysisSheetRows(analyzedIncidents);
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(detail.length ? detail : [{ Note: 'No matching incidents' }]),
        'Filtered_Incidents'
      );
      XLSX.writeFile(wb, `pizfo-call-analysis-${stamp}.xlsx`);
      return;
    }

    if (view === 'STIPEND') {
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          stipendRows.map(({ id: _id, ResponsePctNum: _n, ...rest }) => rest)
        ),
        'Responder_Stipends'
      );
      XLSX.writeFile(wb, `pizfo-responder-stipends-${stamp}.xlsx`);
      return;
    }

    if (view === 'FLEET_COMPLIANCE') {
      const checkRows = filteredChecks.map((c) => ({
        Date: new Date(c.submittedAt).toLocaleString(),
        Apparatus: rigMap.get(c.apparatusId)?.unitDesignator ?? c.apparatusId,
        CheckType: c.checkType,
        Inspector: c.inspectorName,
        Mileage: c.mileage,
        Deficiencies: c.deficiencyCount,
        ScbaPaksInspected: (c.scbaInspections ?? [])
          .map((s) => `${s.inspectedPakNumber} (${s.psi} PSI)`)
          .join('; '),
      }));
      const svcRows = filteredServiceLogs.map((s) => ({
        Date: s.serviceDate,
        Apparatus: rigMap.get(s.apparatusId)?.unitDesignator ?? s.apparatusId,
        ServiceType: s.serviceType,
        Mileage: s.mileageAtService,
        Vendor: s.vendor,
        CostUSD: s.costUsd ?? 0,
        Notes: s.notes,
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(checkRows.length ? checkRows : [{ Note: 'No checks logged' }]),
        'TruckChecks_SCBA'
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(svcRows.length ? svcRows : [{ Note: 'No service logs' }]),
        'Fleet_Service_Costs'
      );
      XLSX.writeFile(wb, `pizfo-fleet-compliance-${stamp}.xlsx`);
      return;
    }

    if (view === 'NFPA_COMPLIANCE') {
      const equipRows = visibleComplianceAssets.map((a) => ({
        AssetTag: a.assetTag,
        Name: a.name,
        NFPA: a.nfpaStandard,
        DetectorSubtype: a.detectorSubtype ?? '',
        AssignedTo: a.assignedTo,
        LastTestDate: a.lastTestDate,
        NextTestDue: a.nextTestDueDate,
        EndOfLifeDate: a.endOfLifeDate,
        Status: a.status,
      }));
      const hoseRows = filteredHose.map((h) => ({
        HoseID: h.hoseId,
        Apparatus: rigMap.get(h.apparatusId)?.unitDesignator ?? h.apparatusId,
        DiameterIn: h.diameterInches,
        LengthFt: h.lengthFt,
        TestPSI: h.testPsi,
        TestDate: h.testDate,
        Result: h.result,
        TestedBy: h.testedBy,
        Notes: h.failureReason ?? '',
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(equipRows.length ? equipRows : [{ Note: 'No assets' }]),
        'NFPA_Equipment'
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(hoseRows.length ? hoseRows : [{ Note: 'No hose tests' }]),
        'NFPA1962_Hose'
      );
      XLSX.writeFile(wb, `pizfo-nfpa-compliance-${stamp}.xlsx`);
      return;
    }

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(trainingRows.map(({ id: _id, ...rest }) => rest)),
      'Training_CE'
    );
    XLSX.writeFile(wb, `pizfo-training-ce-${stamp}.xlsx`);
  };

  // Master Multi-Sheet Excel Export (.xlsx)
  const handleExportMasterExcel = () => {
    const wb = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet([
        { Metric: 'Department', Value: settings?.departmentName ?? 'Pine Valley Fire District' },
        { Metric: 'FDID', Value: settings?.fdid ?? 'N/A' },
        { Metric: 'GeneratedAt', Value: new Date().toLocaleString() },
        { Metric: 'Total Incidents', Value: periodIncidents.length },
        { Metric: 'Avg Turnout Time', Value: formatDuration(execMetrics.avgTurnoutSec) },
        { Metric: '90th-Pct Turnout Time', Value: formatDuration(execMetrics.p90TurnoutSec) },
        { Metric: '90th-Pct Total Response', Value: formatDuration(execMetrics.p90TotalSec) },
        { Metric: 'Fleet Readiness %', Value: `${fleetReadinessPct}%` },
        { Metric: 'Open Work Orders', Value: openWorkOrdersCount },
        { Metric: 'Fleet Maintenance Spend (USD)', Value: totalMaintenanceSpend },
        { Metric: 'NFPA Equipment Compliance %', Value: `${equipCompliancePct}%` },
        { Metric: 'NFPA 1962 Hose Pass %', Value: `${hosePassPct}%` },
        { Metric: 'Training Roster Compliance %', Value: `${rosterTrainingCompliantPct}%` },
      ]),
      'Executive_Summary'
    );

    const callTypeRows = nerisTypeBreakdown.map((r) => ({
      CallType: r.label,
      Count: r.count,
      SharePct: `${r.pct}%`,
      AvgTurnout: r.avgTurnout,
      AvgResponse: r.avgResponse,
      P90Response: r.p90Response,
      AvgResponders: r.avgResponders,
    }));
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(callTypeRows.length ? callTypeRows : [{ Note: 'No calls' }]),
      'Call_Analysis'
    );

    const incidentRows = buildCallAnalysisSheetRows(periodIncidents);
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(incidentRows.length ? incidentRows : [{ Note: 'No incidents' }]),
      'NERIS_Incidents'
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        stipendRows.map(({ id: _id, ResponsePctNum: _n, ...rest }) => rest)
      ),
      'Stipends'
    );

    const checkRows = filteredChecks.map((c) => ({
      Date: new Date(c.submittedAt).toLocaleString(),
      Apparatus: rigMap.get(c.apparatusId)?.unitDesignator ?? c.apparatusId,
      CheckType: c.checkType,
      Inspector: c.inspectorName,
      Mileage: c.mileage,
      EngineHours: c.engineHours,
      PumpHours: c.pumpHours,
      Deficiencies: c.deficiencyCount,
      ScbaPaksInspected: (c.scbaInspections ?? [])
        .map((s) => `${s.inspectedPakNumber} (${s.psi} PSI)`)
        .join('; '),
    }));
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(checkRows.length ? checkRows : [{ Note: 'No checks logged' }]),
      'TruckChecks_SCBA'
    );

    const svcRows = filteredServiceLogs.map((s) => ({
      Date: s.serviceDate,
      Apparatus: rigMap.get(s.apparatusId)?.unitDesignator ?? s.apparatusId,
      ServiceType: s.serviceType,
      Mileage: s.mileageAtService,
      Vendor: s.vendor,
      CostUSD: s.costUsd ?? 0,
      Notes: s.notes,
    }));
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(svcRows.length ? svcRows : [{ Note: 'No service logs' }]),
      'Fleet_Maintenance'
    );

    const equipRows = filteredAssets.map((a) => ({
      AssetTag: a.assetTag,
      Name: a.name,
      NFPA: a.nfpaStandard,
      DetectorSubtype: a.detectorSubtype ?? '',
      AssignedTo: a.assignedTo,
      AssignedDate: a.assignedDate ?? '',
      MfgDate: a.manufactureDate,
      EndOfLifeDate: a.endOfLifeDate,
      LastTestDate: a.lastTestDate,
      NextTestDue: a.nextTestDueDate,
      Status: a.status,
    }));
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(equipRows.length ? equipRows : [{ Note: 'No assets' }]),
      'NFPA_Equipment'
    );

    const hoseRows = filteredHose.map((h) => ({
      HoseID: h.hoseId,
      Apparatus: rigMap.get(h.apparatusId)?.unitDesignator ?? h.apparatusId,
      DiameterIn: h.diameterInches,
      LengthFt: h.lengthFt,
      TestPSI: h.testPsi,
      TestDate: h.testDate,
      Result: h.result,
      TestedBy: h.testedBy,
      Notes: h.failureReason ?? '',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(hoseRows.length ? hoseRows : [{ Note: 'No hose tests' }]),
      'NFPA1962_Hose'
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(trainingRows.map(({ id: _id, ...rest }) => rest)),
      'Training_CE'
    );

    const stamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `pizfo-master-compliance-workbook-${stamp}.xlsx`);
  };

  const activeCallFilterCount = [
    callCategoryFilter !== 'ALL',
    nerisTypeFilter !== 'ALL',
    zoneFilter !== 'ALL',
    unitFilter !== 'ALL',
    shiftWindowFilter !== 'ALL',
    statusFilter !== 'ALL',
  ].filter(Boolean).length;

  return (
    <div className="space-y-5">
      {/* Header + Export Controls */}
      <div className="no-print flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 font-mono-tabular text-[11px] font-bold uppercase tracking-widest text-[#C81E1E] dark:text-amber-400">
            <BarChart3 className="h-4 w-4" />
            <span>City Council Briefings, Call Analytics &amp; NFPA Compliance</span>
          </div>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-[#0F172A] dark:text-white">
            Reports
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCurrentReport}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C6D4DE] bg-white px-3 py-2 text-xs font-bold text-[#0F172A] hover:bg-slate-50 dark:border-[#334E61] dark:bg-[#182633] dark:text-white dark:hover:bg-[#1E3040]"
          >
            <Download className="h-3.5 w-3.5" />
            Export Active Report (.xlsx)
          </button>
          <button
            type="button"
            onClick={handleExportMasterExcel}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Master Workbook (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#182633] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#334E61] dark:bg-amber-500 dark:text-slate-950"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Council PDF
          </button>
        </div>
      </div>

      {/* Print-Only Official Council / Compliance Header */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4">
        <div className="flex items-baseline justify-between">
          <h1 className="text-xl font-black text-slate-900">
            {settings?.departmentName ?? 'Pine Valley Fire District'} — Official Operations &amp; Compliance Report
          </h1>
          <span className="font-mono-tabular text-xs font-bold text-slate-700">
            FDID: {settings?.fdid ?? 'N/A'}
          </span>
        </div>
        <p className="mt-1 font-mono-tabular text-[11px] text-slate-600">
          Scope:{' '}
          {effectiveStationId === 'ALL'
            ? 'All Stations'
            : stationMap.get(effectiveStationId)?.name ?? effectiveStationId}{' '}
          • Period: {startDate || 'All Time'} to {endDate || 'Present'} • Generated by PizFö (PIZ HSE) on{' '}
          {new Date().toLocaleString()} • Non-PHI Operational Record
        </p>
      </div>

      {/* Global Reporting Scope Bar (Period Presets + Date Range + Station) */}
      <div className="no-print flex flex-wrap items-end justify-between gap-3 rounded-[4px] border border-[#C6D4DE] bg-white p-3.5 dark:border-[#263B4D] dark:bg-[#182633]">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Reporting Period
            </label>
            <div className="inline-flex rounded-[4px] border border-[#C6D4DE] bg-slate-50 p-0.5 dark:border-[#334E61] dark:bg-[#121D27]">
              {(
                [
                  { id: 'ALL', label: 'All Time' },
                  { id: '30D', label: '30 Days' },
                  { id: '90D', label: '90 Days' },
                  { id: 'YTD', label: 'YTD' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyDatePreset(p.id)}
                  className={`rounded-[3px] px-2.5 py-1 font-mono-tabular text-[11px] font-bold transition ${
                    datePreset === p.id
                      ? 'bg-[#182633] text-white dark:bg-amber-500 dark:text-slate-950'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              From Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setDatePreset('CUSTOM');
                setStartDate(e.target.value);
              }}
              className="font-mono-tabular rounded-[4px] border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-[#334E61] dark:bg-[#121D27]"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              To Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setDatePreset('CUSTOM');
                setEndDate(e.target.value);
              }}
              className="font-mono-tabular rounded-[4px] border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-[#334E61] dark:bg-[#121D27]"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Station Scope
            </label>
            <select
              value={stationFilter}
              onChange={(e) => setStationFilter(e.target.value)}
              className="rounded-[4px] border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold dark:border-[#334E61] dark:bg-[#121D27]"
            >
              <option value="GLOBAL">
                Command Bar Default (
                {activeStationId === 'ALL'
                  ? 'All Stations'
                  : stationMap.get(activeStationId)?.name ?? activeStationId}
                )
              </option>
              <option value="ALL">All Stations</option>
              {stations.map((s) => (
                <option key={s.id} value={s.id}>
                  Station {s.stationNumber} — {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
          Dataset: <strong className="text-[#0F172A] dark:text-white">{periodIncidents.length}</strong> calls •{' '}
          <strong className="text-[#0F172A] dark:text-white">{filteredApparatus.length}</strong> rigs •{' '}
          <strong className="text-[#0F172A] dark:text-white">{filteredMembers.length}</strong> members
        </div>
      </div>

      {/* Report Selector Tabs */}
      <div className="no-print flex gap-1 overflow-x-auto rounded-[4px] border border-[#C6D4DE] bg-white p-1 dark:border-[#263B4D] dark:bg-[#182633]">
        {(
          [
            { id: 'EXECUTIVE', label: 'City Council Executive', icon: Building2 },
            { id: 'CALL_ANALYSIS', label: 'Call Analysis & KPIs', icon: Activity },
            { id: 'STIPEND', label: 'Responder Stipends', icon: DollarSign },
            { id: 'FLEET_COMPLIANCE', label: 'Fleet, Checks & Costs', icon: Truck },
            { id: 'NFPA_COMPLIANCE', label: 'NFPA PM, EOL & Hose', icon: ShieldCheck },
            { id: 'TRAINING_CE', label: 'Training & CE Matrix', icon: GraduationCap },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setView(t.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-[3px] px-3 py-2 text-xs font-bold transition ${
                view === t.id
                  ? 'bg-[#C81E1E] text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#121D27]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: CITY COUNCIL EXECUTIVE PACKET ==================== */}
      {view === 'EXECUTIVE' && (
        <div className="space-y-5">
          <MetricRail
            items={[
              {
                label: 'Total Incident Volume',
                value: periodIncidents.length,
                subtext: `${execMetrics.avgResponders} avg responders / call`,
                tone: 'default',
              },
              {
                label: '90th-Pct Response',
                value: formatDuration(execMetrics.p90TotalSec),
                subtext: `Avg ${formatDuration(execMetrics.avgTotalSec)} • Turnout ${formatDuration(execMetrics.avgTurnoutSec)}`,
                tone:
                  execMetrics.p90TotalSec !== null && execMetrics.p90TotalSec <= 540
                    ? 'emerald'
                    : 'amber',
              },
              {
                label: 'Fleet Readiness',
                value: `${fleetReadinessPct}%`,
                subtext: `${fleetInServiceCount}/${filteredApparatus.length} in service • ${openWorkOrdersCount} open WOs`,
                tone: fleetReadinessPct === 100 ? 'emerald' : 'amber',
              },
              {
                label: 'NFPA Compliance',
                value: `${equipCompliancePct}%`,
                subtext: `${overdueAssetsCount} overdue • Hose ${hosePassPct}% pass`,
                tone: overdueAssetsCount > 0 ? 'crimson' : 'emerald',
              },
              {
                label: 'Training & Fleet Spend',
                value: `$${totalMaintenanceSpend.toLocaleString()}`,
                subtext: `${rosterTrainingCompliantPct}% roster CE compliant`,
                tone: 'default',
              },
            ]}
          />

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Call Volume by Category */}
            <section className="rounded-[4px] border border-[#C6D4DE] bg-white p-4 dark:border-[#263B4D] dark:bg-[#182633]">
              <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2 dark:border-[#263B4D]">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] dark:text-white">
                    Call Volume by Operational Category
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    NERIS incident distribution for council budget &amp; staffing review
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setView('CALL_ANALYSIS')}
                  className="no-print font-mono-tabular text-[11px] font-bold text-[#C81E1E] hover:underline dark:text-amber-400"
                >
                  Open Call Analysis →
                </button>
              </div>

              <div className="space-y-3">
                {categoryBreakdown.map((cat) => (
                  <div key={cat.key}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0F172A] dark:text-slate-100">
                        {cat.label}
                      </span>
                      <span className="font-mono-tabular font-bold text-slate-700 dark:text-slate-200">
                        {cat.count} <span className="text-slate-400">({cat.pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-[2px] bg-slate-100 dark:bg-[#121D27]">
                      <div
                        className={`h-full ${cat.barClass} transition-all`}
                        style={{ width: `${cat.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* NFPA 1710 / 1720 Response Time Benchmark Scorecard */}
            <section className="rounded-[4px] border border-[#C6D4DE] bg-white p-4 dark:border-[#263B4D] dark:bg-[#182633]">
              <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2 dark:border-[#263B4D]">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] dark:text-white">
                    NFPA 1710 / 1720 Response Benchmarks
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Average &amp; 90th-percentile fractile times (Alarm → En Route → On Scene)
                  </p>
                </div>
                <Clock className="h-4 w-4 text-slate-400" />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 font-mono-tabular text-[10px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                      <th className="py-2 pr-2">Interval</th>
                      <th className="px-2 py-2 text-right">Average</th>
                      <th className="px-2 py-2 text-right">90th Pct</th>
                      <th className="px-2 py-2 text-right">NFPA Target</th>
                      <th className="py-2 pl-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#263B4D]">
                    {[
                      {
                        label: 'Turnout (Alarm → En Route)',
                        avg: execMetrics.avgTurnoutSec,
                        p90: execMetrics.p90TurnoutSec,
                        targetLabel: '≤ 1:20 (80s)',
                        pass: execMetrics.p90TurnoutSec !== null && execMetrics.p90TurnoutSec <= 120,
                      },
                      {
                        label: 'Travel (En Route → On Scene)',
                        avg: execMetrics.avgTravelSec,
                        p90: execMetrics.p90TravelSec,
                        targetLabel: '≤ 4:00 – 8:00',
                        pass: execMetrics.p90TravelSec !== null && execMetrics.p90TravelSec <= 480,
                      },
                      {
                        label: 'Total Response (Alarm → On Scene)',
                        avg: execMetrics.avgTotalSec,
                        p90: execMetrics.p90TotalSec,
                        targetLabel: '≤ 9:00 (1720)',
                        pass: execMetrics.p90TotalSec !== null && execMetrics.p90TotalSec <= 540,
                      },
                      {
                        label: 'On-Scene Duration (Scene → Clear)',
                        avg: execMetrics.avgOnSceneSec,
                        p90: null,
                        targetLabel: 'Informational',
                        pass: true,
                      },
                    ].map((row) => (
                      <tr key={row.label}>
                        <td className="py-2.5 pr-2 font-semibold text-[#0F172A] dark:text-slate-100">
                          {row.label}
                        </td>
                        <td className="font-mono-tabular px-2 py-2.5 text-right">
                          {formatDuration(row.avg)}
                        </td>
                        <td className="font-mono-tabular px-2 py-2.5 text-right font-bold">
                          {formatDuration(row.p90)}
                        </td>
                        <td className="font-mono-tabular px-2 py-2.5 text-right text-slate-500">
                          {row.targetLabel}
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          {row.targetLabel === 'Informational' ? (
                            <span className="rounded-[3px] border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              INFO
                            </span>
                          ) : row.pass ? (
                            <span className="rounded-[3px] border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300">
                              MET
                            </span>
                          ) : (
                            <span className="rounded-[3px] border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
                              REVIEW
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* City Council Compliance Scorecard + Ready-to-Paste Narrative */}
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="rounded-[4px] border border-[#C6D4DE] bg-white p-4 dark:border-[#263B4D] dark:bg-[#182633]">
              <h3 className="mb-3 border-b border-slate-200 pb-2 text-xs font-black uppercase tracking-wider text-[#0F172A] dark:border-[#263B4D] dark:text-white">
                Audit &amp; Compliance Scorecard
              </h3>
              <dl className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600 dark:text-slate-300">Apparatus Checks Logged</dt>
                  <dd className="font-mono-tabular font-bold">{filteredChecks.length}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600 dark:text-slate-300">Critical OOS Work Orders</dt>
                  <dd
                    className={`font-mono-tabular font-bold ${
                      criticalWorkOrdersCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600'
                    }`}
                  >
                    {criticalWorkOrdersCount}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600 dark:text-slate-300">NFPA Assets Overdue / EOL</dt>
                  <dd
                    className={`font-mono-tabular font-bold ${
                      overdueAssetsCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600'
                    }`}
                  >
                    {overdueAssetsCount} / {filteredAssets.length}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600 dark:text-slate-300">NFPA 1962 Hose Tested</dt>
                  <dd className="font-mono-tabular font-bold">
                    {totalHoseFeet.toLocaleString()} ft ({hosePassPct}% pass)
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600 dark:text-slate-300">Overdue Training Courses</dt>
                  <dd
                    className={`font-mono-tabular font-bold ${
                      totalOverdueTraining > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600'
                    }`}
                  >
                    {totalOverdueTraining}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 pt-2 dark:border-[#263B4D]">
                  <dt className="font-bold text-[#0F172A] dark:text-white">Est. Responder Stipends</dt>
                  <dd className="font-mono-tabular font-black text-emerald-700 dark:text-emerald-400">
                    ${totalStipendPayout.toLocaleString()}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="lg:col-span-2 rounded-[4px] border border-[#C6D4DE] bg-white p-4 dark:border-[#263B4D] dark:bg-[#182633]">
              <div className="mb-2.5 flex items-center justify-between border-b border-slate-200 pb-2 dark:border-[#263B4D]">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] dark:text-white">
                    City Council / Board Agenda Briefing Summary
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Auto-generated from live department data — ready to paste into council packets
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCouncilBrief}
                  className="no-print inline-flex items-center gap-1.5 rounded-[4px] border border-[#C6D4DE] bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-[#0F172A] hover:bg-slate-100 dark:border-[#334E61] dark:bg-[#121D27] dark:text-white"
                >
                  {copiedSummary ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Narrative
                    </>
                  )}
                </button>
              </div>
              <pre className="whitespace-pre-wrap rounded-[4px] border border-slate-200 bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-800 dark:border-[#263B4D] dark:bg-[#121D27] dark:text-slate-200">
                {councilBriefText}
              </pre>
            </section>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: CALL ANALYSIS & RESPONSE KPIs ==================== */}
      {view === 'CALL_ANALYSIS' && (
        <div className="space-y-5">
          {/* Multi-Dimension Call Filter Panel */}
          <div className="no-print rounded-[4px] border border-[#C6D4DE] bg-white p-4 dark:border-[#263B4D] dark:bg-[#182633]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#0F172A] dark:text-white">
                <Filter className="h-3.5 w-3.5 text-[#C81E1E] dark:text-amber-400" />
                <span>Call Analysis Filters</span>
                {activeCallFilterCount > 0 && (
                  <span className="rounded-[3px] bg-[#C81E1E] px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-white">
                    {activeCallFilterCount} Active
                  </span>
                )}
              </div>
              {activeCallFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetCallFilters}
                  className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-bold text-slate-500 hover:text-[#C81E1E] dark:text-slate-400 dark:hover:text-amber-400"
                >
                  <RotateCcw className="h-3 w-3" /> Reset Filters
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <div>
                <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase text-slate-500">
                  Call Category
                </label>
                <select
                  value={callCategoryFilter}
                  onChange={(e) => setCallCategoryFilter(e.target.value as 'ALL' | CallCategoryKey)}
                  className="w-full rounded-[4px] border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold dark:border-[#334E61] dark:bg-[#121D27]"
                >
                  <option value="ALL">All Categories</option>
                  {(Object.keys(CALL_CATEGORY_META) as CallCategoryKey[]).map((k) => (
                    <option key={k} value={k}>
                      {CALL_CATEGORY_META[k].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase text-slate-500">
                  Specific NERIS Type
                </label>
                <select
                  value={nerisTypeFilter}
                  onChange={(e) => setNerisTypeFilter(e.target.value as 'ALL' | NerisIncidentType)}
                  className="w-full rounded-[4px] border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold dark:border-[#334E61] dark:bg-[#121D27]"
                >
                  <option value="ALL">All NERIS Types</option>
                  {NERIS_INCIDENT_TYPES.map((t) => (
                    <option key={t.code} value={t.code}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase text-slate-500">
                  District / Box Zone
                </label>
                <select
                  value={zoneFilter}
                  onChange={(e) => setZoneFilter(e.target.value)}
                  className="w-full rounded-[4px] border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold dark:border-[#334E61] dark:bg-[#121D27]"
                >
                  <option value="ALL">All Districts / Zones</option>
                  {availableZones.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase text-slate-500">
                  Responding Unit
                </label>
                <select
                  value={unitFilter}
                  onChange={(e) => setUnitFilter(e.target.value)}
                  className="w-full rounded-[4px] border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold dark:border-[#334E61] dark:bg-[#121D27]"
                >
                  <option value="ALL">All Apparatus</option>
                  {apparatus.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.unitDesignator} ({a.type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase text-slate-500">
                  Shift Window
                </label>
                <select
                  value={shiftWindowFilter}
                  onChange={(e) => setShiftWindowFilter(e.target.value as 'ALL' | 'DAY' | 'NIGHT')}
                  className="w-full rounded-[4px] border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold dark:border-[#334E61] dark:bg-[#121D27]"
                >
                  <option value="ALL">All Hours (24/7)</option>
                  <option value="DAY">Day Shift (07:00–19:00)</option>
                  <option value="NIGHT">Night Shift (19:00–07:00)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase text-slate-500">
                  Report Status
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'ALL' | NerisIncident['status'])}
                  className="w-full rounded-[4px] border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold dark:border-[#334E61] dark:bg-[#121D27]"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="FINALIZED">Finalized</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="ACTIVE">Active</option>
                  <option value="DRAFT">Draft</option>
                </select>
              </div>
            </div>
          </div>

          <MetricRail
            items={[
              {
                label: 'Matching Calls',
                value: analysisMetrics.count,
                subtext: `of ${periodIncidents.length} in period`,
                tone: 'default',
              },
              {
                label: 'Avg Turnout Time',
                value: formatDuration(analysisMetrics.avgTurnoutSec),
                subtext: `90th pct: ${formatDuration(analysisMetrics.p90TurnoutSec)}`,
                tone: 'default',
              },
              {
                label: '90th-Pct Response',
                value: formatDuration(analysisMetrics.p90TotalSec),
                subtext: `Avg: ${formatDuration(analysisMetrics.avgTotalSec)}`,
                tone:
                  analysisMetrics.p90TotalSec !== null && analysisMetrics.p90TotalSec <= 540
                    ? 'emerald'
                    : 'amber',
              },
              {
                label: 'Avg Time On Scene',
                value: formatDuration(analysisMetrics.avgOnSceneSec),
                subtext: 'On Scene → Cleared',
                tone: 'default',
              },
              {
                label: 'Avg Staffing / Call',
                value: analysisMetrics.avgResponders,
                subtext: 'Responders per incident',
                tone: 'default',
              },
            ]}
          />

          {/* Breakdown by NERIS Incident Type */}
          <section className="rounded-[4px] border border-[#C6D4DE] bg-white dark:border-[#263B4D] dark:bg-[#182633]">
            <div className="border-b border-slate-200 px-4 py-3 dark:border-[#263B4D]">
              <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] dark:text-white">
                Breakdown by NERIS Incident Type
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 font-mono-tabular text-[10px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                    <th className="px-4 py-2.5">NERIS Call Type</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5 text-right">Calls</th>
                    <th className="px-3 py-2.5 w-40">Share</th>
                    <th className="px-3 py-2.5 text-right">Avg Turnout</th>
                    <th className="px-3 py-2.5 text-right">Avg Response</th>
                    <th className="px-3 py-2.5 text-right">90th Pct</th>
                    <th className="px-4 py-2.5 text-right">Avg Crew</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#263B4D]">
                  {nerisTypeBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                        No incidents match the active filters.
                      </td>
                    </tr>
                  ) : (
                    nerisTypeBreakdown.map((row) => {
                      const meta = CALL_CATEGORY_META[row.category];
                      return (
                        <tr key={row.code}>
                          <td className="px-4 py-2.5 font-bold text-[#0F172A] dark:text-white">
                            {row.label}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`rounded-[3px] border px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td className="font-mono-tabular px-3 py-2.5 text-right font-bold">
                            {row.count}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="h-2 flex-1 overflow-hidden rounded-[2px] bg-slate-100 dark:bg-[#121D27]">
                                <div
                                  className={`h-full ${meta.barClass}`}
                                  style={{ width: `${row.pct}%` }}
                                />
                              </div>
                              <span className="font-mono-tabular w-9 text-right text-[11px] font-bold">
                                {row.pct}%
                              </span>
                            </div>
                          </td>
                          <td className="font-mono-tabular px-3 py-2.5 text-right">
                            {row.avgTurnout}
                          </td>
                          <td className="font-mono-tabular px-3 py-2.5 text-right">
                            {row.avgResponse}
                          </td>
                          <td className="font-mono-tabular px-3 py-2.5 text-right font-bold">
                            {row.p90Response}
                          </td>
                          <td className="font-mono-tabular px-4 py-2.5 text-right">
                            {row.avgResponders}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Time-of-Day & Day-of-Week Demand + District & Unit Utilization */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* 24-Hr Demand + Day of Week */}
            <section className="rounded-[4px] border border-[#C6D4DE] bg-white p-4 dark:border-[#263B4D] dark:bg-[#182633]">
              <h3 className="mb-1 text-xs font-black uppercase tracking-wider text-[#0F172A] dark:text-white">
                Call Demand by Time of Day (24-Hr)
              </h3>
              <p className="mb-4 text-[11px] text-slate-500 dark:text-slate-400">
                Peak operational demand windows for shift staffing &amp; part-time scheduling
              </p>
              <div className="grid grid-cols-6 gap-2 items-end h-32 pt-2 border-b border-slate-200 dark:border-[#263B4D] pb-2">
                {timeOfDayData.map((b) => (
                  <div key={b.label} className="flex flex-col items-center justify-end h-full">
                    <span className="font-mono-tabular mb-1 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                      {b.count}
                    </span>
                    <div className="flex w-full items-end justify-center h-20 bg-slate-100/70 dark:bg-[#121D27] rounded-[2px] overflow-hidden">
                      <div
                        className="w-full bg-[#C81E1E] dark:bg-amber-500 transition-all"
                        style={{ height: `${b.count > 0 ? Math.max(12, b.heightPct) : 0}%` }}
                      />
                    </div>
                    <span className="font-mono-tabular mt-1.5 text-[10px] font-semibold text-slate-500">
                      {b.label}
                    </span>
                  </div>
                ))}
              </div>

              <h4 className="mt-4 mb-2 text-[11px] font-black uppercase tracking-wider text-[#0F172A] dark:text-white">
                Call Volume by Day of Week
              </h4>
              <div className="grid grid-cols-7 gap-1.5 items-end">
                {dayOfWeekData.map((d) => (
                  <div key={d.label} className="text-center">
                    <div className="font-mono-tabular text-[10px] font-bold text-slate-600 dark:text-slate-300">
                      {d.count}
                    </div>
                    <div className="mt-1 h-10 w-full flex items-end bg-slate-100 dark:bg-[#121D27] rounded-[2px] overflow-hidden">
                      <div
                        className="w-full bg-[#182633] dark:bg-[#8FB5C9]"
                        style={{ height: `${d.count > 0 ? Math.max(15, d.heightPct) : 0}%` }}
                      />
                    </div>
                    <div className="font-mono-tabular mt-1 text-[10px] font-semibold text-slate-500">
                      {d.label}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* District Zone & Apparatus Utilization */}
            <section className="space-y-4">
              <div className="rounded-[4px] border border-[#C6D4DE] bg-white p-4 dark:border-[#263B4D] dark:bg-[#182633]">
                <h3 className="mb-2.5 border-b border-slate-200 pb-2 text-xs font-black uppercase tracking-wider text-[#0F172A] dark:border-[#263B4D] dark:text-white">
                  Apparatus Run Volume &amp; Utilization
                </h3>
                <div className="space-y-2">
                  {apparatusUtilization.map((u) => (
                    <div key={u.id} className="flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <span className="font-bold text-[#0F172A] dark:text-white">{u.unit}</span>
                        <span className="ml-1.5 text-[11px] text-slate-500">{u.type}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular text-[11px] text-slate-500">
                          Avg scene {u.avgOnScene}
                        </span>
                        <span className="font-mono-tabular font-bold text-[#0F172A] dark:text-white">
                          {u.runs} runs ({u.pct}%)
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[4px] border border-[#C6D4DE] bg-white p-4 dark:border-[#263B4D] dark:bg-[#182633]">
                <h3 className="mb-2.5 border-b border-slate-200 pb-2 text-xs font-black uppercase tracking-wider text-[#0F172A] dark:border-[#263B4D] dark:text-white">
                  Calls by District / Box Zone
                </h3>
                <div className="space-y-2">
                  {zoneBreakdown.length === 0 ? (
                    <p className="text-xs text-slate-500">No zone data for current filters.</p>
                  ) : (
                    zoneBreakdown.map((z) => (
                      <div key={z.zone} className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold text-[#0F172A] dark:text-slate-100">
                          {z.zone}
                        </span>
                        <span className="font-mono-tabular shrink-0 text-[11px]">
                          <strong>{z.count}</strong> ({z.pct}%) • Avg {z.avgResponse}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* Filtered Incident Detail Log */}
          <section className="rounded-[4px] border border-[#C6D4DE] bg-white dark:border-[#263B4D] dark:bg-[#182633]">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-[#263B4D]">
              <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] dark:text-white">
                Filtered NERIS Incident Detail ({analyzedIncidents.length})
              </h3>
              <Flame className="h-4 w-4 text-[#C81E1E]" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 font-mono-tabular text-[10px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                    <th className="px-4 py-2.5">Incident #</th>
                    <th className="px-3 py-2.5">NERIS Type</th>
                    <th className="px-3 py-2.5">Location / Zone</th>
                    <th className="px-3 py-2.5">Alarm</th>
                    <th className="px-3 py-2.5 text-right">Turnout</th>
                    <th className="px-3 py-2.5 text-right">Response</th>
                    <th className="px-3 py-2.5">Units</th>
                    <th className="px-4 py-2.5 text-right">Crew</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#263B4D]">
                  {analyzedIncidents.map((i) => (
                    <tr key={i.id}>
                      <td className="font-mono-tabular px-4 py-2.5 font-bold">
                        #{i.incidentNumber}
                      </td>
                      <td className="px-3 py-2.5 font-semibold">
                        {typeMap.get(i.nerisTypeCode) ?? i.nerisTypeCode}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-[#0F172A] dark:text-slate-100">
                          {i.locationAddress}
                        </div>
                        <div className="text-[11px] text-slate-500">{i.districtZone}</div>
                      </td>
                      <td className="font-mono-tabular px-3 py-2.5">{i.alarmAt.replace('T', ' ')}</td>
                      <td className="font-mono-tabular px-3 py-2.5 text-right">
                        {formatDuration(diffSeconds(i.alarmAt, i.enrouteAt))}
                      </td>
                      <td className="font-mono-tabular px-3 py-2.5 text-right font-bold">
                        {formatDuration(diffSeconds(i.alarmAt, i.onSceneAt))}
                      </td>
                      <td className="px-3 py-2.5 font-mono-tabular text-[11px]">
                        {i.respondingUnitIds.map((u) => rigMap.get(u)?.unitDesignator ?? u).join(', ')}
                      </td>
                      <td className="font-mono-tabular px-4 py-2.5 text-right font-bold">
                        {(i.respondingMemberIds ?? []).length}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 3: RESPONDER STIPENDS ==================== */}
      {view === 'STIPEND' && (
        <div className="space-y-4">
          <MetricRail
            items={[
              {
                label: 'Total Period Payout',
                value: `$${totalStipendPayout.toLocaleString()}`,
                subtext: `$${ratePerCall}/call + $${officerBonus} officer bonus`,
                tone: 'emerald',
              },
              {
                label: 'Qualifying Incidents',
                value: periodIncidents.length,
                subtext: 'In selected reporting period',
                tone: 'default',
              },
              {
                label: 'Avg Response Rate',
                value: `${avgResponseRatePct}%`,
                subtext: `Target threshold: ${minResponsePct}%`,
                tone: avgResponseRatePct >= minResponsePct ? 'emerald' : 'amber',
              },
              {
                label: 'Active Roster',
                value: filteredMembers.length,
                subtext: `${stipendRows.filter((r) => r.MeetsThreshold).length} meeting threshold`,
                tone: 'default',
              },
            ]}
          />

          <div className="no-print flex flex-wrap items-end gap-4 rounded-[4px] border border-[#C6D4DE] bg-white p-4 dark:border-[#263B4D] dark:bg-[#182633]">
            <div>
              <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase text-slate-500">
                Base Rate ($ / Call)
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={ratePerCall}
                onChange={(e) => setRatePerCall(Math.max(0, Number(e.target.value)))}
                className="font-mono-tabular w-28 rounded-[4px] border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-bold dark:border-[#334E61] dark:bg-[#121D27]"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase text-slate-500">
                Officer / IC Bonus ($ / Call)
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={officerBonus}
                onChange={(e) => setOfficerBonus(Math.max(0, Number(e.target.value)))}
                className="font-mono-tabular w-28 rounded-[4px] border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-bold dark:border-[#334E61] dark:bg-[#121D27]"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase text-slate-500">
                Min Participation (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step={5}
                value={minResponsePct}
                onChange={(e) => setMinResponsePct(Math.max(0, Math.min(100, Number(e.target.value))))}
                className="font-mono-tabular w-28 rounded-[4px] border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-bold dark:border-[#334E61] dark:bg-[#121D27]"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-[4px] border border-[#C6D4DE] bg-white dark:border-[#263B4D] dark:bg-[#182633]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 font-mono-tabular text-[10px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                  <th className="px-4 py-3">Badge</th>
                  <th className="px-3 py-3">Firefighter</th>
                  <th className="px-3 py-3">Rank</th>
                  <th className="px-3 py-3 text-right">Fire Calls</th>
                  <th className="px-3 py-3 text-right">Other Calls</th>
                  <th className="px-3 py-3 text-right">Total Calls</th>
                  <th className="px-3 py-3 text-right">Response %</th>
                  <th className="px-3 py-3 text-right">Officer Bonus</th>
                  <th className="px-4 py-3 text-right">Total Payout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#263B4D]">
                {stipendRows.map((r) => (
                  <tr key={r.id}>
                    <td className="font-mono-tabular px-4 py-2.5 font-bold">{r.Badge}</td>
                    <td className="px-3 py-2.5 font-bold text-[#0F172A] dark:text-white">
                      {r.Member}
                    </td>
                    <td className="px-3 py-2.5">{r.Rank}</td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right">{r.FireCalls}</td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right">{r.OtherCalls}</td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right font-bold">
                      {r.CallsResponded} / {r.TotalDeptCalls}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span
                        className={`rounded-[3px] border px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold ${
                          r.MeetsThreshold
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {r.ResponsePct}
                      </span>
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right text-slate-500">
                      ${r.OfficerBonusUsd.toLocaleString()}
                    </td>
                    <td className="font-mono-tabular px-4 py-2.5 text-right font-black text-emerald-700 dark:text-emerald-400">
                      ${r.StipendPayoutUsd.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: FLEET, TRUCK CHECKS & MAINTENANCE COSTS ==================== */}
      {view === 'FLEET_COMPLIANCE' && (
        <div className="space-y-5">
          <MetricRail
            items={[
              {
                label: 'Front-Line Readiness',
                value: `${fleetInServiceCount}/${filteredApparatus.length}`,
                subtext: `${fleetReadinessPct}% in service`,
                tone: fleetReadinessPct === 100 ? 'emerald' : 'amber',
              },
              {
                label: 'Truck Checks Logged',
                value: filteredChecks.length,
                subtext: 'With SCBA PAK verification',
                tone: 'default',
              },
              {
                label: 'Open Work Orders',
                value: openWorkOrdersCount,
                subtext: `${criticalWorkOrdersCount} critical OOS`,
                tone: criticalWorkOrdersCount > 0 ? 'crimson' : 'default',
              },
              {
                label: 'Fleet Maintenance Spend',
                value: `$${totalMaintenanceSpend.toLocaleString()}`,
                subtext: `${filteredServiceLogs.length} service records`,
                tone: 'default',
              },
            ]}
          />

          {/* Fleet Cost & Readiness Rollup */}
          <section className="rounded-[4px] border border-[#C6D4DE] bg-white dark:border-[#263B4D] dark:bg-[#182633]">
            <div className="border-b border-slate-200 px-4 py-3 dark:border-[#263B4D]">
              <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] dark:text-white">
                Apparatus Readiness, Meter Readings &amp; Maintenance Cost Summary
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 font-mono-tabular text-[10px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                    <th className="px-4 py-2.5">Apparatus</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Mileage</th>
                    <th className="px-3 py-2.5 text-right">Eng / Pump Hrs</th>
                    <th className="px-3 py-2.5">Last Oil Change</th>
                    <th className="px-3 py-2.5 text-right">Open WOs</th>
                    <th className="px-4 py-2.5 text-right">Period Maint. Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#263B4D]">
                  {filteredApparatus.map((rig) => {
                    const rigSpend = filteredServiceLogs
                      .filter((s) => s.apparatusId === rig.id)
                      .reduce((sum, s) => sum + (s.costUsd ?? 0), 0);
                    const rigWos = filteredWorkOrders.filter(
                      (w) => w.apparatusId === rig.id && w.status !== 'RESOLVED'
                    ).length;
                    return (
                      <tr key={rig.id}>
                        <td className="px-4 py-2.5 font-bold text-[#0F172A] dark:text-white">
                          {rig.unitDesignator}{' '}
                          <span className="font-normal text-slate-500">({rig.type})</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`rounded-[3px] border px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase ${
                              rig.status === 'IN_SERVICE'
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : rig.status === 'LIMITED_SERVICE'
                                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
                                : 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                            }`}
                          >
                            {rig.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="font-mono-tabular px-3 py-2.5 text-right">
                          {rig.mileage.toLocaleString()} mi
                        </td>
                        <td className="font-mono-tabular px-3 py-2.5 text-right">
                          {rig.engineHours} / {rig.pumpHours}
                        </td>
                        <td className="font-mono-tabular px-3 py-2.5">
                          {rig.lastOilChangeDate ?? '—'}
                        </td>
                        <td className="font-mono-tabular px-3 py-2.5 text-right font-bold">
                          {rigWos}
                        </td>
                        <td className="font-mono-tabular px-4 py-2.5 text-right font-bold">
                          ${rigSpend.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Truck Checks & Individual SCBA PAK Audit Log */}
          <section className="rounded-[4px] border border-[#C6D4DE] bg-white dark:border-[#263B4D] dark:bg-[#182633]">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-[#263B4D]">
              <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] dark:text-white">
                Truck Checks &amp; Individual SCBA PAK # Audit Log
              </h3>
              <ClipboardCheck className="h-4 w-4 text-slate-400" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 font-mono-tabular text-[10px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                    <th className="px-4 py-2.5">Timestamp</th>
                    <th className="px-3 py-2.5">Apparatus</th>
                    <th className="px-3 py-2.5">Inspector</th>
                    <th className="px-3 py-2.5 text-right">Mileage</th>
                    <th className="px-3 py-2.5">Individual SCBA PAK #s Verified</th>
                    <th className="px-4 py-2.5 text-right">Deficiencies</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#263B4D]">
                  {filteredChecks.map((c) => (
                    <tr key={c.id}>
                      <td className="font-mono-tabular px-4 py-2.5">
                        {new Date(c.submittedAt).toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 font-bold">
                        {rigMap.get(c.apparatusId)?.unitDesignator ?? c.apparatusId}
                      </td>
                      <td className="px-3 py-2.5">{c.inspectorName}</td>
                      <td className="font-mono-tabular px-3 py-2.5 text-right">
                        {c.mileage.toLocaleString()}
                      </td>
                      <td className="font-mono-tabular px-3 py-2.5">
                        {(c.scbaInspections ?? []).length > 0
                          ? c.scbaInspections!
                              .map((s) => `${s.inspectedPakNumber} (${s.psi} PSI)`)
                              .join(', ')
                          : 'Standard cab check'}
                      </td>
                      <td className="font-mono-tabular px-4 py-2.5 text-right font-bold">
                        {c.deficiencyCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 5: NFPA EQUIPMENT PM, EOL & 1962 HOSE ==================== */}
      {view === 'NFPA_COMPLIANCE' && (
        <div className="space-y-5">
          <MetricRail
            items={[
              {
                label: 'Compliant Assets',
                value: compliantAssetsCount,
                subtext: `${equipCompliancePct}% current`,
                tone: 'emerald',
              },
              {
                label: 'Due Soon (≤30d)',
                value: dueSoonAssetsCount,
                subtext: 'Upcoming inspections',
                tone: dueSoonAssetsCount > 0 ? 'amber' : 'default',
              },
              {
                label: 'Overdue / EOL Expired',
                value: overdueAssetsCount,
                subtext: 'Immediate compliance action',
                tone: overdueAssetsCount > 0 ? 'crimson' : 'emerald',
              },
              {
                label: 'NFPA 1962 Hose Tested',
                value: `${totalHoseFeet.toLocaleString()} ft`,
                subtext: `${hosePassPct}% pass (${passedHoseCount}/${filteredHose.length})`,
                tone: hosePassPct === 100 ? 'emerald' : 'amber',
              },
            ]}
          />

          {/* Equipment Compliance Filter */}
          <div className="no-print flex flex-wrap items-end gap-3 rounded-[4px] border border-[#C6D4DE] bg-white p-3.5 dark:border-[#263B4D] dark:bg-[#182633]">
            <div>
              <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase text-slate-500">
                Compliance Status
              </label>
              <select
                value={equipStatusFilter}
                onChange={(e) =>
                  setEquipStatusFilter(e.target.value as 'ALL' | 'OVERDUE' | 'DUE_SOON' | 'COMPLIANT')
                }
                className="rounded-[4px] border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold dark:border-[#334E61] dark:bg-[#121D27]"
              >
                <option value="ALL">All Statuses</option>
                <option value="OVERDUE">Overdue / EOL Expired</option>
                <option value="DUE_SOON">Due Soon</option>
                <option value="COMPLIANT">Compliant</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase text-slate-500">
                Equipment Category
              </label>
              <select
                value={equipCategoryFilter}
                onChange={(e) =>
                  setEquipCategoryFilter(e.target.value as 'ALL' | EquipmentCategory)
                }
                className="rounded-[4px] border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold dark:border-[#334E61] dark:bg-[#121D27]"
              >
                <option value="ALL">All Categories</option>
                <option value="SCBA_CYLINDER">SCBA Cylinders (NFPA 1852)</option>
                <option value="SCBA_PACK">SCBA Packs (NFPA 1852)</option>
                <option value="BUNKER_GEAR">Bunker Gear / PPE (NFPA 1851)</option>
                <option value="HAZMAT_SUIT">HazMat Gear (NFPA 1991)</option>
                <option value="FIRE_HOSE">Fire Hose (NFPA 1962)</option>
                <option value="GROUND_LADDER">Ground Ladders (NFPA 1932)</option>
                <option value="GAS_MONITOR">Portable Gas Detectors</option>
                <option value="EXTRICATION_TOOL">Extrication Tools</option>
              </select>
            </div>
          </div>

          <section className="rounded-[4px] border border-[#C6D4DE] bg-white dark:border-[#263B4D] dark:bg-[#182633]">
            <div className="border-b border-slate-200 px-4 py-3 dark:border-[#263B4D]">
              <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] dark:text-white">
                NFPA Equipment Inspection &amp; End-of-Life Audit ({visibleComplianceAssets.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 font-mono-tabular text-[10px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                    <th className="px-4 py-2.5">Asset Tag</th>
                    <th className="px-3 py-2.5">Equipment / NFPA Standard</th>
                    <th className="px-3 py-2.5">Assigned To</th>
                    <th className="px-3 py-2.5">Last Service</th>
                    <th className="px-3 py-2.5">Next Due</th>
                    <th className="px-4 py-2.5">End of Life</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#263B4D]">
                  {visibleComplianceAssets.map((a) => (
                    <tr key={a.id}>
                      <td className="font-mono-tabular px-4 py-2.5 font-bold">{a.assetTag}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-bold text-[#0F172A] dark:text-white">{a.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {a.nfpaStandard} {a.detectorSubtype ? `• ${a.detectorSubtype}` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">{a.assignedTo}</td>
                      <td className="font-mono-tabular px-3 py-2.5">{a.lastTestDate}</td>
                      <td className="font-mono-tabular px-3 py-2.5 font-bold">
                        {a.nextTestDueDate}
                      </td>
                      <td className="font-mono-tabular px-4 py-2.5 font-bold text-rose-600 dark:text-rose-400">
                        {a.endOfLifeDate}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* NFPA 1962 Hose Testing Results */}
          <section className="rounded-[4px] border border-[#C6D4DE] bg-white dark:border-[#263B4D] dark:bg-[#182633]">
            <div className="border-b border-slate-200 px-4 py-3 dark:border-[#263B4D]">
              <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A] dark:text-white">
                NFPA 1962 Annual Hose Testing Log ({filteredHose.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 font-mono-tabular text-[10px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                    <th className="px-4 py-2.5">Hose ID</th>
                    <th className="px-3 py-2.5">Apparatus</th>
                    <th className="px-3 py-2.5">Size / Length</th>
                    <th className="px-3 py-2.5 text-right">Test PSI</th>
                    <th className="px-3 py-2.5">Test Date</th>
                    <th className="px-3 py-2.5">Tested By</th>
                    <th className="px-4 py-2.5 text-right">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#263B4D]">
                  {filteredHose.map((h) => (
                    <tr key={h.id}>
                      <td className="font-mono-tabular px-4 py-2.5 font-bold">{h.hoseId}</td>
                      <td className="px-3 py-2.5">
                        {rigMap.get(h.apparatusId)?.unitDesignator ?? h.apparatusId}
                      </td>
                      <td className="font-mono-tabular px-3 py-2.5">
                        {h.diameterInches}&quot; × {h.lengthFt} ft
                      </td>
                      <td className="font-mono-tabular px-3 py-2.5 text-right">{h.testPsi} PSI</td>
                      <td className="font-mono-tabular px-3 py-2.5">{h.testDate}</td>
                      <td className="px-3 py-2.5">{h.testedBy}</td>
                      <td className="px-4 py-2.5 text-right">
                        <span
                          className={`rounded-[3px] border px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase ${
                            h.result === 'PASS'
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                          }`}
                        >
                          {h.result}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 6: TRAINING & CE COMPLIANCE MATRIX ==================== */}
      {view === 'TRAINING_CE' && (
        <div className="space-y-4">
          <MetricRail
            items={[
              {
                label: 'Roster Compliance',
                value: `${rosterTrainingCompliantPct}%`,
                subtext: 'Zero overdue assignments',
                tone: rosterTrainingCompliantPct === 100 ? 'emerald' : 'amber',
              },
              {
                label: 'Total CE Hours Earned',
                value: `${totalCeHoursEarned} hrs`,
                subtext: `Target: ${annualCeTarget} hrs / member`,
                tone: 'default',
              },
              {
                label: 'Overdue Assignments',
                value: totalOverdueTraining,
                subtext: 'Across active personnel',
                tone: totalOverdueTraining > 0 ? 'crimson' : 'emerald',
              },
              {
                label: 'Courses in Catalog',
                value: courses.length,
                subtext: 'Internal & outside CEs',
                tone: 'default',
              },
            ]}
          />

          <div className="no-print flex items-end gap-3 rounded-[4px] border border-[#C6D4DE] bg-white p-3.5 dark:border-[#263B4D] dark:bg-[#182633]">
            <div>
              <label className="mb-1 block font-mono-tabular text-[10px] font-bold uppercase text-slate-500">
                Annual CE Requirement (Hrs / Member)
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={annualCeTarget}
                onChange={(e) => setAnnualCeTarget(Math.max(1, Number(e.target.value)))}
                className="font-mono-tabular w-28 rounded-[4px] border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-bold dark:border-[#334E61] dark:bg-[#121D27]"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-[4px] border border-[#C6D4DE] bg-white dark:border-[#263B4D] dark:bg-[#182633]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 font-mono-tabular text-[10px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                  <th className="px-4 py-3">Badge</th>
                  <th className="px-3 py-3">Firefighter</th>
                  <th className="px-3 py-3">Rank</th>
                  <th className="px-3 py-3 text-right">Completed</th>
                  <th className="px-3 py-3 w-44">Annual CE Progress</th>
                  <th className="px-3 py-3 text-right">Overdue</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#263B4D]">
                {trainingRows.map((r) => (
                  <tr key={r.id}>
                    <td className="font-mono-tabular px-4 py-2.5 font-bold">{r.Badge}</td>
                    <td className="px-3 py-2.5 font-bold text-[#0F172A] dark:text-white">
                      {r.Member}
                    </td>
                    <td className="px-3 py-2.5">{r.Rank}</td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right">
                      {r.CompletedCourses} / {r.AssignedCourses}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-[2px] bg-slate-100 dark:bg-[#121D27]">
                          <div
                            className={`h-full ${
                              r.TargetPct >= 100 ? 'bg-emerald-600' : 'bg-[#182633] dark:bg-amber-500'
                            }`}
                            style={{ width: `${r.TargetPct}%` }}
                          />
                        </div>
                        <span className="font-mono-tabular w-16 text-right text-[11px] font-bold">
                          {r.EarnedCeHours}/{r.TargetCeHours}h
                        </span>
                      </div>
                    </td>
                    <td
                      className={`font-mono-tabular px-3 py-2.5 text-right font-bold ${
                        r.OverdueCourses > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600'
                      }`}
                    >
                      {r.OverdueCourses}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <span
                        className={`rounded-[3px] border px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase ${
                          r.Status === 'COMPLIANT'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : r.Status === 'OVERDUE'
                            ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                            : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
                        }`}
                      >
                        {r.Status.replace('_', ' ')}
                      </span>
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
