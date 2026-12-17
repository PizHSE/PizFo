import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Bell,
  CheckCircle2,
  Cloud,
  CloudOff,
  Database,
  Download,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { db, saveDepartmentSettings } from '../../db/database';
import { useAppContext } from '../../context/AppContext';
import {
  getBrowserNotificationStatus,
  requestBrowserNotificationPermission,
} from '../../services/notificationService';
import {
  clearOutbox,
  clearSyncConfig,
  saveSyncConfig,
  testSupabaseConnection,
} from '../../db/syncEngine';
import {
  exportDatabaseBackup,
  importDatabaseBackup,
  triggerJsonDownload,
} from '../../db/backup';

export function SyncDataTab() {
  const {
    syncConfig,
    refreshSyncConfig,
    pendingOutboxCount,
    isSyncing,
    triggerSync,
  } = useAppContext();

  const [url, setUrl] = useState(syncConfig.url);
  const [anonKey, setAnonKey] = useState(syncConfig.anonKey);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [testing, setTesting] = useState(false);

  const [backupFeedback, setBackupFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const importInputRef = useRef<HTMLInputElement>(null);

  const settings = useLiveQuery(() => db.departmentSettings.get('default'), []);
  const notificationLogs =
    useLiveQuery(() => db.notificationLogs.orderBy('createdAt').reverse().toArray(), []) ?? [];
  const [pushPerm, setPushPerm] = useState(() => getBrowserNotificationStatus());
  const [webhookInput, setWebhookInput] = useState('');
  const [webhookSaved, setWebhookSaved] = useState(false);

  const handleTestAndSync = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    setTesting(true);
    try {
      const test = await testSupabaseConnection(url, anonKey);
      if (!test.ok) {
        setStatusMessage({ type: 'err', text: test.message });
        return;
      }

      saveSyncConfig({
        url,
        anonKey,
        enabled: true,
        lastSyncedAt: syncConfig.lastSyncedAt,
      });
      refreshSyncConfig();

      const syncResult = await triggerSync();
      setStatusMessage({
        type: syncResult.ok ? 'ok' : 'err',
        text: syncResult.message,
      });
    } finally {
      setTesting(false);
    }
  };

  const handleDisconnect = () => {
    clearSyncConfig();
    setUrl('');
    setAnonKey('');
    refreshSyncConfig();
    setStatusMessage({
      type: 'ok',
      text: 'Disconnected from Supabase. PizFö is now running in zero-config Local-Only Mode.',
    });
  };

  const handleExportJson = async () => {
    setBackupFeedback(null);
    try {
      const payload = await exportDatabaseBackup();
      triggerJsonDownload(payload);
      setBackupFeedback({
        type: 'ok',
        text: `Exported backup (${payload.data.stations.length} stations, ${payload.data.apparatus.length} apparatus, ${payload.data.members.length} members).`,
      });
    } catch (err) {
      setBackupFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Export failed.',
      });
    }
  };

  const handleImportJson = async (file: File) => {
    setBackupFeedback(null);
    try {
      const text = await file.text();
      const summary = await importDatabaseBackup(text);
      setBackupFeedback({
        type: 'ok',
        text: `Restored backup successfully: ${summary.stations} stations, ${summary.apparatus} apparatus, ${summary.members} members.`,
      });
    } catch (err) {
      setBackupFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Import failed.',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Supabase Optional Cloud Sync Wizard */}
      <form
        onSubmit={handleTestAndSync}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
      >
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                syncConfig.enabled
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {syncConfig.enabled ? <Cloud className="h-5 w-5" /> : <CloudOff className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Optional Supabase Cloud Sync Wizard
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                PizFö works 100% offline in Local-Only Mode by default. Add your self-hosted or cloud
                Supabase credentials (stored in browser localStorage) to synchronize across station tablets.
              </p>
            </div>
          </div>

          <span
            className={`rounded-[3px] border px-3 py-1 text-xs font-bold uppercase ${
              syncConfig.enabled
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {syncConfig.enabled ? 'Cloud Sync Connected' : 'Local-Only Mode'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Supabase Project URL
            </label>
            <input
              type="url"
              placeholder="https://your-project-ref.supabase.co"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Supabase Anon Key
            </label>
            <input
              type="password"
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
              value={anonKey}
              onChange={(e) => setAnonKey(e.target.value)}
              className="font-mono-tabular w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Pending Outbox Queue:{' '}
            <strong className="font-mono-tabular text-slate-900 dark:text-slate-100">
              {pendingOutboxCount}
            </strong>{' '}
            {syncConfig.lastSyncedAt && (
              <span>
                • Last Synced:{' '}
                <strong className="font-mono-tabular">
                  {new Date(syncConfig.lastSyncedAt).toLocaleTimeString()}
                </strong>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {pendingOutboxCount > 0 && !syncConfig.enabled && (
              <button
                type="button"
                onClick={() => void clearOutbox()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Queue
              </button>
            )}
            {syncConfig.enabled && (
              <button
                type="button"
                onClick={handleDisconnect}
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
              >
                Disconnect Cloud
              </button>
            )}
            <button
              type="submit"
              disabled={testing || isSyncing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${testing || isSyncing ? 'animate-spin' : ''}`} />
              Test Connection &amp; Sync Now
            </button>
          </div>
        </div>

        {statusMessage && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
              statusMessage.type === 'ok'
                ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage.text}</span>
          </div>
        )}
      </form>

      {/* JSON Backup Export / Import (Zero-Server Kiosk Mode) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Zero-Server JSON Backup &amp; Restore
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Export your complete IndexedDB dataset to a portable JSON file or restore onto a new
                station tablet without requiring any cloud server.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportJson()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Download className="h-4 w-4" />
              Export JSON Backup
            </button>

            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-800 hover:bg-amber-500/25 dark:text-amber-300"
            >
              <Upload className="h-4 w-4" />
              Import JSON Restore
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportJson(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {backupFeedback && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
              backupFeedback.type === 'ok'
                ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{backupFeedback.text}</span>
          </div>
        )}
      </div>

      {/* Notification Engine & Simulated Notification Outbox Log */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Notification Outbox Log &amp; Push / Email Dispatch ({notificationLogs.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verifies Browser Push &amp; Email dispatch triggers for Open Shifts, Shift Swaps, Officer Decisions, and Seniority Draft turns in Local Demo Mode.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const res = await requestBrowserNotificationPermission();
                setPushPerm(res);
              }}
              className="rounded-xl border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-bold text-sky-700 hover:bg-sky-500/20 dark:text-sky-300"
            >
              Browser Push: {pushPerm}
            </button>
            {notificationLogs.length > 0 && (
              <button
                type="button"
                onClick={() => void db.notificationLogs.clear()}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Clear Log
              </button>
            )}
          </div>
        </div>

        {/* Optional Email Webhook (Supabase Edge Function / Resend Relay) */}
        <div className="mb-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="url"
            placeholder="Optional Email Webhook URL (Supabase Edge Function / Resend relay)"
            value={webhookInput || settings?.notificationWebhookUrl || ''}
            onChange={(e) => setWebhookInput(e.target.value)}
            className="font-mono-tabular flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="button"
            onClick={async () => {
              if (!settings) return;
              await saveDepartmentSettings({
                ...settings,
                notificationWebhookUrl: webhookInput.trim(),
              });
              setWebhookSaved(true);
              window.setTimeout(() => setWebhookSaved(false), 2000);
            }}
            className="rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold text-white hover:bg-slate-700 dark:bg-amber-500 dark:text-slate-950"
          >
            {webhookSaved ? 'Saved' : 'Save Email Webhook'}
          </button>
        </div>

        {notificationLogs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-700">
            No notifications dispatched yet. Post a shift, accept a swap, or trigger a Seniority Draft turn in Scheduling to see events here.
          </p>
        ) : (
          <div className="max-h-64 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {notificationLogs.map((log) => (
              <div key={log.id} className="space-y-1 bg-slate-50/70 p-3 text-xs dark:bg-slate-950/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-black uppercase text-amber-700 dark:text-amber-300">
                      {log.eventType.replace(/_/g, ' ')}
                    </span>
                    {log.channels.map((ch) => (
                      <span
                        key={ch}
                        className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300"
                      >
                        {ch}
                      </span>
                    ))}
                    <span className="font-bold text-slate-900 dark:text-white">{log.title}</span>
                  </div>
                  <span className="font-mono-tabular text-[10px] text-slate-500">
                    {new Date(log.createdAt).toLocaleTimeString()} • {log.status}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300">{log.body}</p>
                <div className="text-[11px] text-slate-500">Recipients: {log.recipientSummary}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MIT License & HIPAA Non-PHI Operational Data Notice */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 dark:border-amber-500/25 dark:bg-amber-950/15">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Regulatory, Operational, Liability &amp; Data Governance Notice
            </h4>
            <p>
              <strong>Open Source (&ldquo;AS IS&rdquo; — No Warranty or Liability):</strong> PizFö by
              PIZ HSE is licensed under the <strong>MIT License</strong> and provided{' '}
              <strong>&ldquo;AS IS&rdquo;</strong> without warranty of any kind. PIZ HSE and
              contributors bear no liability for any claim, damages, injury, or regulatory citation
              arising from use of this software.
            </p>
            <p>
              <strong>Non-PHI Operational Scope Only:</strong> PizFö is strictly for fire
              suppression, rescue, apparatus/station readiness, and non-clinical reporting. It is{' '}
              <strong>not</strong> a 911 CAD dispatch system, DEA controlled-substance log, or
              HIPAA ePCR. <strong>Do not enter Protected Health Information (PHI)</strong>, patient
              names, DOBs, or clinical narratives.
            </p>
            <p>
              <strong>Independent Validation &amp; Security Responsibility:</strong> PIZ HSE hosts no
              databases and collects zero telemetry. Deploying departments must independently
              validate checklists, preplans, hydrant flows, and NERIS/FLSA rules against AHJ &amp;
              NFPA standards, <strong>rotate all default PINs (e.g., 1234)</strong>, harden Supabase
              RLS policies in{' '}
              <code className="font-mono-tabular rounded bg-slate-200 px-1.5 py-0.5 dark:bg-slate-800">
                supabase/schema.sql
              </code>
              , and maintain verified JSON backups.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
