import { NavLink } from 'react-router-dom';
import { CORE_NAV_ITEMS, PLUGIN_MODULE_SLOTS } from '../../config/modules';

export function MobileBottomNav() {
  // Show the 2 active routes + top 2 module slots on mobile bottom bar
  const mobileItems = [...CORE_NAV_ITEMS, PLUGIN_MODULE_SLOTS[0], PLUGIN_MODULE_SLOTS[2]];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 px-2 py-1.5 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-950/95">
      {mobileItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.id}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[10px] font-bold transition-colors ${
                isActive
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`
            }
          >
            <Icon className="h-5 w-5" />
            <span>{item.shortLabel}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
