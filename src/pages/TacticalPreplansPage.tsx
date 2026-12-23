import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  Building,
  CheckCircle2,
  DownloadCloud,
  Droplets,
  ExternalLink,
  FileText,
  Flame,
  KeyRound,
  Map as MapIcon,
  MapPinned,
  Paperclip,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import { PreplanMapEditor } from '../components/preplans/PreplanMapEditor';
import {
  getTriggeredSurveyQuestions,
  isSurveyHazardMarkedOnMap,
  PREPLAN_SURVEY_CATEGORIES,
  PREPLAN_SURVEY_QUESTIONS,
} from '../config/preplanSurvey';
import {
  db,
  deleteHydrant,
  deletePreplan,
  generateId,
  saveHydrant,
  savePreplan,
} from '../db/database';
import { useAppContext } from '../context/AppContext';
import {
  computeNfpa291Color,
  OCCUPANCY_TYPES,
  type Hydrant,
  type Nfpa291Color,
  type OccupancyType,
  type PreplanAttachment,
  type PreplanAttachmentCategory,
  type TacticalPreplan,
} from '../types/models';

const ATTACHMENT_CATEGORY_LABELS: Record<PreplanAttachmentCategory, string> = {
  ERP: 'Emergency Response Plan (ERP)',
  BESS_UL9540A: 'BESS / UL 9540A Guide',
  SDS_TIER2: 'Tier II SDS / HazMat',
  FLOORPLAN: 'Site / Floor Plan',
  PHOTO: 'Site Photo',
  OTHER: 'Other Document',
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function openAttachmentOffline(att: PreplanAttachment) {
  try {
    const [header, b64] = att.dataUrl.split(',');
    const mime = att.mimeType || header.match(/data:(.*?);/)?.[1] || 'application/octet-stream';
    const binary = atob(b64 ?? '');
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      const a = document.createElement('a');
      a.href = url;
      a.download = att.fileName;
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch {
    const a = document.createElement('a');
    a.href = att.dataUrl;
    a.download = att.fileName;
    a.click();
  }
}

const NFPA_291_STYLE: Record<
  Nfpa291Color,
  { badge: string; dot: string; classLabel: string }
> = {
  BLUE: {
    badge: 'bg-sky-500/15 text-sky-700 border-sky-500/40 dark:text-sky-300',
    dot: 'bg-sky-500',
    classLabel: 'Class AA (≥1500 GPM)',
  },
  GREEN: {
    badge: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/40 dark:text-emerald-300',
    dot: 'bg-emerald-500',
    classLabel: 'Class A (1000–1499 GPM)',
  },
  ORANGE: {
    badge: 'bg-amber-500/15 text-amber-800 border-amber-500/40 dark:text-amber-300',
    dot: 'bg-amber-500',
    classLabel: 'Class B (500–999 GPM)',
  },
  RED: {
    badge: 'bg-rose-500/15 text-rose-700 border-rose-500/40 dark:text-rose-300',
    dot: 'bg-rose-500',
    classLabel: 'Class C (<500 GPM)',
  },
};

const OFFLINE_PACK_KEY = 'pizfo_offline_pack_meta_v1';

export function TacticalPreplansPage() {
  const { activeStationId, activeMember } = useAppContext();

  const stations = useLiveQuery(() => db.stations.orderBy('stationNumber').toArray(), []) ?? [];
  const allPreplans =
    useLiveQuery(() => db.preplans.orderBy('occupancyName').toArray(), []) ?? [];
  const allHydrants =
    useLiveQuery(() => db.hydrants.orderBy('hydrantNumber').toArray(), []) ?? [];

  const [view, setView] = useState<'PREPLANS' | 'HYDRANTS'>('PREPLANS');
  const [activeMapPreplanId, setActiveMapPreplanId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [showPreplanForm, setShowPreplanForm] = useState(false);
  const [showHydrantForm, setShowHydrantForm] = useState(false);
  const [preplanDraft, setPreplanDraft] = useState<TacticalPreplan | null>(null);
  const [hydrantDraft, setHydrantDraft] = useState<Hydrant | null>(null);
  const [hazardInput, setHazardInput] = useState('');
  const [attCategory, setAttCategory] = useState<PreplanAttachmentCategory>('ERP');
  const [attNotes, setAttNotes] = useState('');
  const [attError, setAttError] = useState<string | null>(null);

  const [downloadingPack, setDownloadingPack] = useState(false);
  const [packMeta, setPackMeta] = useState<{
    cachedAt: string;
    preplans: number;
    hydrants: number;
  } | null>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_PACK_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const stationMap = new Map(stations.map((s) => [s.id, s]));

  const visiblePreplans = allPreplans.filter((p) => {
    if (activeStationId !== 'ALL' && p.stationId !== activeStationId) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      p.occupancyName.toLowerCase().includes(q) ||
      p.address.toLowerCase().includes(q) ||
      p.roofType.toLowerCase().includes(q) ||
      (p.tier2HazmatNotes ?? '').toLowerCase().includes(q) ||
      p.hazards.some((h) => h.toLowerCase().includes(q))
    );
  });

  const visibleHydrants = allHydrants.filter((h) => {
    if (activeStationId !== 'ALL' && h.stationId !== activeStationId) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      h.hydrantNumber.toLowerCase().includes(q) ||
      h.location.toLowerCase().includes(q) ||
      h.nfpa291Color.toLowerCase().includes(q)
    );
  });

  const handleDownloadOfflinePack = async () => {
    setDownloadingPack(true);
    try {
      const now = new Date().toISOString();
      // 1. Stamp all visible preplans as offline-cached in IndexedDB
      for (const p of visiblePreplans) {
        await savePreplan({ ...p, offlineCachedAt: now });
      }
      // 2. Store offline JSON pack + map tile manifest in Cache Storage API for instant offline tablet access
      if (typeof window !== 'undefined' && 'caches' in window) {
        const cache = await caches.open('pizfo-offline-pack-v1');
        const packPayload = new Response(
          JSON.stringify({
            cachedAt: now,
            stationScope: activeStationId,
            preplans: visiblePreplans,
            hydrants: visibleHydrants,
          }),
          { headers: { 'Content-Type': 'application/json' } }
        );
        await cache.put('./offline-station-pack.json', packPayload);
        await cache.addAll(['./icon.svg']).catch(() => undefined);
      }

      const meta = {
        cachedAt: now,
        preplans: visiblePreplans.length,
        hydrants: visibleHydrants.length,
      };
      localStorage.setItem(OFFLINE_PACK_KEY, JSON.stringify(meta));
      setPackMeta(meta);
    } finally {
      setDownloadingPack(false);
    }
  };

  const openNewPreplan = () => {
    setPreplanDraft({
      id: generateId('pre'),
      stationId: activeStationId === 'ALL' ? stations[0]?.id ?? 'stn-1' : activeStationId,
      occupancyName: '',
      address: '',
      occupancyType: 'COMMERCIAL',
      constructionType: 'Type III-B (Ordinary)',
      roofType: '',
      floorTrussAlert: '',
      stories: 1,
      sprinklered: false,
      fdcLocation: '',
      knoxBoxLocation: '',
      firePumpRiserRoom: '',
      nearestHydrant: '',
      hydrantFlowGpm: 1000,
      utilityShutoffs: '',
      tier2HazmatNotes: '',
      hazards: [],
      tacticalNotes: '',
      lastReviewedAt: new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString(),
    });
    setHazardInput('');
    setShowPreplanForm(true);
  };

  const openNewHydrant = () => {
    setHydrantDraft({
      id: generateId('hyd'),
      stationId: activeStationId === 'ALL' ? stations[0]?.id ?? 'stn-1' : activeStationId,
      hydrantNumber: `HYD-${Math.floor(100 + Math.random() * 899)}`,
      location: '',
      flowGpm: 1200,
      nfpa291Color: computeNfpa291Color(1200),
      staticPsi: 60,
      mainSizeInches: 8,
      status: 'IN_SERVICE',
      notes: '',
      updatedAt: new Date().toISOString(),
    });
    setShowHydrantForm(true);
  };

  const toggleSurveyAnswer = (questionId: string) => {
    if (!preplanDraft) return;
    const current = Boolean(preplanDraft.surveyAnswers?.[questionId]);
    const nextAnswers = {
      ...(preplanDraft.surveyAnswers ?? {}),
      [questionId]: !current,
    };
    const nextSprinklered =
      questionId === 'sprinklerStandpipe' ? !current : preplanDraft.sprinklered;
    setPreplanDraft({
      ...preplanDraft,
      sprinklered: nextSprinklered,
      surveyAnswers: nextAnswers,
    });
  };

  const persistPreplanDraft = async (openMapAfter: boolean) => {
    if (!preplanDraft) return;
    const customHazards = hazardInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const triggeredTags = getTriggeredSurveyQuestions(preplanDraft.surveyAnswers).map(
      (q) => q.hazardTag
    );
    // Merge triggered survey hazards + any custom hazard tags without duplicates
    const mergedHazards = Array.from(new Set([...triggeredTags, ...customHazards]));

    const savedId = preplanDraft.id;
    await savePreplan({
      ...preplanDraft,
      hazards: mergedHazards,
      offlineCachedAt: new Date().toISOString(),
      lastReviewedAt: new Date().toISOString().slice(0, 10),
    });
    setShowPreplanForm(false);
    setPreplanDraft(null);
    if (openMapAfter) {
      setActiveMapPreplanId(savedId);
    }
  };

  const handleAttachmentUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAttError(null);
    const file = e.target.files?.[0];
    if (!file || !preplanDraft) return;
    // 8 MB guardrail for offline IndexedDB reliability
    if (file.size > 8 * 1024 * 1024) {
      setAttError('File exceeds 8 MB offline IndexedDB limit. Please compress or split the PDF.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const nextAtt: PreplanAttachment = {
        id: generateId('att'),
        fileName: file.name,
        category: attCategory,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        dataUrl,
        uploadedAt: new Date().toISOString(),
        uploadedBy: activeMember
          ? `${activeMember.firstName} ${activeMember.lastName}`
          : 'Station Crew',
        notes: attNotes.trim() || undefined,
      };
      setPreplanDraft((cur) =>
        cur ? { ...cur, attachments: [...(cur.attachments ?? []), nextAtt] } : cur
      );
      setAttNotes('');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const removeDraftAttachment = (attId: string) => {
    setPreplanDraft((cur) =>
      cur ? { ...cur, attachments: (cur.attachments ?? []).filter((a) => a.id !== attId) } : cur
    );
  };

  const handleSavePreplan = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistPreplanDraft(false);
  };

  const handleSaveHydrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hydrantDraft) return;
    await saveHydrant({
      ...hydrantDraft,
      nfpa291Color: computeNfpa291Color(hydrantDraft.flowGpm),
    });
    setShowHydrantForm(false);
    setHydrantDraft(null);
  };

  return (
    <div className="space-y-6">
      {/* Header + Download Station Area Offline Pack */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
            <MapPinned className="h-4 w-4" />
            <span>NFPA 1620 Preplans &amp; NFPA 291 Hydrant Cache (&lt;100ms Offline)</span>
          </div>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Tactical Preplans &amp; Water Supply
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={downloadingPack}
            onClick={() => void handleDownloadOfflinePack()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
          >
            <DownloadCloud className="h-4 w-4" />
            {downloadingPack ? 'Caching Pack...' : 'Download Station Area Offline Pack'}
          </button>

          {view === 'PREPLANS' ? (
            <button
              type="button"
              onClick={openNewPreplan}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
            >
              <Plus className="h-4 w-4" />
              Add Target Hazard
            </button>
          ) : (
            <button
              type="button"
              onClick={openNewHydrant}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
            >
              <Plus className="h-4 w-4" />
              Add Hydrant
            </button>
          )}
        </div>
      </div>

      {/* Offline Pack Cache Status Banner */}
      {packMeta && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Offline Tablet Pack Ready: {packMeta.preplans} Target Hazards + {packMeta.hydrants}{' '}
            NFPA 291 Hydrants cached locally in IndexedDB &amp; Cache Storage.
          </span>
          <span className="font-mono-tabular text-[11px]">
            Cached {new Date(packMeta.cachedAt).toLocaleString()}
          </span>
        </div>
      )}

      {/* View Switcher + Instant Offline Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex gap-1.5 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setView('PREPLANS')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              view === 'PREPLANS'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Building className="h-4 w-4" />
            Target Hazards ({visiblePreplans.length})
          </button>
          <button
            type="button"
            onClick={() => setView('HYDRANTS')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              view === 'HYDRANTS'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Droplets className="h-4 w-4" />
            NFPA 291 Hydrants ({visibleHydrants.length})
          </button>
        </div>

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={
              view === 'PREPLANS'
                ? 'Instant offline search: occupancy, address, truss, Tier II hazmat...'
                : 'Instant offline search: hydrant #, street, Blue / Green / Orange / Red...'
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* ==================== PREPLAN FORM ==================== */}
      {view === 'PREPLANS' && showPreplanForm && preplanDraft && (
        <form
          onSubmit={handleSavePreplan}
          className="space-y-4 rounded-2xl border border-amber-500/40 bg-white p-5 shadow-sm dark:bg-slate-900"
        >
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            Target Hazard Preplan Card
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Occupancy Name</label>
              <input
                type="text"
                required
                value={preplanDraft.occupancyName}
                onChange={(e) => setPreplanDraft({ ...preplanDraft, occupancyName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Occupancy Type</label>
              <select
                value={preplanDraft.occupancyType}
                onChange={(e) =>
                  setPreplanDraft({ ...preplanDraft, occupancyType: e.target.value as OccupancyType })
                }
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {OCCUPANCY_TYPES.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">1st-Due Station</label>
              <select
                value={preplanDraft.stationId}
                onChange={(e) => setPreplanDraft({ ...preplanDraft, stationId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Street Address</label>
              <input
                type="text"
                required
                value={preplanDraft.address}
                onChange={(e) => setPreplanDraft({ ...preplanDraft, address: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Construction Type</label>
              <input
                type="text"
                value={preplanDraft.constructionType}
                onChange={(e) => setPreplanDraft({ ...preplanDraft, constructionType: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Stories</label>
                <input
                  type="number"
                  min={1}
                  value={preplanDraft.stories}
                  onChange={(e) => setPreplanDraft({ ...preplanDraft, stories: Number(e.target.value) })}
                  className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={preplanDraft.sprinklered}
                    onChange={(e) => setPreplanDraft({ ...preplanDraft, sprinklered: e.target.checked })}
                    className="h-4 w-4 rounded accent-amber-500"
                  />
                  Sprinklered
                </label>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Roof Truss / Collapse Alert</label>
              <input
                type="text"
                value={preplanDraft.roofType}
                onChange={(e) => setPreplanDraft({ ...preplanDraft, roofType: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Floor Truss Alert</label>
              <input
                type="text"
                value={preplanDraft.floorTrussAlert ?? ''}
                onChange={(e) => setPreplanDraft({ ...preplanDraft, floorTrussAlert: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">FDC Location</label>
              <input
                type="text"
                value={preplanDraft.fdcLocation}
                onChange={(e) => setPreplanDraft({ ...preplanDraft, fdcLocation: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Knox Box</label>
              <input
                type="text"
                value={preplanDraft.knoxBoxLocation}
                onChange={(e) => setPreplanDraft({ ...preplanDraft, knoxBoxLocation: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Fire Pump / Riser Room</label>
              <input
                type="text"
                value={preplanDraft.firePumpRiserRoom ?? ''}
                onChange={(e) => setPreplanDraft({ ...preplanDraft, firePumpRiserRoom: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Utility Shutoffs</label>
              <input
                type="text"
                value={preplanDraft.utilityShutoffs}
                onChange={(e) => setPreplanDraft({ ...preplanDraft, utilityShutoffs: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Tier II HazMat Notes</label>
              <input
                type="text"
                value={preplanDraft.tier2HazmatNotes ?? ''}
                onChange={(e) => setPreplanDraft({ ...preplanDraft, tier2HazmatNotes: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                Additional Custom Hazard Tags (comma-separated)
              </label>
              <input
                type="text"
                placeholder="e.g., Sawdust Explosion Hazard, Guard Dogs on Site..."
                value={hazardInput}
                onChange={(e) => setHazardInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Tactical Notes</label>
              <textarea
                rows={2}
                value={preplanDraft.tacticalNotes}
                onChange={(e) => setPreplanDraft({ ...preplanDraft, tacticalNotes: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          {/* ==================== GUIDED NFPA 1620 HAZARD SURVEY ==================== */}
          <div className="space-y-4 rounded-[4px] border border-[#C6D4DE] bg-[#F8FAFC] p-4 dark:border-[#263B4D] dark:bg-[#121D27]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5 dark:border-[#263B4D]">
              <div>
                <h4 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#0F172A] dark:text-white">
                  <AlertTriangle className="h-4 w-4 text-[#C81E1E] dark:text-amber-400" />
                  NFPA 1620 Guided Pre-Plan Hazard Survey
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Answering &ldquo;Yes&rdquo; automatically triggers standardized hazard alerts and queues 1-click markup tools in the Satellite Map Studio.
                </p>
              </div>
              <span className="font-mono-tabular rounded-[3px] border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                {getTriggeredSurveyQuestions(preplanDraft.surveyAnswers).length} Hazards Triggered
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {PREPLAN_SURVEY_CATEGORIES.map((cat) => {
                const catQuestions = PREPLAN_SURVEY_QUESTIONS.filter((q) => q.category === cat.id);
                return (
                  <div key={cat.id} className="space-y-2">
                    <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#8FB5C9]">
                      {cat.label}
                    </div>
                    {catQuestions.map((q) => {
                      const active = Boolean(preplanDraft.surveyAnswers?.[q.id]);
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => toggleSurveyAnswer(q.id)}
                          className={`flex w-full items-start justify-between gap-3 rounded-[4px] border p-2.5 text-left transition ${
                            active
                              ? q.severity === 'CRITICAL'
                                ? 'border-rose-500/60 bg-rose-50 dark:border-rose-500/50 dark:bg-rose-950/30'
                                : q.severity === 'WARNING'
                                ? 'border-amber-500/60 bg-amber-50 dark:border-amber-500/50 dark:bg-amber-950/30'
                                : 'border-sky-500/50 bg-sky-50 dark:border-sky-500/40 dark:bg-sky-950/25'
                              : 'border-slate-200 bg-white hover:border-slate-300 dark:border-[#263B4D] dark:bg-[#182633] dark:hover:border-[#334E61]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-[#0F172A] dark:text-white">
                              {q.question}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {q.helperText}
                            </div>
                            {active && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`rounded-[3px] border px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase ${
                                    q.severity === 'CRITICAL'
                                      ? 'border-rose-400 bg-rose-600 text-white'
                                      : q.severity === 'WARNING'
                                      ? 'border-amber-400 bg-amber-500 text-slate-950'
                                      : 'border-sky-400 bg-sky-600 text-white'
                                  }`}
                                >
                                  {q.severity}
                                </span>
                                <span className="font-mono-tabular text-[10px] font-bold text-slate-700 dark:text-slate-200">
                                  Map Queue: {q.mapAction.actionLabel}
                                </span>
                              </div>
                            )}
                          </div>
                          <span
                            className={`shrink-0 rounded-[3px] border px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase ${
                              active
                                ? 'border-emerald-500 bg-emerald-600 text-white'
                                : 'border-slate-300 bg-slate-100 text-slate-500 dark:border-[#334E61] dark:bg-[#121D27] dark:text-slate-400'
                            }`}
                          >
                            {active ? 'YES' : 'NO'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {/* ==================== ATTACHMENTS (ERPs, BESS UL 9540A, SDS, FLOORPLANS) ==================== */}
          <div className="space-y-3 rounded-[4px] border border-[#C6D4DE] bg-[#F8FAFC] p-4 dark:border-[#263B4D] dark:bg-[#121D27]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2 dark:border-[#263B4D]">
              <div>
                <h4 className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#0F172A] dark:text-white">
                  <Paperclip className="h-4 w-4 text-[#C81E1E] dark:text-amber-400" />
                  Pre-Plan Attachments &amp; Turnkey ERPs (Offline IndexedDB)
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Attach BESS Emergency Response Plans (ERPs), UL 9540A guides, Tier II SDS packets, or site floorplans for instant offline tablet access en route.
                </p>
              </div>
              <span className="font-mono-tabular rounded-[3px] border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:border-[#334E61] dark:bg-[#182633] dark:text-slate-200">
                {(preplanDraft.attachments ?? []).length} Attached
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                  Document Type
                </label>
                <select
                  value={attCategory}
                  onChange={(e) => setAttCategory(e.target.value as PreplanAttachmentCategory)}
                  className="w-full rounded-[4px] border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold dark:border-[#334E61] dark:bg-[#182633]"
                >
                  {(Object.keys(ATTACHMENT_CATEGORY_LABELS) as PreplanAttachmentCategory[]).map((k) => (
                    <option key={k} value={k}>
                      {ATTACHMENT_CATEGORY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-5">
                <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                  Short Note / Revision (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., BESS Thermal Runaway ERP Rev 3, Turnkey Site Map..."
                  value={attNotes}
                  onChange={(e) => setAttNotes(e.target.value)}
                  className="w-full rounded-[4px] border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-[#334E61] dark:bg-[#182633]"
                />
              </div>
              <div className="flex items-end sm:col-span-3">
                <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[4px] border border-[#334E61] bg-[#182633] px-3 py-2 text-xs font-bold text-white hover:bg-[#334E61] dark:border-amber-500/50 dark:bg-amber-500 dark:text-slate-950">
                  <Upload className="h-3.5 w-3.5" />
                  Attach File
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.txt,.csv"
                    onChange={handleAttachmentUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {attError && (
              <p className="rounded-[4px] border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-700 dark:text-rose-300">
                {attError}
              </p>
            )}

            {(preplanDraft.attachments ?? []).length > 0 && (
              <div className="space-y-1.5">
                {(preplanDraft.attachments ?? []).map((att) => (
                  <div
                    key={att.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-slate-200 bg-white px-3 py-2 text-xs dark:border-[#263B4D] dark:bg-[#182633]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-[#C81E1E] dark:text-amber-400" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-bold text-[#0F172A] dark:text-white">
                            {att.fileName}
                          </span>
                          <span className="rounded-[3px] border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase text-slate-700 dark:border-[#334E61] dark:bg-[#121D27] dark:text-[#8FB5C9]">
                            {ATTACHMENT_CATEGORY_LABELS[att.category]}
                          </span>
                          <span className="font-mono-tabular text-[10px] text-slate-500">
                            {formatFileSize(att.sizeBytes)}
                          </span>
                        </div>
                        {att.notes && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {att.notes}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openAttachmentOffline(att)}
                        className="inline-flex items-center gap-1 rounded-[3px] border border-slate-300 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 dark:border-[#334E61] dark:text-slate-200 dark:hover:bg-[#121D27]"
                      >
                        <ExternalLink className="h-3 w-3" /> Open
                      </button>
                      <button
                        type="button"
                        onClick={() => removeDraftAttachment(att.id)}
                        className="rounded-[3px] p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                        title="Remove attachment"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPreplanForm(false)}
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg border border-[#334E61] bg-[#182633] px-4 py-2 text-xs font-bold text-white hover:bg-[#334E61] dark:border-slate-700 dark:bg-slate-800"
            >
              Save Preplan Offline
            </button>
            <button
              type="button"
              onClick={() => void persistPreplanDraft(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C81E1E] px-4 py-2 text-xs font-extrabold text-white hover:bg-rose-600 dark:bg-amber-500 dark:text-slate-950"
            >
              <MapIcon className="h-3.5 w-3.5" />
              Save &amp; Mark Hazards on Map
            </button>
          </div>
        </form>
      )}

      {/* ==================== HYDRANT FORM ==================== */}
      {view === 'HYDRANTS' && showHydrantForm && hydrantDraft && (
        <form
          onSubmit={handleSaveHydrant}
          className="rounded-2xl border border-amber-500/40 bg-white p-5 shadow-sm dark:bg-slate-900"
        >
          <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            NFPA 291 Hydrant Record (Auto Color-Coded by Flow GPM)
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Hydrant #</label>
              <input
                type="text"
                required
                value={hydrantDraft.hydrantNumber}
                onChange={(e) => setHydrantDraft({ ...hydrantDraft, hydrantNumber: e.target.value })}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Location / Cross Street</label>
              <input
                type="text"
                required
                value={hydrantDraft.location}
                onChange={(e) => setHydrantDraft({ ...hydrantDraft, location: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Station District</label>
              <select
                value={hydrantDraft.stationId}
                onChange={(e) => setHydrantDraft({ ...hydrantDraft, stationId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Flow (GPM)</label>
              <input
                type="number"
                min={0}
                step={50}
                value={hydrantDraft.flowGpm}
                onChange={(e) =>
                  setHydrantDraft({
                    ...hydrantDraft,
                    flowGpm: Number(e.target.value),
                    nfpa291Color: computeNfpa291Color(Number(e.target.value)),
                  })
                }
                className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Static PSI</label>
              <input
                type="number"
                min={0}
                value={hydrantDraft.staticPsi}
                onChange={(e) => setHydrantDraft({ ...hydrantDraft, staticPsi: Number(e.target.value) })}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Main Size (in)</label>
              <input
                type="number"
                min={4}
                max={36}
                value={hydrantDraft.mainSizeInches}
                onChange={(e) => setHydrantDraft({ ...hydrantDraft, mainSizeInches: Number(e.target.value) })}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Status</label>
              <select
                value={hydrantDraft.status}
                onChange={(e) =>
                  setHydrantDraft({ ...hydrantDraft, status: e.target.value as Hydrant['status'] })
                }
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="IN_SERVICE">In Service</option>
                <option value="OUT_OF_SERVICE">Out of Service (Bagged)</option>
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Notes</label>
              <input
                type="text"
                value={hydrantDraft.notes}
                onChange={(e) => setHydrantDraft({ ...hydrantDraft, notes: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="flex items-end justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowHydrantForm(false)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                Save Hydrant
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ==================== PREPLAN TACTICAL MAP STUDIO ==================== */}
      {view === 'PREPLANS' &&
        activeMapPreplanId &&
        (() => {
          const mapPreplan = allPreplans.find((p) => p.id === activeMapPreplanId);
          return mapPreplan ? (
            <PreplanMapEditor
              preplan={mapPreplan}
              hydrants={allHydrants}
              onClose={() => setActiveMapPreplanId(null)}
            />
          ) : null;
        })()}

      {/* ==================== PREPLAN CARDS ==================== */}
      {view === 'PREPLANS' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {visiblePreplans.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-amber-700 dark:text-amber-400">
                        {p.occupancyType.replace('_', ' ')}
                      </span>
                      <span className="font-mono-tabular rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {stationMap.get(p.stationId)?.stationNumber
                          ? `1st Due: Stn ${stationMap.get(p.stationId)?.stationNumber}`
                          : 'District'}
                      </span>
                      {p.sprinklered && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                          <ShieldCheck className="h-3 w-3" />
                          Sprinklered
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-lg font-black text-slate-900 dark:text-white">
                      {p.occupancyName}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{p.address}</p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveMapPreplanId((cur) => (cur === p.id ? null : p.id))
                      }
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                        activeMapPreplanId === p.id
                          ? 'bg-[#C81E1E] text-white'
                          : 'border border-[#334E61] bg-[#182633] text-white hover:bg-[#334E61] dark:border-amber-500/50 dark:bg-amber-500/20 dark:text-amber-300'
                      }`}
                    >
                      <MapIcon className="h-3.5 w-3.5" />
                      {activeMapPreplanId === p.id ? 'Hide Map' : 'Tactical Map'}
                    </button>
                      <button
                      type="button"
                      onClick={() => {
                        const triggeredSet = new Set(
                          getTriggeredSurveyQuestions(p.surveyAnswers).map((q) => q.hazardTag)
                        );
                        const customOnly = p.hazards.filter((h) => !triggeredSet.has(h));
                        setPreplanDraft(p);
                        setHazardInput(customOnly.join(', '));
                        setShowPreplanForm(true);
                      }}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Delete preplan for ${p.occupancyName}?`)) {
                          void deletePreplan(p.id);
                        }
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {p.hazards.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {p.hazards.map((hz) => (
                      <span
                        key={hz}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:text-rose-300"
                      >
                        <AlertTriangle className="h-3 w-3" />
                        {hz}
                      </span>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/60">
                  <div>
                    <span className="font-bold uppercase text-slate-400">Construction: </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {p.constructionType} ({p.stories} {p.stories === 1 ? 'story' : 'stories'})
                    </span>
                  </div>
                  <div>
                    <span className="font-bold uppercase text-slate-400">Roof Truss: </span>
                    <span className="font-semibold text-amber-700 dark:text-amber-300">
                      {p.roofType || 'Standard'}
                    </span>
                  </div>
                  {p.floorTrussAlert && (
                    <div className="sm:col-span-2">
                      <span className="font-bold uppercase text-slate-400">Floor Truss: </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {p.floorTrussAlert}
                      </span>
                    </div>
                  )}
                  <div className="flex items-start gap-1.5">
                    <Droplets className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-500" />
                    <div>
                      <strong>Hydrant:</strong> {p.nearestHydrant}{' '}
                      {p.hydrantFlowGpm > 0 && (
                        <span className="font-mono-tabular font-bold text-sky-600 dark:text-sky-400">
                          ({p.hydrantFlowGpm} GPM)
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <div>
                      <strong>Knox Box:</strong> {p.knoxBoxLocation || 'None'}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <strong>FDC:</strong> {p.fdcLocation || 'None'}
                  </div>
                  {p.firePumpRiserRoom && (
                    <div className="sm:col-span-2">
                      <strong>Fire Pump / Riser Room:</strong> {p.firePumpRiserRoom}
                    </div>
                  )}
                  <div className="flex items-start gap-1.5 sm:col-span-2">
                    <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <div>
                      <strong>Utilities:</strong> {p.utilityShutoffs || 'Not documented'}
                    </div>
                  </div>
                  {p.tier2HazmatNotes && (
                    <div className="flex items-start gap-1.5 sm:col-span-2 text-rose-700 dark:text-rose-300">
                      <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <div>
                        <strong>Tier II HazMat:</strong> {p.tier2HazmatNotes}
                      </div>
                    </div>
                  )}
                </div>

                {p.tacticalNotes && (
                  <p className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                    <strong className="uppercase text-amber-700 dark:text-amber-400">
                      Tactical Notes:{' '}
                    </strong>
                    {p.tacticalNotes}
                  </p>
                )}

                {(p.attachments ?? []).length > 0 && (
                  <div className="rounded-[4px] border border-[#C6D4DE] bg-[#F8FAFC] p-3 dark:border-[#263B4D] dark:bg-[#121D27]">
                    <div className="mb-1.5 flex items-center gap-1.5 font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#8FB5C9]">
                      <Paperclip className="h-3 w-3" />
                      Attached ERPs &amp; Pre-Plan Docs ({p.attachments!.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {p.attachments!.map((att) => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => openAttachmentOffline(att)}
                          className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#C6D4DE] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F172A] hover:border-[#C81E1E] hover:text-[#C81E1E] dark:border-[#334E61] dark:bg-[#182633] dark:text-slate-100 dark:hover:border-amber-400 dark:hover:text-amber-300"
                          title={att.notes ? `${att.fileName} — ${att.notes}` : att.fileName}
                        >
                          <FileText className="h-3.5 w-3.5 shrink-0 text-[#C81E1E] dark:text-amber-400" />
                          <span className="max-w-[180px] truncate">{att.fileName}</span>
                          <span className="font-mono-tabular text-[9px] uppercase text-slate-500">
                            ({att.category.replace('_', ' ')})
                          </span>
                          <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5 text-[11px] text-slate-400 dark:border-slate-800">
                <span>Reviewed: <strong className="font-mono-tabular">{p.lastReviewedAt}</strong></span>
                {(() => {
                  const triggered = getTriggeredSurveyQuestions(p.surveyAnswers);
                  const marked = triggered.filter((q) => isSurveyHazardMarkedOnMap(q, p)).length;
                  return triggered.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setActiveMapPreplanId(p.id)}
                      className={`font-mono-tabular rounded-[3px] border px-1.5 py-0.5 text-[10px] font-bold transition ${
                        marked === triggered.length
                          ? 'border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : 'border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
                      }`}
                    >
                      {marked}/{triggered.length} Survey Hazards Mapped
                    </button>
                  ) : (
                    <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                      {(p.mapPins?.length ?? 0)} icons • {(p.mapShapes?.length ?? 0)} zones • {(p.mapMeasurements?.length ?? 0)} dist
                    </span>
                  );
                })()}
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  ● IndexedDB Offline Ready
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ==================== NFPA 291 HYDRANT DIRECTORY ==================== */}
      {view === 'HYDRANTS' && (
        <div className="space-y-4">
          {/* NFPA 291 Legend */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900">
            <span className="font-bold uppercase text-slate-500">NFPA 291 Bonnet Colors:</span>
            {(['BLUE', 'GREEN', 'ORANGE', 'RED'] as const).map((color) => (
              <span
                key={color}
                className={`inline-flex items-center gap-1.5 rounded-[3px] border px-2.5 py-0.5 text-[11px] font-bold ${NFPA_291_STYLE[color].badge}`}
              >
                <span className={`h-2 w-2 rounded-full ${NFPA_291_STYLE[color].dot}`} />
                {NFPA_291_STYLE[color].classLabel}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibleHydrants.map((h) => {
              const style = NFPA_291_STYLE[h.nfpa291Color];
              return (
                <div
                  key={h.id}
                  className={`flex flex-col justify-between rounded-2xl border p-4 shadow-sm ${
                    h.status === 'OUT_OF_SERVICE'
                      ? 'border-rose-500/50 bg-rose-500/5 dark:bg-rose-950/20'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/90'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tabular text-base font-black text-slate-900 dark:text-white">
                          {h.hydrantNumber}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5 text-[10px] font-bold uppercase ${style.badge}`}
                        >
                          <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                          {h.flowGpm} GPM ({h.nfpa291Color})
                        </span>
                        {h.status === 'OUT_OF_SERVICE' && (
                          <span className="rounded-[3px] bg-rose-600 px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase text-white">
                            OUT OF SERVICE
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {h.location}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setHydrantDraft(h);
                          setShowHydrantForm(true);
                        }}
                        className="rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete hydrant ${h.hydrantNumber}?`)) {
                            void deleteHydrant(h.id);
                          }
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono-tabular font-semibold">Static: {h.staticPsi} PSI</span>
                    <span>•</span>
                    <span className="font-mono-tabular font-semibold">{h.mainSizeInches}" Main</span>
                    <span>•</span>
                    <span>{stationMap.get(h.stationId)?.name ?? 'District'}</span>
                  </div>
                  {h.notes && (
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{h.notes}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
