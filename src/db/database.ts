import Dexie, { type EntityTable } from 'dexie';
import type {
  ActiveDispatch,
  Apparatus,
  AttendanceException,
  CompartmentConfig,
  DepartmentSettings,
  EquipmentAsset,
  HoseTestRecord,
  Hydrant,
  Member,
  NerisIncident,
  NotificationLog,
  ShiftAssignment,
  ShiftLogEntry,
  ShiftSwap,
  Station,
  SyncOperation,
  SyncOutboxItem,
  SyncTableName,
  TacticalMarker,
  TacticalPreplan,
  TrainingAssignment,
  TrainingCourse,
  TruckCheckSubmission,
  VehicleServiceLog,
  WorkOrder,
} from '../types/models';

export class PizfoDatabase extends Dexie {
  departmentSettings!: EntityTable<DepartmentSettings, 'id'>;
  stations!: EntityTable<Station, 'id'>;
  apparatus!: EntityTable<Apparatus, 'id'>;
  members!: EntityTable<Member, 'id'>;
  syncOutbox!: EntityTable<SyncOutboxItem, 'id'>;
  truckCheckSubmissions!: EntityTable<TruckCheckSubmission, 'id'>;
  workOrders!: EntityTable<WorkOrder, 'id'>;
  shiftAssignments!: EntityTable<ShiftAssignment, 'id'>;
  shiftSwaps!: EntityTable<ShiftSwap, 'id'>;
  attendanceExceptions!: EntityTable<AttendanceException, 'id'>;
  notificationLogs!: EntityTable<NotificationLog, 'id'>;
  compartmentConfigs!: EntityTable<CompartmentConfig, 'id'>;
  incidents!: EntityTable<NerisIncident, 'id'>;
  preplans!: EntityTable<TacticalPreplan, 'id'>;
  hydrants!: EntityTable<Hydrant, 'id'>;
  tacticalMarkers!: EntityTable<TacticalMarker, 'id'>;
  activeDispatches!: EntityTable<ActiveDispatch, 'id'>;
  equipmentAssets!: EntityTable<EquipmentAsset, 'id'>;
  vehicleServiceLogs!: EntityTable<VehicleServiceLog, 'id'>;
  trainingCourses!: EntityTable<TrainingCourse, 'id'>;
  trainingAssignments!: EntityTable<TrainingAssignment, 'id'>;
  shiftLogs!: EntityTable<ShiftLogEntry, 'id'>;
  hoseTestLogs!: EntityTable<HoseTestRecord, 'id'>;

  constructor() {
    super('pizfo_db_v1');

    this.version(1).stores({
      departmentSettings: 'id, updatedAt',
      stations: 'id, stationNumber, isActive, updatedAt',
      apparatus: 'id, stationId, unitDesignator, status, isFrontLine, updatedAt',
      members: 'id, badgeNumber, stationId, role, seniorityRank, pin, onDuty, isActive, updatedAt',
      syncOutbox: '++id, tableName, recordId, createdAt',
    });

    this.version(2).stores({
      departmentSettings: 'id, updatedAt',
      stations: 'id, stationNumber, isActive, updatedAt',
      apparatus: 'id, stationId, unitDesignator, status, isFrontLine, updatedAt',
      members: 'id, badgeNumber, stationId, role, seniorityRank, pin, onDuty, isActive, updatedAt',
      syncOutbox: '++id, tableName, recordId, createdAt',
      truckCheckSubmissions: 'id, apparatusId, stationId, submittedAt, checkType, updatedAt',
      workOrders: 'id, apparatusId, stationId, status, priority, createdAt, updatedAt',
      shiftAssignments: 'id, stationId, date, memberId, status, updatedAt',
      incidents: 'id, incidentNumber, stationId, nerisTypeCode, status, alarmAt, updatedAt',
      preplans: 'id, stationId, occupancyName, occupancyType, updatedAt',
    });

    this.version(3).stores({
      departmentSettings: 'id, updatedAt',
      stations: 'id, stationNumber, isActive, updatedAt',
      apparatus: 'id, stationId, unitDesignator, status, isFrontLine, updatedAt',
      members: 'id, badgeNumber, stationId, role, seniorityRank, pin, onDuty, isActive, updatedAt',
      syncOutbox: '++id, tableName, recordId, createdAt',
      truckCheckSubmissions: 'id, apparatusId, stationId, submittedAt, checkType, updatedAt',
      workOrders: 'id, apparatusId, stationId, status, priority, createdAt, updatedAt',
      shiftAssignments: 'id, stationId, date, memberId, status, updatedAt',
      shiftSwaps: 'id, shiftAssignmentId, stationId, date, status, proposingMemberId, createdAt, updatedAt',
      attendanceExceptions: 'id, shiftAssignmentId, memberId, stationId, date, exceptionType, createdAt, updatedAt',
      notificationLogs: 'id, eventType, createdAt',
      compartmentConfigs: 'id, apparatusId, zone, updatedAt',
      incidents: 'id, incidentNumber, stationId, nerisTypeCode, status, alarmAt, updatedAt',
      preplans: 'id, stationId, occupancyName, occupancyType, updatedAt',
      hydrants: 'id, stationId, hydrantNumber, nfpa291Color, status, updatedAt',
    });

    this.version(4).stores({
      departmentSettings: 'id, updatedAt',
      stations: 'id, stationNumber, isActive, updatedAt',
      apparatus: 'id, stationId, unitDesignator, status, isFrontLine, updatedAt',
      members: 'id, badgeNumber, stationId, role, seniorityRank, pin, onDuty, isActive, updatedAt',
      syncOutbox: '++id, tableName, recordId, createdAt',
      truckCheckSubmissions: 'id, apparatusId, stationId, submittedAt, checkType, updatedAt',
      workOrders: 'id, apparatusId, stationId, status, priority, createdAt, updatedAt',
      shiftAssignments: 'id, stationId, date, memberId, status, updatedAt',
      shiftSwaps: 'id, shiftAssignmentId, stationId, date, status, proposingMemberId, createdAt, updatedAt',
      attendanceExceptions: 'id, shiftAssignmentId, memberId, stationId, date, exceptionType, createdAt, updatedAt',
      notificationLogs: 'id, eventType, createdAt',
      compartmentConfigs: 'id, apparatusId, zone, updatedAt',
      incidents: 'id, incidentNumber, stationId, nerisTypeCode, status, alarmAt, updatedAt',
      preplans: 'id, stationId, occupancyName, occupancyType, updatedAt',
      hydrants: 'id, stationId, hydrantNumber, nfpa291Color, status, updatedAt',
    });

    this.version(5).stores({
      departmentSettings: 'id, updatedAt',
      stations: 'id, stationNumber, isActive, updatedAt',
      apparatus: 'id, stationId, unitDesignator, status, isFrontLine, updatedAt',
      members: 'id, badgeNumber, stationId, role, seniorityRank, pin, onDuty, isActive, updatedAt',
      syncOutbox: '++id, tableName, recordId, createdAt',
      truckCheckSubmissions: 'id, apparatusId, stationId, submittedAt, checkType, updatedAt',
      workOrders: 'id, apparatusId, stationId, status, priority, createdAt, updatedAt',
      shiftAssignments: 'id, stationId, date, memberId, status, updatedAt',
      shiftSwaps: 'id, shiftAssignmentId, stationId, date, status, proposingMemberId, createdAt, updatedAt',
      attendanceExceptions: 'id, shiftAssignmentId, memberId, stationId, date, exceptionType, createdAt, updatedAt',
      notificationLogs: 'id, eventType, createdAt',
      compartmentConfigs: 'id, apparatusId, zone, updatedAt',
      incidents: 'id, incidentNumber, stationId, nerisTypeCode, status, alarmAt, updatedAt',
      preplans: 'id, stationId, occupancyName, occupancyType, updatedAt',
      hydrants: 'id, stationId, hydrantNumber, nfpa291Color, status, updatedAt',
      tacticalMarkers: 'id, stationId, markerType, updatedAt',
      activeDispatches: 'id, incidentNumber, stationId, status, createdAt, updatedAt',
    });

    this.version(6).stores({
      departmentSettings: 'id, updatedAt',
      stations: 'id, stationNumber, isActive, updatedAt',
      apparatus: 'id, stationId, unitDesignator, status, isFrontLine, updatedAt',
      members: 'id, badgeNumber, stationId, role, seniorityRank, pin, onDuty, isActive, updatedAt',
      syncOutbox: '++id, tableName, recordId, createdAt',
      truckCheckSubmissions: 'id, apparatusId, stationId, submittedAt, checkType, updatedAt',
      workOrders: 'id, apparatusId, stationId, status, priority, createdAt, updatedAt',
      shiftAssignments: 'id, stationId, date, memberId, status, updatedAt',
      shiftSwaps: 'id, shiftAssignmentId, stationId, date, status, proposingMemberId, createdAt, updatedAt',
      attendanceExceptions: 'id, shiftAssignmentId, memberId, stationId, date, exceptionType, createdAt, updatedAt',
      notificationLogs: 'id, eventType, createdAt',
      compartmentConfigs: 'id, apparatusId, zone, updatedAt',
      incidents: 'id, incidentNumber, stationId, nerisTypeCode, status, alarmAt, updatedAt',
      preplans: 'id, stationId, occupancyName, occupancyType, updatedAt',
      hydrants: 'id, stationId, hydrantNumber, nfpa291Color, status, updatedAt',
      tacticalMarkers: 'id, stationId, markerType, updatedAt',
      activeDispatches: 'id, incidentNumber, stationId, status, createdAt, updatedAt',
      equipmentAssets: 'id, stationId, category, nextTestDueDate, endOfLifeDate, complianceOfficerId, updatedAt',
      vehicleServiceLogs: 'id, apparatusId, stationId, serviceType, serviceDate, updatedAt',
    });

    this.version(7).stores({
      departmentSettings: 'id, updatedAt',
      stations: 'id, stationNumber, isActive, updatedAt',
      apparatus: 'id, stationId, unitDesignator, status, isFrontLine, updatedAt',
      members: 'id, badgeNumber, stationId, role, seniorityRank, pin, onDuty, isActive, updatedAt',
      syncOutbox: '++id, tableName, recordId, createdAt',
      truckCheckSubmissions: 'id, apparatusId, stationId, submittedAt, checkType, updatedAt',
      workOrders: 'id, apparatusId, stationId, status, priority, createdAt, updatedAt',
      shiftAssignments: 'id, stationId, date, memberId, status, updatedAt',
      shiftSwaps: 'id, shiftAssignmentId, stationId, date, status, proposingMemberId, createdAt, updatedAt',
      attendanceExceptions: 'id, shiftAssignmentId, memberId, stationId, date, exceptionType, createdAt, updatedAt',
      notificationLogs: 'id, eventType, createdAt',
      compartmentConfigs: 'id, apparatusId, zone, updatedAt',
      incidents: 'id, incidentNumber, stationId, nerisTypeCode, status, alarmAt, updatedAt',
      preplans: 'id, stationId, occupancyName, occupancyType, updatedAt',
      hydrants: 'id, stationId, hydrantNumber, nfpa291Color, status, updatedAt',
      tacticalMarkers: 'id, stationId, markerType, updatedAt',
      activeDispatches: 'id, incidentNumber, stationId, status, createdAt, updatedAt',
      equipmentAssets: 'id, stationId, category, nextTestDueDate, endOfLifeDate, complianceOfficerId, updatedAt',
      vehicleServiceLogs: 'id, apparatusId, stationId, serviceType, serviceDate, updatedAt',
      trainingCourses: 'id, category, format, updatedAt',
      trainingAssignments: 'id, courseId, memberId, stationId, dueDate, status, updatedAt',
      shiftLogs: 'id, stationId, date, createdAt, updatedAt',
      hoseTestLogs: 'id, stationId, apparatusId, hoseId, testDate, result, updatedAt',
    });
  }
}

export const db = new PizfoDatabase();

export function generateId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${random}`;
}

async function enqueueOutbox(
  tableName: SyncTableName,
  recordId: string,
  operation: SyncOperation,
  payload: Record<string, unknown> | null
): Promise<void> {
  const existing = await db.syncOutbox
    .where('tableName')
    .equals(tableName)
    .and((item) => item.recordId === recordId)
    .toArray();

  if (existing.length > 0) {
    const ids = existing.map((e) => e.id).filter((id): id is number => id !== undefined);
    if (ids.length > 0) {
      await db.syncOutbox.bulkDelete(ids);
    }
  }

  await db.syncOutbox.add({
    tableName,
    recordId,
    operation,
    payload,
    createdAt: new Date().toISOString(),
    retryCount: 0,
  });
}

// ---------- Core Entities ----------

export async function saveDepartmentSettings(settings: DepartmentSettings): Promise<void> {
  const record: DepartmentSettings = { ...settings, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.departmentSettings, db.syncOutbox, async () => {
    await db.departmentSettings.put(record);
    await enqueueOutbox('departmentSettings', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
  });
}

export async function saveStation(station: Station): Promise<void> {
  const record: Station = { ...station, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.stations, db.syncOutbox, async () => {
    await db.stations.put(record);
    await enqueueOutbox('stations', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
  });
}

export async function deleteStation(stationId: string): Promise<void> {
  await db.transaction('rw', db.stations, db.syncOutbox, async () => {
    await db.stations.delete(stationId);
    await enqueueOutbox('stations', stationId, 'DELETE', null);
  });
}

export async function saveApparatus(rig: Apparatus): Promise<void> {
  const record: Apparatus = { ...rig, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.apparatus, db.syncOutbox, async () => {
    await db.apparatus.put(record);
    await enqueueOutbox('apparatus', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
  });
}

export async function deleteApparatus(apparatusId: string): Promise<void> {
  await db.transaction('rw', db.apparatus, db.syncOutbox, async () => {
    await db.apparatus.delete(apparatusId);
    await enqueueOutbox('apparatus', apparatusId, 'DELETE', null);
  });
}

export async function saveMember(member: Member): Promise<void> {
  const record: Member = { ...member, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.members, db.syncOutbox, async () => {
    await db.members.put(record);
    await enqueueOutbox('members', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
  });
}

export async function bulkImportMembers(members: Member[]): Promise<void> {
  const now = new Date().toISOString();
  const stamped = members.map((m) => ({ ...m, updatedAt: now }));
  await db.transaction('rw', db.members, db.syncOutbox, async () => {
    await db.members.bulkPut(stamped);
    for (const member of stamped) {
      await enqueueOutbox('members', member.id, 'UPSERT', member as unknown as Record<string, unknown>);
    }
  });
}

export async function deleteMember(memberId: string): Promise<void> {
  await db.transaction('rw', db.members, db.syncOutbox, async () => {
    await db.members.delete(memberId);
    await enqueueOutbox('members', memberId, 'DELETE', null);
  });
}

// ---------- Module 1 & 2: Apparatus Checks, Compartment Staging & Work Orders ----------

export async function saveCompartmentConfig(config: CompartmentConfig): Promise<void> {
  const record: CompartmentConfig = { ...config, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.compartmentConfigs, db.syncOutbox, async () => {
    await db.compartmentConfigs.put(record);
    await enqueueOutbox('compartmentConfigs', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
  });
}

async function recomputeApparatusDeficiencyCount(apparatusId: string): Promise<void> {
  const openCount = await db.workOrders
    .where('apparatusId')
    .equals(apparatusId)
    .and((wo) => wo.status !== 'RESOLVED')
    .count();
  const rig = await db.apparatus.get(apparatusId);
  if (rig && rig.openDeficiencies !== openCount) {
    const updated: Apparatus = { ...rig, openDeficiencies: openCount, updatedAt: new Date().toISOString() };
    await db.apparatus.put(updated);
    await enqueueOutbox('apparatus', updated.id, 'UPSERT', updated as unknown as Record<string, unknown>);
  }
}

export async function submitTruckCheck(
  submission: TruckCheckSubmission,
  autoCreateWorkOrders: boolean
): Promise<{ createdWorkOrders: number }> {
  const now = new Date().toISOString();
  const record: TruckCheckSubmission = { ...submission, updatedAt: now };
  let createdWorkOrders = 0;

  await db.transaction(
    'rw',
    [db.truckCheckSubmissions, db.workOrders, db.apparatus, db.syncOutbox],
    async () => {
      await db.truckCheckSubmissions.put(record);
      await enqueueOutbox(
        'truckCheckSubmissions',
        record.id,
        'UPSERT',
        record as unknown as Record<string, unknown>
      );

      const rig = await db.apparatus.get(record.apparatusId);
      if (rig) {
        const updatedRig: Apparatus = {
          ...rig,
          mileage: Math.max(rig.mileage, record.mileage),
          engineHours: Math.max(rig.engineHours, record.engineHours),
          pumpHours: Math.max(rig.pumpHours, record.pumpHours),
          updatedAt: now,
        };
        await db.apparatus.put(updatedRig);
        await enqueueOutbox(
          'apparatus',
          updatedRig.id,
          'UPSERT',
          updatedRig as unknown as Record<string, unknown>
        );
      }

      if (autoCreateWorkOrders) {
        const deficientItems = record.items.filter((it) => it.status === 'DEFICIENT');
        for (const item of deficientItems) {
          const wo: WorkOrder = {
            id: generateId('wo'),
            apparatusId: record.apparatusId,
            stationId: record.stationId,
            title: `${item.label} — Inspection Deficiency`,
            description:
              item.note.trim() ||
              `Logged during ${record.checkType.toLowerCase()} apparatus check by ${record.inspectorName}.`,
            category:
              item.category === 'PUMP_AERIAL'
                ? 'PUMP_AERIAL'
                : item.category === 'LIGHTS_COMMS'
                ? 'ELECTRICAL_LIGHTS'
                : item.category === 'SCBA_PPE' || item.category === 'BLS_SEAL'
                ? 'SCBA_EQUIPMENT'
                : item.category === 'COMPARTMENTS'
                ? 'BODY_COMPARTMENT'
                : 'ENGINE_DRIVETRAIN',
            priority: 'HIGH',
            status: 'OPEN',
            reportedBy: record.inspectorName,
            assignedVendor: 'Station Fleet Shop',
            sourceCheckId: record.id,
            createdAt: now,
            updatedAt: now,
          };
          await db.workOrders.put(wo);
          await enqueueOutbox('workOrders', wo.id, 'UPSERT', wo as unknown as Record<string, unknown>);
          createdWorkOrders += 1;
        }
      }

      await recomputeApparatusDeficiencyCount(record.apparatusId);
    }
  );

  return { createdWorkOrders };
}

export async function saveWorkOrder(wo: WorkOrder): Promise<void> {
  const now = new Date().toISOString();
  const record: WorkOrder = {
    ...wo,
    resolvedAt: wo.status === 'RESOLVED' ? wo.resolvedAt ?? now : undefined,
    updatedAt: now,
  };
  await db.transaction('rw', [db.workOrders, db.apparatus, db.syncOutbox], async () => {
    await db.workOrders.put(record);
    await enqueueOutbox('workOrders', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
    await recomputeApparatusDeficiencyCount(record.apparatusId);
  });
}

export async function deleteWorkOrder(workOrderId: string, apparatusId: string): Promise<void> {
  await db.transaction('rw', [db.workOrders, db.apparatus, db.syncOutbox], async () => {
    await db.workOrders.delete(workOrderId);
    await enqueueOutbox('workOrders', workOrderId, 'DELETE', null);
    await recomputeApparatusDeficiencyCount(apparatusId);
  });
}

// ---------- Module 3: Scheduling, Shift Swaps & Exception-Based Attendance ----------

export async function saveShiftAssignment(shift: ShiftAssignment): Promise<void> {
  const record: ShiftAssignment = { ...shift, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.shiftAssignments, db.syncOutbox, async () => {
    await db.shiftAssignments.put(record);
    await enqueueOutbox(
      'shiftAssignments',
      record.id,
      'UPSERT',
      record as unknown as Record<string, unknown>
    );
  });
}

export async function deleteShiftAssignment(shiftId: string): Promise<void> {
  await db.transaction('rw', db.shiftAssignments, db.syncOutbox, async () => {
    await db.shiftAssignments.delete(shiftId);
    await enqueueOutbox('shiftAssignments', shiftId, 'DELETE', null);
  });
}

export async function saveShiftSwap(swap: ShiftSwap): Promise<void> {
  const record: ShiftSwap = { ...swap, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.shiftSwaps, db.syncOutbox, async () => {
    await db.shiftSwaps.put(record);
    await enqueueOutbox('shiftSwaps', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
  });
}

export async function deleteShiftSwap(swapId: string): Promise<void> {
  await db.transaction('rw', db.shiftSwaps, db.syncOutbox, async () => {
    await db.shiftSwaps.delete(swapId);
    await enqueueOutbox('shiftSwaps', swapId, 'DELETE', null);
  });
}

export async function saveAttendanceException(ex: AttendanceException): Promise<void> {
  const record: AttendanceException = { ...ex, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.attendanceExceptions, db.syncOutbox, async () => {
    await db.attendanceExceptions.put(record);
    await enqueueOutbox(
      'attendanceExceptions',
      record.id,
      'UPSERT',
      record as unknown as Record<string, unknown>
    );
  });
}

export async function deleteAttendanceException(exId: string): Promise<void> {
  await db.transaction('rw', db.attendanceExceptions, db.syncOutbox, async () => {
    await db.attendanceExceptions.delete(exId);
    await enqueueOutbox('attendanceExceptions', exId, 'DELETE', null);
  });
}

// ---------- Module 4: NERIS Incidents ----------

export async function saveIncident(incident: NerisIncident): Promise<void> {
  const record: NerisIncident = { ...incident, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.incidents, db.syncOutbox, async () => {
    await db.incidents.put(record);
    await enqueueOutbox('incidents', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
  });
}

export async function deleteIncident(incidentId: string): Promise<void> {
  await db.transaction('rw', db.incidents, db.syncOutbox, async () => {
    await db.incidents.delete(incidentId);
    await enqueueOutbox('incidents', incidentId, 'DELETE', null);
  });
}

// ---------- Module 5: Tactical Preplans & NFPA 291 Hydrants ----------

export async function savePreplan(preplan: TacticalPreplan): Promise<void> {
  const record: TacticalPreplan = { ...preplan, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.preplans, db.syncOutbox, async () => {
    await db.preplans.put(record);
    await enqueueOutbox('preplans', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
  });
}

export async function deletePreplan(preplanId: string): Promise<void> {
  await db.transaction('rw', db.preplans, db.syncOutbox, async () => {
    await db.preplans.delete(preplanId);
    await enqueueOutbox('preplans', preplanId, 'DELETE', null);
  });
}

export async function saveHydrant(hydrant: Hydrant): Promise<void> {
  const record: Hydrant = { ...hydrant, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.hydrants, db.syncOutbox, async () => {
    await db.hydrants.put(record);
    await enqueueOutbox('hydrants', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
  });
}

export async function deleteHydrant(hydrantId: string): Promise<void> {
  await db.transaction('rw', db.hydrants, db.syncOutbox, async () => {
    await db.hydrants.delete(hydrantId);
    await enqueueOutbox('hydrants', hydrantId, 'DELETE', null);
  });
}

// ---------- Module 6: Active CAD Dispatch & Department Tactical Map Markers ----------

export async function saveActiveDispatch(dispatch: ActiveDispatch): Promise<void> {
  const record: ActiveDispatch = { ...dispatch, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.activeDispatches, db.syncOutbox, async () => {
    await db.activeDispatches.put(record);
    await enqueueOutbox('activeDispatches', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
  });
}

export async function deleteActiveDispatch(dispatchId: string): Promise<void> {
  await db.transaction('rw', db.activeDispatches, db.syncOutbox, async () => {
    await db.activeDispatches.delete(dispatchId);
    await enqueueOutbox('activeDispatches', dispatchId, 'DELETE', null);
  });
}

export async function saveTacticalMarker(marker: TacticalMarker): Promise<void> {
  const record: TacticalMarker = { ...marker, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.tacticalMarkers, db.syncOutbox, async () => {
    await db.tacticalMarkers.put(record);
    await enqueueOutbox('tacticalMarkers', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
  });
}

export async function bulkImportTacticalMarkers(markers: TacticalMarker[]): Promise<void> {
  const now = new Date().toISOString();
  const stamped = markers.map((m) => ({ ...m, updatedAt: now }));
  await db.transaction('rw', db.tacticalMarkers, db.syncOutbox, async () => {
    await db.tacticalMarkers.bulkPut(stamped);
    for (const m of stamped) {
      await enqueueOutbox('tacticalMarkers', m.id, 'UPSERT', m as unknown as Record<string, unknown>);
    }
  });
}

export async function deleteTacticalMarker(markerId: string): Promise<void> {
  await db.transaction('rw', db.tacticalMarkers, db.syncOutbox, async () => {
    await db.tacticalMarkers.delete(markerId);
    await enqueueOutbox('tacticalMarkers', markerId, 'DELETE', null);
  });
}

// ---------- Module 2B: NFPA Equipment Lifecycle & Vehicle Service Logs ----------

export async function saveEquipmentAsset(asset: EquipmentAsset): Promise<void> {
  const record: EquipmentAsset = { ...asset, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.equipmentAssets, db.syncOutbox, async () => {
    await db.equipmentAssets.put(record);
    await enqueueOutbox('equipmentAssets', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
  });
}

export async function deleteEquipmentAsset(assetId: string): Promise<void> {
  await db.transaction('rw', db.equipmentAssets, db.syncOutbox, async () => {
    await db.equipmentAssets.delete(assetId);
    await enqueueOutbox('equipmentAssets', assetId, 'DELETE', null);
  });
}

export async function saveVehicleServiceLog(log: VehicleServiceLog): Promise<void> {
  const now = new Date().toISOString();
  const record: VehicleServiceLog = { ...log, updatedAt: now };
  await db.transaction('rw', [db.vehicleServiceLogs, db.apparatus, db.syncOutbox], async () => {
    await db.vehicleServiceLogs.put(record);
    await enqueueOutbox('vehicleServiceLogs', record.id, 'UPSERT', record as unknown as Record<string, unknown>);

    const rig = await db.apparatus.get(record.apparatusId);
    if (rig) {
      const patch: Partial<Apparatus> = {
        mileage: Math.max(rig.mileage, record.mileageAtService),
        engineHours: Math.max(rig.engineHours, record.engineHoursAtService),
        updatedAt: now,
      };
      if (record.serviceType === 'OIL_CHANGE') {
        patch.lastOilChangeDate = record.serviceDate;
        patch.lastOilChangeMileage = record.mileageAtService;
      } else if (record.serviceType === 'TIRES') {
        patch.tireInstalledDate = record.serviceDate;
      }
      const updated = { ...rig, ...patch };
      await db.apparatus.put(updated);
      await enqueueOutbox('apparatus', updated.id, 'UPSERT', updated as unknown as Record<string, unknown>);
    }
  });
}

export async function deleteVehicleServiceLog(logId: string): Promise<void> {
  await db.transaction('rw', db.vehicleServiceLogs, db.syncOutbox, async () => {
    await db.vehicleServiceLogs.delete(logId);
    await enqueueOutbox('vehicleServiceLogs', logId, 'DELETE', null);
  });
}

// ---------- Module 7: Mini-LMS Training ----------

export async function saveTrainingCourse(course: TrainingCourse): Promise<void> {
  const record: TrainingCourse = { ...course, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.trainingCourses, db.syncOutbox, async () => {
    await db.trainingCourses.put(record);
    await enqueueOutbox('trainingCourses', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
  });
}

export async function deleteTrainingCourse(courseId: string): Promise<void> {
  await db.transaction('rw', db.trainingCourses, db.syncOutbox, async () => {
    await db.trainingCourses.delete(courseId);
    await enqueueOutbox('trainingCourses', courseId, 'DELETE', null);
  });
}

export async function saveTrainingAssignment(assignment: TrainingAssignment): Promise<void> {
  const record: TrainingAssignment = { ...assignment, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.trainingAssignments, db.syncOutbox, async () => {
    await db.trainingAssignments.put(record);
    await enqueueOutbox('trainingAssignments', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
  });
}

export async function bulkSaveTrainingAssignments(assignments: TrainingAssignment[]): Promise<void> {
  const now = new Date().toISOString();
  const stamped = assignments.map((a) => ({ ...a, updatedAt: now }));
  await db.transaction('rw', db.trainingAssignments, db.syncOutbox, async () => {
    await db.trainingAssignments.bulkPut(stamped);
    for (const a of stamped) {
      await enqueueOutbox('trainingAssignments', a.id, 'UPSERT', a as unknown as Record<string, unknown>);
    }
  });
}

export async function deleteTrainingAssignment(assignmentId: string): Promise<void> {
  await db.transaction('rw', db.trainingAssignments, db.syncOutbox, async () => {
    await db.trainingAssignments.delete(assignmentId);
    await enqueueOutbox('trainingAssignments', assignmentId, 'DELETE', null);
  });
}

// ---------- Module 8: Shift Pass-On & Station Duty Log ----------

export async function saveShiftLog(entry: ShiftLogEntry): Promise<void> {
  const record: ShiftLogEntry = { ...entry, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.shiftLogs, db.syncOutbox, async () => {
    await db.shiftLogs.put(record);
    await enqueueOutbox('shiftLogs', record.id, 'UPSERT', record as unknown as Record<string, unknown>);
  });
}

export async function deleteShiftLog(logId: string): Promise<void> {
  await db.transaction('rw', db.shiftLogs, db.syncOutbox, async () => {
    await db.shiftLogs.delete(logId);
    await enqueueOutbox('shiftLogs', logId, 'DELETE', null);
  });
}

// ---------- Module 2C: NFPA 1962 Hose Testing Worksheet ----------

export async function saveHoseTestRecord(record: HoseTestRecord): Promise<void> {
  const stamped: HoseTestRecord = { ...record, updatedAt: new Date().toISOString() };
  await db.transaction('rw', db.hoseTestLogs, db.syncOutbox, async () => {
    await db.hoseTestLogs.put(stamped);
    await enqueueOutbox('hoseTestLogs', stamped.id, 'UPSERT', stamped as unknown as Record<string, unknown>);
  });
}

export async function deleteHoseTestRecord(recordId: string): Promise<void> {
  await db.transaction('rw', db.hoseTestLogs, db.syncOutbox, async () => {
    await db.hoseTestLogs.delete(recordId);
    await enqueueOutbox('hoseTestLogs', recordId, 'DELETE', null);
  });
}
