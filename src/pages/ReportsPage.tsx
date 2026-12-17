import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import * as XLSX from 'xlsx';
import {
  BarChart3,
  ClipboardCheck,
  DollarSign,
  FileSpreadsheet,
  GraduationCap,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { db } from '../db/database';
import { useAppContext } from '../context/AppContext';
import { NERIS_INCIDENT_TYPES } from '../types/models';

type ReportView = 'STIPEND' | 'TRUCK_CHECKS' | 'NFPA_COMPLIANCE' | 'TRAINING_CE' | 'NERIS_RUNS';

export function ReportsPage() {
  const { activeStationId } = useAppContext();

  const settings = useLiveQuery(() => db.departmentSettings.get('default'), []);
  const apparatus = useLiveQuery(() => db.apparatus.toArray(), []) ?? [];
  const members = useLiveQuery(() => db.members.orderBy('seniorityRank').toArray(), []) ?? [];
  const checks = useLiveQuery(() => db.truckCheckSubmissions.toArray(), []) ?? [];
  const incidents = useLiveQuery(() => db.incidents.toArray(), []) ?? [];
  const assets = useLiveQuery(() => db.equipmentAssets.toArray(), []) ?? [];
  const hoseTests = useLiveQuery(() => db.hoseTestLogs.toArray(), []) ?? [];
  const serviceLogs = useLiveQuery(() => db.vehicleServiceLogs.toArray(), []) ?? [];
  const courses = useLiveQuery(() => db.trainingCourses.toArray(), []) ?? [];
  const assignments = useLiveQuery(() => db.trainingAssignments.toArray(), []) ?? [];

  const [view, setView] = useState<ReportView>('STIPEND');
  const [ratePerCall, setRatePerCall] = useState<number>(25);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const rigMap = new Map(apparatus.map((a) => [a.id, a]));
  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const typeMap = new Map(NERIS_INCIDENT_TYPES.map((t) => [t.code, t.label]));

  const filteredIncidents = incidents.filter((inc) => {
    if (activeStationId !== 'ALL' && inc.stationId !== activeStationId) return false;
    const d = inc.alarmAt.slice(0, 10);
    if (startDate && d < startDate) return false;
    if (endDate && d > endDate) return false;
    return true;
  });

  const filteredMembers = members.filter(
    (m) => m.isActive && (activeStationId === 'ALL' || m.stationId === activeStationId)
  );
  const filteredChecks = checks
    .filter((c) => activeStationId === 'ALL' || c.stationId === activeStationId)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const filteredAssets = assets.filter(
    (a) => activeStationId === 'ALL' || a.stationId === activeStationId
  );
  const filteredHose = hoseTests.filter(
    (h) => activeStationId === 'ALL' || h.stationId === activeStationId
  );

  // Build Responder Stipend Rows
  const stipendRows = filteredMembers.map((m) => {
    const callsResponded = filteredIncidents.filter((inc) =>
      (inc.respondingMemberIds ?? []).includes(m.id)
    ).length;
    const pct =
      filteredIncidents.length > 0
        ? Math.round((callsResponded / filteredIncidents.length) * 100)
        : 0;
    return {
      Badge: `#${m.badgeNumber}`,
      Member: `${m.firstName} ${m.lastName}`,
      Rank: m.rank,
      CallsResponded: callsResponded,
      TotalDeptCalls: filteredIncidents.length,
      ResponsePct: `${pct}%`,
      RatePerCall: ratePerCall,
      StipendPayoutUsd: callsResponded * ratePerCall,
    };
  });

  const totalStipendPayout = stipendRows.reduce((sum, r) => sum + r.StipendPayoutUsd, 0);

  // Build Training CE Rows
  const trainingRows = filteredMembers.map((m) => {
    const mAssign = assignments.filter((a) => a.memberId === m.id);
    const completed = mAssign.filter((a) => a.status === 'COMPLETED');
    const ceHours = completed.reduce(
      (sum, a) => sum + (courseMap.get(a.courseId)?.ceHours ?? 0),
      0
    );
    const todayIso = new Date().toISOString().slice(0, 10);
    const overdue = mAssign.filter((a) => a.status !== 'COMPLETED' && a.dueDate < todayIso).length;
    return {
      Badge: `#${m.badgeNumber}`,
      Member: `${m.firstName} ${m.lastName}`,
      Rank: m.rank,
      CompletedCourses: completed.length,
      EarnedCeHours: ceHours,
      OverdueCourses: overdue,
    };
  });

  // Master Multi-Sheet Excel Export (.xlsx)
  const handleExportMasterExcel = () => {
    const wb = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stipendRows), 'Stipends');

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

    const svcRows = serviceLogs.map((s) => ({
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
      'Vehicle_History'
    );

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(trainingRows), 'Training_CE');

    const nerisRows = filteredIncidents.map((i) => ({
      IncidentNumber: i.incidentNumber,
      Type: typeMap.get(i.nerisTypeCode) ?? i.nerisTypeCode,
      Address: i.locationAddress,
      Alarm: i.alarmAt,
      OnScene: i.onSceneAt,
      Units: i.respondingUnitIds.map((u) => rigMap.get(u)?.unitDesignator ?? u).join(', '),
      ResponderCount: (i.respondingMemberIds ?? []).length,
      CommandOfficer: i.commandOfficer,
      Status: i.status,
    }));
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(nerisRows.length ? nerisRows : [{ Note: 'No incidents' }]),
      'NERIS_Incidents'
    );

    const stamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `pizfo-compliance-workbook-${stamp}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* Header + Export Controls */}
      <div className="no-print flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#C81E1E] dark:text-amber-400">
            <BarChart3 className="h-4 w-4" />
            <span>Compliance Audits, Responder Stipends, Excel &amp; Printable PDFs</span>
          </div>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-[#0F172A] dark:text-white">
            Reports &amp; Compliance Exports
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportMasterExcel}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-500"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Download Master Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#182633] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#334E61] dark:bg-amber-500 dark:text-slate-950"
          >
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Print-Only Header */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4">
        <h1 className="text-xl font-black text-slate-900">
          {settings?.departmentName ?? 'Pine Valley Fire District'} — Official Compliance Report
        </h1>
        <p className="text-xs text-slate-600">
          FDID: {settings?.fdid ?? 'N/A'} • Generated by PizFö (PIZ HSE) on {new Date().toLocaleString()} • Non-PHI Operational Record
        </p>
      </div>

      {/* Report Selector Tabs */}
      <div className="no-print flex gap-1.5 overflow-x-auto rounded-2xl border border-[#C6D4DE] bg-white p-1.5 dark:border-[#263B4D] dark:bg-[#182633]">
        {(
          [
            { id: 'STIPEND', label: 'Responder Stipends & Calls', icon: DollarSign },
            { id: 'TRUCK_CHECKS', label: 'Truck Checks & SCBA PAKs', icon: ClipboardCheck },
            { id: 'NFPA_COMPLIANCE', label: 'NFPA Equipment & Hose Tests', icon: ShieldCheck },
            { id: 'TRAINING_CE', label: 'Training & CE Matrix', icon: GraduationCap },
            { id: 'NERIS_RUNS', label: 'NERIS Incident Log', icon: BarChart3 },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setView(t.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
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

      {/* ==================== REPORT 1: STIPENDS & CALL RESPONSE ==================== */}
      {view === 'STIPEND' && (
        <div className="space-y-4">
          <div className="no-print flex flex-wrap items-end gap-3 rounded-xl border border-[#C6D4DE] bg-white p-4 dark:border-[#263B4D] dark:bg-[#182633]">
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                Stipend Rate ($ / Call)
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={ratePerCall}
                onChange={(e) => setRatePerCall(Math.max(0, Number(e.target.value)))}
                className="font-mono-tabular w-28 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-bold dark:border-[#334E61] dark:bg-[#121D27]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">From Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="font-mono-tabular rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-[#334E61] dark:bg-[#121D27]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">To Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="font-mono-tabular rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-[#334E61] dark:bg-[#121D27]"
              />
            </div>
            <div className="ml-auto text-right">
              <div className="text-[10px] font-bold uppercase text-slate-500">Total Period Stipend</div>
              <div className="font-mono-tabular text-xl font-black text-emerald-600 dark:text-emerald-400">
                ${totalStipendPayout.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#C6D4DE] bg-white shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                  <th className="px-4 py-3">Badge</th>
                  <th className="px-3 py-3">Firefighter</th>
                  <th className="px-3 py-3">Rank</th>
                  <th className="px-3 py-3 text-right">Calls Responded</th>
                  <th className="px-3 py-3 text-right">Response %</th>
                  <th className="px-4 py-3 text-right">Stipend Payout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#263B4D]">
                {stipendRows.map((r) => (
                  <tr key={r.Badge}>
                    <td className="font-mono-tabular px-4 py-2.5 font-bold">{r.Badge}</td>
                    <td className="px-3 py-2.5 font-bold text-[#0F172A] dark:text-white">{r.Member}</td>
                    <td className="px-3 py-2.5">{r.Rank}</td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right font-bold">
                      {r.CallsResponded} / {r.TotalDeptCalls}
                    </td>
                    <td className="font-mono-tabular px-3 py-2.5 text-right">{r.ResponsePct}</td>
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

      {/* ==================== REPORT 2: TRUCK CHECKS & SCBA PAKS ==================== */}
      {view === 'TRUCK_CHECKS' && (
        <div className="overflow-x-auto rounded-2xl border border-[#C6D4DE] bg-white shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-3 py-3">Apparatus</th>
                <th className="px-3 py-3">Inspector</th>
                <th className="px-3 py-3 text-right">Mileage</th>
                <th className="px-3 py-3">Individual SCBA PAK #s Verified</th>
                <th className="px-3 py-3 text-right">Deficiencies</th>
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
                  <td className="font-mono-tabular px-3 py-2.5 text-right font-bold">
                    {c.deficiencyCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ==================== REPORT 3: NFPA EQUIPMENT & HOSE ==================== */}
      {view === 'NFPA_COMPLIANCE' && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-2xl border border-[#C6D4DE] bg-white shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                  <th className="px-4 py-3">Asset Tag</th>
                  <th className="px-3 py-3">Equipment / NFPA Standard</th>
                  <th className="px-3 py-3">Assigned To</th>
                  <th className="px-3 py-3">Last Service</th>
                  <th className="px-3 py-3">Next Due</th>
                  <th className="px-3 py-3">End of Life</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#263B4D]">
                {filteredAssets.map((a) => (
                  <tr key={a.id}>
                    <td className="font-mono-tabular px-4 py-2.5 font-bold">{a.assetTag}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-bold">{a.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {a.nfpaStandard} {a.detectorSubtype ? `• ${a.detectorSubtype}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">{a.assignedTo}</td>
                    <td className="font-mono-tabular px-3 py-2.5">{a.lastTestDate}</td>
                    <td className="font-mono-tabular px-3 py-2.5 font-bold">{a.nextTestDueDate}</td>
                    <td className="font-mono-tabular px-3 py-2.5 font-bold text-rose-600 dark:text-rose-400">
                      {a.endOfLifeDate}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== REPORT 4: TRAINING & CE MATRIX ==================== */}
      {view === 'TRAINING_CE' && (
        <div className="overflow-x-auto rounded-2xl border border-[#C6D4DE] bg-white shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                <th className="px-4 py-3">Badge</th>
                <th className="px-3 py-3">Firefighter</th>
                <th className="px-3 py-3">Rank</th>
                <th className="px-3 py-3 text-right">Courses Completed</th>
                <th className="px-3 py-3 text-right">Earned CE Hours</th>
                <th className="px-4 py-3 text-right">Overdue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#263B4D]">
              {trainingRows.map((r) => (
                <tr key={r.Badge}>
                  <td className="font-mono-tabular px-4 py-2.5 font-bold">{r.Badge}</td>
                  <td className="px-3 py-2.5 font-bold">{r.Member}</td>
                  <td className="px-3 py-2.5">{r.Rank}</td>
                  <td className="font-mono-tabular px-3 py-2.5 text-right">{r.CompletedCourses}</td>
                  <td className="font-mono-tabular px-3 py-2.5 text-right font-bold">
                    {r.EarnedCeHours} hrs
                  </td>
                  <td
                    className={`font-mono-tabular px-4 py-2.5 text-right font-bold ${
                      r.OverdueCourses > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600'
                    }`}
                  >
                    {r.OverdueCourses}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ==================== REPORT 5: NERIS INCIDENT LOG ==================== */}
      {view === 'NERIS_RUNS' && (
        <div className="overflow-x-auto rounded-2xl border border-[#C6D4DE] bg-white shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500 dark:border-[#263B4D]">
                <th className="px-4 py-3">Incident #</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Location</th>
                <th className="px-3 py-3">Alarm</th>
                <th className="px-3 py-3">Units</th>
                <th className="px-3 py-3 text-right">Responders</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#263B4D]">
              {filteredIncidents.map((i) => (
                <tr key={i.id}>
                  <td className="font-mono-tabular px-4 py-2.5 font-bold">#{i.incidentNumber}</td>
                  <td className="px-3 py-2.5 font-semibold">
                    {typeMap.get(i.nerisTypeCode) ?? i.nerisTypeCode}
                  </td>
                  <td className="px-3 py-2.5">{i.locationAddress}</td>
                  <td className="font-mono-tabular px-3 py-2.5">{i.alarmAt}</td>
                  <td className="px-3 py-2.5">
                    {i.respondingUnitIds.map((u) => rigMap.get(u)?.unitDesignator ?? u).join(', ')}
                  </td>
                  <td className="font-mono-tabular px-3 py-2.5 text-right font-bold">
                    {(i.respondingMemberIds ?? []).length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
