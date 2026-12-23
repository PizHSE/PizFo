import { NavLink } from 'react-router-dom';
import { CORE_NAV_ITEMS, PLUGIN_MODULE_SLOTS } from '../../config/modules';
import { useI18n } from '../../i18n/I18nContext';
import type { TranslationKey } from '../../i18n/translations';

export function MobileBottomNav() {
  const { t } = useI18n();
  const mobileItems = [...CORE_NAV_ITEMS, PLUGIN_MODULE_SLOTS[0], PLUGIN_MODULE_SLOTS[2]];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-white/10 bg-[#182633]/95 px-2 py-1.5 backdrop-blur-md md:hidden">
      {mobileItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.id}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 rounded-[4px] px-3 py-1 text-[10px] font-bold transition-colors ${
                isActive
                  ? 'text-amber-400'
                  : 'text-[#8FB5C9] hover:text-white'
              }`
            }
          >
            <Icon className="h-5 w-5" />
            <span>{t(`nav.${item.id}.short` as TranslationKey)}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
