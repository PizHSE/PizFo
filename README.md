# PizFö by PIZ HSE

> **Fire Department Operations & Readiness Suite • Local-First • Zero Vendor Lock-In**  
> Open-Source (MIT Licensed) Fire Suppression, Rescue, Apparatus & Station Operations PWA

**PizFö by PIZ HSE** is an open-source, **local-first Progressive Web App (PWA)** built with **React + TypeScript + Vite + Tailwind CSS + Dexie.js (IndexedDB)** and an optional **Supabase** cloud sync adapter. Designed for volunteer, combination, and career fire departments, PizFö operates 100% client-side in the browser (including on **GitHub Pages**) with zero server requirement and zero telemetry.

---

## Included Operational Modules

- **Command Readiness Dashboard (`/`)**: Summary KPIs (Front-Line Apparatus In Service, Active Station Staffing, Open Deficiencies/Work Orders, Sync & Storage Health), station-grouped Apparatus Readiness Grid with Officer/Admin quick status toggles, and live module counters.
- **Apparatus Checks (`/#/modules/apparatus-checks`)**: Interactive 6-zone SVG apparatus schematic, 1-tap *Pass All Items in Compartment*, customizable *Proper Staging Reference Photos* stored offline in IndexedDB, odometer/engine/pump meter updates, basic non-clinical BLS jump-bag & AED tamper-seal check, and auto-creation of Maintenance Work Orders.
- **Maintenance & Work Orders (`/#/modules/maintenance`)**: Fleet deficiency tickets, EVT shop tracking, Critical OOS escalation, and status transitions synced directly with Command Dashboard readiness badges.
- **Part-Time Scheduling & Shift Swaps (`/#/modules/scheduling`)**: Combination shift board, **Shift Swaps & Coverage** (Direct Swap & Open Giveaway with Qualification Gate, Part-Time Weekly Hour Cap Alert, and `OPEN_FOR_SWAP → ACCEPTED_BY_PEER → APPROVED_BY_OFFICER` workflow), **Exception-Based Attendance**, and Browser Push / Email Dispatch notifications.
- **NERIS Fire/Rescue Reporting & CAD Import (`/#/modules/neris-incidents`)**: Keyboard-first (`Tab`/`Enter`) non-PHI incident reporting, 5 **1-Tap Bread-and-Butter Presets**, searchable type-ahead NERIS code selector, Single-Entry Timestamp Propagation (benchmarked against NFPA 1710/1720), Admin Required Field Rules, one-click NERIS JSON export, and a **CAD / Dispatch Ingestion Parser** (Email text, Active911/IamResponding JSON, or CSV).
- **Tactical Preplans & NFPA 291 Hydrant Cache (`/#/modules/tactical-preplans`)**: Instant `<100ms` offline lookup of NFPA 1620 target hazard cards (roof/floor truss alerts, fire pump/riser rooms, FDC, Knox Box, utility shutoffs, Tier II hazmat notes), NFPA 291 color-coded hydrant directory (Blue/Green/Orange/Red by GPM), and **Download Station Area Offline Pack**.
- **Admin & Fleet Setup (`/#/admin`)**: Department & Stations config, Shift Swap & NERIS Required Field Rules, Apparatus Fleet Manager, Personnel Roster & Qualifications with drag-and-drop CSV Bulk Importer, Notification Outbox Log, Supabase Cloud Sync Wizard, and JSON Backup/Restore.

---

## 1. Pilot Mode (GitHub Pages — Zero Backend)

PizFö is configured with `HashRouter`, `base: './'` in `vite.config.ts`, and an included GitHub Actions workflow ([`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml)) so it deploys automatically to **GitHub Pages**.

```bash
npm install
npm run dev      # Local development (http://localhost:5173)
npm run build    # Produces ./dist ready for static hosting
```

1. Enable **Settings → Pages → Source: GitHub Actions** in this repository.
2. On first launch, PizFö auto-seeds **Pine Valley Fire District** (2 stations, 4 apparatus, 12 combination/part-time crew members, sample checks, work orders, shifts, swaps, NERIS incidents, preplans, and NFPA 291 hydrants).
3. Use the **Quick Crew PIN Switcher** in the Top Command Bar (demo PIN `1234` for Chief/Captain/Probationary or `2109` for Lieutenant) to test role-gated actions.
4. **Important:** Pilot Mode stores data locally inside your browser's IndexedDB. Always export a **JSON Backup** (`Admin → Cloud Sync & Data`) before clearing browser storage or switching devices.

---

## 2. Optional Multi-Station Cloud Sync (Supabase)

To synchronize multiple station tablets via PostgreSQL:

1. Create a free project at [Supabase](https://supabase.com).
2. Open the Supabase **SQL Editor** and run [`supabase/schema.sql`](./supabase/schema.sql).
3. Review and harden the Row-Level Security (RLS) policies in `supabase/schema.sql` before exposing to production networks.
4. Open **Admin & Fleet Setup → Cloud Sync & Data** in PizFö, enter your Supabase Project URL and Anon Key, and click **Test Connection & Sync Now**.

---

## 3. Regulatory, Operational, Liability & Data Governance Notice

> **IMPORTANT — READ BEFORE OPERATIONAL, COMPLIANCE, OR PRODUCTION USE**
>
> - **Open Source ("AS IS" — No Warranty or Liability):** PizFö by PIZ HSE is open-source software licensed under the **MIT License** ([`LICENSE`](./LICENSE)) and is provided **"AS IS"**, without warranty of any kind, express or implied, including but not limited to the warranties of merchantability, fitness for a particular purpose, and noninfringement. In no event shall the authors, contributors, or PIZ HSE be liable for any claim, damages, personal injury, property loss, regulatory citation, or other liability arising from the use of this software.
> - **Not a 911 / CAD / Life-Safety Dispatch System or Medical ePCR:** PizFö is an operational readiness and non-clinical administrative tool strictly scoped to fire suppression, rescue, apparatus/station readiness, and non-PHI incident reporting. It is **not** a primary 911 Computer-Aided Dispatch (CAD) system, emergency alerting system, life-safety command tool, DEA/controlled-substance log, or HIPAA-compliant ePCR/medical charting platform. **Do not enter Protected Health Information (PHI)**, patient names, dates of birth, or clinical narratives into PizFö.
> - **Not Legal, Regulatory, Medical, or Engineering Advice:** Nothing in this software—including apparatus inspection checklists, NFPA 1710/1720 response time benchmarks, NFPA 291 hydrant classifications, NFPA 1620 preplan cards, USFA NERIS templates, or FLSA part-time hour-cap alerts—constitutes legal, regulatory, labor, medical, or fire-protection engineering advice.
> - **Independent Validation Required:** Deploying departments and Authorities Having Jurisdiction (AHJs) **must independently review, verify, and validate** all checklists, preplan hazard data, hydrant flow ratings, scheduling/labor rules, and reporting templates against applicable federal, state, local, and NFPA standards (including NFPA 1911, 1710, 1720, 1620, 291, USFA NERIS, and FLSA) prior to operational or compliance use.
> - **Sole Responsibility for Data, Security & Retention:** PIZ HSE hosts no user databases, processes no department records, and collects zero telemetry. The deploying department bears sole responsibility for infrastructure security, access control (including **rotating all default station tablet PINs such as `1234`** and hardening Supabase Row-Level Security), protecting personnel records, maintaining verified offline/cloud data backups, and enforcing public-records / statutory data retention practices.
