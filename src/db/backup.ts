import { db } from './database';
import type { BackupPayload } from '../types/models';

export const BACKUP_SCHEMA_VERSION = 7;

export async function exportDatabaseBackup(): Promise<BackupPayload> {
  const [
    departmentSettings,
    stations,
    apparatus,
    members,
    truckCheckSubmissions,
    workOrders,
    shiftAssignments,
    shiftSwaps,
    attendanceExceptions,
    compartmentConfigs,
    incidents,
    preplans,
    hydrants,
    tacticalMarkers,
    activeDispatches,
    equipmentAssets,
    vehicleServiceLogs,
    trainingCourses,
    trainingAssignments,
    shiftLogs,
    hoseTestLogs,
  ] = await Promise.all([
    db.departmentSettings.toArray(),
    db.stations.toArray(),
    db.apparatus.toArray(),
    db.members.toArray(),
    db.truckCheckSubmissions.toArray(),
    db.workOrders.toArray(),
    db.shiftAssignments.toArray(),
    db.shiftSwaps.toArray(),
    db.attendanceExceptions.toArray(),
    db.compartmentConfigs.toArray(),
    db.incidents.toArray(),
    db.preplans.toArray(),
    db.hydrants.toArray(),
    db.tacticalMarkers.toArray(),
    db.activeDispatches.toArray(),
    db.equipmentAssets.toArray(),
    db.vehicleServiceLogs.toArray(),
    db.trainingCourses.toArray(),
    db.trainingAssignments.toArray(),
    db.shiftLogs.toArray(),
    db.hoseTestLogs.toArray(),
  ]);

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    app: 'PizFö',
    organization: 'PIZHSE',
    data: {
      departmentSettings,
      stations,
      apparatus,
      members,
      truckCheckSubmissions,
      workOrders,
      shiftAssignments,
      shiftSwaps,
      attendanceExceptions,
      compartmentConfigs,
      incidents,
      preplans,
      hydrants,
      tacticalMarkers,
      activeDispatches,
      equipmentAssets,
      vehicleServiceLogs,
      trainingCourses,
      trainingAssignments,
      shiftLogs,
      hoseTestLogs,
    },
  };
}

export function triggerJsonDownload(payload: BackupPayload): void {
  const dateStamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const filename = `pizfo-backup-${dateStamp}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export async function importDatabaseBackup(jsonText: string): Promise<{
  stations: number;
  apparatus: number;
  members: number;
}> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Invalid JSON file. Please select a valid PizFö backup export.');
  }

  const candidate = parsed as Partial<BackupPayload>;
  if (
    !candidate ||
    typeof candidate !== 'object' ||
    !candidate.data ||
    !Array.isArray(candidate.data.stations) ||
    !Array.isArray(candidate.data.apparatus) ||
    !Array.isArray(candidate.data.members)
  ) {
    throw new Error('Backup structure is missing required PizFö tables (stations, apparatus, members).');
  }

  const {
    departmentSettings = [],
    stations,
    apparatus,
    members,
    truckCheckSubmissions = [],
    workOrders = [],
    shiftAssignments = [],
    shiftSwaps = [],
    attendanceExceptions = [],
    compartmentConfigs = [],
    incidents = [],
    preplans = [],
    hydrants = [],
    tacticalMarkers = [],
    activeDispatches = [],
    equipmentAssets = [],
    vehicleServiceLogs = [],
    trainingCourses = [],
    trainingAssignments = [],
    shiftLogs = [],
    hoseTestLogs = [],
  } = candidate.data;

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
      db.shiftSwaps,
      db.attendanceExceptions,
      db.compartmentConfigs,
      db.incidents,
      db.preplans,
      db.hydrants,
      db.tacticalMarkers,
      db.activeDispatches,
      db.equipmentAssets,
      db.vehicleServiceLogs,
      db.trainingCourses,
      db.trainingAssignments,
      db.shiftLogs,
      db.hoseTestLogs,
      db.syncOutbox,
    ],
    async () => {
      await db.departmentSettings.clear();
      await db.stations.clear();
      await db.apparatus.clear();
      await db.members.clear();
      await db.truckCheckSubmissions.clear();
      await db.workOrders.clear();
      await db.shiftAssignments.clear();
      await db.shiftSwaps.clear();
      await db.attendanceExceptions.clear();
      await db.compartmentConfigs.clear();
      await db.incidents.clear();
      await db.preplans.clear();
      await db.hydrants.clear();
      await db.tacticalMarkers.clear();
      await db.activeDispatches.clear();
      await db.equipmentAssets.clear();
      await db.vehicleServiceLogs.clear();
      await db.trainingCourses.clear();
      await db.trainingAssignments.clear();
      await db.shiftLogs.clear();
      await db.hoseTestLogs.clear();
      await db.syncOutbox.clear();

      if (departmentSettings.length > 0) await db.departmentSettings.bulkPut(departmentSettings);
      if (stations.length > 0) await db.stations.bulkPut(stations);
      if (apparatus.length > 0) await db.apparatus.bulkPut(apparatus);
      if (members.length > 0) await db.members.bulkPut(members);
      if (truckCheckSubmissions.length > 0) await db.truckCheckSubmissions.bulkPut(truckCheckSubmissions);
      if (workOrders.length > 0) await db.workOrders.bulkPut(workOrders);
      if (shiftAssignments.length > 0) await db.shiftAssignments.bulkPut(shiftAssignments);
      if (shiftSwaps.length > 0) await db.shiftSwaps.bulkPut(shiftSwaps);
      if (attendanceExceptions.length > 0) await db.attendanceExceptions.bulkPut(attendanceExceptions);
      if (compartmentConfigs.length > 0) await db.compartmentConfigs.bulkPut(compartmentConfigs);
      if (incidents.length > 0) await db.incidents.bulkPut(incidents);
      if (preplans.length > 0) await db.preplans.bulkPut(preplans);
      if (hydrants.length > 0) await db.hydrants.bulkPut(hydrants);
      if (tacticalMarkers.length > 0) await db.tacticalMarkers.bulkPut(tacticalMarkers);
      if (activeDispatches.length > 0) await db.activeDispatches.bulkPut(activeDispatches);
      if (equipmentAssets.length > 0) await db.equipmentAssets.bulkPut(equipmentAssets);
      if (vehicleServiceLogs.length > 0) await db.vehicleServiceLogs.bulkPut(vehicleServiceLogs);
      if (trainingCourses.length > 0) await db.trainingCourses.bulkPut(trainingCourses);
      if (trainingAssignments.length > 0) await db.trainingAssignments.bulkPut(trainingAssignments);
      if (shiftLogs.length > 0) await db.shiftLogs.bulkPut(shiftLogs);
      if (hoseTestLogs.length > 0) await db.hoseTestLogs.bulkPut(hoseTestLogs);
    }
  );

  return {
    stations: stations.length,
    apparatus: apparatus.length,
    members: members.length,
  };
}
