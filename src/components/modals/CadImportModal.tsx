import { useState } from 'react';
import { CheckCircle2, FileCode2, Radio, X } from 'lucide-react';
import { parseCadInput, type ParsedCadPayload } from '../../services/cadParser';
import type { Apparatus } from '../../types/models';

interface CadImportModalProps {
  open: boolean;
  fleet: Apparatus[];
  onClose: () => void;
  onImport: (parsed: ParsedCadPayload) => void;
}

const SAMPLE_DISPATCH_TEXT = `INCIDENT #: 2026-00512
NATURE: MVA w/ Fluid Spill & Traffic Hazard
ADDRESS: Hwy 51 & Mill Rd, Pine Valley, WI
BOX: Box 2-3 (Westside)
DISPATCH: 2026-12-16 14:12:00
ENROUTE: 2026-12-16 14:13:20
UNITS: Engine 1, Rescue 2`;

const SAMPLE_ACTIVE911_JSON = JSON.stringify(
  {
    cad_code: '2026-00519',
    description: 'Commercial Fire Alarm / System Malfunction',
    address: '910 Industrial Pkwy, Pine Valley, WI',
    box: 'Box 1-4',
    units: ['E-1', 'L-1'],
    timestamp: '2026-12-16T16:05:00',
  },
  null,
  2
);

const SAMPLE_CAD_CSV = `incident_id,call_type,address,box,alarm_time,units
2026-00524,Brush / Grass Fire,440 Cedar Creek Ln Pine Valley WI,Box 2-4,2026-12-16 17:20:00,Brush 2; Engine 1`;

export function CadImportModal({ open, fleet, onClose, onImport }: CadImportModalProps) {
  const [rawText, setRawText] = useState('');
  const [preview, setPreview] = useState<ParsedCadPayload | null>(null);

  if (!open) return null;

  const handleParse = (text: string) => {
    setRawText(text);
    if (text.trim().length > 5) {
      setPreview(parseCadInput(text, fleet));
    } else {
      setPreview(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Import from CAD / Dispatch"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Import from CAD / Dispatch
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Paste CAD dispatch email/text, Active911/IamResponding JSON, or CAD CSV export.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Quick Sample Loaders */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase text-slate-500">Load Sample:</span>
            <button
              type="button"
              onClick={() => handleParse(SAMPLE_DISPATCH_TEXT)}
              className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              CAD Dispatch Email
            </button>
            <button
              type="button"
              onClick={() => handleParse(SAMPLE_ACTIVE911_JSON)}
              className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Active911 / IamResponding JSON
            </button>
            <button
              type="button"
              onClick={() => handleParse(SAMPLE_CAD_CSV)}
              className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              CAD CSV Export
            </button>
          </div>

          <textarea
            rows={7}
            placeholder="Paste raw CAD dispatch page, Active911 JSON payload, or CSV rows here..."
            value={rawText}
            onChange={(e) => handleParse(e.target.value)}
            className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />

          {/* Live Parsed Preview */}
          {preview && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Parsed ({preview.formatDetected})
                </span>
                <span className="font-mono-tabular rounded bg-white/80 px-2 py-0.5 font-bold text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  {preview.nerisTypeCode}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-slate-700 dark:text-slate-200">
                <div><strong>Incident #:</strong> {preview.incidentNumber}</div>
                <div><strong>Box / Zone:</strong> {preview.districtZone || '—'}</div>
                <div className="sm:col-span-2"><strong>Address:</strong> {preview.locationAddress || '—'}</div>
                <div><strong>Alarm:</strong> {preview.alarmAt || '—'}</div>
                <div>
                  <strong>Units Matched:</strong>{' '}
                  {preview.rawUnitsMatched.length > 0 ? preview.rawUnitsMatched.join(', ') : 'None matched'}
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!preview}
              onClick={() => {
                if (preview) {
                  onImport(preview);
                  setRawText('');
                  setPreview(null);
                  onClose();
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              <FileCode2 className="h-4 w-4" />
              Create NERIS Draft
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
