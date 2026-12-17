import { useSearchParams } from 'react-router-dom';
import { Building2, Cloud, Settings, Truck, Users } from 'lucide-react';
import { DepartmentStationsTab } from '../components/admin/DepartmentStationsTab';
import { ApparatusFleetTab } from '../components/admin/ApparatusFleetTab';
import { PersonnelRosterTab } from '../components/admin/PersonnelRosterTab';
import { SyncDataTab } from '../components/admin/SyncDataTab';

type AdminTabId = 'department' | 'fleet' | 'personnel' | 'sync';

const TABS: { id: AdminTabId; label: string; icon: typeof Building2 }[] = [
  { id: 'department', label: 'Department & Stations', icon: Building2 },
  { id: 'fleet', label: 'Apparatus Fleet', icon: Truck },
  { id: 'personnel', label: 'Personnel & Qualifications', icon: Users },
  { id: 'sync', label: 'Cloud Sync & Data', icon: Cloud },
];

export function AdminPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as AdminTabId | null;
  const activeTab: AdminTabId =
    rawTab && TABS.some((t) => t.id === rawTab) ? rawTab : 'department';

  const setActiveTab = (tab: AdminTabId) => {
    setSearchParams({ tab });
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
          <Settings className="h-4 w-4" />
          <span>Registry &amp; Station Onboarding</span>
        </div>
        <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
          Admin &amp; Fleet Setup
        </h2>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900/90">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                isActive
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'department' && <DepartmentStationsTab />}
        {activeTab === 'fleet' && <ApparatusFleetTab />}
        {activeTab === 'personnel' && <PersonnelRosterTab />}
        {activeTab === 'sync' && <SyncDataTab />}
      </div>
    </div>
  );
}
