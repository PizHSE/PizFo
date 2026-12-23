import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useAppContext } from './context/AppContext';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { AdminPage } from './pages/AdminPage';
import { ApparatusChecksPage } from './pages/ApparatusChecksPage';
import { MaintenancePage } from './pages/MaintenancePage';
import { SchedulingPage } from './pages/SchedulingPage';
import { NerisIncidentsPage } from './pages/NerisIncidentsPage';
import { TacticalPreplansPage } from './pages/TacticalPreplansPage';
import { ActiveResponsePage } from './pages/ActiveResponsePage';
import { TrainingLmsPage } from './pages/TrainingLmsPage';
import { ShiftLogPage } from './pages/ShiftLogPage';
import { ReportsPage } from './pages/ReportsPage';

function AppRoutes() {
  const { ready } = useAppContext();
  const { t } = useI18n();

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b0f14] text-slate-200">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-amber-500 border-t-transparent" />
          <p className="font-mono-tabular text-xs font-bold uppercase tracking-widest text-amber-400">
            {t('app.initializing')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/modules/active-response" element={<ActiveResponsePage />} />
        <Route path="/modules/apparatus-checks" element={<ApparatusChecksPage />} />
        <Route path="/modules/maintenance" element={<MaintenancePage />} />
        <Route path="/modules/scheduling" element={<SchedulingPage />} />
        <Route path="/modules/neris-incidents" element={<NerisIncidentsPage />} />
        <Route path="/modules/tactical-preplans" element={<TacticalPreplansPage />} />
        <Route path="/modules/training" element={<TrainingLmsPage />} />
        <Route path="/modules/shift-log" element={<ShiftLogPage />} />
        <Route path="/modules/reports" element={<ReportsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <HashRouter>
      <I18nProvider>
        <AppProvider>
          <AppRoutes />
        </AppProvider>
      </I18nProvider>
    </HashRouter>
  );
}

export default App;
