# PizFö — Fire Department Operations & Readiness Suite (PIZHSE)

**PizFö** is an open-source, MIT-licensed, **local-first Progressive Web App (PWA)** built for volunteer, combination, and career fire departments. It runs 100% client-side in the browser (including on **GitHub Pages**) using **Dexie.js (IndexedDB)**, with an optional **Supabase** cloud sync adapter.

## Complete Operational Suite

- **Command Readiness Dashboard (`/`)**: Live KPI summary cards (Front-Line Apparatus In Service, Active Station Staffing, Open Deficiencies/Work Orders, Sync/Storage Health), station-grouped Apparatus Readiness Grid with Officer/Admin quick status toggles, and live module activity strip.
- **Apparatus Checks (`/#/modules/apparatus-checks`)**: Daily, Weekly, and Post-Incident NFPA 1911 inspections with odometer/engine/pump meter updates, fuel & water tank levels, and automatic Maintenance Work Order creation for deficient items.
- **Maintenance & Work Orders (`/#/modules/maintenance`)**: Fleet deficiency tickets, EVT vendor tracking, Critical OOS status escalation, and workflow transitions synced directly with apparatus readiness counters.
- **Part-Time Scheduling (`/#/modules/scheduling`)**: Combination/part-time shift board, open shift bidding with qualification validation, seniority-ordered officer assignment, and weekly FLSA/part-time hour-cap progress tracking.
- **NERIS Incidents (`/#/modules/neris-incidents`)**: Non-PHI operational incident logging aligned with USFA NERIS codes, responding apparatus chips, CAD timestamp capture with auto turnout/response time calculation, and one-click NERIS JSON export.
- **Tactical Preplans (`/#/modules/tactical-preplans`)**: Offline-cached NFPA 1620 target hazard cards with construction/roof collapse warnings, FDC/Knox Box/hydrant flow GPM, utility shutoffs, and instant field search.
- **Admin & Fleet Setup (`/#/admin`)**: Department & Stations registry, Apparatus Fleet Manager, Personnel Roster & Qualifications with drag-and-drop CSV Bulk Importer, Supabase Cloud Sync Wizard, JSON Backup/Restore, and Demo Data Reset.

## Local Development & GitHub Pages Deployment

```bash
npm install
npm run dev
npm run build
```

Includes `.github/workflows/deploy-pages.yml` configured with `HashRouter` and relative asset paths (`base: './'`) for zero-config GitHub Pages hosting.

## License & Operational Notice

MIT License — PIZHSE. **Operational data only (Non-PHI / Non-HIPAA ePCR).** Do not store Protected Health Information (PHI) in PizFö.
