import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  BellRing,
  BookOpen,
  CheckCircle2,
  FileUp,
  GraduationCap,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  bulkSaveTrainingAssignments,
  db,
  deleteTrainingAssignment,
  deleteTrainingCourse,
  generateId,
  saveTrainingAssignment,
  saveTrainingCourse,
} from '../db/database';
import { useAppContext } from '../context/AppContext';
import { dispatchNotification } from '../services/notificationService';
import type {
  TrainingAssignment,
  TrainingCategory,
  TrainingCourse,
  TrainingFormat,
} from '../types/models';

const ANNUAL_CE_TARGET = 20; // TCFP / ISO baseline annual CE hours

function daysUntil(dateIso: string): number {
  const target = new Date(`${dateIso}T00:00:00`).getTime();
  const now = new Date().setHours(0, 0, 0, 0);
  return Math.round((target - now) / 86400000);
}

export function TrainingLmsPage() {
  const { activeStationId } = useAppContext();

  const members = useLiveQuery(() => db.members.orderBy('seniorityRank').toArray(), []) ?? [];
  const courses = useLiveQuery(() => db.trainingCourses.toArray(), []) ?? [];
  const allAssignments =
    useLiveQuery(
      () =>
        db.trainingAssignments
          .toArray()
          .then((rows) => rows.sort((a, b) => a.dueDate.localeCompare(b.dueDate))),
      []
    ) ?? [];

  const [tab, setTab] = useState<'ASSIGNMENTS' | 'LIBRARY' | 'CE_TRACKER'>('ASSIGNMENTS');
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [assignCourse, setAssignCourse] = useState<TrainingCourse | null>(null);
  const [assignTarget, setAssignTarget] = useState<string>('ALL_ACTIVE');
  const [assignDueDate, setAssignDueDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  const [courseDraft, setCourseDraft] = useState<{
    title: string;
    category: TrainingCategory;
    format: TrainingFormat;
    ceHours: number;
    requiredAnnual: boolean;
    fileName: string;
    fileDataUrl: string;
    description: string;
  }>({
    title: '',
    category: 'TCFP_CE',
    format: 'PPTX',
    ceHours: 2,
    requiredAnnual: true,
    fileName: '',
    fileDataUrl: '',
    description: '',
  });

  const certUploadAssignmentIdRef = useRef<string | null>(null);
  const certFileInputRef = useRef<HTMLInputElement>(null);

  const courseMap = new Map(courses.map((c) => [c.id, c]));
  const memberMap = new Map(members.map((m) => [m.id, m]));

  const visibleAssignments = allAssignments.filter(
    (a) => activeStationId === 'ALL' || a.stationId === activeStationId
  );

  const overdueAssignments = visibleAssignments.filter(
    (a) => a.status !== 'COMPLETED' && daysUntil(a.dueDate) < 0
  );

  const handleUploadCourseFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const ext = file.name.toLowerCase();
      const format: TrainingFormat = ext.endsWith('.zip')
        ? 'SCORM'
        : ext.endsWith('.pdf')
        ? 'PDF'
        : 'PPTX';
      setCourseDraft((prev) => ({
        ...prev,
        format,
        fileName: file.name,
        fileDataUrl: typeof reader.result === 'string' ? reader.result : '',
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    await saveTrainingCourse({
      id: generateId('crs'),
      title: courseDraft.title,
      category: courseDraft.category,
      format: courseDraft.format,
      ceHours: courseDraft.ceHours,
      requiredAnnual: courseDraft.requiredAnnual,
      fileName: courseDraft.fileName || undefined,
      fileDataUrl: courseDraft.fileDataUrl || undefined,
      description: courseDraft.description,
      createdAt: now,
      updatedAt: now,
    });
    setShowCourseForm(false);
    setCourseDraft({
      title: '',
      category: 'TCFP_CE',
      format: 'PPTX',
      ceHours: 2,
      requiredAnnual: true,
      fileName: '',
      fileDataUrl: '',
      description: '',
    });
    setFeedback('Training course added to offline LMS library.');
  };

  const handleAssignCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignCourse) return;
    const today = new Date().toISOString().slice(0, 10);
    const targets =
      assignTarget === 'ALL_ACTIVE'
        ? members.filter((m) => m.isActive && (activeStationId === 'ALL' || m.stationId === activeStationId))
        : members.filter((m) => m.id === assignTarget);

    const newAssignments: TrainingAssignment[] = targets.map((m) => ({
      id: generateId('ta'),
      courseId: assignCourse.id,
      memberId: m.id,
      stationId: m.stationId,
      assignedDate: today,
      dueDate: assignDueDate,
      status: 'ASSIGNED',
      updatedAt: new Date().toISOString(),
    }));

    await bulkSaveTrainingAssignments(newAssignments);
    setAssignCourse(null);
    setFeedback(`Assigned "${assignCourse.title}" to ${newAssignments.length} firefighter(s).`);
  };

  const handleUploadCompletionCert = (file: File) => {
    const id = certUploadAssignmentIdRef.current;
    if (!id) return;
    const target = allAssignments.find((a) => a.id === id);
    if (!target) return;
    const reader = new FileReader();
    reader.onload = async () => {
      await saveTrainingAssignment({
        ...target,
        status: 'COMPLETED',
        completedDate: new Date().toISOString().slice(0, 10),
        certificateFileName: file.name,
        certificateDataUrl: typeof reader.result === 'string' ? reader.result : undefined,
      });
      setFeedback(`Uploaded completion certificate (${file.name}) and credited CE hours.`);
    };
    reader.readAsDataURL(file);
  };

  const handleNotifyOverdue = async () => {
    if (overdueAssignments.length === 0) {
      setFeedback('Zero overdue training assignments right now.');
      return;
    }
    const overdueMembers = Array.from(
      new Set(overdueAssignments.map((a) => a.memberId))
    )
      .map((id) => memberMap.get(id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m));

    await dispatchNotification({
      eventType: 'TRAINING_OVERDUE_ALERT',
      title: `Overdue Training Alert (${overdueAssignments.length} Assignments)`,
      body: `${overdueMembers.length} member(s) have overdue CE/LMS courses requiring immediate completion.`,
      recipients: overdueMembers,
    });
    setFeedback(
      `Overdue training reminders dispatched to ${overdueMembers.length} member(s) (logged in Admin Notification Outbox).`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#C81E1E] dark:text-amber-400">
            <GraduationCap className="h-4 w-4" />
            <span>Mini-LMS, PPTX / SCORM Uploads &amp; Required CE Tracking</span>
          </div>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-[#0F172A] dark:text-white">
            Training &amp; CE Compliance
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleNotifyOverdue()}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C81E1E]/40 bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#991B1B] hover:bg-[#FEE2E2] dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
          >
            <BellRing className="h-4 w-4" />
            Notify Overdue ({overdueAssignments.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('LIBRARY');
              setShowCourseForm(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#C81E1E] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#B91C1C]"
          >
            <Plus className="h-4 w-4" />
            Upload PPT / SCORM / Outside Course
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#C6D4DE] bg-white p-1.5 dark:border-[#263B4D] dark:bg-[#182633]">
        <button
          type="button"
          onClick={() => setTab('ASSIGNMENTS')}
          className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold ${
            tab === 'ASSIGNMENTS'
              ? 'bg-[#182633] text-white dark:bg-amber-500 dark:text-slate-950'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#121D27]'
          }`}
        >
          <Award className="h-4 w-4" />
          Assignments &amp; Completions ({visibleAssignments.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('LIBRARY')}
          className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold ${
            tab === 'LIBRARY'
              ? 'bg-[#182633] text-white dark:bg-amber-500 dark:text-slate-950'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#121D27]'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          Course Library ({courses.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('CE_TRACKER')}
          className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold ${
            tab === 'CE_TRACKER'
              ? 'bg-[#182633] text-white dark:bg-amber-500 dark:text-slate-950'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#121D27]'
          }`}
        >
          <GraduationCap className="h-4 w-4" />
          Required CE Hours by Firefighter
        </button>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-900 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Hidden Certificate Upload Input */}
      <input
        ref={certFileInputRef}
        type="file"
        accept=".pdf,image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadCompletionCert(f);
          e.target.value = '';
        }}
      />

      {/* ==================== TAB 1: ASSIGNMENTS ==================== */}
      {tab === 'ASSIGNMENTS' && (
        <div className="space-y-3">
          {visibleAssignments.map((a) => {
            const course = courseMap.get(a.courseId);
            const member = memberMap.get(a.memberId);
            const isOverdue = a.status !== 'COMPLETED' && daysUntil(a.dueDate) < 0;

            return (
              <div
                key={a.id}
                className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 shadow-sm lg:flex-row lg:items-center ${
                  isOverdue
                    ? 'border-rose-500/50 bg-rose-500/5 dark:bg-rose-950/20'
                    : 'border-[#C6D4DE] bg-white dark:border-[#263B4D] dark:bg-[#182633]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-[3px] px-2.5 py-0.5 text-[10px] font-black uppercase ${
                        a.status === 'COMPLETED'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : isOverdue
                          ? 'bg-rose-600 text-white'
                          : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {a.status === 'COMPLETED' ? 'COMPLETED' : isOverdue ? 'OVERDUE' : 'ASSIGNED'}
                    </span>
                    <span className="font-mono-tabular rounded bg-[#E7EFF4] px-2 py-0.5 text-[10px] font-bold text-[#182633] dark:bg-[#121D27] dark:text-[#8FB5C9]">
                      {course?.format ?? 'COURSE'} • {course?.ceHours ?? 0} CE hrs
                    </span>
                    <span className="font-mono-tabular text-xs font-bold text-slate-600 dark:text-slate-300">
                      Due: {a.dueDate}
                    </span>
                  </div>
                  <h4 className="text-sm font-extrabold text-[#0F172A] dark:text-white">
                    {course?.title ?? a.courseId}
                  </h4>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    Assigned to:{' '}
                    <strong>
                      {member ? `${member.rank} ${member.firstName} ${member.lastName}` : a.memberId}
                    </strong>
                    {a.completedDate && ` • Completed ${a.completedDate}`}
                    {a.certificateFileName && (
                      <span className="ml-2 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        Cert: {a.certificateFileName}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {a.status !== 'COMPLETED' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          certUploadAssignmentIdRef.current = a.id;
                          certFileInputRef.current?.click();
                        }}
                        className="inline-flex items-center gap-1 rounded-[4px] border border-[#334E61] bg-[#182633] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#334E61]"
                      >
                        <FileUp className="h-3.5 w-3.5" />
                        Upload Completion Cert
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void saveTrainingAssignment({
                            ...a,
                            status: 'COMPLETED',
                            completedDate: new Date().toISOString().slice(0, 10),
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-[4px] bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Complete
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => void deleteTrainingAssignment(a.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== TAB 2: COURSE LIBRARY ==================== */}
      {tab === 'LIBRARY' && (
        <div className="space-y-5">
          {showCourseForm && (
            <form
              onSubmit={handleSaveCourse}
              className="rounded-2xl border border-amber-500/40 bg-white p-5 shadow-sm dark:bg-[#182633]"
            >
              <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-amber-400">
                Add Training Course (PPTX / SCORM / PDF / Outside Cert)
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Course Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Annual SCBA Refresher or TEEX Swiftwater"
                    value={courseDraft.title}
                    onChange={(e) => setCourseDraft({ ...courseDraft, title: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Format</label>
                  <select
                    value={courseDraft.format}
                    onChange={(e) =>
                      setCourseDraft({ ...courseDraft, format: e.target.value as TrainingFormat })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  >
                    <option value="PPTX">PowerPoint Deck (.pptx)</option>
                    <option value="SCORM">SCORM Package (.zip)</option>
                    <option value="PDF">PDF Training Manual</option>
                    <option value="OUTSIDE_CERT">Outside Training (Cert Upload)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">CE Credit Hours</label>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={courseDraft.ceHours}
                    onChange={(e) => setCourseDraft({ ...courseDraft, ceHours: Number(e.target.value) })}
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Category</label>
                  <select
                    value={courseDraft.category}
                    onChange={(e) =>
                      setCourseDraft({ ...courseDraft, category: e.target.value as TrainingCategory })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  >
                    <option value="TCFP_CE">TCFP / State CE</option>
                    <option value="ISO_FIRE">ISO Fire Suppression</option>
                    <option value="DRIVER_PUMP">Driver / Pump Op</option>
                    <option value="OFFICER">Company Officer</option>
                    <option value="HAZMAT">HazMat</option>
                    <option value="RESCUE">Technical Rescue</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    Upload PPTX / SCORM .zip / PDF (Optional for Outside Training)
                  </label>
                  <input
                    type="file"
                    accept=".pptx,.ppt,.zip,.pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadCourseFile(f);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Description</label>
                  <input
                    type="text"
                    value={courseDraft.description}
                    onChange={(e) => setCourseDraft({ ...courseDraft, description: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-[#334E61] dark:bg-[#121D27]"
                  />
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCourseForm(false)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:border-[#334E61] dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  Save Course
                </button>
              </div>
            </form>
          )}

          {assignCourse && (
            <form
              onSubmit={handleAssignCourse}
              className="rounded-2xl border-2 border-[#C81E1E] bg-white p-4 shadow-sm dark:bg-[#182633]"
            >
              <h4 className="mb-3 text-xs font-extrabold uppercase text-[#C81E1E] dark:text-amber-400">
                Assign Course: {assignCourse.title} ({assignCourse.ceHours} CE hrs)
              </h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <select
                  value={assignTarget}
                  onChange={(e) => setAssignTarget(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-[#334E61] dark:bg-[#121D27]"
                >
                  <option value="ALL_ACTIVE">All Active Firefighters</option>
                  {members.filter((m) => m.isActive).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.rank} {m.firstName} {m.lastName} (#{m.badgeNumber})
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={assignDueDate}
                  onChange={(e) => setAssignDueDate(e.target.value)}
                  className="font-mono-tabular rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-[#334E61] dark:bg-[#121D27]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAssignCourse(null)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:border-[#334E61] dark:text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#C81E1E] px-4 py-1.5 text-xs font-bold text-white"
                  >
                    Assign Now
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {courses.map((c) => (
              <div
                key={c.id}
                className="flex flex-col justify-between rounded-2xl border border-[#C6D4DE] bg-white p-4 shadow-sm dark:border-[#263B4D] dark:bg-[#182633]"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular rounded bg-[#182633] px-2 py-0.5 text-[10px] font-black text-amber-400 dark:bg-[#121D27]">
                      {c.format} • {c.ceHours} CE HRS
                    </span>
                    <span className="text-[10px] font-bold uppercase text-slate-500">{c.category}</span>
                  </div>
                  <h4 className="text-sm font-extrabold text-[#0F172A] dark:text-white">{c.title}</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{c.description}</p>
                  {c.fileName && (
                    <div className="font-mono-tabular text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                      Package: {c.fileName}
                    </div>
                  )}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 dark:border-[#263B4D]">
                  <button
                    type="button"
                    onClick={() => setAssignCourse(c)}
                    className="inline-flex items-center gap-1.5 rounded-[4px] bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                  >
                    <UserPlus className="h-3.5 w-3.5" /> Assign to Crew
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteTrainingCourse(c.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: CE HOURS TRACKER ==================== */}
      {tab === 'CE_TRACKER' && (
        <div className="rounded-2xl border border-[#C6D4DE] bg-white p-5 shadow-sm dark:border-[#263B4D] dark:bg-[#182633]">
          <h3 className="mb-3 text-sm font-extrabold uppercase tracking-wider text-[#0F172A] dark:text-white">
            Annual Required CE Progress ({ANNUAL_CE_TARGET} hrs/yr Target)
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {members
              .filter((m) => m.isActive && (activeStationId === 'ALL' || m.stationId === activeStationId))
              .map((m) => {
                const mAssign = allAssignments.filter((a) => a.memberId === m.id);
                const earnedHrs = mAssign
                  .filter((a) => a.status === 'COMPLETED')
                  .reduce((sum, a) => sum + (courseMap.get(a.courseId)?.ceHours ?? 0), 0);
                const overdue = mAssign.filter(
                  (a) => a.status !== 'COMPLETED' && daysUntil(a.dueDate) < 0
                ).length;
                const pct = Math.min(100, Math.round((earnedHrs / ANNUAL_CE_TARGET) * 100));

                return (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-200 bg-[#F4F6F8] p-3.5 dark:border-[#263B4D] dark:bg-[#121D27]"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0F172A] dark:text-white">
                        {m.rank} {m.firstName} {m.lastName} (#{m.badgeNumber})
                      </span>
                      <span className="font-mono-tabular font-bold text-[#182633] dark:text-amber-400">
                        {earnedHrs} / {ANNUAL_CE_TARGET} CE hrs
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          overdue > 0 ? 'bg-rose-500' : pct >= 100 ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{mAssign.filter((a) => a.status === 'COMPLETED').length} courses completed</span>
                      {overdue > 0 ? (
                        <span className="font-bold text-rose-600 dark:text-rose-400">
                          {overdue} overdue
                        </span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400">On Track</span>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}
