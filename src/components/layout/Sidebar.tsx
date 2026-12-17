import { NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flame, Shield } from 'lucide-react';
import { CORE_NAV_ITEMS, PLUGIN_MODULE_SLOTS } from '../../config/modules';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({ collapsed, onToggleCollapse }: SidebarProps) {
  return (
    <aside
      className={`hidden md:flex flex-col border-r border-slate-200 bg-slate-50 transition-all duration-200 dark:border-slate-800/90 dark:bg-slate-950 ${
        collapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-3.5 dark:border-slate-800/90">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-600 to-amber-500 text-white shadow-md shadow-rose-950/30">
            <Flame className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-black tracking-tight text-slate-900 dark:text-white">
                  PizFö
                </span>
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  PIZHSE
                </span>
              </div>
              <p className="truncate text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Ops &amp; Readiness Suite
              </p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-2.5 py-4">
        {/* Core Active Routes */}
        <div>
          {!collapsed && (
            <div className="mb-2 px-2.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
              Core Operations
            </div>
          )}
          <div className="space-y-1">
            {CORE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  end={item.path === '/'}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-amber-500/15 text-amber-800 ring-1 ring-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
                        : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white'
                    } ${collapsed ? 'justify-center' : ''}`
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </div>
        </div>

        {/* Operational Modules */}
        <div>
          {!collapsed ? (
            <div className="mb-2 flex items-center justify-between px-2.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                Operations Modules
              </span>
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                Active
              </span>
            </div>
          ) : (
            <div className="mx-auto my-2 h-px w-8 bg-slate-200 dark:bg-slate-800" />
          )}

          <div className="space-y-1">
            {PLUGIN_MODULE_SLOTS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-amber-500/15 text-amber-800 ring-1 ring-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
                        : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white'
                    } ${collapsed ? 'justify-center' : ''}`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Footer Badge */}
      <div className="border-t border-slate-200 p-3 dark:border-slate-800/90">
        <div
          className={`flex items-center gap-2 rounded-lg bg-slate-100 px-2.5 py-2 text-[11px] text-slate-500 dark:bg-slate-900 dark:text-slate-400 ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <Shield className="h-4 w-4 shrink-0 text-emerald-500" />
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <div className="font-semibold text-slate-700 dark:text-slate-200">MIT Open Source</div>
              <div className="truncate text-[10px]">Local-First PWA • v0.1</div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
