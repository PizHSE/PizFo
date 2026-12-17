import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  LayoutDashboard,
  Settings,
  ClipboardCheck,
  ClipboardEdit,
  GraduationCap,
  Wrench,
  CalendarClock,
  Flame,
  MapPinned,
  Siren,
} from 'lucide-react';

export interface NavModuleItem {
  id: string;
  label: string;
  shortLabel: string;
  path: string;
  icon: LucideIcon;
  status: 'ACTIVE' | 'MODULE_READY';
  description: string;
  plannedTables?: string[];
  standards?: string[];
}

export const CORE_NAV_ITEMS: NavModuleItem[] = [
  {
    id: 'dashboard',
    label: 'Command Dashboard',
    shortLabel: 'Command',
    path: '/',
    icon: LayoutDashboard,
    status: 'ACTIVE',
    description: 'Real-time fleet readiness, station staffing, and sync status.',
  },
  {
    id: 'admin',
    label: 'Admin & Fleet Setup',
    shortLabel: 'Admin',
    path: '/admin',
    icon: Settings,
    status: 'ACTIVE',
    description: 'Department config, stations, apparatus registry, personnel roster, and sync.',
  },
];

export const PLUGIN_MODULE_SLOTS: NavModuleItem[] = [
  {
    id: 'active-response',
    label: 'Active Response & Map',
    shortLabel: 'CAD Map',
    path: '/modules/active-response',
    icon: Siren,
    status: 'ACTIVE',
    description: 'Live CAD dispatch map with auto-matched preplan HUD, turn-by-turn navigation, NFPA 291 hydrants, and department FDC/POI layers.',
    plannedTables: ['activeDispatches', 'tacticalMarkers', 'preplans', 'hydrants'],
    standards: ['CAD Alerting', 'NFPA 291 / 1620 Map'],
  },
  {
    id: 'apparatus-checks',
    label: 'Apparatus Checks',
    shortLabel: 'Checks',
    path: '/modules/apparatus-checks',
    icon: ClipboardCheck,
    status: 'ACTIVE',
    description: 'Daily & weekly NFPA 1911 truck check sheets, compartment inventories, and SCBA readiness logs.',
    plannedTables: ['truckCheckTemplates', 'truckCheckSubmissions', 'compartmentItems'],
    standards: ['NFPA 1911', 'Offline Photo Capture'],
  },
  {
    id: 'maintenance',
    label: 'Maintenance',
    shortLabel: 'Maint',
    path: '/modules/maintenance',
    icon: Wrench,
    status: 'ACTIVE',
    description: 'Deficiency tickets, apparatus work orders, EVT shop tracking, and preventive service intervals.',
    plannedTables: ['workOrders', 'maintenanceLogs', 'serviceIntervals'],
    standards: ['NFPA 1911', 'Fleet PM Tracking'],
  },
  {
    id: 'scheduling',
    label: 'Part-Time Scheduling',
    shortLabel: 'Schedule',
    path: '/modules/scheduling',
    icon: CalendarClock,
    status: 'ACTIVE',
    description: 'Combination & part-time shift bidding, seniority-weighted assignments, and weekly hour-cap enforcement.',
    plannedTables: ['shiftTemplates', 'shiftAssignments', 'availabilityBids'],
    standards: ['FLSA 7(k) Caps', 'Qualification Rules'],
  },
  {
    id: 'neris-incidents',
    label: 'NERIS Incidents',
    shortLabel: 'NERIS',
    path: '/modules/neris-incidents',
    icon: Flame,
    status: 'ACTIVE',
    description: 'Non-PHI fire/rescue incident logging aligned with the DHS/USFA NERIS schema and CAD timestamp capture.',
    plannedTables: ['incidents', 'incidentUnits', 'incidentActions'],
    standards: ['USFA NERIS v1', 'Non-PHI Operational'],
  },
  {
    id: 'tactical-preplans',
    label: 'Tactical Preplans',
    shortLabel: 'Preplans',
    path: '/modules/tactical-preplans',
    icon: MapPinned,
    status: 'ACTIVE',
    description: 'Offline-cached target hazard pre-incident plans, FDC/hydrant locations, knox box notes, and roof construction.',
    plannedTables: ['preplans', 'hydrants', 'hazardMarkers'],
    standards: ['NFPA 1620', 'Offline Tile Cache'],
  },
  {
    id: 'training',
    label: 'Training & CE LMS',
    shortLabel: 'Training',
    path: '/modules/training',
    icon: GraduationCap,
    status: 'ACTIVE',
    description: 'Mini-LMS supporting PPTX/SCORM uploads, outside training certificates, overdue tracking, and required CE hours.',
    plannedTables: ['trainingCourses', 'trainingAssignments'],
    standards: ['TCFP / ISO CE', 'SCORM / PPTX'],
  },
  {
    id: 'shift-log',
    label: 'Shift Pass-On Log',
    shortLabel: 'Shift Log',
    path: '/modules/shift-log',
    icon: ClipboardEdit,
    status: 'ACTIVE',
    description: 'Daily station duties, apparatus cleaning checklists, pass-on notes, and auto-pulled shift call summaries.',
    plannedTables: ['shiftLogs'],
    standards: ['Station Turnover'],
  },
  {
    id: 'reports',
    label: 'Reports',
    shortLabel: 'Reports',
    path: '/modules/reports',
    icon: BarChart3,
    status: 'ACTIVE',
    description: 'City Council executive packets, multi-filter call analysis, NFPA 1710/1720 response KPIs, compliance audits, responder stipends, Excel (.xlsx), and printable PDFs.',
    plannedTables: ['incidents', 'equipmentAssets', 'hoseTestLogs', 'trainingAssignments', 'vehicleServiceLogs', 'workOrders'],
    standards: ['City Council PDF', 'Excel .xlsx'],
  },
];

export const ALL_NAV_ITEMS: NavModuleItem[] = [...CORE_NAV_ITEMS, ...PLUGIN_MODULE_SLOTS];
