import { db } from './database';
import {
  computeNfpa291Color,
  DEFAULT_NERIS_REQUIRED_FIELDS,
  type ActiveDispatch,
  type Apparatus,
  type AttendanceException,
  type DepartmentSettings,
  type EquipmentAsset,
  type HoseTestRecord,
  type Hydrant,
  type Member,
  type NerisIncident,
  type NotificationLog,
  type ShiftAssignment,
  type ShiftLogEntry,
  type ShiftSwap,
  type Station,
  type TacticalMarker,
  type TacticalPreplan,
  type TrainingAssignment,
  type TrainingCourse,
  type TruckCheckSubmission,
  type VehicleServiceLog,
  type WorkOrder,
} from '../types/models';

const nowIso = () => new Date().toISOString();

function offsetDateIso(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildDemoSeedData(): {
  settings: DepartmentSettings;
  stations: Station[];
  apparatus: Apparatus[];
  members: Member[];
  truckCheckSubmissions: TruckCheckSubmission[];
  workOrders: WorkOrder[];
  shiftAssignments: ShiftAssignment[];
  shiftSwaps: ShiftSwap[];
  attendanceExceptions: AttendanceException[];
  notificationLogs: NotificationLog[];
  incidents: NerisIncident[];
  preplans: TacticalPreplan[];
  hydrants: Hydrant[];
  tacticalMarkers: TacticalMarker[];
  activeDispatches: ActiveDispatch[];
  equipmentAssets: EquipmentAsset[];
  vehicleServiceLogs: VehicleServiceLog[];
  trainingCourses: TrainingCourse[];
  trainingAssignments: TrainingAssignment[];
  shiftLogs: ShiftLogEntry[];
  hoseTestLogs: HoseTestRecord[];
} {
  const ts = nowIso();
  const today = offsetDateIso(0);
  const tomorrow = offsetDateIso(1);
  const dayAfter = offsetDateIso(2);
  const inThreeDays = offsetDateIso(3);

  const settings: DepartmentSettings = {
    id: 'default',
    departmentName: 'Pine Valley Fire District',
    fdid: 'WI-54210',
    city: 'Pine Valley',
    state: 'WI',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Chicago',
    shiftPattern: 'Part-Time / Combination 12h & 24h',
    autoApproveRoutineSwaps: false,
    notificationWebhookUrl: '',
    nerisRequiredFields: [...DEFAULT_NERIS_REQUIRED_FIELDS],
    updatedAt: ts,
  };

  const stations: Station[] = [
    {
      id: 'stn-1',
      stationNumber: '1',
      name: 'Station 1 — Headquarters',
      address: '410 Main St, Pine Valley, WI',
      lat: 44.9591,
      lng: -89.6301,
      minStaffing: 4,
      activeStaffing: 4,
      isActive: true,
      updatedAt: ts,
    },
    {
      id: 'stn-2',
      stationNumber: '2',
      name: 'Station 2 — Westside',
      address: '1850 Ridgeway Blvd, Pine Valley, WI',
      lat: 44.9628,
      lng: -89.6625,
      minStaffing: 3,
      activeStaffing: 2,
      isActive: true,
      updatedAt: ts,
    },
  ];

  const apparatus: Apparatus[] = [
    {
      id: 'app-e1',
      stationId: 'stn-1',
      unitDesignator: 'Engine 1',
      radioId: 'E-1',
      type: 'ENGINE',
      makeModel: 'Pierce Enforcer 1500 GPM / 1000 Gal',
      year: 2022,
      status: 'IN_SERVICE',
      statusNote: 'Full readiness — daily pump, SCBA & BLS jump-bag seal verified',
      mileage: 28412,
      engineHours: 2145.6,
      pumpHours: 318.4,
      openDeficiencies: 0,
      isFrontLine: true,
      assignedScbaPaks: [
        { id: 'sp-e1-1', pakNumber: 'PAK-101', seatPosition: 'Officer Seat', cylinderSerial: 'CYL-101' },
        { id: 'sp-e1-2', pakNumber: 'PAK-102', seatPosition: 'Rear Jump Seat 1 (Driver)', cylinderSerial: 'CYL-102' },
        { id: 'sp-e1-3', pakNumber: 'PAK-103', seatPosition: 'Rear Jump Seat 2 (Officer)', cylinderSerial: 'CYL-103' },
        { id: 'sp-e1-4', pakNumber: 'PAK-104', seatPosition: 'Driver / RIT Pack', cylinderSerial: 'CYL-104' },
      ],
      tireInstalledDate: '2022-04-15',
      lastOilChangeDate: '2026-09-10',
      lastOilChangeMileage: 25200,
      oilChangeIntervalMiles: 5000,
      updatedAt: ts,
    },
    {
      id: 'app-l1',
      stationId: 'stn-1',
      unitDesignator: 'Ladder 1',
      radioId: 'L-1',
      type: 'LADDER',
      makeModel: 'Rosenbauer 100ft Mid-Mount Platform',
      year: 2019,
      status: 'IN_SERVICE',
      statusNote: 'Aerial hydraulics inspected; minor compartment latch logged',
      mileage: 19840,
      engineHours: 1620.2,
      pumpHours: 142.0,
      openDeficiencies: 1,
      isFrontLine: true,
      assignedScbaPaks: [
        { id: 'sp-l1-1', pakNumber: 'PAK-201', seatPosition: 'Officer Seat', cylinderSerial: 'CYL-201' },
        { id: 'sp-l1-2', pakNumber: 'PAK-202', seatPosition: 'Jump Seat 1', cylinderSerial: 'CYL-202' },
        { id: 'sp-l1-3', pakNumber: 'PAK-203', seatPosition: 'Jump Seat 2', cylinderSerial: 'CYL-203' },
        { id: 'sp-l1-4', pakNumber: 'PAK-204', seatPosition: 'Bucket / Aerial Pack', cylinderSerial: 'CYL-204' },
      ],
      tireInstalledDate: '2019-11-01',
      lastOilChangeDate: '2026-06-05',
      lastOilChangeMileage: 15100,
      oilChangeIntervalMiles: 5000,
      updatedAt: ts,
    },
    {
      id: 'app-r2',
      stationId: 'stn-2',
      unitDesignator: 'Rescue 2',
      radioId: 'R-2',
      type: 'RESCUE',
      makeModel: 'Spartan Heavy Rescue / Extrication',
      year: 2021,
      status: 'LIMITED_SERVICE',
      statusNote: 'Curbside LED scene light relay awaiting parts; full extrication ready',
      mileage: 34910,
      engineHours: 2688.5,
      pumpHours: 0,
      openDeficiencies: 2,
      isFrontLine: true,
      assignedScbaPaks: [
        { id: 'sp-r2-1', pakNumber: 'PAK-301', seatPosition: 'Officer Seat', cylinderSerial: 'CYL-301' },
        { id: 'sp-r2-2', pakNumber: 'PAK-302', seatPosition: 'Rescue Crew Seat 1', cylinderSerial: 'CYL-302' },
      ],
      tireInstalledDate: '2023-05-12',
      lastOilChangeDate: '2026-10-20',
      lastOilChangeMileage: 33200,
      oilChangeIntervalMiles: 5000,
      updatedAt: ts,
    },
    {
      id: 'app-b2',
      stationId: 'stn-2',
      unitDesignator: 'Brush 2',
      radioId: 'B-2',
      type: 'BRUSH',
      makeModel: 'Ford F-550 4x4 Skid Unit 300 Gal',
      year: 2023,
      status: 'IN_SERVICE',
      statusNote: 'Wildland pack loaded; foam cell topped off',
      mileage: 8420,
      engineHours: 612.8,
      pumpHours: 94.5,
      openDeficiencies: 0,
      isFrontLine: true,
      assignedScbaPaks: [
        { id: 'sp-b2-1', pakNumber: 'PAK-401', seatPosition: 'Cab Rear Mount', cylinderSerial: 'CYL-401' },
      ],
      tireInstalledDate: '2023-08-01',
      lastOilChangeDate: '2026-11-01',
      lastOilChangeMileage: 7800,
      oilChangeIntervalMiles: 5000,
      updatedAt: ts,
    },
  ];

  const members: Member[] = [
    {
      id: 'mem-01',
      firstName: 'Marcus',
      lastName: 'Vance',
      badgeNumber: '101',
      rank: 'Fire Chief',
      seniorityRank: 1,
      role: 'ADMIN',
      stationId: 'stn-1',
      qualifications: ['ADMIN', 'OFFICER', 'DRIVER_PUMP', 'FF_BLS', 'FF_EMT'],
      pin: '1234',
      weeklyHourCap: 40,
      scheduledHoursThisWeek: 36,
      onDuty: true,
      isActive: true,
      email: 'chief.vance@pinevalleyfd.org',
      notificationPreference: 'BOTH',
      updatedAt: ts,
    },
    {
      id: 'mem-02',
      firstName: 'Elena',
      lastName: 'Kowalski',
      badgeNumber: '104',
      rank: 'Captain',
      seniorityRank: 2,
      role: 'OFFICER',
      stationId: 'stn-1',
      qualifications: ['OFFICER', 'DRIVER_PUMP', 'DRIVER_AERIAL', 'FF_BLS', 'PARAMEDIC'],
      pin: '1234',
      weeklyHourCap: 36,
      scheduledHoursThisWeek: 24,
      onDuty: true,
      isActive: true,
      email: 'capt.kowalski@pinevalleyfd.org',
      notificationPreference: 'BOTH',
      updatedAt: ts,
    },
    {
      id: 'mem-03',
      firstName: 'Derrick',
      lastName: 'Holloway',
      badgeNumber: '109',
      rank: 'Lieutenant',
      seniorityRank: 3,
      role: 'OFFICER',
      stationId: 'stn-2',
      qualifications: ['OFFICER', 'DRIVER_PUMP', 'RESCUE_TECH', 'FF_BLS', 'FF_EMT'],
      pin: '2109',
      weeklyHourCap: 29,
      scheduledHoursThisWeek: 24,
      onDuty: true,
      isActive: true,
      email: 'lt.holloway@pinevalleyfd.org',
      notificationPreference: 'BOTH',
      updatedAt: ts,
    },
    {
      id: 'mem-04',
      firstName: 'Hannah',
      lastName: 'Lindqvist',
      badgeNumber: '112',
      rank: 'Engineer',
      seniorityRank: 4,
      role: 'FIREFIGHTER',
      stationId: 'stn-1',
      qualifications: ['DRIVER_PUMP', 'DRIVER_AERIAL', 'FF_BLS', 'FF_EMT'],
      pin: '2112',
      weeklyHourCap: 29,
      scheduledHoursThisWeek: 24,
      onDuty: true,
      isActive: true,
      email: 'h.lindqvist@pinevalleyfd.org',
      notificationPreference: 'PUSH',
      updatedAt: ts,
    },
    {
      id: 'mem-05',
      firstName: 'Carlos',
      lastName: 'Mendoza',
      badgeNumber: '115',
      rank: 'Engineer',
      seniorityRank: 5,
      role: 'FIREFIGHTER',
      stationId: 'stn-2',
      qualifications: ['DRIVER_PUMP', 'FF_BLS', 'PARAMEDIC', 'HAZMAT_TECH'],
      pin: '2115',
      weeklyHourCap: 29,
      scheduledHoursThisWeek: 24,
      onDuty: true,
      isActive: true,
      email: 'c.mendoza@pinevalleyfd.org',
      notificationPreference: 'EMAIL',
      updatedAt: ts,
    },
    {
      id: 'mem-06',
      firstName: 'Trevor',
      lastName: 'Briggs',
      badgeNumber: '118',
      rank: 'FF / Paramedic',
      seniorityRank: 6,
      role: 'FIREFIGHTER',
      stationId: 'stn-1',
      qualifications: ['FF_BLS', 'PARAMEDIC', 'RESCUE_TECH'],
      pin: '2118',
      weeklyHourCap: 29,
      scheduledHoursThisWeek: 12,
      onDuty: true,
      isActive: true,
      email: 't.briggs@pinevalleyfd.org',
      notificationPreference: 'BOTH',
      updatedAt: ts,
    },
    {
      id: 'mem-07',
      firstName: 'Nadia',
      lastName: 'Patel',
      badgeNumber: '121',
      rank: 'FF / BLS',
      seniorityRank: 7,
      role: 'FIREFIGHTER',
      stationId: 'stn-1',
      qualifications: ['FF_BLS', 'FF_EMT', 'HAZMAT_TECH'],
      pin: '2121',
      weeklyHourCap: 29,
      scheduledHoursThisWeek: 16,
      onDuty: false,
      isActive: true,
      email: 'n.patel@pinevalleyfd.org',
      notificationPreference: 'BOTH',
      updatedAt: ts,
    },
    {
      id: 'mem-08',
      firstName: 'Jordan',
      lastName: 'McAllister',
      badgeNumber: '124',
      rank: 'FF / Driver',
      seniorityRank: 8,
      role: 'FIREFIGHTER',
      stationId: 'stn-2',
      qualifications: ['DRIVER_PUMP', 'FF_BLS', 'FF_EMT'],
      pin: '2124',
      weeklyHourCap: 29,
      scheduledHoursThisWeek: 12,
      onDuty: false,
      isActive: true,
      email: 'j.mcallister@pinevalleyfd.org',
      notificationPreference: 'BOTH',
      updatedAt: ts,
    },
    {
      id: 'mem-09',
      firstName: 'Samantha',
      lastName: 'Olsen',
      badgeNumber: '127',
      rank: 'FF / Paramedic',
      seniorityRank: 9,
      role: 'FIREFIGHTER',
      stationId: 'stn-2',
      qualifications: ['FF_BLS', 'PARAMEDIC', 'FF_EMT'],
      pin: '2127',
      weeklyHourCap: 24,
      scheduledHoursThisWeek: 12,
      onDuty: false,
      isActive: true,
      email: 's.olsen@pinevalleyfd.org',
      notificationPreference: 'EMAIL',
      updatedAt: ts,
    },
    {
      id: 'mem-10',
      firstName: 'Devon',
      lastName: 'Brooks',
      badgeNumber: '131',
      rank: 'Firefighter',
      seniorityRank: 10,
      role: 'FIREFIGHTER',
      stationId: 'stn-1',
      qualifications: ['FF_BLS', 'FF_EMT'],
      pin: '2131',
      weeklyHourCap: 24,
      scheduledHoursThisWeek: 12,
      onDuty: false,
      isActive: true,
      email: 'd.brooks@pinevalleyfd.org',
      notificationPreference: 'PUSH',
      updatedAt: ts,
    },
    {
      id: 'mem-11',
      firstName: 'Riley',
      lastName: 'Chen',
      badgeNumber: '134',
      rank: 'Firefighter',
      seniorityRank: 11,
      role: 'FIREFIGHTER',
      stationId: 'stn-2',
      qualifications: ['FF_BLS', 'FF_EMT', 'RESCUE_TECH'],
      pin: '2134',
      weeklyHourCap: 24,
      scheduledHoursThisWeek: 0,
      onDuty: false,
      isActive: true,
      email: 'r.chen@pinevalleyfd.org',
      notificationPreference: 'BOTH',
      updatedAt: ts,
    },
    {
      id: 'mem-12',
      firstName: 'Caleb',
      lastName: 'Sorenson',
      badgeNumber: '139',
      rank: 'Probationary FF',
      seniorityRank: 12,
      role: 'FIREFIGHTER',
      stationId: 'stn-1',
      qualifications: ['FF_BLS'],
      pin: '1234',
      weeklyHourCap: 20,
      scheduledHoursThisWeek: 12,
      onDuty: false,
      isActive: true,
      email: 'c.sorenson@pinevalleyfd.org',
      notificationPreference: 'BOTH',
      updatedAt: ts,
    },
  ];

  const truckCheckSubmissions: TruckCheckSubmission[] = [
    {
      id: 'chk-01',
      apparatusId: 'app-e1',
      stationId: 'stn-1',
      inspectorMemberId: 'mem-04',
      inspectorName: 'Engineer Hannah Lindqvist',
      checkType: 'DAILY',
      submittedAt: ts,
      mileage: 28412,
      engineHours: 2145.6,
      pumpHours: 318.4,
      fuelLevelPct: 95,
      waterTankPct: 100,
      items: [
        { id: 'cab-1', zone: 'CAB_CHASSIS', category: 'CAB_CHASSIS', label: 'Fluid Levels, Air Brakes (120 PSI) & SCBA Cab Cylinders >4200 PSI', status: 'PASS', note: '' },
        { id: 'pmp-1', zone: 'PUMP_PANEL', category: 'PUMP_AERIAL', label: 'Pump Shift, Primer, Gauges & Tank-to-Pump Valve', status: 'PASS', note: '' },
        { id: 'off-1', zone: 'OFFICER_SIDE', category: 'BLS_SEAL', label: 'BLS Medical Jump Bag & AED Tamper Seal Intact (Non-Clinical)', status: 'PASS', note: '' },
      ],
      deficiencyCount: 0,
      overallStatus: 'PASSED',
      updatedAt: ts,
    },
  ];

  const workOrders: WorkOrder[] = [
    {
      id: 'wo-01',
      apparatusId: 'app-l1',
      stationId: 'stn-1',
      title: 'Rear Curbside Compartment Roll-Up Latch Sticking',
      description: 'Roll-up door latch on R3 requires two pulls to release; lube & alignment needed.',
      category: 'BODY_COMPARTMENT',
      priority: 'ROUTINE',
      status: 'OPEN',
      reportedBy: 'Captain Elena Kowalski',
      assignedVendor: 'Station Fleet Shop',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'wo-02',
      apparatusId: 'app-r2',
      stationId: 'stn-2',
      title: 'Curbside LED Scene Light Relay Intermittent',
      description: 'Right-side Whelen scene floodlight drops out after 3 minutes. Relay #4 ordered.',
      category: 'ELECTRICAL_LIGHTS',
      priority: 'HIGH',
      status: 'AWAITING_PARTS',
      reportedBy: 'Lieutenant Derrick Holloway',
      assignedVendor: 'Badger EVT Services',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'wo-03',
      apparatusId: 'app-r2',
      stationId: 'stn-2',
      title: 'Hydraulic Spreader Charger Cord Strain Relief',
      description: 'Shoreline charger cradle in L2 shows frayed boot; still charging normally.',
      category: 'SCBA_EQUIPMENT',
      priority: 'ROUTINE',
      status: 'IN_PROGRESS',
      reportedBy: 'Engineer Carlos Mendoza',
      assignedVendor: 'Station Fleet Shop',
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  const shiftAssignments: ShiftAssignment[] = [
    {
      id: 'shf-01',
      stationId: 'stn-1',
      date: today,
      shiftSlot: 'DAY_0700_1900',
      hours: 12,
      memberId: 'mem-02',
      requiredQualification: 'OFFICER',
      status: 'SCHEDULED',
      notes: 'Station 1 Day Company Officer',
      updatedAt: ts,
    },
    {
      id: 'shf-02',
      stationId: 'stn-1',
      date: today,
      shiftSlot: 'DAY_0700_1900',
      hours: 12,
      memberId: 'mem-04',
      requiredQualification: 'DRIVER_PUMP',
      status: 'SCHEDULED',
      notes: 'Engine 1 / Ladder 1 Engineer',
      updatedAt: ts,
    },
    {
      id: 'shf-03',
      stationId: 'stn-1',
      date: today,
      shiftSlot: 'NIGHT_1900_0700',
      hours: 12,
      memberId: null,
      requiredQualification: 'FF_BLS',
      status: 'OPEN_BID',
      notes: 'Open night FF/BLS slot — eligible for part-time bid',
      updatedAt: ts,
    },
    {
      id: 'shf-04',
      stationId: 'stn-2',
      date: today,
      shiftSlot: 'DAY_0700_1900',
      hours: 12,
      memberId: 'mem-03',
      requiredQualification: 'OFFICER',
      status: 'SCHEDULED',
      notes: 'Station 2 Duty Officer',
      updatedAt: ts,
    },
    {
      id: 'shf-05',
      stationId: 'stn-2',
      date: tomorrow,
      shiftSlot: 'DAY_0700_1900',
      hours: 12,
      memberId: null,
      requiredQualification: 'DRIVER_PUMP',
      status: 'OPEN_BID',
      notes: 'Westside Rescue 2 / Brush 2 Driver needed',
      updatedAt: ts,
    },
    {
      id: 'shf-06',
      stationId: 'stn-1',
      date: dayAfter,
      shiftSlot: 'FULL_24H',
      hours: 24,
      memberId: 'mem-06',
      requiredQualification: 'FF_BLS',
      status: 'SCHEDULED',
      notes: 'Weekend 24h shift',
      updatedAt: ts,
    },
  ];

  const shiftSwaps: ShiftSwap[] = [
    {
      id: 'swp-01',
      shiftAssignmentId: 'shf-02',
      stationId: 'stn-1',
      date: today,
      shiftSlot: 'DAY_0700_1900',
      hours: 12,
      requiredQualification: 'DRIVER_PUMP',
      swapType: 'OPEN_GIVEAWAY',
      proposingMemberId: 'mem-04',
      targetMemberId: null,
      tradeDate: '',
      claimingMemberId: null,
      status: 'OPEN_FOR_SWAP',
      overCapWarning: false,
      notes: 'Family conflict — open to any qualified Driver/Pump Op.',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'swp-02',
      shiftAssignmentId: 'shf-06',
      stationId: 'stn-1',
      date: dayAfter,
      shiftSlot: 'FULL_24H',
      hours: 24,
      requiredQualification: 'FF_BLS',
      swapType: 'DIRECT_SWAP',
      proposingMemberId: 'mem-06',
      targetMemberId: 'mem-07',
      tradeDate: inThreeDays,
      claimingMemberId: 'mem-07',
      status: 'ACCEPTED_BY_PEER',
      overCapWarning: true,
      notes: 'Swapping Saturday 24h for Sunday coverage. Exceeds 29h PT cap — awaiting Officer sign-off.',
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  const attendanceExceptions: AttendanceException[] = [
    {
      id: 'att-01',
      shiftAssignmentId: 'shf-01',
      memberId: 'mem-02',
      stationId: 'stn-1',
      date: today,
      exceptionType: 'HOLDOVER_OT',
      hoursDelta: 1.5,
      notes: 'Late structure fire clean-up / hose reload on Engine 1',
      loggedBy: 'Fire Chief Marcus Vance',
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  const notificationLogs: NotificationLog[] = [
    {
      id: 'ntf-01',
      eventType: 'SWAP_POSTED',
      recipientSummary: 'Vance, Kowalski +3 qualified crew',
      channels: ['PUSH', 'EMAIL'],
      title: 'Open Shift Swap: Driver / Pump Op (Stn 1)',
      body: 'Engineer Lindqvist posted Day Shift (12h) for Open Giveaway. Qualified DRIVER_PUMP members can claim now.',
      status: 'DELIVERED_LOCAL',
      createdAt: ts,
    },
  ];

  const incidents: NerisIncident[] = [
    {
      id: 'inc-01',
      incidentNumber: '2026-00418',
      stationId: 'stn-1',
      nerisTypeCode: 'FIRE_STRUCTURE',
      dispositionCode: 'EXTINGUISHED_INVESTIGATED',
      locationAddress: '724 Oakridge Dr, Pine Valley, WI',
      districtZone: 'Box 1-2 (Central Residential)',
      alarmAt: '2026-12-14T18:14',
      enrouteAt: '2026-12-14T18:15',
      onSceneAt: '2026-12-14T18:20',
      waterOnFireAt: '2026-12-14T18:23',
      controlledAt: '2026-12-14T18:38',
      clearedAt: '2026-12-14T19:42',
      respondingUnitIds: ['app-e1', 'app-l1'],
      respondingMemberIds: ['mem-02', 'mem-04', 'mem-06', 'mem-07'],
      commandOfficer: 'Captain Elena Kowalski',
      actionsTaken: ['11 - Extinguishment', '51 - Ventilate', '86 - Investigate'],
      narrative:
        'Dispatched for reported chimney/attic smoke in 2-story wood-frame residence. E-1 stretched 1-3/4" preconnect; L-1 established vertical access and checked extension with TIC. Fire confined to chase; no injuries. Non-PHI operational record.',
      nfpaBenchmark: 'NFPA_1720',
      status: 'COMPLETED',
      updatedAt: ts,
    },
    {
      id: 'inc-02',
      incidentNumber: '2026-00421',
      stationId: 'stn-2',
      nerisTypeCode: 'RESCUE_MVC',
      dispositionCode: 'HAZARD_MITIGATED',
      locationAddress: 'Hwy 51 & Ridgeway Blvd, Pine Valley, WI',
      districtZone: 'Box 2-1 (Westside Corridor)',
      alarmAt: '2026-12-15T07:42',
      enrouteAt: '2026-12-15T07:44',
      onSceneAt: '2026-12-15T07:48',
      waterOnFireAt: '',
      controlledAt: '2026-12-15T08:05',
      clearedAt: '2026-12-15T08:30',
      respondingUnitIds: ['app-r2', 'app-b2'],
      respondingMemberIds: ['mem-03', 'mem-05', 'mem-08', 'mem-09'],
      commandOfficer: 'Lieutenant Derrick Holloway',
      actionsTaken: ['22 - Extrication', '44 - HazMat Fluid Control', '81 - Traffic Control'],
      narrative:
        'Two-vehicle intersection collision. R-2 stabilized vehicle with struts, performed driver-side door pop, and secured battery. Absorbent applied to coolant spill. Scene turned over to County Sheriff.',
      nfpaBenchmark: 'NFPA_1720',
      status: 'COMPLETED',
      updatedAt: ts,
    },
    {
      id: 'inc-03',
      incidentNumber: '2026-00412',
      stationId: 'stn-1',
      nerisTypeCode: 'FALSE_ALARM_MALFUNCTION',
      dispositionCode: 'SYSTEM_RESET_ADVISED',
      locationAddress: '1420 Commerce Pkwy, Pine Valley, WI',
      districtZone: 'Box 1-1 (Downtown Commercial)',
      alarmAt: '2026-12-08T10:12',
      enrouteAt: '2026-12-08T10:13',
      onSceneAt: '2026-12-08T10:17',
      waterOnFireAt: '',
      controlledAt: '2026-12-08T10:25',
      clearedAt: '2026-12-08T10:34',
      respondingUnitIds: ['app-e1', 'app-l1'],
      respondingMemberIds: ['mem-02', 'mem-04', 'mem-06'],
      commandOfficer: 'Captain Elena Kowalski',
      actionsTaken: ['86 - Investigate', '87 - Reset Alarm Panel'],
      narrative:
        'Commercial fire alarm activation at Pine Valley Cold Storage. Duct detector fault on RTU-2; no smoke or fire found. Building engineer notified for panel service.',
      nfpaBenchmark: 'NFPA_1710',
      status: 'FINALIZED',
      updatedAt: ts,
    },
    {
      id: 'inc-04',
      incidentNumber: '2026-00414',
      stationId: 'stn-2',
      nerisTypeCode: 'FIRE_WILDLAND',
      dispositionCode: 'EXTINGUISHED_MOPPED_UP',
      locationAddress: '4800 Timberline Rd, Pine Valley, WI',
      districtZone: 'Box 2-3 (Westside WUI)',
      alarmAt: '2026-12-10T14:26',
      enrouteAt: '2026-12-10T14:28',
      onSceneAt: '2026-12-10T14:35',
      waterOnFireAt: '2026-12-10T14:37',
      controlledAt: '2026-12-10T15:02',
      clearedAt: '2026-12-10T15:40',
      respondingUnitIds: ['app-b2', 'app-e1'],
      respondingMemberIds: ['mem-03', 'mem-05', 'mem-08', 'mem-10', 'mem-11'],
      commandOfficer: 'Lieutenant Derrick Holloway',
      actionsTaken: ['11 - Extinguishment', '14 - Contain Wildland Fire', '86 - Investigate'],
      narrative:
        '1.5-acre dry grass and brush fire ignited from unattended debris pile. B-2 flanked west perimeter using pump-and-roll; E-1 supplied tender refill. Fully mopped up and cold-trailed.',
      nfpaBenchmark: 'NFPA_1720',
      status: 'FINALIZED',
      updatedAt: ts,
    },
    {
      id: 'inc-05',
      incidentNumber: '2026-00415',
      stationId: 'stn-1',
      nerisTypeCode: 'HAZMAT_GAS',
      dispositionCode: 'UTILITY_TURNOVER',
      locationAddress: '310 Maple Ave, Pine Valley, WI',
      districtZone: 'Box 1-2 (Central Residential)',
      alarmAt: '2026-12-11T21:08',
      enrouteAt: '2026-12-11T21:10',
      onSceneAt: '2026-12-11T21:14',
      waterOnFireAt: '',
      controlledAt: '2026-12-11T21:38',
      clearedAt: '2026-12-11T22:05',
      respondingUnitIds: ['app-e1', 'app-r2'],
      respondingMemberIds: ['mem-02', 'mem-04', 'mem-07', 'mem-09'],
      commandOfficer: 'Captain Elena Kowalski',
      actionsTaken: ['42 - HazMat Detection & Monitoring', '51 - Ventilate', '64 - Shut Down Utility'],
      narrative:
        'Reported odor of natural gas inside basement. 4-gas meter confirmed 8% LEL near furnace union. Shut off exterior gas meter, ventilated structure to 0% LEL, and turned scene over to gas utility.',
      nfpaBenchmark: 'NFPA_1710',
      status: 'COMPLETED',
      updatedAt: ts,
    },
    {
      id: 'inc-06',
      incidentNumber: '2026-00416',
      stationId: 'stn-1',
      nerisTypeCode: 'EMS_ASSIST',
      dispositionCode: 'ASSISTED_EMS_UNIT',
      locationAddress: '890 Cedar Ln, Pine Valley, WI',
      districtZone: 'Box 1-3 (Southside Residential)',
      alarmAt: '2026-12-12T03:18',
      enrouteAt: '2026-12-12T03:20',
      onSceneAt: '2026-12-12T03:25',
      waterOnFireAt: '',
      controlledAt: '2026-12-12T03:40',
      clearedAt: '2026-12-12T03:52',
      respondingUnitIds: ['app-e1'],
      respondingMemberIds: ['mem-04', 'mem-06', 'mem-12'],
      commandOfficer: 'Captain Elena Kowalski',
      actionsTaken: ['32 - Non-Clinical EMS Manpower Assist'],
      narrative:
        'Dispatched for manpower/extrication assist to County EMS on second-floor access. Crew assisted with safe stairwell egress and returned to quarters. Non-PHI operational record.',
      nfpaBenchmark: 'NFPA_1720',
      status: 'FINALIZED',
      updatedAt: ts,
    },
    {
      id: 'inc-07',
      incidentNumber: '2026-00419',
      stationId: 'stn-2',
      nerisTypeCode: 'SERVICE_LIFT_ASSIST',
      dispositionCode: 'ASSIST_COMPLETED',
      locationAddress: '2150 Westview Ct, Pine Valley, WI',
      districtZone: 'Box 2-2 (Westside Residential)',
      alarmAt: '2026-12-13T11:50',
      enrouteAt: '2026-12-13T11:51',
      onSceneAt: '2026-12-13T11:56',
      waterOnFireAt: '',
      controlledAt: '2026-12-13T12:08',
      clearedAt: '2026-12-13T12:15',
      respondingUnitIds: ['app-r2'],
      respondingMemberIds: ['mem-03', 'mem-05', 'mem-11'],
      commandOfficer: 'Lieutenant Derrick Holloway',
      actionsTaken: ['73 - Provide Manpower / Lift Assist'],
      narrative:
        'Public service lift assist request. Crew assisted resident safely back to chair; no hazards noted. Non-PHI operational record.',
      nfpaBenchmark: 'NFPA_1720',
      status: 'COMPLETED',
      updatedAt: ts,
    },
    {
      id: 'inc-08',
      incidentNumber: '2026-00423',
      stationId: 'stn-1',
      nerisTypeCode: 'GOOD_INTENT_CANCELLED',
      dispositionCode: 'CANCELLED_EN_ROUTE',
      locationAddress: 'I-39 Mile Marker 144 NB, Pine Valley, WI',
      districtZone: 'Box 1-4 (Interstate Corridor)',
      alarmAt: '2026-12-16T16:05',
      enrouteAt: '2026-12-16T16:06',
      onSceneAt: '2026-12-16T16:11',
      waterOnFireAt: '',
      controlledAt: '2026-12-16T16:14',
      clearedAt: '2026-12-16T16:18',
      respondingUnitIds: ['app-e1', 'app-r2'],
      respondingMemberIds: ['mem-01', 'mem-02', 'mem-06', 'mem-08'],
      commandOfficer: 'Chief Marcus Vance',
      actionsTaken: ['93 - Cancelled / Steam Confirmed'],
      narrative:
        'Dispatched for reported vehicle smoke on northbound shoulder. Confirmed overheated radiator steam; State Patrol on scene, no fire hazard. Units cleared.',
      nfpaBenchmark: 'NFPA_1710',
      status: 'COMPLETED',
      updatedAt: ts,
    },
  ];

  const preplans: TacticalPreplan[] = [
    {
      id: 'pre-01',
      stationId: 'stn-1',
      occupancyName: 'Pine Valley Timber & Truss Co.',
      address: '910 Industrial Pkwy, Pine Valley, WI',
      lat: 44.9675,
      lng: -89.6184,
      fdcLat: 44.9672,
      fdcLng: -89.6188,
      occupancyType: 'INDUSTRIAL',
      constructionType: 'Type III-B (Ordinary / Unprotected)',
      roofType: 'Bowstring Wood Truss — Early Collapse Hazard',
      floorTrussAlert: 'Slab-on-grade main mill; lightweight wood I-joist mezzanine office on Alpha side',
      stories: 1,
      sprinklered: true,
      fdcLocation: 'Alpha/Bravo corner near main office entry (2.5" Siamese)',
      knoxBoxLocation: 'Alpha side main office door, 5 ft right of frame',
      firePumpRiserRoom: 'Bravo exterior door #3 — Wet-pipe riser + 1000 GPM diesel fire pump',
      nearestHydrant: 'HYD-104: Industrial Pkwy & Mill Rd (120 ft Alpha)',
      hydrantFlowGpm: 1250,
      utilityShutoffs: 'Electric: Charlie wall exterior disconnect. Gas: Bravo side yellow bollard meter.',
      tier2HazmatNotes: 'Tier II: 2x 500-gal Propane tanks (Charlie pad), 110 gal wood-treatment solvent (Drum cage Delta).',
      hazards: ['Bowstring Truss Roof', 'Sawdust Explosion Hazard', 'Propane Forklift Cylinders (Charlie)'],
      tacticalNotes:
        'No interior roof operations once fire involves truss space. Establish defensive master streams from Ladder 1 on Alpha/Bravo corner.',
      surveyAnswers: {
        lightweightTruss: true,
        hazmatTier2: true,
        highPiledStorage: true,
        sprinklerStandpipe: true,
        firePumpRiser: true,
        knoxBoxSecurity: true,
        utilityGasElec: true,
      },
      mapPins: [
        { id: 'pp-1', iconType: 'FDC', label: 'Alpha/Bravo Siamese FDC', lat: 44.9672, lng: -89.6188, notes: '2.5" Siamese' },
        { id: 'pp-2', iconType: 'KNOX_BOX', label: 'Main Office Knox Box', lat: 44.9676, lng: -89.6181, notes: '5 ft right of Alpha door' },
        { id: 'pp-3', iconType: 'CHEMICAL_STORAGE', label: 'Propane & Solvent Drum Cage', lat: 44.9681, lng: -89.6177, notes: '2x 500-gal propane + 110-gal solvent' },
        { id: 'pp-4', iconType: 'RISER_ROOM', label: 'Bravo Door #3 Fire Pump', lat: 44.9677, lng: -89.6190, notes: '1000 GPM diesel pump' },
      ],
      mapShapes: [
        {
          id: 'ps-1',
          shapeType: 'POLYGON',
          label: 'Bowstring Truss Mill Footprint (No Roof Ops)',
          color: '#DC2626',
          points: [
            [44.9679, -89.6189],
            [44.9679, -89.6179],
            [44.9673, -89.6179],
            [44.9673, -89.6189],
          ],
          notes: 'Early collapse hazard once fire enters truss loft',
        },
        {
          id: 'ps-2',
          shapeType: 'CIRCLE',
          label: 'Propane / HazMat 100ft Exclusion Zone',
          color: '#D97706',
          points: [[44.9681, -89.6177]],
          radiusFeet: 100,
          notes: 'Maintain uphill/upwind staging',
        },
      ],
      mapMeasurements: [
        {
          id: 'pm-1',
          label: 'HYD-104 to Alpha/Bravo FDC',
          points: [
            [44.9671, -89.6194],
            [44.9672, -89.6188],
          ],
          distanceFeet: 158,
        },
      ],
      offlineCachedAt: ts,
      lastReviewedAt: '2026-11-20',
      updatedAt: ts,
    },
    {
      id: 'pre-02',
      stationId: 'stn-2',
      occupancyName: 'Westside Elementary School',
      address: '2100 Ridgeway Blvd, Pine Valley, WI',
      lat: 44.9649,
      lng: -89.6712,
      fdcLat: 44.9646,
      fdcLng: -89.6708,
      occupancyType: 'SCHOOL_ASSEMBLY',
      constructionType: 'Type II-B (Non-Combustible Masonry / Steel)',
      roofType: 'Open-Web Steel Bar Joist w/ Membrane Deck',
      floorTrussAlert: 'Precast concrete hollow-core 2nd floor deck (no combustible floor truss)',
      stories: 2,
      sprinklered: true,
      fdcLocation: 'Alpha side bus loop island, red strobe above',
      knoxBoxLocation: 'Main Vestibule Door #1 (Alpha)',
      firePumpRiserRoom: 'Delta Mechanical Room Door #7 (labeled RISER / FACP)',
      nearestHydrant: 'HYD-201: Ridgeway Blvd curb directly across main entrance (85 ft)',
      hydrantFlowGpm: 1650,
      utilityShutoffs: 'Boiler/Gas & Main Electrical Room: Delta side mechanical room Door #7.',
      tier2HazmatNotes: 'No Tier II bulk storage; standard custodial bleach/cleaners in B-wing closet.',
      hazards: ['High Occupant Load (480 students)', 'Bus Loop Apparatus Clearance', 'Solar PV Array on South Wing Roof'],
      tacticalNotes:
        'Stage Rescue 2 on bus loop; keep west lane clear for Ladder 1 aerial access to second-floor classrooms. Rally point is north athletic field.',
      surveyAnswers: {
        lightweightTruss: true,
        solarPvBess: true,
        sprinklerStandpipe: true,
        firePumpRiser: true,
        knoxBoxSecurity: true,
        utilityGasElec: true,
        lifeSafetyOccupancy: true,
      },
      mapPins: [
        { id: 'pp-5', iconType: 'FDC', label: 'Bus Loop Island FDC', lat: 44.9646, lng: -89.6708, notes: 'Red strobe mounted above' },
        { id: 'pp-6', iconType: 'STAGING', label: 'Ladder 1 Aerial Setup Pad', lat: 44.9650, lng: -89.6719, notes: 'Keep west lane clear' },
        { id: 'pp-7', iconType: 'UTILITY_SHUTOFF', label: 'Delta Mechanical / Boiler Shutoff', lat: 44.9653, lng: -89.6704, notes: 'Door #7 FACP & Gas' },
      ],
      mapShapes: [
        {
          id: 'ps-3',
          shapeType: 'POLYGON',
          label: 'Student Evacuation Rally Area',
          color: '#059669',
          points: [
            [44.9662, -89.6715],
            [44.9662, -89.6700],
            [44.9656, -89.6700],
            [44.9656, -89.6715],
          ],
          notes: 'North athletic field',
        },
      ],
      mapMeasurements: [
        {
          id: 'pm-2',
          label: 'HYD-201 to Bus Loop FDC',
          points: [
            [44.9645, -89.6718],
            [44.9646, -89.6708],
          ],
          distanceFeet: 262,
        },
      ],
      offlineCachedAt: ts,
      lastReviewedAt: '2026-12-01',
      updatedAt: ts,
    },
  ];

  const hydrants: Hydrant[] = [
    {
      id: 'hyd-101',
      stationId: 'stn-1',
      hydrantNumber: 'HYD-101',
      location: '410 Main St & Pine Ave (Front of Station 1)',
      lat: 44.9594,
      lng: -89.6296,
      flowGpm: 1750,
      nfpa291Color: computeNfpa291Color(1750),
      staticPsi: 68,
      mainSizeInches: 12,
      status: 'IN_SERVICE',
      notes: 'Primary downtown loop main — 5" Storz steamer port',
      updatedAt: ts,
    },
    {
      id: 'hyd-104',
      stationId: 'stn-1',
      hydrantNumber: 'HYD-104',
      location: '910 Industrial Pkwy & Mill Rd (Timber Co. Alpha)',
      lat: 44.9671,
      lng: -89.6194,
      flowGpm: 1250,
      nfpa291Color: computeNfpa291Color(1250),
      staticPsi: 58,
      mainSizeInches: 8,
      status: 'IN_SERVICE',
      notes: '8" dead-end industrial spur; good for single master stream',
      updatedAt: ts,
    },
    {
      id: 'hyd-201',
      stationId: 'stn-2',
      hydrantNumber: 'HYD-201',
      location: '2100 Ridgeway Blvd (Westside Elementary)',
      lat: 44.9645,
      lng: -89.6718,
      flowGpm: 1650,
      nfpa291Color: computeNfpa291Color(1650),
      staticPsi: 64,
      mainSizeInches: 12,
      status: 'IN_SERVICE',
      notes: 'High-flow Class AA hydrant across bus loop',
      updatedAt: ts,
    },
    {
      id: 'hyd-208',
      stationId: 'stn-2',
      hydrantNumber: 'HYD-208',
      location: 'County Rd K & Cedar Creek Ln (Rural Fringe)',
      lat: 44.9718,
      lng: -89.6542,
      flowGpm: 650,
      nfpa291Color: computeNfpa291Color(650),
      staticPsi: 42,
      mainSizeInches: 6,
      status: 'IN_SERVICE',
      notes: 'Class B rural edge main — request tanker shuttle on working structure fires',
      updatedAt: ts,
    },
    {
      id: 'hyd-212',
      stationId: 'stn-2',
      hydrantNumber: 'HYD-212',
      location: 'Old Mill Rd & Riverbend Trail',
      lat: 44.9532,
      lng: -89.6438,
      flowGpm: 380,
      nfpa291Color: computeNfpa291Color(380),
      staticPsi: 35,
      mainSizeInches: 4,
      status: 'OUT_OF_SERVICE',
      notes: 'Class C low-flow / stem repair scheduled by Water Dept — bagged OOS',
      updatedAt: ts,
    },
  ];

  const tacticalMarkers: TacticalMarker[] = [
    {
      id: 'mrk-01',
      stationId: 'stn-1',
      label: 'FDC — Timber & Truss Alpha/Bravo',
      markerType: 'FDC',
      lat: 44.9672,
      lng: -89.6188,
      notes: '2.5" Siamese connection near main office entry; supply from HYD-104 (120 ft).',
      updatedAt: ts,
    },
    {
      id: 'mrk-02',
      stationId: 'stn-1',
      label: 'Knox Box — Timber & Truss Main Door',
      markerType: 'KNOX_BOX',
      lat: 44.9676,
      lng: -89.6181,
      notes: '5 ft right of Alpha office entry; holds riser room & electric disconnect keys.',
      updatedAt: ts,
    },
    {
      id: 'mrk-03',
      stationId: 'stn-2',
      label: 'Dry Hydrant / Drafting Site — Cedar Creek Bridge',
      markerType: 'DRY_HYDRANT',
      lat: 44.9704,
      lng: -89.6565,
      notes: '6" NST steamer dry hydrant; year-round 1000 GPM draft for rural tanker fill.',
      updatedAt: ts,
    },
    {
      id: 'mrk-04',
      stationId: 'stn-2',
      label: 'Medical Helicopter LZ — Westside Athletic Field',
      markerType: 'LANDING_ZONE',
      lat: 44.9661,
      lng: -89.6701,
      notes: '150x150 ft clear turf north of school; watch light poles on south perimeter.',
      updatedAt: ts,
    },
  ];

  const activeDispatches: ActiveDispatch[] = [
    {
      id: 'dsp-01',
      incidentNumber: '2026-00531',
      stationId: 'stn-1',
      callType: 'Commercial Structure Fire — Smoke Showing in Mill',
      nerisTypeCode: 'FIRE_STRUCTURE',
      address: '910 Industrial Pkwy, Pine Valley, WI',
      districtZone: 'Box 1-4 (Industrial Corridor)',
      lat: 44.9675,
      lng: -89.6184,
      alarmAt: ts,
      respondingUnitIds: ['app-e1', 'app-l1', 'app-r2'],
      matchedPreplanId: 'pre-01',
      status: 'ACTIVE',
      notes: 'CAD Page: Caller reports heavy smoke from sawdust collector / truss roofline. Auto-matched Pine Valley Timber & Truss Co. preplan.',
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  const equipmentAssets: EquipmentAsset[] = [
    {
      id: 'eq-01',
      stationId: 'stn-1',
      assetTag: 'CYL-101',
      name: 'Scott 4500 PSI 45-Min Carbon SCBA Cylinder (PAK-101)',
      category: 'SCBA_CYLINDER',
      nfpaStandard: 'NFPA 1852 / DOT',
      serialNumber: 'SC-2016-88412',
      assignedType: 'APPARATUS',
      assignedApparatusId: 'app-e1',
      assignedDate: '2022-04-01',
      assignedTo: 'Engine 1 (PAK-101)',
      manufactureDate: '2016-12-01',
      endOfLifeDate: '2031-12-01',
      lastTestDate: '2021-12-20',
      nextTestDueDate: offsetDateIso(14),
      testFrequencyLabel: '5-Yr Hydro Test / 15-Yr EOL',
      complianceOfficerId: 'mem-02',
      status: 'DUE_SOON',
      notes: '5-year hydrostatic retest due within 30 days.',
      updatedAt: ts,
    },
    {
      id: 'eq-02',
      stationId: 'stn-1',
      assetTag: 'PPE-112',
      name: 'Globe GXtreme Structural Bunker Coat & Pants',
      category: 'BUNKER_GEAR',
      nfpaStandard: 'NFPA 1851',
      serialNumber: 'GL-2017-4410',
      assignedType: 'MEMBER',
      assignedMemberId: 'mem-04',
      assignedDate: '2020-06-15',
      assignedTo: 'Engineer Hannah Lindqvist',
      manufactureDate: '2017-01-15',
      endOfLifeDate: '2027-01-15',
      lastTestDate: '2025-11-10',
      nextTestDueDate: offsetDateIso(-12),
      testFrequencyLabel: 'Annual Advanced Inspection / 10-Yr EOL',
      complianceOfficerId: 'mem-02',
      status: 'OVERDUE',
      notes: 'Annual advanced inspection overdue; approaching 10-year NFPA 1851 mandatory retirement.',
      updatedAt: ts,
    },
    {
      id: 'eq-03',
      stationId: 'stn-1',
      assetTag: 'HOSE-E1-175',
      name: '1-3/4" Attack Crosslay Hose Inventory (600 ft)',
      category: 'FIRE_HOSE',
      nfpaStandard: 'NFPA 1962',
      serialNumber: 'KH-2022-E1',
      assignedType: 'APPARATUS',
      assignedApparatusId: 'app-e1',
      assignedDate: '2022-04-01',
      assignedTo: 'Engine 1',
      manufactureDate: '2022-03-01',
      endOfLifeDate: '2037-03-01',
      lastTestDate: '2026-05-15',
      nextTestDueDate: '2027-05-15',
      testFrequencyLabel: 'Annual 300 PSI Service Test',
      complianceOfficerId: 'mem-01',
      status: 'COMPLIANT',
      notes: 'Passed annual 300 PSI hydrostatic service test.',
      updatedAt: ts,
    },
    {
      id: 'eq-04',
      stationId: 'stn-1',
      assetTag: 'LAD-E1-SET',
      name: 'Duo-Safety 24ft Ext / 14ft Roof / 10ft Attic Ladders',
      category: 'GROUND_LADDER',
      nfpaStandard: 'NFPA 1932',
      serialNumber: 'DS-2020-104',
      assignedType: 'APPARATUS',
      assignedApparatusId: 'app-e1',
      assignedDate: '2022-04-01',
      assignedTo: 'Engine 1',
      manufactureDate: '2020-02-01',
      endOfLifeDate: '2040-02-01',
      lastTestDate: '2026-01-05',
      nextTestDueDate: offsetDateIso(20),
      testFrequencyLabel: 'Annual Service & Heat Sensor Test',
      complianceOfficerId: 'mem-02',
      status: 'DUE_SOON',
      notes: 'Schedule third-party NFPA 1932 ground ladder test.',
      updatedAt: ts,
    },
    {
      id: 'eq-05',
      stationId: 'stn-2',
      assetTag: 'DET-R2-01',
      name: 'MSA Altair 5X Portable Multi-Gas Detector',
      category: 'GAS_MONITOR',
      detectorSubtype: '5-Gas HazMat (O2 / LEL / CO / H2S + PID / VOC)',
      nfpaStandard: 'OSHA / NFPA 1404',
      serialNumber: 'MSA-2023-991',
      assignedType: 'MEMBER',
      assignedMemberId: 'mem-05',
      assignedDate: '2023-07-01',
      assignedTo: 'Engineer Carlos Mendoza',
      manufactureDate: '2023-06-01',
      endOfLifeDate: '2028-06-01',
      lastTestDate: '2026-10-01',
      nextTestDueDate: '2027-04-01',
      testFrequencyLabel: 'Semi-Annual Sensor Calibration & Bump Test',
      complianceOfficerId: 'mem-03',
      status: 'COMPLIANT',
      notes: 'Bump test & O2/LEL/CO/H2S/PID sensor calibration verified.',
      updatedAt: ts,
    },
  ];

  const vehicleServiceLogs: VehicleServiceLog[] = [
    {
      id: 'vsl-01',
      apparatusId: 'app-e1',
      stationId: 'stn-1',
      serviceType: 'OIL_CHANGE',
      serviceDate: '2026-09-10',
      mileageAtService: 25200,
      engineHoursAtService: 1920.0,
      nextDueDate: '2027-03-10',
      nextDueMileage: 30200,
      vendor: 'Station Fleet Shop',
      costUsd: 420,
      performedBy: 'Badger EVT Tech',
      notes: 'Full synthetic 15W-40 oil, fuel filters, air dryer cartridge.',
      updatedAt: ts,
    },
    {
      id: 'vsl-02',
      apparatusId: 'app-e1',
      stationId: 'stn-1',
      serviceType: 'PUMP_TEST',
      serviceDate: '2026-06-18',
      mileageAtService: 23800,
      engineHoursAtService: 1810.4,
      nextDueDate: '2027-06-18',
      vendor: 'Midwest Pump Testing LLC',
      costUsd: 650,
      performedBy: 'UL Certified EVT',
      notes: 'Passed NFPA 1911 1500 GPM @ 150/200/250 PSI annual pump certification.',
      updatedAt: ts,
    },
    {
      id: 'vsl-03',
      apparatusId: 'app-l1',
      stationId: 'stn-1',
      serviceType: 'TIRES',
      serviceDate: '2019-11-01',
      mileageAtService: 1200,
      engineHoursAtService: 110.0,
      nextDueDate: '2026-11-01',
      vendor: 'Commercial Tire & Fleet',
      costUsd: 4800,
      performedBy: 'Fleet Vendor',
      notes: 'Steer & tandem drive Michelin tires installed — OVERDUE 7-year NFPA 1911 tire age replacement!',
      updatedAt: ts,
    },
    {
      id: 'vsl-04',
      apparatusId: 'app-l1',
      stationId: 'stn-1',
      serviceType: 'AERIAL_NDT',
      serviceDate: '2026-05-02',
      mileageAtService: 18400,
      engineHoursAtService: 1510.0,
      nextDueDate: '2027-05-02',
      vendor: 'UL Aerial Inspection Services',
      costUsd: 1850,
      performedBy: 'UL Inspector',
      notes: 'Annual NFPA 1911 aerial waterway, hydraulic & structural NDT passed.',
      updatedAt: ts,
    },
  ];

  const trainingCourses: TrainingCourse[] = [
    {
      id: 'crs-01',
      title: 'NFPA 1852 SCBA Care, Donning & Emergency Procedures',
      category: 'TCFP_CE',
      format: 'PPTX',
      ceHours: 2,
      requiredAnnual: true,
      fileName: 'NFPA-1852-SCBA-Annual-Refresher.pptx',
      description: 'Annual TCFP/ISO mandatory SCBA refresher slide deck covering PAK checks, PASS alarms, and RIT air transfer.',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'crs-02',
      title: 'Pump Hydraulics & Relay Supply Operations (SCORM 1.2)',
      category: 'DRIVER_PUMP',
      format: 'SCORM',
      ceHours: 4,
      requiredAnnual: true,
      fileName: 'Pump-Hydraulics-Relay-SCORM12.zip',
      description: 'Interactive SCORM module covering friction loss, NFPA 291 hydrant supply, and drafting.',
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'crs-03',
      title: 'Outside Training: TEEX / State Live Fire or HazMat Refresher',
      category: 'HAZMAT',
      format: 'OUTSIDE_CERT',
      ceHours: 8,
      requiredAnnual: false,
      description: 'Upload completion certificate from TEEX, county academy, or accredited outside CE provider.',
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  const trainingAssignments: TrainingAssignment[] = [
    {
      id: 'ta-01',
      courseId: 'crs-01',
      memberId: 'mem-02',
      stationId: 'stn-1',
      assignedDate: offsetDateIso(-45),
      dueDate: offsetDateIso(-5),
      status: 'COMPLETED',
      completedDate: offsetDateIso(-10),
      notes: 'Completed in station classroom.',
      updatedAt: ts,
    },
    {
      id: 'ta-02',
      courseId: 'crs-01',
      memberId: 'mem-04',
      stationId: 'stn-1',
      assignedDate: offsetDateIso(-40),
      dueDate: offsetDateIso(-7),
      status: 'ASSIGNED',
      notes: 'Overdue annual SCBA refresher.',
      updatedAt: ts,
    },
    {
      id: 'ta-03',
      courseId: 'crs-02',
      memberId: 'mem-05',
      stationId: 'stn-2',
      assignedDate: offsetDateIso(-20),
      dueDate: offsetDateIso(15),
      status: 'ASSIGNED',
      notes: 'Driver/Pump operator annual CE requirement.',
      updatedAt: ts,
    },
    {
      id: 'ta-04',
      courseId: 'crs-03',
      memberId: 'mem-03',
      stationId: 'stn-2',
      assignedDate: offsetDateIso(-60),
      dueDate: offsetDateIso(30),
      status: 'COMPLETED',
      completedDate: offsetDateIso(-18),
      certificateFileName: 'Lt-Holloway-TEEX-HazMat-8hr.pdf',
      notes: 'Verified outside completion certificate uploaded.',
      updatedAt: ts,
    },
  ];

  const shiftLogs: ShiftLogEntry[] = [
    {
      id: 'slog-01',
      stationId: 'stn-1',
      date: today,
      shiftLabel: 'Day Shift (0700–1900)',
      loggedBy: 'Captain Elena Kowalski',
      dutiesCompleted: [
        'Apparatus Bay Washed & Swept',
        'Vehicles Washed & Wiped Down',
        'Fuel, DEF & Water Tanks Verified',
        'Living Quarters & Kitchen Cleaned',
      ],
      generalNotes:
        'Engine 1 daily check passed with zero deficiencies. Ladder 1 R3 compartment latch ticket logged for shop. Oncoming night shift: please rotate spare SCBA bottles on cascade rack.',
      callsSummary: '1 Structure Fire (#2026-00418 — 724 Oakridge Dr, E-1 & L-1).',
      incidentIds: ['inc-01'],
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  const hoseTestLogs: HoseTestRecord[] = [
    {
      id: 'ht-01',
      stationId: 'stn-1',
      apparatusId: 'app-e1',
      hoseId: 'H-175-01',
      diameterInches: '1.75',
      lengthFt: 50,
      couplingType: '1.5" NST',
      testDate: '2026-05-15',
      testPsi: 300,
      result: 'PASS',
      testedBy: 'Engineer Hannah Lindqvist',
      updatedAt: ts,
    },
    {
      id: 'ht-02',
      stationId: 'stn-1',
      apparatusId: 'app-e1',
      hoseId: 'H-175-02',
      diameterInches: '1.75',
      lengthFt: 50,
      couplingType: '1.5" NST',
      testDate: '2026-05-15',
      testPsi: 300,
      result: 'PASS',
      testedBy: 'Engineer Hannah Lindqvist',
      updatedAt: ts,
    },
    {
      id: 'ht-03',
      stationId: 'stn-1',
      apparatusId: 'app-e1',
      hoseId: 'H-500-01',
      diameterInches: '5.0',
      lengthFt: 100,
      couplingType: '5" Storz',
      testDate: '2026-05-15',
      testPsi: 200,
      result: 'PASS',
      testedBy: 'Captain Elena Kowalski',
      updatedAt: ts,
    },
    {
      id: 'ht-04',
      stationId: 'stn-2',
      apparatusId: 'app-b2',
      hoseId: 'H-175-09',
      diameterInches: '1.75',
      lengthFt: 50,
      couplingType: '1.5" NST',
      testDate: '2026-05-18',
      testPsi: 300,
      result: 'FAIL',
      failureReason: 'Pinhole jacket leak 8ft from male coupling — tagged OOS',
      testedBy: 'Lieutenant Derrick Holloway',
      updatedAt: ts,
    },
  ];

  return {
    settings,
    stations,
    apparatus,
    members,
    truckCheckSubmissions,
    workOrders,
    shiftAssignments,
    shiftSwaps,
    attendanceExceptions,
    notificationLogs,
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
  };
}

export async function seedIfEmpty(): Promise<boolean> {
  const existingSettings = await db.departmentSettings.count();
  const existingStations = await db.stations.count();
  const seed = buildDemoSeedData();

  if (existingSettings === 0 && existingStations === 0) {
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
        db.notificationLogs,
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
      ],
      async () => {
        await db.departmentSettings.put(seed.settings);
        await db.stations.bulkPut(seed.stations);
        await db.apparatus.bulkPut(seed.apparatus);
        await db.members.bulkPut(seed.members);
        await db.truckCheckSubmissions.bulkPut(seed.truckCheckSubmissions);
        await db.workOrders.bulkPut(seed.workOrders);
        await db.shiftAssignments.bulkPut(seed.shiftAssignments);
        await db.shiftSwaps.bulkPut(seed.shiftSwaps);
        await db.attendanceExceptions.bulkPut(seed.attendanceExceptions);
        await db.notificationLogs.bulkPut(seed.notificationLogs);
        await db.incidents.bulkPut(seed.incidents);
        await db.preplans.bulkPut(seed.preplans);
        await db.hydrants.bulkPut(seed.hydrants);
        await db.tacticalMarkers.bulkPut(seed.tacticalMarkers);
        await db.activeDispatches.bulkPut(seed.activeDispatches);
        await db.equipmentAssets.bulkPut(seed.equipmentAssets);
        await db.vehicleServiceLogs.bulkPut(seed.vehicleServiceLogs);
        await db.trainingCourses.bulkPut(seed.trainingCourses);
        await db.trainingAssignments.bulkPut(seed.trainingAssignments);
        await db.shiftLogs.bulkPut(seed.shiftLogs);
        await db.hoseTestLogs.bulkPut(seed.hoseTestLogs);
      }
    );
    return true;
  }

  // Upgrade path for existing browsers moving to v7 (Mini-LMS, Shift Logs, Hose Tests, NERIS Responders)
  const [existingCourses, existingShiftLogs, existingHose] = await Promise.all([
    db.trainingCourses.count(),
    db.shiftLogs.count(),
    db.hoseTestLogs.count(),
  ]);

  if (existingCourses === 0 && existingShiftLogs === 0 && existingHose === 0) {
    await db.transaction(
      'rw',
      [db.trainingCourses, db.trainingAssignments, db.shiftLogs, db.hoseTestLogs, db.incidents],
      async () => {
        await db.trainingCourses.bulkPut(seed.trainingCourses);
        await db.trainingAssignments.bulkPut(seed.trainingAssignments);
        await db.shiftLogs.bulkPut(seed.shiftLogs);
        await db.hoseTestLogs.bulkPut(seed.hoseTestLogs);
        for (const inc of seed.incidents) {
          const cur = await db.incidents.get(inc.id);
          if (cur && !cur.respondingMemberIds) {
            await db.incidents.put({ ...cur, respondingMemberIds: inc.respondingMemberIds });
          }
        }
      }
    );
  }

  // Backfill expanded demo incidents for Call Analysis & City Council reporting if only the original 2 exist
  const existingIncidentCount = await db.incidents.count();
  if (existingIncidentCount <= 2) {
    await db.transaction('rw', [db.incidents], async () => {
      for (const inc of seed.incidents) {
        const cur = await db.incidents.get(inc.id);
        if (!cur) {
          await db.incidents.put(inc);
        }
      }
    });
  }

  // Backfill NFPA 1620 surveyAnswers on seeded demo preplans if missing
  const pre01 = await db.preplans.get('pre-01');
  if (pre01 && !pre01.surveyAnswers) {
    await db.transaction('rw', [db.preplans], async () => {
      for (const p of seed.preplans) {
        const cur = await db.preplans.get(p.id);
        if (cur && !cur.surveyAnswers && p.surveyAnswers) {
          await db.preplans.put({ ...cur, surveyAnswers: p.surveyAnswers });
        }
      }
    });
  }

  // Upgrade path for existing browsers moving to v6 (SCBA PAKs + NFPA Equipment PM + Vehicle Service History)
  const [existingEquip, existingService, firstRig] = await Promise.all([
    db.equipmentAssets.count(),
    db.vehicleServiceLogs.count(),
    db.apparatus.get('app-e1'),
  ]);

  if (existingEquip === 0 && existingService === 0) {
    await db.transaction(
      'rw',
      [db.apparatus, db.equipmentAssets, db.vehicleServiceLogs],
      async () => {
        if (firstRig && !firstRig.assignedScbaPaks) {
          for (const rig of seed.apparatus) {
            const cur = await db.apparatus.get(rig.id);
            if (cur && !cur.assignedScbaPaks) {
              await db.apparatus.put({
                ...cur,
                assignedScbaPaks: rig.assignedScbaPaks,
                tireInstalledDate: rig.tireInstalledDate,
                lastOilChangeDate: rig.lastOilChangeDate,
                lastOilChangeMileage: rig.lastOilChangeMileage,
                oilChangeIntervalMiles: rig.oilChangeIntervalMiles,
              });
            }
          }
        }
        await db.equipmentAssets.bulkPut(seed.equipmentAssets);
        await db.vehicleServiceLogs.bulkPut(seed.vehicleServiceLogs);
      }
    );
  }

  // Upgrade path for existing local IndexedDB instances moving to v5 (spatial coordinates + tactical markers + active dispatch)
  const [existingMarkers, existingDispatches, firstStn] = await Promise.all([
    db.tacticalMarkers.count(),
    db.activeDispatches.count(),
    db.stations.get('stn-1'),
  ]);

  if (existingMarkers === 0 && existingDispatches === 0) {
    await db.transaction(
      'rw',
      [db.stations, db.preplans, db.hydrants, db.tacticalMarkers, db.activeDispatches],
      async () => {
        // Backfill demo lat/lng onto existing seeded stations/preplans/hydrants if missing
        if (firstStn && typeof firstStn.lat !== 'number') {
          for (const stn of seed.stations) {
            const cur = await db.stations.get(stn.id);
            if (cur && typeof cur.lat !== 'number') {
              await db.stations.put({ ...cur, lat: stn.lat, lng: stn.lng });
            }
          }
          for (const pre of seed.preplans) {
            const cur = await db.preplans.get(pre.id);
            if (cur && typeof cur.lat !== 'number') {
              await db.preplans.put({
                ...cur,
                lat: pre.lat,
                lng: pre.lng,
                fdcLat: pre.fdcLat,
                fdcLng: pre.fdcLng,
                mapPins: cur.mapPins ?? pre.mapPins,
                mapShapes: cur.mapShapes ?? pre.mapShapes,
                mapMeasurements: cur.mapMeasurements ?? pre.mapMeasurements,
              });
            }
          }
          for (const hyd of seed.hydrants) {
            const cur = await db.hydrants.get(hyd.id);
            if (cur && typeof cur.lat !== 'number') {
              await db.hydrants.put({ ...cur, lat: hyd.lat, lng: hyd.lng });
            }
          }
        }
        await db.tacticalMarkers.bulkPut(seed.tacticalMarkers);
        await db.activeDispatches.bulkPut(seed.activeDispatches);
      }
    );
  }

  return false;
}

export async function resetDemoData(): Promise<void> {
  const seed = buildDemoSeedData();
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
      db.notificationLogs,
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
      await db.notificationLogs.clear();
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

      await db.departmentSettings.put(seed.settings);
      await db.stations.bulkPut(seed.stations);
      await db.apparatus.bulkPut(seed.apparatus);
      await db.members.bulkPut(seed.members);
      await db.truckCheckSubmissions.bulkPut(seed.truckCheckSubmissions);
      await db.workOrders.bulkPut(seed.workOrders);
      await db.shiftAssignments.bulkPut(seed.shiftAssignments);
      await db.shiftSwaps.bulkPut(seed.shiftSwaps);
      await db.attendanceExceptions.bulkPut(seed.attendanceExceptions);
      await db.notificationLogs.bulkPut(seed.notificationLogs);
      await db.incidents.bulkPut(seed.incidents);
      await db.preplans.bulkPut(seed.preplans);
      await db.hydrants.bulkPut(seed.hydrants);
      await db.tacticalMarkers.bulkPut(seed.tacticalMarkers);
      await db.activeDispatches.bulkPut(seed.activeDispatches);
      await db.equipmentAssets.bulkPut(seed.equipmentAssets);
      await db.vehicleServiceLogs.bulkPut(seed.vehicleServiceLogs);
      await db.trainingCourses.bulkPut(seed.trainingCourses);
      await db.trainingAssignments.bulkPut(seed.trainingAssignments);
      await db.shiftLogs.bulkPut(seed.shiftLogs);
      await db.hoseTestLogs.bulkPut(seed.hoseTestLogs);
    }
  );
}
