import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { db } from './database';
import type {
  Apparatus,
  DepartmentSettings,
  Member,
  NerisIncident,
  ShiftAssignment,
  Station,
  SupabaseSyncConfig,
  SyncTableName,
  TacticalPreplan,
  TruckCheckSubmission,
  WorkOrder,
} from '../types/models';

const SYNC_CONFIG_STORAGE_KEY = 'pizfo_supabase_sync_config_v1';

const TABLE_MAP: Record<SyncTableName, string> = {
  departmentSettings: 'department_settings',
  stations: 'stations',
  apparatus: 'apparatus',
  members: 'members',
  truckCheckSubmissions: 'truck_check_submissions',
  workOrders: 'work_orders',
  shiftAssignments: 'shift_assignments',
  shiftSwaps: 'shift_swaps',
  attendanceExceptions: 'attendance_exceptions',
  compartmentConfigs: 'compartment_configs',
  incidents: 'incidents',
  preplans: 'preplans',
  hydrants: 'hydrants',
  tacticalMarkers: 'tactical_markers',
  activeDispatches: 'active_dispatches',
  equipmentAssets: 'equipment_assets',
  vehicleServiceLogs: 'vehicle_service_logs',
  trainingCourses: 'training_courses',
  trainingAssignments: 'training_assignments',
  shiftLogs: 'shift_logs',
  hoseTestLogs: 'hose_test_logs',
};

export function getSyncConfig(): SupabaseSyncConfig {
  try {
    const raw = localStorage.getItem(SYNC_CONFIG_STORAGE_KEY);
    if (!raw) {
      return { url: '', anonKey: '', enabled: false, lastSyncedAt: null };
    }
    const parsed = JSON.parse(raw) as Partial<SupabaseSyncConfig>;
    return {
      url: parsed.url ?? '',
      anonKey: parsed.anonKey ?? '',
      enabled: Boolean(parsed.enabled && parsed.url && parsed.anonKey),
      lastSyncedAt: parsed.lastSyncedAt ?? null,
    };
  } catch {
    return { url: '', anonKey: '', enabled: false, lastSyncedAt: null };
  }
}

export function saveSyncConfig(config: SupabaseSyncConfig): void {
  const normalized: SupabaseSyncConfig = {
    url: config.url.trim().replace(/\/+$/, ''),
    anonKey: config.anonKey.trim(),
    enabled: Boolean(config.enabled && config.url.trim() && config.anonKey.trim()),
    lastSyncedAt: config.lastSyncedAt,
  };
  localStorage.setItem(SYNC_CONFIG_STORAGE_KEY, JSON.stringify(normalized));
}

export function clearSyncConfig(): void {
  localStorage.removeItem(SYNC_CONFIG_STORAGE_KEY);
}

function createSupabaseAdapter(url: string, anonKey: string): SupabaseClient {
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

// ---------- Row Mappers (camelCase <-> snake_case) ----------

function toRemoteRow(tableName: SyncTableName, payload: Record<string, unknown>): Record<string, unknown> {
  switch (tableName) {
    case 'departmentSettings': {
      const d = payload as unknown as DepartmentSettings;
      return {
        id: d.id,
        department_name: d.departmentName,
        fdid: d.fdid,
        state: d.state,
        city: d.city,
        timezone: d.timezone,
        shift_pattern: d.shiftPattern,
        updated_at: d.updatedAt,
      };
    }
    case 'stations': {
      const s = payload as unknown as Station;
      return {
        id: s.id,
        station_number: s.stationNumber,
        name: s.name,
        address: s.address,
        min_staffing: s.minStaffing,
        active_staffing: s.activeStaffing,
        is_active: s.isActive,
        updated_at: s.updatedAt,
      };
    }
    case 'apparatus': {
      const a = payload as unknown as Apparatus;
      return {
        id: a.id,
        station_id: a.stationId,
        unit_designator: a.unitDesignator,
        radio_id: a.radioId,
        type: a.type,
        make_model: a.makeModel,
        year: a.year,
        status: a.status,
        status_note: a.statusNote,
        mileage: a.mileage,
        engine_hours: a.engineHours,
        pump_hours: a.pumpHours,
        open_deficiencies: a.openDeficiencies,
        is_front_line: a.isFrontLine,
        updated_at: a.updatedAt,
      };
    }
    case 'members': {
      const m = payload as unknown as Member;
      return {
        id: m.id,
        first_name: m.firstName,
        last_name: m.lastName,
        badge_number: m.badgeNumber,
        rank: m.rank,
        seniority_rank: m.seniorityRank,
        role: m.role,
        station_id: m.stationId || null,
        qualifications: m.qualifications,
        pin: m.pin,
        weekly_hour_cap: m.weeklyHourCap,
        scheduled_hours_this_week: m.scheduledHoursThisWeek,
        on_duty: m.onDuty,
        is_active: m.isActive,
        updated_at: m.updatedAt,
      };
    }
    case 'truckCheckSubmissions': {
      const c = payload as unknown as TruckCheckSubmission;
      return {
        id: c.id,
        apparatus_id: c.apparatusId,
        station_id: c.stationId,
        inspector_member_id: c.inspectorMemberId,
        inspector_name: c.inspectorName,
        check_type: c.checkType,
        submitted_at: c.submittedAt,
        mileage: c.mileage,
        engine_hours: c.engineHours,
        pump_hours: c.pumpHours,
        fuel_level_pct: c.fuelLevelPct,
        water_tank_pct: c.waterTankPct,
        items: c.items,
        deficiency_count: c.deficiencyCount,
        overall_status: c.overallStatus,
        updated_at: c.updatedAt,
      };
    }
    case 'workOrders': {
      const w = payload as unknown as WorkOrder;
      return {
        id: w.id,
        apparatus_id: w.apparatusId,
        station_id: w.stationId,
        title: w.title,
        description: w.description,
        category: w.category,
        priority: w.priority,
        status: w.status,
        reported_by: w.reportedBy,
        assigned_vendor: w.assignedVendor,
        source_check_id: w.sourceCheckId ?? null,
        created_at: w.createdAt,
        resolved_at: w.resolvedAt ?? null,
        updated_at: w.updatedAt,
      };
    }
    case 'shiftAssignments': {
      const s = payload as unknown as ShiftAssignment;
      return {
        id: s.id,
        station_id: s.stationId,
        date: s.date,
        shift_slot: s.shiftSlot,
        hours: s.hours,
        member_id: s.memberId ?? null,
        required_qualification: s.requiredQualification,
        status: s.status,
        notes: s.notes,
        updated_at: s.updatedAt,
      };
    }
    case 'incidents': {
      const i = payload as unknown as NerisIncident;
      return {
        id: i.id,
        incident_number: i.incidentNumber,
        station_id: i.stationId,
        neris_type_code: i.nerisTypeCode,
        location_address: i.locationAddress,
        district_zone: i.districtZone,
        alarm_at: i.alarmAt,
        enroute_at: i.enrouteAt,
        on_scene_at: i.onSceneAt,
        controlled_at: i.controlledAt,
        cleared_at: i.clearedAt,
        responding_unit_ids: i.respondingUnitIds,
        command_officer: i.commandOfficer,
        actions_taken: i.actionsTaken,
        narrative: i.narrative,
        status: i.status,
        updated_at: i.updatedAt,
      };
    }
    case 'preplans': {
      const p = payload as unknown as TacticalPreplan;
      return {
        id: p.id,
        station_id: p.stationId,
        occupancy_name: p.occupancyName,
        address: p.address,
        occupancy_type: p.occupancyType,
        construction_type: p.constructionType,
        roof_type: p.roofType,
        stories: p.stories,
        sprinklered: p.sprinklered,
        fdc_location: p.fdcLocation,
        knox_box_location: p.knoxBoxLocation,
        nearest_hydrant: p.nearestHydrant,
        hydrant_flow_gpm: p.hydrantFlowGpm,
        utility_shutoffs: p.utilityShutoffs,
        hazards: p.hazards,
        tactical_notes: p.tacticalNotes,
        last_reviewed_at: p.lastReviewedAt,
        updated_at: p.updatedAt,
      };
    }
    case 'shiftSwaps':
    case 'attendanceExceptions':
    case 'compartmentConfigs':
    case 'hydrants':
    case 'tacticalMarkers':
    case 'activeDispatches':
    case 'equipmentAssets':
    case 'vehicleServiceLogs':
    case 'trainingCourses':
    case 'trainingAssignments':
    case 'shiftLogs':
    case 'hoseTestLogs': {
      return {
        id: payload.id,
        payload,
        updated_at: payload.updatedAt ?? new Date().toISOString(),
      };
    }
  }
}

function fromRemoteDepartment(r: Record<string, unknown>): DepartmentSettings {
  return {
    id: String(r.id),
    departmentName: String(r.department_name ?? ''),
    fdid: String(r.fdid ?? ''),
    state: String(r.state ?? ''),
    city: String(r.city ?? ''),
    timezone: String(r.timezone ?? 'America/Chicago'),
    shiftPattern: String(r.shift_pattern ?? ''),
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

function fromRemoteStation(r: Record<string, unknown>): Station {
  return {
    id: String(r.id),
    stationNumber: String(r.station_number ?? ''),
    name: String(r.name ?? ''),
    address: String(r.address ?? ''),
    minStaffing: Number(r.min_staffing ?? 2),
    activeStaffing: Number(r.active_staffing ?? 0),
    isActive: Boolean(r.is_active ?? true),
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

function fromRemoteApparatus(r: Record<string, unknown>): Apparatus {
  return {
    id: String(r.id),
    stationId: String(r.station_id ?? ''),
    unitDesignator: String(r.unit_designator ?? ''),
    radioId: String(r.radio_id ?? ''),
    type: (r.type as Apparatus['type']) ?? 'ENGINE',
    makeModel: String(r.make_model ?? ''),
    year: Number(r.year ?? 2020),
    status: (r.status as Apparatus['status']) ?? 'IN_SERVICE',
    statusNote: String(r.status_note ?? ''),
    mileage: Number(r.mileage ?? 0),
    engineHours: Number(r.engine_hours ?? 0),
    pumpHours: Number(r.pump_hours ?? 0),
    openDeficiencies: Number(r.open_deficiencies ?? 0),
    isFrontLine: Boolean(r.is_front_line ?? true),
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

function fromRemoteMember(r: Record<string, unknown>): Member {
  return {
    id: String(r.id),
    firstName: String(r.first_name ?? ''),
    lastName: String(r.last_name ?? ''),
    badgeNumber: String(r.badge_number ?? ''),
    rank: String(r.rank ?? 'Firefighter'),
    seniorityRank: Number(r.seniority_rank ?? 100),
    role: (r.role as Member['role']) ?? 'FIREFIGHTER',
    stationId: String(r.station_id ?? ''),
    qualifications: Array.isArray(r.qualifications) ? (r.qualifications as Member['qualifications']) : [],
    pin: String(r.pin ?? '1234'),
    weeklyHourCap: Number(r.weekly_hour_cap ?? 36),
    scheduledHoursThisWeek: Number(r.scheduled_hours_this_week ?? 0),
    onDuty: Boolean(r.on_duty ?? false),
    isActive: Boolean(r.is_active ?? true),
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

function fromRemoteCheck(r: Record<string, unknown>): TruckCheckSubmission {
  return {
    id: String(r.id),
    apparatusId: String(r.apparatus_id ?? ''),
    stationId: String(r.station_id ?? ''),
    inspectorMemberId: String(r.inspector_member_id ?? ''),
    inspectorName: String(r.inspector_name ?? ''),
    checkType: (r.check_type as TruckCheckSubmission['checkType']) ?? 'DAILY',
    submittedAt: String(r.submitted_at ?? new Date().toISOString()),
    mileage: Number(r.mileage ?? 0),
    engineHours: Number(r.engine_hours ?? 0),
    pumpHours: Number(r.pump_hours ?? 0),
    fuelLevelPct: Number(r.fuel_level_pct ?? 100),
    waterTankPct: Number(r.water_tank_pct ?? 100),
    items: Array.isArray(r.items) ? (r.items as TruckCheckSubmission['items']) : [],
    deficiencyCount: Number(r.deficiency_count ?? 0),
    overallStatus: (r.overall_status as TruckCheckSubmission['overallStatus']) ?? 'PASSED',
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

function fromRemoteWorkOrder(r: Record<string, unknown>): WorkOrder {
  return {
    id: String(r.id),
    apparatusId: String(r.apparatus_id ?? ''),
    stationId: String(r.station_id ?? ''),
    title: String(r.title ?? ''),
    description: String(r.description ?? ''),
    category: (r.category as WorkOrder['category']) ?? 'PM_SERVICE',
    priority: (r.priority as WorkOrder['priority']) ?? 'ROUTINE',
    status: (r.status as WorkOrder['status']) ?? 'OPEN',
    reportedBy: String(r.reported_by ?? ''),
    assignedVendor: String(r.assigned_vendor ?? ''),
    sourceCheckId: r.source_check_id ? String(r.source_check_id) : undefined,
    createdAt: String(r.created_at ?? new Date().toISOString()),
    resolvedAt: r.resolved_at ? String(r.resolved_at) : undefined,
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

function fromRemoteShift(r: Record<string, unknown>): ShiftAssignment {
  return {
    id: String(r.id),
    stationId: String(r.station_id ?? ''),
    date: String(r.date ?? ''),
    shiftSlot: (r.shift_slot as ShiftAssignment['shiftSlot']) ?? 'DAY_0700_1900',
    hours: Number(r.hours ?? 12),
    memberId: r.member_id ? String(r.member_id) : null,
    requiredQualification: (r.required_qualification as ShiftAssignment['requiredQualification']) ?? 'FF_EMT',
    status: (r.status as ShiftAssignment['status']) ?? 'OPEN_BID',
    notes: String(r.notes ?? ''),
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

function fromRemoteIncident(r: Record<string, unknown>): NerisIncident {
  return {
    id: String(r.id),
    incidentNumber: String(r.incident_number ?? ''),
    stationId: String(r.station_id ?? ''),
    nerisTypeCode: (r.neris_type_code as NerisIncident['nerisTypeCode']) ?? 'SERVICE_ALARM',
    locationAddress: String(r.location_address ?? ''),
    districtZone: String(r.district_zone ?? ''),
    alarmAt: String(r.alarm_at ?? ''),
    enrouteAt: String(r.enroute_at ?? ''),
    onSceneAt: String(r.on_scene_at ?? ''),
    controlledAt: String(r.controlled_at ?? ''),
    clearedAt: String(r.cleared_at ?? ''),
    respondingUnitIds: Array.isArray(r.responding_unit_ids) ? (r.responding_unit_ids as string[]) : [],
    commandOfficer: String(r.command_officer ?? ''),
    actionsTaken: Array.isArray(r.actions_taken) ? (r.actions_taken as string[]) : [],
    narrative: String(r.narrative ?? ''),
    status: (r.status as NerisIncident['status']) ?? 'DRAFT',
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

function fromRemotePreplan(r: Record<string, unknown>): TacticalPreplan {
  return {
    id: String(r.id),
    stationId: String(r.station_id ?? ''),
    occupancyName: String(r.occupancy_name ?? ''),
    address: String(r.address ?? ''),
    occupancyType: (r.occupancy_type as TacticalPreplan['occupancyType']) ?? 'COMMERCIAL',
    constructionType: String(r.construction_type ?? ''),
    roofType: String(r.roof_type ?? ''),
    stories: Number(r.stories ?? 1),
    sprinklered: Boolean(r.sprinklered ?? false),
    fdcLocation: String(r.fdc_location ?? ''),
    knoxBoxLocation: String(r.knox_box_location ?? ''),
    nearestHydrant: String(r.nearest_hydrant ?? ''),
    hydrantFlowGpm: Number(r.hydrant_flow_gpm ?? 0),
    utilityShutoffs: String(r.utility_shutoffs ?? ''),
    hazards: Array.isArray(r.hazards) ? (r.hazards as string[]) : [],
    tacticalNotes: String(r.tactical_notes ?? ''),
    lastReviewedAt: String(r.last_reviewed_at ?? ''),
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

export interface SyncResult {
  ok: boolean;
  mode: 'LOCAL_ONLY' | 'SUPABASE';
  pushedCount: number;
  pulledCount: number;
  message: string;
  syncedAt?: string;
}

export async function testSupabaseConnection(
  url: string,
  anonKey: string
): Promise<{ ok: boolean; message: string }> {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const cleanKey = anonKey.trim();

  if (!cleanUrl || !cleanKey) {
    return { ok: false, message: 'Enter both a Supabase Project URL and Anon Key.' };
  }

  try {
    const client = createSupabaseAdapter(cleanUrl, cleanKey);
    const { error } = await client.from('department_settings').select('id').limit(1);
    if (error) {
      return {
        ok: false,
        message: `Supabase responded with an error: ${error.message}. Ensure supabase/schema.sql has been executed.`,
      };
    }
    return { ok: true, message: 'Connected to Supabase successfully. Schema tables verified.' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Network error connecting to Supabase.',
    };
  }
}

export async function syncNow(): Promise<SyncResult> {
  const config = getSyncConfig();

  if (!config.enabled || !config.url || !config.anonKey) {
    return {
      ok: true,
      mode: 'LOCAL_ONLY',
      pushedCount: 0,
      pulledCount: 0,
      message: 'Running in Local-Only Mode (IndexedDB). All changes are stored safely on this device.',
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      mode: 'SUPABASE',
      pushedCount: 0,
      pulledCount: 0,
      message: 'Device is offline. Pending mutations remain queued in syncOutbox.',
    };
  }

  const client = createSupabaseAdapter(config.url, config.anonKey);
  let pushedCount = 0;
  let pulledCount = 0;

  try {
    const outbox = await db.syncOutbox.orderBy('id').toArray();
    const orderWeight: Record<SyncTableName, number> = {
      departmentSettings: 1,
      stations: 2,
      apparatus: 3,
      members: 4,
      truckCheckSubmissions: 5,
      workOrders: 6,
      shiftAssignments: 7,
      shiftSwaps: 8,
      attendanceExceptions: 9,
      compartmentConfigs: 10,
      incidents: 11,
      preplans: 12,
      hydrants: 13,
      tacticalMarkers: 14,
      activeDispatches: 15,
      equipmentAssets: 16,
      vehicleServiceLogs: 17,
      trainingCourses: 18,
      trainingAssignments: 19,
      shiftLogs: 20,
      hoseTestLogs: 21,
    };
    outbox.sort((a, b) => orderWeight[a.tableName] - orderWeight[b.tableName]);

    for (const item of outbox) {
      const remoteTable = TABLE_MAP[item.tableName];
      if (item.operation === 'DELETE') {
        const { error } = await client.from(remoteTable).delete().eq('id', item.recordId);
        if (error) throw new Error(`Delete failed on ${remoteTable}: ${error.message}`);
      } else if (item.payload) {
        const remoteRow = toRemoteRow(item.tableName, item.payload);
        const { error } = await client.from(remoteTable).upsert(remoteRow, { onConflict: 'id' });
        if (error) throw new Error(`Upsert failed on ${remoteTable}: ${error.message}`);
      }

      if (item.id !== undefined) {
        await db.syncOutbox.delete(item.id);
      }
      pushedCount += 1;
    }

    const [deptRes, stnRes, appRes, memRes, chkRes, woRes, shfRes, incRes, preRes] =
      await Promise.all([
        client.from('department_settings').select('*'),
        client.from('stations').select('*'),
        client.from('apparatus').select('*'),
        client.from('members').select('*'),
        client.from('truck_check_submissions').select('*'),
        client.from('work_orders').select('*'),
        client.from('shift_assignments').select('*'),
        client.from('incidents').select('*'),
        client.from('preplans').select('*'),
      ]);

    const firstErr = [deptRes, stnRes, appRes, memRes, chkRes, woRes, shfRes, incRes, preRes].find(
      (r) => r.error
    )?.error;
    if (firstErr) throw new Error(firstErr.message);

    await db.transaction(
      'rw',
      [
        db.departmentSettings,
        db.stations,
        db.apparatus,
        db.members,
        db.truckCheckSubmissions,
        db.workOrders,
        db.shiftAssignments,
        db.incidents,
        db.preplans,
      ],
      async () => {
        for (const row of deptRes.data ?? []) {
          const remote = fromRemoteDepartment(row as Record<string, unknown>);
          const local = await db.departmentSettings.get(remote.id);
          if (!local || remote.updatedAt > local.updatedAt) {
            await db.departmentSettings.put(remote);
            pulledCount += 1;
          }
        }
        for (const row of stnRes.data ?? []) {
          const remote = fromRemoteStation(row as Record<string, unknown>);
          const local = await db.stations.get(remote.id);
          if (!local || remote.updatedAt > local.updatedAt) {
            await db.stations.put(remote);
            pulledCount += 1;
          }
        }
        for (const row of appRes.data ?? []) {
          const remote = fromRemoteApparatus(row as Record<string, unknown>);
          const local = await db.apparatus.get(remote.id);
          if (!local || remote.updatedAt > local.updatedAt) {
            await db.apparatus.put(remote);
            pulledCount += 1;
          }
        }
        for (const row of memRes.data ?? []) {
          const remote = fromRemoteMember(row as Record<string, unknown>);
          const local = await db.members.get(remote.id);
          if (!local || remote.updatedAt > local.updatedAt) {
            await db.members.put(remote);
            pulledCount += 1;
          }
        }
        for (const row of chkRes.data ?? []) {
          const remote = fromRemoteCheck(row as Record<string, unknown>);
          const local = await db.truckCheckSubmissions.get(remote.id);
          if (!local || remote.updatedAt > local.updatedAt) {
            await db.truckCheckSubmissions.put(remote);
            pulledCount += 1;
          }
        }
        for (const row of woRes.data ?? []) {
          const remote = fromRemoteWorkOrder(row as Record<string, unknown>);
          const local = await db.workOrders.get(remote.id);
          if (!local || remote.updatedAt > local.updatedAt) {
            await db.workOrders.put(remote);
            pulledCount += 1;
          }
        }
        for (const row of shfRes.data ?? []) {
          const remote = fromRemoteShift(row as Record<string, unknown>);
          const local = await db.shiftAssignments.get(remote.id);
          if (!local || remote.updatedAt > local.updatedAt) {
            await db.shiftAssignments.put(remote);
            pulledCount += 1;
          }
        }
        for (const row of incRes.data ?? []) {
          const remote = fromRemoteIncident(row as Record<string, unknown>);
          const local = await db.incidents.get(remote.id);
          if (!local || remote.updatedAt > local.updatedAt) {
            await db.incidents.put(remote);
            pulledCount += 1;
          }
        }
        for (const row of preRes.data ?? []) {
          const remote = fromRemotePreplan(row as Record<string, unknown>);
          const local = await db.preplans.get(remote.id);
          if (!local || remote.updatedAt > local.updatedAt) {
            await db.preplans.put(remote);
            pulledCount += 1;
          }
        }
      }
    );

    const syncedAt = new Date().toISOString();
    saveSyncConfig({ ...config, lastSyncedAt: syncedAt });

    return {
      ok: true,
      mode: 'SUPABASE',
      pushedCount,
      pulledCount,
      syncedAt,
      message: `Synced with Supabase (${pushedCount} pushed, ${pulledCount} updated).`,
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'SUPABASE',
      pushedCount,
      pulledCount,
      message: err instanceof Error ? err.message : 'Sync failed.',
    };
  }
}

export async function clearOutbox(): Promise<void> {
  await db.syncOutbox.clear();
}
