import { Link, NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flame, ShieldCheck } from 'lucide-react';
import { CORE_NAV_ITEMS, PLUGIN_MODULE_SLOTS } from '../../config/modules';
import { PIZFO_BRAND } from '../../config/brand';
import { useAppContext } from '../../context/AppContext';
import { useI18n } from '../../i18n/I18nContext';
import type { TranslationKey } from '../../i18n/translations';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

function getInitials(first?: string, last?: string): string {
  const a = first?.[0]?.toUpperCase() ?? '';
  const b = last?.[0]?.toUpperCase() ?? '';
  return a + b || 'FD';
}

export function Sidebar({ collapsed, onToggleCollapse }: SidebarProps) {
  const { activeMember, syncConfig, setPinModalOpen } = useAppContext();
  const { t } = useI18n();

  return (
    <aside
      className={`hidden md:flex flex-col pizfo-topo-sidebar text-slate-100 border-r border-white/10 transition-all duration-200 ${
        collapsed ? 'w-[74px]' : 'w-64'
      }`}
    >
      {/* Top Fire-Department Accent Stripe */}
      <div className="h-[3px] w-full pizfo-fire-stripe shrink-0" />

      {/* Top-Left Official PIZ HSE Emblem + Fire Ops Flair (mirrors Cairn Suite) */}
      <div className="flex items-center justify-between border-b border-white/10 bg-[#121D27]/75 px-3.5 py-3.5">
        <Link
          to="/"
          className="flex min-w-0 items-center gap-2.5 overflow-hidden hover:opacity-95 transition-opacity"
        >
          <img
            src={PIZFO_BRAND.logoPath}
            alt={PIZFO_BRAND.suiteName}
            className="h-10 w-auto shrink-0 object-contain drop-shadow-sm select-none"
          />
          {!collapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[15px] font-bold tracking-tight text-white">
                  {PIZFO_BRAND.shortName}
                </span>
                <span className="inline-flex items-center gap-0.5 rounded-[3px] bg-[#C81E1E]/90 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                  <Flame className="h-2.5 w-2.5 text-amber-300" />
                  FIRE
                </span>
              </div>
              <div className="truncate text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8FB5C9]">
                by {PIZFO_BRAND.organization}
              </div>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="rounded-[4px] p-1 text-[#8FB5C9] hover:bg-white/10 hover:text-white transition-colors"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
        {/* Core Command Routes */}
        <div>
          {!collapsed && (
            <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
              {t('nav.stationCommand')}
            </div>
          )}
          <div className="space-y-0.5">
            {CORE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const label = t(`nav.${item.id}` as TranslationKey);
              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  end={item.path === '/'}
                  title={collapsed ? label : undefined}
                  className={({ isActive }) =>
                    `group flex items-center justify-between gap-2 rounded-[3px] border-l-2 px-2.5 py-2 text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'border-[#DC2626] bg-white/10 text-white font-semibold'
                        : 'border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                    } ${collapsed ? 'justify-center px-0' : ''}`
                  }
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0 text-[#8FB5C9] group-hover:text-white" />
                    {!collapsed && <span className="truncate">{label}</span>}
                  </span>
                </NavLink>
              );
            })}
          </div>
        </div>

        {/* Operational Modules */}
        <div>
          {!collapsed ? (
            <div className="mb-1.5 flex items-center justify-between px-2.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                {t('nav.operationsModules')}
              </span>
              <span className="font-mono-tabular text-[9px] font-semibold uppercase tracking-wider text-amber-400/90">
                {t('nav.liveCount')}
              </span>
            </div>
          ) : (
            <div className="mx-auto my-2 h-px w-8 bg-white/10" />
          )}

          <div className="space-y-0.5">
            {PLUGIN_MODULE_SLOTS.map((item) => {
              const Icon = item.icon;
              const label = t(`nav.${item.id}` as TranslationKey);
              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  title={collapsed ? label : undefined}
                  className={({ isActive }) =>
                    `group flex items-center justify-between gap-2 rounded-[3px] border-l-2 px-2.5 py-2 text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'border-[#F59E0B] bg-white/10 text-white font-semibold'
                        : 'border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                    } ${collapsed ? 'justify-center px-0' : ''}`
                  }
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0 text-[#8FB5C9]/85 group-hover:text-white" />
                    {!collapsed && <span className="truncate">{label}</span>}
                  </span>
                  {!collapsed && (
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400/90"
                      title="Active Module"
                    />
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Sidebar Bottom: Active Crew Profile (mirrors Cairn Suite Persona Footer) */}
      <div className="border-t border-white/10 bg-[#121D27]/90 px-3 py-3">
        <button
          type="button"
          onClick={() => setPinModalOpen(true)}
          className={`flex w-full items-center gap-2.5 rounded-[4px] p-1 text-left hover:bg-white/5 transition-colors ${
            collapsed ? 'justify-center' : ''
          }`}
          title="Switch Active Crew PIN"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] border border-[#DC2626]/60 bg-[#334E61] font-mono-tabular text-[11px] font-bold text-white">
            {getInitials(activeMember?.firstName, activeMember?.lastName)}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-white">
                {activeMember
                  ? `${activeMember.firstName} ${activeMember.lastName}`
                  : t('topbar.selectCrew')}
              </div>
              <div className="truncate text-[10px] text-[#8FB5C9]">
                {activeMember
                  ? `${activeMember.rank} • #${activeMember.badgeNumber}`
                  : t('topbar.tapPin')}
              </div>
            </div>
          )}
        </button>

        {!collapsed && (
          <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2 font-mono-tabular text-[10px] text-slate-400">
            <span>MIT Open Source</span>
            <span className="inline-flex items-center gap-1 text-[#8FB5C9]">
              <ShieldCheck className="h-3 w-3" />
              {syncConfig.enabled ? 'Supabase' : 'IndexedDB'}
            </span>
          </div>
        )}
      </div>
    </aside>
  );
}
