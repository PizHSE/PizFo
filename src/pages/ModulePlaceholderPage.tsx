import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Blocks, Database, ShieldCheck } from 'lucide-react';
import { PLUGIN_MODULE_SLOTS } from '../config/modules';

export function ModulePlaceholderPage() {
  const { moduleId } = useParams<{ moduleId: string }>();
  const mod = PLUGIN_MODULE_SLOTS.find((m) => m.id === moduleId);

  if (!mod) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Module Not Found</h2>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-amber-600 hover:underline dark:text-amber-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Return to Command Dashboard
        </Link>
      </div>
    );
  }

  const Icon = mod.icon;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-amber-600 dark:text-slate-400 dark:hover:text-amber-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Command Dashboard
      </Link>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <Icon className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black text-slate-900 dark:text-white">{mod.label}</h2>
                  <span className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    Module Ready
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Route Slot: <code className="font-mono-tabular">{mod.path}</code>
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-5 p-6">
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {mod.description}
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                <Database className="h-4 w-4 text-sky-500" />
                Planned Dexie.js Tables
              </div>
              <ul className="mt-2.5 space-y-1.5">
                {(mod.plannedTables ?? []).map((table) => (
                  <li
                    key={table}
                    className="font-mono-tabular rounded bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800"
                  >
                    db.{table}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                <Blocks className="h-4 w-4 text-amber-500" />
                Standards &amp; Plug-in Contract
              </div>
              <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                {(mod.standards ?? []).map((std) => (
                  <li key={std} className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                    <span>{std}</span>
                  </li>
                ))}
                <li className="flex items-center gap-2">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Inherits Active Station filter, Crew PIN context &amp; syncOutbox</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
