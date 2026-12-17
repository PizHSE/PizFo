import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Hand,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  XCircle,
} from 'lucide-react';
import {
  db,
  deleteAttendanceException,
  deleteShiftAssignment,
  deleteShiftSwap,
  generateId,
  saveAttendanceException,
  saveShiftAssignment,
  saveShiftSwap,
} from '../db/database';
import { useAppContext } from '../context/AppContext';
import { dispatchNotification } from '../services/notificationService';
import {
  ALL_QUALIFICATIONS,
  type AttendanceExceptionType,
  type Member,
  type Qualification,
  type ShiftAssignment,
  type ShiftSlot,
  type ShiftSwap,
  type SwapType,
} from '../types/models';

const SLOT_LABELS: Record<ShiftSlot, { label: string; hours: number }> = {
  DAY_0700_1900: { label: 'Day Shift (0700–1900)', hours: 12 },
  NIGHT_1900_0700: { label: 'Night Shift (1900–0700)', hours: 12 },
  FULL_24H: { label: 'Full 24-Hour (0700–0700)', hours: 24 },
};

const EXCEPTION_LABELS: Record<AttendanceExceptionType, { label: string; defaultDelta: number }> = {
  LATE: { label: 'Late Arrival', defaultDelta: -0.5 },
  EARLY_RELIEF: { label: 'Early Relief', defaultDelta: -1 },
  HOLDOVER_OT: { label: 'Holdover Overtime', defaultDelta: 2 },
  LEAVE: { label: 'Approved Leave / Sick', defaultDelta: -12 },
  APPROVED_SWAP: { label: 'Approved Shift Swap', defaultDelta: 0 },
};

type ScheduleTab = 'BOARD' | 'SWAPS' | 'ATTENDANCE';

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function SchedulingPage() {
  const { activeStationId, activeMember, canManageFleet } = useAppContext();

  const settings = useLiveQuery(() => db.departmentSettings.get('default'), []);
  const stations = useLiveQuery(() => db.stations.orderBy('stationNumber').toArray(), []) ?? [];
  const members = useLiveQuery(() => db.members.orderBy('seniorityRank').toArray(), []) ?? [];
  const allShifts = useLiveQuery(() => db.shiftAssignments.orderBy('date').toArray(), []) ?? [];
  const allSwaps =
    useLiveQuery(
      () =>
        db.shiftSwaps
          .toArray()
          .then((rows) => rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
      []
    ) ?? [];
  const allExceptions =
    useLiveQuery(
      () =>
        db.attendanceExceptions
          .toArray()
          .then((rows) => rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
      []
    ) ?? [];

  const [activeTab, setActiveTab] = useState<ScheduleTab>('BOARD');
  const [showShiftForm, setShowShiftForm] = useState(false);
  const [showSwapForm, setShowSwapForm] = useState(false);
  const [showExceptionForm, setShowExceptionForm] = useState<ShiftAssignment | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err' | 'warn'; text: string } | null>(null);

  const [shiftDraft, setShiftDraft] = useState<ShiftAssignment>({
    id: generateId('shf'),
    stationId: stations[0]?.id ?? 'stn-1',
    date: todayIso(),
    shiftSlot: 'DAY_0700_1900',
    hours: 12,
    memberId: null,
    requiredQualification: 'FF_BLS',
    status: 'OPEN_BID',
    notes: '',
    updatedAt: '',
  });

  const [swapDraft, setSwapDraft] = useState<{
    shiftAssignmentId: string;
    swapType: SwapType;
    targetMemberId: string;
    tradeDate: string;
    notes: string;
  }>({
    shiftAssignmentId: '',
    swapType: 'OPEN_GIVEAWAY',
    targetMemberId: '',
    tradeDate: todayIso(),
    notes: '',
  });

  const [exceptionDraft, setExceptionDraft] = useState<{
    exceptionType: AttendanceExceptionType;
    hoursDelta: number;
    notes: string;
  }>({
    exceptionType: 'HOLDOVER_OT',
    hoursDelta: 2,
    notes: '',
  });

  const stationMap = new Map(stations.map((s) => [s.id, s]));
  const memberMap = new Map(members.map((m) => [m.id, m]));

  const visibleShifts = allShifts.filter(
    (s) => activeStationId === 'ALL' || s.stationId === activeStationId
  );
  const visibleSwaps = allSwaps.filter(
    (sw) => activeStationId === 'ALL' || sw.stationId === activeStationId
  );
  const visibleExceptions = allExceptions.filter(
    (ex) => activeStationId === 'ALL' || ex.stationId === activeStationId
  );

  // Weekly hours calculation
  const assignedHoursByMember = new Map<string, number>();
  for (const s of allShifts) {
    if (s.memberId && s.status !== 'OPEN_BID') {
      assignedHoursByMember.set(s.memberId, (assignedHoursByMember.get(s.memberId) ?? 0) + s.hours);
    }
  }

  const getMemberHours = (memberId: string): number => {
    const m = memberMap.get(memberId);
    if (!m) return 0;
    return Math.max(m.scheduledHoursThisWeek, assignedHoursByMember.get(memberId) ?? 0);
  };

  const memberHasQual = (member: Member, required: Qualification): boolean => {
    if (member.role === 'ADMIN') return true;
    if (member.qualifications.includes(required)) return true;
    // Allow FF_EMT / PARAMEDIC to satisfy FF_BLS seat
    if (
      required === 'FF_BLS' &&
      (member.qualifications.includes('FF_EMT') || member.qualifications.includes('PARAMEDIC'))
    ) {
      return true;
    }
    return false;
  };

  // ---------- Shift Board Actions ----------

  const handleClaimShift = async (shift: ShiftAssignment) => {
    setFeedback(null);
    if (!activeMember) return;

    if (!memberHasQual(activeMember, shift.requiredQualification)) {
      setFeedback({
        type: 'err',
        text: `Qualification Gate: ${activeMember.firstName} ${activeMember.lastName} does not hold ${shift.requiredQualification}.`,
      });
      return;
    }

    const currentHours = getMemberHours(activeMember.id);
    if (currentHours + shift.hours > activeMember.weeklyHourCap) {
      setFeedback({
        type: 'err',
        text: `Part-Time Hour Cap Alert: ${activeMember.firstName} ${activeMember.lastName} is at ${currentHours}/${activeMember.weeklyHourCap}h (+${shift.hours}h exceeds cap).`,
      });
      return;
    }

    await saveShiftAssignment({ ...shift, memberId: activeMember.id, status: 'SCHEDULED' });
    setFeedback({
      type: 'ok',
      text: `Shift on ${shift.date} claimed by ${activeMember.rank} ${activeMember.lastName}.`,
    });
  };

  const handleAssignMember = async (shift: ShiftAssignment, memberId: string) => {
    setFeedback(null);
    if (!memberId) {
      await saveShiftAssignment({ ...shift, memberId: null, status: 'OPEN_BID' });
      return;
    }
    const member = memberMap.get(memberId);
    if (!member) return;
    await saveShiftAssignment({ ...shift, memberId, status: 'SCHEDULED' });
    setFeedback({ type: 'ok', text: `Assigned ${member.firstName} ${member.lastName} to ${shift.date}.` });
  };

  const handleCreateShift = async (e: React.FormEvent) => {
    e.preventDefault();
    const slotInfo = SLOT_LABELS[shiftDraft.shiftSlot];
    const created: ShiftAssignment = {
      ...shiftDraft,
      id: generateId('shf'),
      hours: slotInfo.hours,
      status: shiftDraft.memberId ? 'SCHEDULED' : 'OPEN_BID',
    };
    await saveShiftAssignment(created);

    if (!created.memberId) {
      const qualifiedCrew = members.filter(
        (m) => m.isActive && memberHasQual(m, created.requiredQualification)
      );
      await dispatchNotification({
        eventType: 'OPEN_SHIFT_POSTED',
        title: `Open ${created.requiredQualification} Shift (${created.date})`,
        body: `${stationMap.get(created.stationId)?.name ?? 'Station'} posted ${slotInfo.label}. Qualified crew may claim now.`,
        recipients: qualifiedCrew,
      });
    }

    setShowShiftForm(false);
    setFeedback({
      type: 'ok',
      text: `Shift posted for ${created.date} and qualified crew notified via Push/Email outbox.`,
    });
  };

  const handleTriggerSeniorityDraftTurn = async () => {
    const nextUp = members.find((m) => m.isActive && getMemberHours(m.id) < m.weeklyHourCap);
    if (!nextUp) return;
    await dispatchNotification({
      eventType: 'SENIORITY_DRAFT_TURN',
      title: `24-Hour Seniority Draft Turn Live — #${nextUp.seniorityRank} ${nextUp.lastName}`,
      body: `It is now ${nextUp.firstName} ${nextUp.lastName}'s 24-hour seniority draft window (${getMemberHours(
        nextUp.id
      )}/${nextUp.weeklyHourCap}h scheduled).`,
      recipients: [nextUp],
    });
    setFeedback({
      type: 'ok',
      text: `Seniority Draft Turn notification dispatched to #${nextUp.seniorityRank} ${nextUp.firstName} ${nextUp.lastName} (logged in Admin Notification Outbox).`,
    });
  };

  // ---------- Shift Swap Actions ----------

  const assignedShiftsForSwap = visibleShifts.filter((s) => s.memberId && s.status === 'SCHEDULED');

  const handlePostSwap = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetShift = allShifts.find((s) => s.id === swapDraft.shiftAssignmentId);
    if (!targetShift || !targetShift.memberId) return;

    const proposer = memberMap.get(targetShift.memberId);
    const targetMember =
      swapDraft.swapType === 'DIRECT_SWAP' && swapDraft.targetMemberId
        ? memberMap.get(swapDraft.targetMemberId) ?? null
        : null;

    if (targetMember && !memberHasQual(targetMember, targetShift.requiredQualification)) {
      setFeedback({
        type: 'err',
        text: `Qualification Gate: ${targetMember.firstName} ${targetMember.lastName} does not hold ${targetShift.requiredQualification}.`,
      });
      return;
    }

    const overCap = targetMember
      ? getMemberHours(targetMember.id) + targetShift.hours > targetMember.weeklyHourCap
      : false;

    const swap: ShiftSwap = {
      id: generateId('swp'),
      shiftAssignmentId: targetShift.id,
      stationId: targetShift.stationId,
      date: targetShift.date,
      shiftSlot: targetShift.shiftSlot,
      hours: targetShift.hours,
      requiredQualification: targetShift.requiredQualification,
      swapType: swapDraft.swapType,
      proposingMemberId: targetShift.memberId,
      targetMemberId: targetMember?.id ?? null,
      tradeDate: swapDraft.swapType === 'DIRECT_SWAP' ? swapDraft.tradeDate : '',
      claimingMemberId: null,
      status: 'OPEN_FOR_SWAP',
      overCapWarning: overCap,
      notes: swapDraft.notes,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await saveShiftSwap(swap);

    const recipients = targetMember
      ? [targetMember]
      : members.filter(
          (m) =>
            m.isActive &&
            m.id !== targetShift.memberId &&
            memberHasQual(m, targetShift.requiredQualification)
        );

    await dispatchNotification({
      eventType: 'SWAP_POSTED',
      title: `${swap.swapType === 'DIRECT_SWAP' ? 'Direct Swap' : 'Open Giveaway'}: ${swap.date} (${swap.requiredQualification})`,
      body: `${proposer?.rank ?? ''} ${proposer?.lastName ?? 'Crew'} posted ${SLOT_LABELS[swap.shiftSlot].label} at ${
        stationMap.get(swap.stationId)?.name ?? 'Station'
      }.`,
      recipients,
    });

    setShowSwapForm(false);
    setFeedback({
      type: overCap ? 'warn' : 'ok',
      text: overCap
        ? 'Swap posted with Part-Time Hour Cap Warning (Officer approval required).'
        : 'Shift swap posted and qualified crew notified.',
    });
  };

  const handlePeerAcceptSwap = async (swap: ShiftSwap) => {
    setFeedback(null);
    if (!activeMember) return;

    if (activeMember.id === swap.proposingMemberId) {
      setFeedback({ type: 'err', text: 'You cannot accept your own shift swap.' });
      return;
    }

    if (!memberHasQual(activeMember, swap.requiredQualification)) {
      setFeedback({
        type: 'err',
        text: `Qualification Gate Blocked: Seat requires ${swap.requiredQualification}.`,
      });
      return;
    }

    const projectedHours = getMemberHours(activeMember.id) + swap.hours;
    const overCap = projectedHours > activeMember.weeklyHourCap;
    const autoApprove = Boolean(settings?.autoApproveRoutineSwaps) && !overCap;

    const updatedSwap: ShiftSwap = {
      ...swap,
      claimingMemberId: activeMember.id,
      overCapWarning: overCap,
      status: autoApprove ? 'APPROVED_BY_OFFICER' : 'ACCEPTED_BY_PEER',
      officerNote: autoApprove ? 'Auto-approved routine lateral swap (Admin policy)' : undefined,
    };

    await saveShiftSwap(updatedSwap);

    if (autoApprove) {
      const shift = allShifts.find((s) => s.id === swap.shiftAssignmentId);
      if (shift) {
        await saveShiftAssignment({ ...shift, memberId: activeMember.id, status: 'SCHEDULED' });
      }
      await saveAttendanceException({
        id: generateId('att'),
        shiftAssignmentId: swap.shiftAssignmentId,
        memberId: swap.proposingMemberId,
        stationId: swap.stationId,
        date: swap.date,
        exceptionType: 'APPROVED_SWAP',
        hoursDelta: 0,
        notes: `Auto-approved swap covered by ${activeMember.firstName} ${activeMember.lastName}`,
        loggedBy: 'Auto-Approve Policy',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }

    const officers = members.filter((m) => m.isActive && (m.role === 'OFFICER' || m.role === 'ADMIN'));
    const proposer = memberMap.get(swap.proposingMemberId);

    await dispatchNotification({
      eventType: autoApprove ? 'SWAP_APPROVED' : 'SWAP_ACCEPTED',
      title: autoApprove
        ? `Swap Auto-Approved (${swap.date})`
        : `Swap Accepted by ${activeMember.lastName} — Needs Officer Approval`,
      body: overCap
        ? `WARNING: Accepting pushes ${activeMember.firstName} ${activeMember.lastName} to ${projectedHours}/${activeMember.weeklyHourCap}h weekly cap. Officer review required.`
        : `${activeMember.firstName} ${activeMember.lastName} accepted ${proposer?.lastName ?? ''}'s shift on ${swap.date}.`,
      recipients: autoApprove ? [activeMember, ...(proposer ? [proposer] : [])] : officers,
    });

    setFeedback({
      type: overCap ? 'warn' : 'ok',
      text: overCap
        ? `Accepted with Part-Time Hour Cap Alert (${projectedHours}/${activeMember.weeklyHourCap}h). Routed to Officers for approval.`
        : autoApprove
        ? 'Routine lateral swap auto-approved and schedule updated!'
        : 'Swap accepted! Officers notified for final approval.',
    });
  };

  const handleOfficerDecision = async (swap: ShiftSwap, approve: boolean) => {
    const claimer = swap.claimingMemberId ? memberMap.get(swap.claimingMemberId) : null;
    const proposer = memberMap.get(swap.proposingMemberId);

    await saveShiftSwap({
      ...swap,
      status: approve ? 'APPROVED_BY_OFFICER' : 'DENIED',
      officerNote: `${approve ? 'Approved' : 'Denied'} by ${activeMember?.rank ?? 'Officer'} ${
        activeMember?.lastName ?? ''
      }`,
    });

    if (approve && claimer) {
      const shift = allShifts.find((s) => s.id === swap.shiftAssignmentId);
      if (shift) {
        await saveShiftAssignment({ ...shift, memberId: claimer.id, status: 'SCHEDULED' });
      }
      await saveAttendanceException({
        id: generateId('att'),
        shiftAssignmentId: swap.shiftAssignmentId,
        memberId: swap.proposingMemberId,
        stationId: swap.stationId,
        date: swap.date,
        exceptionType: 'APPROVED_SWAP',
        hoursDelta: 0,
        notes: `Approved swap — covered by ${claimer.firstName} ${claimer.lastName}`,
        loggedBy: activeMember ? `${activeMember.rank} ${activeMember.lastName}` : 'Officer',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }

    const notifyList = [proposer, claimer].filter((m): m is Member => Boolean(m));
    await dispatchNotification({
      eventType: approve ? 'SWAP_APPROVED' : 'SWAP_DENIED',
      title: `Shift Swap ${approve ? 'Approved' : 'Denied'} (${swap.date})`,
      body: `${activeMember?.rank ?? 'Officer'} ${activeMember?.lastName ?? ''} ${
        approve ? 'approved' : 'denied'
      } the ${swap.date} shift swap.`,
      recipients: notifyList,
    });

    setFeedback({
      type: approve ? 'ok' : 'warn',
      text: approve
        ? 'Swap approved, schedule reassigned, and exception attendance logged.'
        : 'Swap denied and crew notified.',
    });
  };

  // ---------- Exception-Based Attendance ----------

  const handleSaveException = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showExceptionForm || !showExceptionForm.memberId) return;
    await saveAttendanceException({
      id: generateId('att'),
      shiftAssignmentId: showExceptionForm.id,
      memberId: showExceptionForm.memberId,
      stationId: showExceptionForm.stationId,
      date: showExceptionForm.date,
      exceptionType: exceptionDraft.exceptionType,
      hoursDelta: exceptionDraft.hoursDelta,
      notes: exceptionDraft.notes,
      loggedBy: activeMember ? `${activeMember.rank} ${activeMember.lastName}` : 'Officer',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setShowExceptionForm(null);
    setFeedback({ type: 'ok', text: 'Attendance exception logged (all other shifts remain auto-credited).' });
  };

  const pendingSwapsCount = visibleSwaps.filter(
    (s) => s.status === 'OPEN_FOR_SWAP' || s.status === 'ACCEPTED_BY_PEER'
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
            <CalendarClock className="h-4 w-4" />
            <span>Combination Staffing, Shift Swaps &amp; Exception Attendance</span>
          </div>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Part-Time Scheduling
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageFleet && (
            <button
              type="button"
              onClick={() => void handleTriggerSeniorityDraftTurn()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs font-bold text-sky-700 hover:bg-sky-500/20 dark:text-sky-300"
            >
              <Bell className="h-3.5 w-3.5" />
              Notify Next Draft Turn
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShiftDraft({
                ...shiftDraft,
                stationId: activeStationId === 'ALL' ? stations[0]?.id ?? 'stn-1' : activeStationId,
              });
              setActiveTab('BOARD');
              setShowShiftForm(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
          >
            <Plus className="h-4 w-4" />
            Post Shift
          </button>
        </div>
      </div>

      {/* Module Sub-Tabs */}
      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900/90">
        <button
          type="button"
          onClick={() => setActiveTab('BOARD')}
          className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'BOARD'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <CalendarClock className="h-4 w-4" />
          Shift Board &amp; Bidding
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('SWAPS')}
          className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'SWAPS'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <ArrowLeftRight className="h-4 w-4" />
          Shift Swaps &amp; Coverage
          {pendingSwapsCount > 0 && (
            <span className="font-mono-tabular rounded-[3px] bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
              {pendingSwapsCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('ATTENDANCE')}
          className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'ATTENDANCE'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          Exception-Based Attendance ({visibleExceptions.length})
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold ${
            feedback.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
              : feedback.type === 'warn'
              ? 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300'
              : 'border-rose-500/40 bg-rose-500/15 text-rose-800 dark:text-rose-300'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* ==================== TAB 1: SHIFT BOARD ==================== */}
      {activeTab === 'BOARD' && (
        <div className="space-y-6">
          {showShiftForm && (
            <form
              onSubmit={handleCreateShift}
              className="rounded-2xl border border-amber-500/40 bg-white p-5 shadow-sm dark:bg-slate-900"
            >
              <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Post New Shift / Open Bid
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Date</label>
                  <input
                    type="date"
                    required
                    value={shiftDraft.date}
                    onChange={(e) => setShiftDraft({ ...shiftDraft, date: e.target.value })}
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Station</label>
                  <select
                    value={shiftDraft.stationId}
                    onChange={(e) => setShiftDraft({ ...shiftDraft, stationId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    {stations.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Shift Slot</label>
                  <select
                    value={shiftDraft.shiftSlot}
                    onChange={(e) => setShiftDraft({ ...shiftDraft, shiftSlot: e.target.value as ShiftSlot })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    {(Object.keys(SLOT_LABELS) as ShiftSlot[]).map((slot) => (
                      <option key={slot} value={slot}>{SLOT_LABELS[slot].label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    Required Qualification
                  </label>
                  <select
                    value={shiftDraft.requiredQualification}
                    onChange={(e) =>
                      setShiftDraft({ ...shiftDraft, requiredQualification: e.target.value as Qualification })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    {ALL_QUALIFICATIONS.map((q) => (
                      <option key={q.code} value={q.code}>{q.code} — {q.label}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Notes</label>
                  <input
                    type="text"
                    placeholder="Shift details or apparatus assignment..."
                    value={shiftDraft.notes}
                    onChange={(e) => setShiftDraft({ ...shiftDraft, notes: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="flex items-end justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowShiftForm(false)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                  >
                    Post &amp; Notify
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="space-y-3 xl:col-span-2">
              {visibleShifts.map((shift) => {
                const assigned = shift.memberId ? memberMap.get(shift.memberId) : null;
                const station = stationMap.get(shift.stationId);
                const isOpen = !assigned || shift.status === 'OPEN_BID';

                return (
                  <div
                    key={shift.id}
                    className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                      isOpen
                        ? 'border-amber-500/40 bg-amber-500/5 dark:bg-amber-950/15'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/90'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tabular rounded-md bg-slate-200 px-2 py-0.5 text-xs font-black text-slate-800 dark:bg-slate-800 dark:text-slate-100">
                          {shift.date}
                        </span>
                        <span className="text-xs font-bold text-amber-700 dark:text-amber-400">
                          {SLOT_LABELS[shift.shiftSlot].label}
                        </span>
                        <span className="rounded border border-slate-300 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:border-slate-700 dark:text-slate-300">
                          Req: {shift.requiredQualification}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                        {station?.name ?? shift.stationId} • {shift.hours}h
                        {shift.notes ? ` • ${shift.notes}` : ''}
                      </div>
                      {assigned ? (
                        <div className="inline-flex items-center gap-1.5 pt-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>
                            {assigned.rank} {assigned.firstName} {assigned.lastName} (#{assigned.badgeNumber})
                          </span>
                        </div>
                      ) : (
                        <div className="pt-1 text-xs font-bold text-amber-700 dark:text-amber-300">
                          Open Shift — Qualified Bid Available
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isOpen ? (
                        <button
                          type="button"
                          onClick={() => void handleClaimShift(shift)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                        >
                          <Hand className="h-3.5 w-3.5" />
                          Claim Shift
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSwapDraft({
                              shiftAssignmentId: shift.id,
                              swapType: 'OPEN_GIVEAWAY',
                              targetMemberId: '',
                              tradeDate: todayIso(),
                              notes: '',
                            });
                            setActiveTab('SWAPS');
                            setShowSwapForm(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1.5 text-xs font-bold text-sky-700 hover:bg-sky-500/20 dark:text-sky-300"
                        >
                          <ArrowLeftRight className="h-3.5 w-3.5" />
                          Post Swap
                        </button>
                      )}

                      {canManageFleet && (
                        <>
                          <select
                            aria-label="Assign crew member"
                            value={shift.memberId ?? ''}
                            onChange={(e) => void handleAssignMember(shift, e.target.value)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          >
                            <option value="">— Open Bid —</option>
                            {members
                              .filter((m) => m.isActive)
                              .map((m) => (
                                <option key={m.id} value={m.id}>
                                  #{m.seniorityRank} {m.lastName} ({getMemberHours(m.id)}/{m.weeklyHourCap}h)
                                </option>
                              ))}
                          </select>
                          {assigned && (
                            <button
                              type="button"
                              onClick={() => void handleAssignMember(shift, '')}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-amber-500/15 hover:text-amber-500"
                              title="Unassign back to Open Bid"
                            >
                              <UserMinus className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void deleteShiftAssignment(shift.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                            title="Delete Shift"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Weekly Part-Time Hour Cap Monitor */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Weekly Part-Time Hour Caps
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Enforced automatically on bids and shift swaps.
              </p>
              <div className="mt-4 space-y-3">
                {members
                  .filter((m) => m.isActive)
                  .map((m) => {
                    const hrs = getMemberHours(m.id);
                    const pct = Math.min(100, Math.round((hrs / Math.max(1, m.weeklyHourCap)) * 100));
                    return (
                      <div key={m.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            <span className="font-mono-tabular text-slate-400">#{m.seniorityRank}</span>{' '}
                            {m.firstName} {m.lastName}
                          </span>
                          <span
                            className={`font-mono-tabular font-bold ${
                              pct >= 95
                                ? 'text-rose-600 dark:text-rose-400'
                                : pct >= 80
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {hrs}/{m.weeklyHourCap}h
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: SHIFT SWAPS & COVERAGE ==================== */}
      {activeTab === 'SWAPS' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/90">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Shift Swap &amp; Open Giveaway Board
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Workflow: <code className="font-mono-tabular">OPEN_FOR_SWAP</code> →{' '}
                <code className="font-mono-tabular">ACCEPTED_BY_PEER</code> →{' '}
                <code className="font-mono-tabular">APPROVED_BY_OFFICER</code>{' '}
                {settings?.autoApproveRoutineSwaps && (
                  <span className="ml-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    Auto-Approve Routine Swaps ON
                  </span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSwapDraft({
                  shiftAssignmentId: assignedShiftsForSwap[0]?.id ?? '',
                  swapType: 'OPEN_GIVEAWAY',
                  targetMemberId: '',
                  tradeDate: todayIso(),
                  notes: '',
                });
                setShowSwapForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              <ArrowLeftRight className="h-4 w-4" />
              Post Shift for Swap / Drop
            </button>
          </div>

          {showSwapForm && (
            <form
              onSubmit={handlePostSwap}
              className="rounded-2xl border border-amber-500/40 bg-white p-5 shadow-sm dark:bg-slate-900"
            >
              <h4 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Post Direct Swap or Open Giveaway
              </h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    Assigned Shift to Post
                  </label>
                  <select
                    required
                    value={swapDraft.shiftAssignmentId}
                    onChange={(e) => setSwapDraft({ ...swapDraft, shiftAssignmentId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">Select an assigned shift...</option>
                    {assignedShiftsForSwap.map((sh) => {
                      const mem = sh.memberId ? memberMap.get(sh.memberId) : null;
                      return (
                        <option key={sh.id} value={sh.id}>
                          {sh.date} • {SLOT_LABELS[sh.shiftSlot].label} • {mem?.lastName} ({sh.requiredQualification})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    Swap Type
                  </label>
                  <select
                    value={swapDraft.swapType}
                    onChange={(e) => setSwapDraft({ ...swapDraft, swapType: e.target.value as SwapType })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="OPEN_GIVEAWAY">Open Giveaway / Drop to Pool</option>
                    <option value="DIRECT_SWAP">Direct Swap w/ Specific Member</option>
                  </select>
                </div>

                {swapDraft.swapType === 'DIRECT_SWAP' && (
                  <>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                        Target Member
                      </label>
                      <select
                        required
                        value={swapDraft.targetMemberId}
                        onChange={(e) => setSwapDraft({ ...swapDraft, targetMemberId: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="">Select peer...</option>
                        {members.filter((m) => m.isActive).map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.firstName} {m.lastName} ({getMemberHours(m.id)}/{m.weeklyHourCap}h)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                        Proposed Return Trade Date
                      </label>
                      <input
                        type="date"
                        value={swapDraft.tradeDate}
                        onChange={(e) => setSwapDraft({ ...swapDraft, tradeDate: e.target.value })}
                        className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                  </>
                )}

                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Notes</label>
                  <input
                    type="text"
                    placeholder="Reason or coverage details..."
                    value={swapDraft.notes}
                    onChange={(e) => setSwapDraft({ ...swapDraft, notes: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>

                <div className="flex items-end justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSwapForm(false)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                  >
                    Post Swap
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {visibleSwaps.map((sw) => {
              const proposer = memberMap.get(sw.proposingMemberId);
              const claimer = sw.claimingMemberId ? memberMap.get(sw.claimingMemberId) : null;
              const target = sw.targetMemberId ? memberMap.get(sw.targetMemberId) : null;

              const activeEligible =
                activeMember &&
                activeMember.id !== sw.proposingMemberId &&
                memberHasQual(activeMember, sw.requiredQualification);
              const activeProjectedHrs = activeMember
                ? getMemberHours(activeMember.id) + sw.hours
                : 0;
              const activeWouldExceedCap = activeMember
                ? activeProjectedHrs > activeMember.weeklyHourCap
                : false;

              return (
                <div
                  key={sw.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
                >
                  <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-[3px] px-2.5 py-0.5 text-[10px] font-black uppercase ${
                            sw.status === 'APPROVED_BY_OFFICER'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : sw.status === 'ACCEPTED_BY_PEER'
                              ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                              : sw.status === 'DENIED'
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {sw.status.replace(/_/g, ' ')}
                        </span>
                        <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {sw.swapType === 'DIRECT_SWAP' ? 'Direct Swap' : 'Open Giveaway'}
                        </span>
                        <span className="font-mono-tabular text-xs font-bold text-slate-900 dark:text-white">
                          {sw.date} • {SLOT_LABELS[sw.shiftSlot].label}
                        </span>
                        <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          Qual Gate: {sw.requiredQualification}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        Posted by <strong>{proposer?.rank} {proposer?.firstName} {proposer?.lastName}</strong>
                        {target && (
                          <span>
                            {' '}→ Proposed to <strong>{target.firstName} {target.lastName}</strong>
                            {sw.tradeDate && ` (Trade date: ${sw.tradeDate})`}
                          </span>
                        )}
                        {claimer && (
                          <span>
                            {' '}• Accepted by <strong className="text-sky-600 dark:text-sky-400">{claimer.firstName} {claimer.lastName}</strong>
                          </span>
                        )}
                      </div>

                      {sw.notes && <p className="text-xs text-slate-500 dark:text-slate-400">{sw.notes}</p>}

                      {(sw.overCapWarning || (sw.status === 'OPEN_FOR_SWAP' && activeWouldExceedCap)) && (
                        <div className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            Part-Time Hour Cap Alert: Exceeds weekly hour cap — Officer approval mandatory.
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {sw.status === 'OPEN_FOR_SWAP' && (
                        <button
                          type="button"
                          disabled={!activeEligible}
                          onClick={() => void handlePeerAcceptSwap(sw)}
                          title={
                            activeEligible
                              ? 'Accept this shift swap'
                              : `Requires ${sw.requiredQualification} qualification`
                          }
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                            activeEligible
                              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                              : 'cursor-not-allowed border border-slate-300 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800'
                          }`}
                        >
                          <Hand className="h-3.5 w-3.5" />
                          {activeEligible ? 'Accept Swap' : `Needs ${sw.requiredQualification}`}
                        </button>
                      )}

                      {sw.status === 'ACCEPTED_BY_PEER' && canManageFleet && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleOfficerDecision(sw, true)}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleOfficerDecision(sw, false)}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Deny
                          </button>
                        </>
                      )}

                      {canManageFleet && (
                        <button
                          type="button"
                          onClick={() => void deleteShiftSwap(sw.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                          title="Delete Swap"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: EXCEPTION-BASED ATTENDANCE ==================== */}
      {activeTab === 'ATTENDANCE' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-xs text-slate-700 dark:text-slate-300">
            <strong className="text-emerald-700 dark:text-emerald-300">
              Exception-Based Attendance Active:
            </strong>{' '}
            All scheduled shifts are automatically credited for payroll &amp; readiness without
            requiring manual clock-in/clock-out punches. Log an entry below <strong>only</strong>{' '}
            when an exception occurs (Late, Early Relief, Holdover OT, Leave, or Approved Swap).
          </div>

          {showExceptionForm && (
            <form
              onSubmit={handleSaveException}
              className="rounded-2xl border border-amber-500/40 bg-white p-5 shadow-sm dark:bg-slate-900"
            >
              <h4 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Log Attendance Exception for {showExceptionForm.date} (
                {memberMap.get(showExceptionForm.memberId ?? '')?.lastName})
              </h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    Exception Type
                  </label>
                  <select
                    value={exceptionDraft.exceptionType}
                    onChange={(e) => {
                      const next = e.target.value as AttendanceExceptionType;
                      setExceptionDraft({
                        ...exceptionDraft,
                        exceptionType: next,
                        hoursDelta: EXCEPTION_LABELS[next].defaultDelta,
                      });
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    {(Object.keys(EXCEPTION_LABELS) as AttendanceExceptionType[]).map((k) => (
                      <option key={k} value={k}>
                        {EXCEPTION_LABELS[k].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    Hours Adjustment (+/-)
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    value={exceptionDraft.hoursDelta}
                    onChange={(e) =>
                      setExceptionDraft({ ...exceptionDraft, hoursDelta: Number(e.target.value) })
                    }
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    Operational Note
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Late alarm holdover, approved relief..."
                    value={exceptionDraft.notes}
                    onChange={(e) => setExceptionDraft({ ...exceptionDraft, notes: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowExceptionForm(null)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  Save Exception
                </button>
              </div>
            </form>
          )}

          {/* Auto-Credited Shifts */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90">
            <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
              Scheduled Shifts (Auto-Credited Unless Exception Logged)
            </h3>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {assignedShiftsForSwap.map((sh) => {
                const mem = sh.memberId ? memberMap.get(sh.memberId) : null;
                const shiftExceptions = visibleExceptions.filter(
                  (ex) => ex.shiftAssignmentId === sh.id
                );
                const netDelta = shiftExceptions.reduce((sum, ex) => sum + ex.hoursDelta, 0);
                return (
                  <div
                    key={sh.id}
                    className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {mem?.rank} {mem?.firstName} {mem?.lastName}{' '}
                        <span className="font-mono-tabular text-xs font-normal text-slate-500">
                          • {sh.date} ({SLOT_LABELS[sh.shiftSlot].label})
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono-tabular font-semibold text-emerald-600 dark:text-emerald-400">
                          Credited: {sh.hours + netDelta}h
                        </span>
                        {shiftExceptions.length === 0 ? (
                          <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                            Auto-Credited • No Exceptions
                          </span>
                        ) : (
                          shiftExceptions.map((ex) => (
                            <span
                              key={ex.id}
                              className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800 dark:text-amber-300"
                            >
                              {ex.exceptionType.replace('_', ' ')} ({ex.hoursDelta >= 0 ? '+' : ''}
                              {ex.hoursDelta}h)
                            </span>
                          ))
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setExceptionDraft({
                          exceptionType: 'HOLDOVER_OT',
                          hoursDelta: 2,
                          notes: '',
                        });
                        setShowExceptionForm(sh);
                      }}
                      className="self-start rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      + Log Exception
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Exception Audit Log */}
          {visibleExceptions.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90">
              <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
                Logged Attendance Exceptions ({visibleExceptions.length})
              </h3>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {visibleExceptions.map((ex) => {
                  const mem = memberMap.get(ex.memberId);
                  return (
                    <div key={ex.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="text-xs">
                        <span className="font-mono-tabular font-bold text-slate-500">{ex.date}</span>{' '}
                        • <strong>{mem?.firstName} {mem?.lastName}</strong> •{' '}
                        <span className="font-bold text-amber-600 dark:text-amber-400">
                          {EXCEPTION_LABELS[ex.exceptionType].label} ({ex.hoursDelta >= 0 ? '+' : ''}
                          {ex.hoursDelta}h)
                        </span>
                        <p className="text-slate-500 dark:text-slate-400">
                          {ex.notes} — Logged by {ex.loggedBy}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteAttendanceException(ex.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                        title="Remove Exception"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
