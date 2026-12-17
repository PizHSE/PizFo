import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  bulkImportMembers,
  db,
  deleteMember,
  generateId,
  saveMember,
} from '../../db/database';
import {
  ALL_QUALIFICATIONS,
  type Member,
  type MemberRole,
  type NotificationPreference,
  type Qualification,
} from '../../types/models';

const SAMPLE_CSV_CONTENT = `firstName,lastName,badgeNumber,rank,seniorityRank,role,stationNumber,qualifications,pin,weeklyHourCap
Alex,Rivera,142,Lieutenant,13,OFFICER,1,OFFICER|DRIVER_PUMP|PARAMEDIC,2142,36
Morgan,Keller,145,FF / EMT,14,FIREFIGHTER,2,DRIVER_PUMP|FF_EMT,2145,28
Taylor,Novak,148,Firefighter,15,FIREFIGHTER,1,FF_EMT|RESCUE_TECH,1234,24
`;

const VALID_QUALS = new Set<string>(ALL_QUALIFICATIONS.map((q) => q.code));

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function PersonnelRosterTab() {
  const stations = useLiveQuery(() => db.stations.orderBy('stationNumber').toArray(), []) ?? [];
  const members = useLiveQuery(() => db.members.orderBy('seniorityRank').toArray(), []) ?? [];

  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [dragActive, setDragActive] = useState(false);
  const [csvFeedback, setCsvFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stationMap = new Map(stations.map((s) => [s.id, s]));
  const stationByNumber = new Map(stations.map((s) => [s.stationNumber, s.id]));

  const openNewMember = () => {
    setEditingMember({
      id: generateId('mem'),
      firstName: '',
      lastName: '',
      badgeNumber: '',
      rank: 'FF / EMT',
      seniorityRank: members.length + 1,
      role: 'FIREFIGHTER',
      stationId: stations[0]?.id ?? 'stn-1',
      qualifications: ['FF_EMT'],
      pin: '1234',
      weeklyHourCap: 28,
      scheduledHoursThisWeek: 0,
      onDuty: false,
      isActive: true,
      email: '',
      notificationPreference: 'BOTH',
      updatedAt: new Date().toISOString(),
    });
    setShowForm(true);
  };

  const toggleQual = (code: Qualification) => {
    if (!editingMember) return;
    const exists = editingMember.qualifications.includes(code);
    setEditingMember({
      ...editingMember,
      qualifications: exists
        ? editingMember.qualifications.filter((q) => q !== code)
        : [...editingMember.qualifications, code],
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    await saveMember({
      ...editingMember,
      pin: editingMember.pin.replace(/\D/g, '').slice(0, 4).padEnd(4, '0'),
    });
    setShowForm(false);
    setEditingMember(null);
  };

  const handleDelete = async (member: Member) => {
    if (!window.confirm(`Remove ${member.firstName} ${member.lastName} from roster?`)) return;
    await deleteMember(member.id);
  };

  const handleToggleOnDuty = async (member: Member) => {
    await saveMember({ ...member, onDuty: !member.onDuty });
  };

  const downloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_CSV_CONTENT], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pizfo-personnel-template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const processCsvFile = async (file: File) => {
    setCsvFeedback(null);
    try {
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      if (lines.length < 2) {
        setCsvFeedback({
          type: 'err',
          text: 'CSV file must include a header row and at least one personnel record.',
        });
        return;
      }

      const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
      const colIndex = (name: string) => headers.indexOf(name.toLowerCase());

      const idxFirst = colIndex('firstname');
      const idxLast = colIndex('lastname');
      if (idxFirst === -1 || idxLast === -1) {
        setCsvFeedback({
          type: 'err',
          text: 'CSV header must include firstName and lastName columns. Download the sample template to verify format.',
        });
        return;
      }

      const parsedMembers: Member[] = [];
      const fallbackStationId = stations[0]?.id ?? 'stn-1';

      for (let i = 1; i < lines.length; i += 1) {
        const cols = parseCsvLine(lines[i]);
        const firstName = cols[idxFirst] ?? '';
        const lastName = cols[idxLast] ?? '';
        if (!firstName && !lastName) continue;

        const badgeNumber = cols[colIndex('badgenumber')] || String(200 + i);
        const rank = cols[colIndex('rank')] || 'Firefighter';
        const seniorityRank = Number(cols[colIndex('seniorityrank')]) || members.length + i;
        const rawRole = (cols[colIndex('role')] || 'FIREFIGHTER').toUpperCase();
        const role: MemberRole =
          rawRole === 'ADMIN' || rawRole === 'OFFICER' ? rawRole : 'FIREFIGHTER';
        const stnNum = cols[colIndex('stationnumber')] || '1';
        const stationId = stationByNumber.get(stnNum) ?? fallbackStationId;
        const rawQuals = (cols[colIndex('qualifications')] || 'FF_EMT')
          .split(/[|; ]+/)
          .map((q) => q.trim().toUpperCase())
          .filter((q): q is Qualification => VALID_QUALS.has(q));
        const rawPin = (cols[colIndex('pin')] || '1234').replace(/\D/g, '').slice(0, 4);
        const pin = rawPin.length === 4 ? rawPin : '1234';
        const weeklyHourCap = Number(cols[colIndex('weeklyhourcap')]) || 28;

        parsedMembers.push({
          id: generateId('mem'),
          firstName,
          lastName,
          badgeNumber,
          rank,
          seniorityRank,
          role,
          stationId,
          qualifications: rawQuals.length > 0 ? rawQuals : ['FF_EMT'],
          pin,
          weeklyHourCap,
          scheduledHoursThisWeek: 0,
          onDuty: false,
          isActive: true,
          updatedAt: new Date().toISOString(),
        });
      }

      if (parsedMembers.length === 0) {
        setCsvFeedback({ type: 'err', text: 'No valid personnel rows found in CSV.' });
        return;
      }

      await bulkImportMembers(parsedMembers);
      setCsvFeedback({
        type: 'ok',
        text: `Imported ${parsedMembers.length} personnel records into local roster & queued for sync.`,
      });
    } catch (err) {
      setCsvFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to parse CSV file.',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Drag-and-Drop CSV Bulk Importer */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-sky-500" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                CSV Bulk Personnel Importer
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Rapidly onboard your department roster with qualifications, seniority ranks, and weekly hour caps.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={downloadSampleCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5" />
            Download Sample CSV
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void processCsvFile(file);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
            dragActive
              ? 'border-amber-500 bg-amber-500/10'
              : 'border-slate-300 bg-slate-50 hover:border-amber-500/60 dark:border-slate-700 dark:bg-slate-950/60'
          }`}
        >
          <Upload className="h-6 w-6 text-slate-400" />
          <p className="mt-2 text-xs font-bold text-slate-700 dark:text-slate-200">
            Drag &amp; drop a personnel .CSV file here, or click to browse
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
            Columns: firstName, lastName, badgeNumber, rank, seniorityRank, role, stationNumber, qualifications (pipe-separated), pin, weeklyHourCap
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processCsvFile(file);
              e.target.value = '';
            }}
          />
        </div>

        {csvFeedback && (
          <div
            className={`mt-3 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
              csvFeedback.type === 'ok'
                ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{csvFeedback.text}</span>
          </div>
        )}
      </div>

      {/* Personnel Roster Table & Editor */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-amber-500" />
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Personnel Roster &amp; Qualifications ({members.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ordered by seniority rank. Click On-Duty pill to toggle live station staffing.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openNewMember}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            <Plus className="h-4 w-4" />
            Add Member
          </button>
        </div>

        {showForm && editingMember && (
          <form
            onSubmit={handleSave}
            className="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 dark:bg-slate-950/80"
          >
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              {members.some((m) => m.id === editingMember.id) ? 'Edit Member' : 'New Member'}
            </h4>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  First Name
                </label>
                <input
                  type="text"
                  required
                  value={editingMember.firstName}
                  onChange={(e) => setEditingMember({ ...editingMember, firstName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Last Name
                </label>
                <input
                  type="text"
                  required
                  value={editingMember.lastName}
                  onChange={(e) => setEditingMember({ ...editingMember, lastName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Badge #
                </label>
                <input
                  type="text"
                  required
                  value={editingMember.badgeNumber}
                  onChange={(e) =>
                    setEditingMember({ ...editingMember, badgeNumber: e.target.value })
                  }
                  className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Rank / Title
                </label>
                <input
                  type="text"
                  required
                  value={editingMember.rank}
                  onChange={(e) => setEditingMember({ ...editingMember, rank: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Access Role
                </label>
                <select
                  value={editingMember.role}
                  onChange={(e) =>
                    setEditingMember({ ...editingMember, role: e.target.value as MemberRole })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="FIREFIGHTER">Firefighter</option>
                  <option value="OFFICER">Officer</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Home Station
                </label>
                <select
                  value={editingMember.stationId}
                  onChange={(e) => setEditingMember({ ...editingMember, stationId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  {stations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Seniority Rank (#1 = Highest)
                </label>
                <input
                  type="number"
                  min={1}
                  value={editingMember.seniorityRank}
                  onChange={(e) =>
                    setEditingMember({
                      ...editingMember,
                      seniorityRank: Math.max(1, Number(e.target.value)),
                    })
                  }
                  className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    4-Digit PIN
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    pattern="\d{4}"
                    required
                    value={editingMember.pin}
                    onChange={(e) =>
                      setEditingMember({
                        ...editingMember,
                        pin: e.target.value.replace(/\D/g, '').slice(0, 4),
                      })
                    }
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                    Wk Hr Cap
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={96}
                    value={editingMember.weeklyHourCap}
                    onChange={(e) =>
                      setEditingMember({
                        ...editingMember,
                        weeklyHourCap: Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Email (for Swap &amp; Shift Alerts)
                </label>
                <input
                  type="email"
                  placeholder="name@department.org"
                  value={editingMember.email ?? ''}
                  onChange={(e) => setEditingMember({ ...editingMember, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Notification Preferences
                </label>
                <select
                  value={editingMember.notificationPreference ?? 'BOTH'}
                  onChange={(e) =>
                    setEditingMember({
                      ...editingMember,
                      notificationPreference: e.target.value as NotificationPreference,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="BOTH">Both (Browser Push + Email)</option>
                  <option value="PUSH">Browser Push Only</option>
                  <option value="EMAIL">Email Only</option>
                  <option value="NONE">Muted / None</option>
                </select>
              </div>
            </div>

            {/* Qualifications Multi-Select Pills */}
            <div className="mt-4">
              <label className="mb-2 block text-[11px] font-bold uppercase text-slate-500">
                Operational Qualifications
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_QUALIFICATIONS.map((q) => {
                  const selected = editingMember.qualifications.includes(q.code);
                  return (
                    <button
                      key={q.code}
                      type="button"
                      onClick={() => toggleQual(q.code)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                        selected
                          ? 'border-amber-500 bg-amber-500/20 text-amber-800 dark:text-amber-300'
                          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                      }`}
                    >
                      {q.code}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingMember(null);
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                Save Member
              </button>
            </div>
          </form>
        )}

        {/* Roster Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-2">Sen.</th>
                <th className="px-2 py-2.5">Member</th>
                <th className="px-2 py-2.5">Station</th>
                <th className="px-2 py-2.5">Qualifications</th>
                <th className="px-2 py-2.5 text-right">PT Hr Cap</th>
                <th className="px-2 py-2.5 text-center">Status</th>
                <th className="py-2.5 pl-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {members.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-950/50">
                  <td className="font-mono-tabular py-3 pr-2 text-xs font-bold text-slate-500">
                    #{m.seniorityRank}
                  </td>
                  <td className="px-2 py-3">
                    <div className="font-bold text-slate-900 dark:text-white">
                      {m.firstName} {m.lastName}{' '}
                      <span className="font-mono-tabular text-xs font-normal text-slate-500">
                        (#{m.badgeNumber})
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {m.rank} • <span className="uppercase">{m.role}</span> • PIN{' '}
                      <span className="font-mono-tabular">{m.pin}</span> • Alerts:{' '}
                      <span className="font-semibold text-sky-600 dark:text-sky-400">
                        {m.notificationPreference ?? 'BOTH'}
                      </span>
                    </div>
                  </td>
                  <td className="px-2 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {stationMap.get(m.stationId)?.stationNumber
                      ? `Stn ${stationMap.get(m.stationId)?.stationNumber}`
                      : '—'}
                  </td>
                  <td className="px-2 py-3">
                    <div className="flex flex-wrap gap-1">
                      {m.qualifications.map((q) => (
                        <span
                          key={q}
                          className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {q}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="font-mono-tabular px-2 py-3 text-right text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {m.scheduledHoursThisWeek}/{m.weeklyHourCap}h
                  </td>
                  <td className="px-2 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => void handleToggleOnDuty(m)}
                      className={`rounded-[3px] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide transition ${
                        m.onDuty
                          ? 'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/40 dark:text-emerald-300'
                          : 'bg-slate-200/70 text-slate-500 hover:bg-slate-300/70 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {m.onDuty ? 'On Duty' : 'Off Duty'}
                    </button>
                  </td>
                  <td className="py-3 pl-2 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMember(m);
                          setShowForm(true);
                        }}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                        title="Edit Member"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(m)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
                        title="Delete Member"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
