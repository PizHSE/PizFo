-- ============================================================================
-- PizFö (PIZHSE) — Optional Supabase / PostgreSQL Full Suite Sync Schema
-- License: MIT
-- Operational Data Only (Non-PHI / Non-HIPAA ePCR)
-- ============================================================================

create table if not exists public.department_settings (
  id text primary key,
  department_name text not null,
  fdid text not null default '',
  state text not null default '',
  city text not null default '',
  timezone text not null default 'America/Chicago',
  shift_pattern text not null default 'Part-Time / Combination',
  updated_at timestamptz not null default now()
);

create table if not exists public.stations (
  id text primary key,
  station_number text not null,
  name text not null,
  address text not null default '',
  min_staffing integer not null default 2,
  active_staffing integer not null default 0,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.apparatus (
  id text primary key,
  station_id text not null references public.stations(id) on delete cascade,
  unit_designator text not null,
  radio_id text not null default '',
  type text not null,
  make_model text not null default '',
  year integer not null default 2020,
  status text not null default 'IN_SERVICE' check (status in ('IN_SERVICE', 'LIMITED_SERVICE', 'OUT_OF_SERVICE')),
  status_note text not null default '',
  mileage integer not null default 0,
  engine_hours numeric(10, 1) not null default 0,
  pump_hours numeric(10, 1) not null default 0,
  open_deficiencies integer not null default 0,
  is_front_line boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.members (
  id text primary key,
  first_name text not null,
  last_name text not null,
  badge_number text not null,
  rank text not null default 'Firefighter',
  seniority_rank integer not null default 100,
  role text not null default 'FIREFIGHTER' check (role in ('ADMIN', 'OFFICER', 'FIREFIGHTER')),
  station_id text references public.stations(id) on delete set null,
  qualifications jsonb not null default '[]'::jsonb,
  pin text not null default '1234',
  weekly_hour_cap integer not null default 36,
  scheduled_hours_this_week integer not null default 0,
  on_duty boolean not null default false,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.truck_check_submissions (
  id text primary key,
  apparatus_id text not null references public.apparatus(id) on delete cascade,
  station_id text not null references public.stations(id) on delete cascade,
  inspector_member_id text not null default '',
  inspector_name text not null default '',
  check_type text not null default 'DAILY',
  submitted_at timestamptz not null default now(),
  mileage integer not null default 0,
  engine_hours numeric(10, 1) not null default 0,
  pump_hours numeric(10, 1) not null default 0,
  fuel_level_pct integer not null default 100,
  water_tank_pct integer not null default 100,
  items jsonb not null default '[]'::jsonb,
  deficiency_count integer not null default 0,
  overall_status text not null default 'PASSED',
  updated_at timestamptz not null default now()
);

create table if not exists public.work_orders (
  id text primary key,
  apparatus_id text not null references public.apparatus(id) on delete cascade,
  station_id text not null references public.stations(id) on delete cascade,
  title text not null,
  description text not null default '',
  category text not null default 'PM_SERVICE',
  priority text not null default 'ROUTINE',
  status text not null default 'OPEN',
  reported_by text not null default '',
  assigned_vendor text not null default '',
  source_check_id text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.shift_assignments (
  id text primary key,
  station_id text not null references public.stations(id) on delete cascade,
  date text not null,
  shift_slot text not null,
  hours integer not null default 12,
  member_id text references public.members(id) on delete set null,
  required_qualification text not null default 'FF_EMT',
  status text not null default 'OPEN_BID',
  notes text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.incidents (
  id text primary key,
  incident_number text not null,
  station_id text not null references public.stations(id) on delete cascade,
  neris_type_code text not null,
  location_address text not null default '',
  district_zone text not null default '',
  alarm_at text not null default '',
  enroute_at text not null default '',
  on_scene_at text not null default '',
  controlled_at text not null default '',
  cleared_at text not null default '',
  responding_unit_ids jsonb not null default '[]'::jsonb,
  command_officer text not null default '',
  actions_taken jsonb not null default '[]'::jsonb,
  narrative text not null default '',
  status text not null default 'DRAFT',
  updated_at timestamptz not null default now()
);

create table if not exists public.preplans (
  id text primary key,
  station_id text not null references public.stations(id) on delete cascade,
  occupancy_name text not null,
  address text not null default '',
  occupancy_type text not null default 'COMMERCIAL',
  construction_type text not null default '',
  roof_type text not null default '',
  stories integer not null default 1,
  sprinklered boolean not null default false,
  fdc_location text not null default '',
  knox_box_location text not null default '',
  nearest_hydrant text not null default '',
  hydrant_flow_gpm integer not null default 0,
  utility_shutoffs text not null default '',
  hazards jsonb not null default '[]'::jsonb,
  tactical_notes text not null default '',
  last_reviewed_at text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.shift_swaps (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.attendance_exceptions (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.compartment_configs (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.hydrants (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.tactical_markers (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.active_dispatches (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.equipment_assets (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.vehicle_service_logs (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.training_courses (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.training_assignments (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.shift_logs (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.hose_test_logs (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_apparatus_station_id on public.apparatus(station_id);
create index if not exists idx_members_station_id on public.members(station_id);
create index if not exists idx_checks_apparatus_id on public.truck_check_submissions(apparatus_id);
create index if not exists idx_work_orders_apparatus_id on public.work_orders(apparatus_id);
create index if not exists idx_shifts_date on public.shift_assignments(date);
create index if not exists idx_incidents_station_id on public.incidents(station_id);
create index if not exists idx_preplans_station_id on public.preplans(station_id);

-- Row Level Security (RLS)
alter table public.department_settings enable row level security;
alter table public.stations enable row level security;
alter table public.apparatus enable row level security;
alter table public.members enable row level security;
alter table public.truck_check_submissions enable row level security;
alter table public.work_orders enable row level security;
alter table public.shift_assignments enable row level security;
alter table public.incidents enable row level security;
alter table public.preplans enable row level security;

-- Quick-start policies for self-hosted department anon-key sync.
-- Harden with Supabase Auth JWT claims before exposing publicly.
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'department_settings',
    'stations',
    'apparatus',
    'members',
    'truck_check_submissions',
    'work_orders',
    'shift_assignments',
    'incidents',
    'preplans'
  ] loop
    execute format('drop policy if exists "pizfo_anon_all_%s" on public.%I', tbl, tbl);
    execute format('create policy "pizfo_anon_all_%s" on public.%I for all using (true) with check (true)', tbl, tbl);
  end loop;
end $$;
