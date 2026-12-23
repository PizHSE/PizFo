export type ApparatusStatus = 'IN_SERVICE' | 'LIMITED_SERVICE' | 'OUT_OF_SERVICE';

export type ApparatusType =
  | 'ENGINE'
  | 'LADDER'
  | 'RESCUE'
  | 'BRUSH'
  | 'TANKER'
  | 'COMMAND'
  | 'MEDIC'
  | 'UTILITY';

export type Qualification =
  | 'OFFICER'
  | 'DRIVER_PUMP'
  | 'DRIVER_AERIAL'
  | 'FF_BLS'
  | 'FF_EMT'
  | 'PARAMEDIC'
  | 'HAZMAT_TECH'
  | 'RESCUE_TECH'
  | 'ADMIN';

export type MemberRole = 'ADMIN' | 'OFFICER' | 'FIREFIGHTER';

export type NotificationPreference = 'EMAIL' | 'PUSH' | 'BOTH' | 'NONE';

export interface DepartmentSettings {
  id: string; // singleton 'default'
  departmentName: string;
  fdid: string;
  state: string;
  city: string;
  timezone: string;
  shiftPattern: string;
  autoApproveRoutineSwaps?: boolean;
  notificationWebhookUrl?: string;
  nerisRequiredFields?: string[];
  updatedAt: string;
}

export interface Station {
  id: string;
  stationNumber: string;
  name: string;
  address: string;
  lat?: number;
  lng?: number;
  minStaffing: number;
  activeStaffing: number;
  isActive: boolean;
  updatedAt: string;
}

export interface CustomCompartmentZone {
  id: string;
  label: string;
  short: string;
  x: number; // SVG viewBox 0..460
  y: number; // SVG viewBox 0..220
  width: number;
  height: number;
  stagingGuide: string;
}

export interface AssignedScbaPak {
  id: string;
  pakNumber: string; // e.g., PAK-101 (Texas TCFP individual notation)
  seatPosition: string; // e.g., Officer Seat, Jump Seat 1
  cylinderSerial?: string;
}

export interface Apparatus {
  id: string;
  stationId: string;
  unitDesignator: string;
  radioId: string;
  type: ApparatusType;
  makeModel: string;
  year: number;
  status: ApparatusStatus;
  statusNote: string;
  mileage: number;
  engineHours: number;
  pumpHours: number;
  openDeficiencies: number;
  isFrontLine: boolean;
  customLayoutZones?: CustomCompartmentZone[];
  assignedScbaPaks?: AssignedScbaPak[];
  tireInstalledDate?: string; // NFPA 1911 7-year tire life tracking
  lastOilChangeDate?: string;
  lastOilChangeMileage?: number;
  oilChangeIntervalMiles?: number;
  updatedAt: string;
}

export interface Member {
  id: string;
  firstName: string;
  lastName: string;
  badgeNumber: string;
  rank: string;
  seniorityRank: number; // 1 = highest seniority
  role: MemberRole;
  stationId: string;
  qualifications: Qualification[];
  pin: string; // 4-digit station kiosk PIN
  weeklyHourCap: number;
  scheduledHoursThisWeek: number;
  onDuty: boolean;
  isActive: boolean;
  email?: string;
  notificationPreference?: NotificationPreference;
  updatedAt: string;
}

// ---------- Module 1: Apparatus Checks (NFPA 1911 + Interactive Compartment Staging) ----------

export type CompartmentZone =
  | 'CAB_CHASSIS'
  | 'PUMP_PANEL'
  | 'DRIVER_SIDE'
  | 'OFFICER_SIDE'
  | 'REAR_HOSEBED'
  | 'ROOF_LADDERS';

export type CheckItemStatus = 'PASS' | 'DEFICIENT' | 'NA';

export interface CheckItemResult {
  id: string;
  zone: string; // CompartmentZone or custom zone id
  category: 'CAB_CHASSIS' | 'PUMP_AERIAL' | 'SCBA_PPE' | 'COMPARTMENTS' | 'LIGHTS_COMMS' | 'BLS_SEAL';
  label: string;
  status: CheckItemStatus;
  note: string;
}

export interface ScbaPakCheckEntry {
  seatPosition: string;
  defaultPakNumber: string;
  inspectedPakNumber: string; // Editable override for Texas TCFP compliance
  psi: number;
  passDeviceOk: boolean;
  status: 'PASS' | 'DEFICIENT';
  note: string;
}

export interface CompartmentConfig {
  id: string; // `${apparatusId}::${zone}`
  apparatusId: string;
  zone: string;
  stagingPhotoUrl: string; // data URL or empty for tactical schematic default
  stagingNotes: string;
  updatedAt: string;
}

export interface TruckCheckSubmission {
  id: string;
  apparatusId: string;
  stationId: string;
  inspectorMemberId: string;
  inspectorName: string;
  checkType: 'DAILY' | 'WEEKLY' | 'POST_INCIDENT';
  submittedAt: string;
  mileage: number;
  engineHours: number;
  pumpHours: number;
  fuelLevelPct: number;
  waterTankPct: number;
  items: CheckItemResult[];
  scbaInspections?: ScbaPakCheckEntry[];
  deficiencyCount: number;
  overallStatus: 'PASSED' | 'DEFICIENCIES_LOGGED';
  updatedAt: string;
}

// ---------- Module 2B: NFPA Equipment PM / Lifecycle & Vehicle Service History ----------

export type EquipmentCategory =
  | 'SCBA_CYLINDER'
  | 'SCBA_PACK'
  | 'BUNKER_GEAR'
  | 'FIRE_HOSE'
  | 'GROUND_LADDER'
  | 'HAZMAT_GEAR'
  | 'EXTRICATION_RESCUE'
  | 'GAS_MONITOR';

export interface EquipmentAsset {
  id: string;
  stationId: string;
  assetTag: string; // e.g., CYL-101, PPE-04, HOSE-E1-175
  name: string;
  category: EquipmentCategory;
  detectorSubtype?: string; // Finite selection when category === 'GAS_MONITOR'
  nfpaStandard: string; // e.g., NFPA 1852, NFPA 1851, NFPA 1962, NFPA 1932
  serialNumber: string;
  assignedType?: 'APPARATUS' | 'MEMBER' | 'STATION';
  assignedMemberId?: string;
  assignedApparatusId?: string;
  assignedDate?: string; // YYYY-MM-DD date of assignment
  assignedTo: string; // Display label (Apparatus designator or Member name)
  manufactureDate: string; // YYYY-MM-DD
  endOfLifeDate: string; // YYYY-MM-DD (e.g., 10 yr PPE, 15 yr SCBA bottle)
  lastTestDate: string; // YYYY-MM-DD
  nextTestDueDate: string; // YYYY-MM-DD (annual inspection / 5-yr hydro)
  testFrequencyLabel: string; // e.g., "5-Yr Hydro / Annual Flow"
  complianceOfficerId: string; // Member responsible for compliance notifications
  status: 'COMPLIANT' | 'DUE_SOON' | 'OVERDUE' | 'RETIRED';
  notes: string;
  updatedAt: string;
}

export type VehicleServiceType =
  | 'OIL_CHANGE'
  | 'TIRES'
  | 'PUMP_TEST'
  | 'AERIAL_NDT'
  | 'BRAKES_DOT'
  | 'FLUIDS_COOLANT'
  | 'REPAIR';

export interface VehicleServiceLog {
  id: string;
  apparatusId: string;
  stationId: string;
  serviceType: VehicleServiceType;
  serviceDate: string; // YYYY-MM-DD
  mileageAtService: number;
  engineHoursAtService: number;
  nextDueDate?: string; // YYYY-MM-DD
  nextDueMileage?: number;
  vendor: string;
  costUsd?: number;
  performedBy: string;
  notes: string;
  updatedAt: string;
}

// ---------- Module 2: Maintenance & Work Orders ----------

export type WorkOrderCategory =
  | 'ENGINE_DRIVETRAIN'
  | 'PUMP_AERIAL'
  | 'ELECTRICAL_LIGHTS'
  | 'SCBA_EQUIPMENT'
  | 'BODY_COMPARTMENT'
  | 'PM_SERVICE';

export type WorkOrderPriority = 'CRITICAL_OOS' | 'HIGH' | 'ROUTINE';

export type WorkOrderStatus = 'OPEN' | 'IN_PROGRESS' | 'AWAITING_PARTS' | 'RESOLVED';

export interface WorkOrder {
  id: string;
  apparatusId: string;
  stationId: string;
  title: string;
  description: string;
  category: WorkOrderCategory;
  priority: WorkOrderPriority;
  status: WorkOrderStatus;
  reportedBy: string;
  assignedVendor: string;
  sourceCheckId?: string;
  createdAt: string;
  resolvedAt?: string;
  updatedAt: string;
}

// ---------- Module 3: Part-Time Scheduling, Shift Swaps & Exception-Based Attendance ----------

export type ShiftSlot = 'DAY_0700_1900' | 'NIGHT_1900_0700' | 'FULL_24H';

export interface ShiftAssignment {
  id: string;
  stationId: string;
  date: string; // YYYY-MM-DD
  shiftSlot: ShiftSlot;
  hours: number;
  memberId: string | null;
  requiredQualification: Qualification;
  status: 'SCHEDULED' | 'OPEN_BID' | 'COMPLETED';
  notes: string;
  updatedAt: string;
}

export type SwapType = 'DIRECT_SWAP' | 'OPEN_GIVEAWAY';

export type ShiftSwapStatus =
  | 'OPEN_FOR_SWAP'
  | 'ACCEPTED_BY_PEER'
  | 'APPROVED_BY_OFFICER'
  | 'DENIED';

export interface ShiftSwap {
  id: string;
  shiftAssignmentId: string;
  stationId: string;
  date: string;
  shiftSlot: ShiftSlot;
  hours: number;
  requiredQualification: Qualification;
  swapType: SwapType;
  proposingMemberId: string;
  targetMemberId: string | null; // for DIRECT_SWAP
  tradeDate: string; // proposed return trade date for DIRECT_SWAP
  claimingMemberId: string | null;
  status: ShiftSwapStatus;
  overCapWarning: boolean;
  notes: string;
  officerNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type AttendanceExceptionType =
  | 'LATE'
  | 'EARLY_RELIEF'
  | 'HOLDOVER_OT'
  | 'LEAVE'
  | 'APPROVED_SWAP';

export interface AttendanceException {
  id: string;
  shiftAssignmentId: string;
  memberId: string;
  stationId: string;
  date: string;
  exceptionType: AttendanceExceptionType;
  hoursDelta: number; // e.g., +2 for holdover OT, -1 for late/early relief
  notes: string;
  loggedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type NotificationEventType =
  | 'OPEN_SHIFT_POSTED'
  | 'SWAP_POSTED'
  | 'SWAP_ACCEPTED'
  | 'SWAP_APPROVED'
  | 'SWAP_DENIED'
  | 'SENIORITY_DRAFT_TURN'
  | 'CAD_DISPATCH_ALERT'
  | 'COMPLIANCE_EXPIRATION_ALERT'
  | 'TRAINING_OVERDUE_ALERT';

export interface NotificationLog {
  id: string;
  eventType: NotificationEventType;
  recipientSummary: string;
  channels: ('EMAIL' | 'PUSH')[];
  title: string;
  body: string;
  status: 'DELIVERED_LOCAL' | 'DISPATCHED_WEBHOOK' | 'PUSH_SENT';
  createdAt: string;
}

// ---------- Module 4: NERIS Incidents (Non-PHI) ----------

export type NerisIncidentType =
  | 'FIRE_STRUCTURE'
  | 'FIRE_WILDLAND'
  | 'FIRE_VEHICLE'
  | 'FIRE_RUBBISH'
  | 'RESCUE_MVC'
  | 'RESCUE_TECH'
  | 'HAZMAT_GAS'
  | 'SERVICE_LIFT_ASSIST'
  | 'GOOD_INTENT_CANCELLED'
  | 'FALSE_ALARM_MALFUNCTION'
  | 'EMS_ASSIST'
  | 'SERVICE_ALARM';

export interface NerisIncident {
  id: string;
  incidentNumber: string;
  stationId: string;
  nerisTypeCode: NerisIncidentType;
  dispositionCode?: string;
  locationAddress: string;
  districtZone: string;
  alarmAt: string;
  enrouteAt: string;
  onSceneAt: string;
  waterOnFireAt?: string;
  controlledAt: string;
  clearedAt: string;
  respondingUnitIds: string[];
  respondingMemberIds?: string[];
  commandOfficer: string;
  actionsTaken: string[];
  narrative: string;
  nfpaBenchmark?: 'NFPA_1710' | 'NFPA_1720';
  status: 'ACTIVE' | 'DRAFT' | 'COMPLETED' | 'FINALIZED';
  updatedAt: string;
}

// ---------- Module 5: Tactical Preplans (NFPA 1620) & NFPA 291 Hydrants ----------

export type OccupancyType =
  | 'COMMERCIAL'
  | 'INDUSTRIAL'
  | 'SCHOOL_ASSEMBLY'
  | 'MULTIFAMILY'
  | 'HEALTHCARE'
  | 'AGRICULTURAL';

export type PreplanPinType =
  | 'FDC'
  | 'HYDRANT'
  | 'CHEMICAL_STORAGE'
  | 'KNOX_BOX'
  | 'RISER_ROOM'
  | 'UTILITY_SHUTOFF'
  | 'ROOF_ACCESS'
  | 'STAGING'
  | 'COLLAPSE_ZONE'
  | 'SOLAR_BESS'
  | 'BASEMENT_ACCESS'
  | 'LIFE_SAFETY';

export interface PreplanMapPin {
  id: string;
  iconType: PreplanPinType;
  label: string;
  lat: number;
  lng: number;
  notes?: string;
}

export interface PreplanMapShape {
  id: string;
  shapeType: 'POLYGON' | 'CIRCLE';
  label: string;
  color: string;
  points: [number, number][]; // [lat, lng] vertices (or single [lat, lng] center for CIRCLE)
  radiusFeet?: number;
  notes?: string;
}

export interface PreplanMeasurement {
  id: string;
  label: string;
  points: [number, number][];
  distanceFeet: number;
}

export type PreplanAttachmentCategory =
  | 'ERP'
  | 'BESS_UL9540A'
  | 'SDS_TIER2'
  | 'FLOORPLAN'
  | 'PHOTO'
  | 'OTHER';

export interface PreplanAttachment {
  id: string;
  fileName: string;
  category: PreplanAttachmentCategory;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  uploadedAt: string;
  uploadedBy?: string;
  notes?: string;
}

export interface TacticalPreplan {
  id: string;
  stationId: string;
  occupancyName: string;
  address: string;
  lat?: number;
  lng?: number;
  fdcLat?: number;
  fdcLng?: number;
  occupancyType: OccupancyType;
  constructionType: string;
  roofType: string;
  floorTrussAlert?: string;
  stories: number;
  sprinklered: boolean;
  fdcLocation: string;
  knoxBoxLocation: string;
  firePumpRiserRoom?: string;
  nearestHydrant: string;
  hydrantFlowGpm: number;
  utilityShutoffs: string;
  tier2HazmatNotes?: string;
  hazards: string[];
  tacticalNotes: string;
  surveyAnswers?: Record<string, boolean>;
  attachments?: PreplanAttachment[];
  photoDataUrl?: string;
  mapPins?: PreplanMapPin[];
  mapShapes?: PreplanMapShape[];
  mapMeasurements?: PreplanMeasurement[];
  offlineCachedAt?: string;
  lastReviewedAt: string;
  updatedAt: string;
}

export type Nfpa291Color = 'BLUE' | 'GREEN' | 'ORANGE' | 'RED';

export interface Hydrant {
  id: string;
  stationId: string;
  hydrantNumber: string;
  location: string;
  lat?: number;
  lng?: number;
  flowGpm: number;
  nfpa291Color: Nfpa291Color;
  staticPsi: number;
  mainSizeInches: number;
  status: 'IN_SERVICE' | 'OUT_OF_SERVICE';
  notes: string;
  updatedAt: string;
}

// ---------- Module 6: Active CAD Dispatch & Tactical Map Markers ----------

export type TacticalMarkerType =
  | 'FDC'
  | 'KNOX_BOX'
  | 'DRY_HYDRANT'
  | 'DRAFTING_SITE'
  | 'HAZMAT_STORAGE'
  | 'LANDING_ZONE'
  | 'ACCESS_GATE';

export interface TacticalMarker {
  id: string;
  stationId: string;
  label: string;
  markerType: TacticalMarkerType;
  lat: number;
  lng: number;
  notes: string;
  updatedAt: string;
}

export interface ActiveDispatch {
  id: string;
  incidentNumber: string;
  stationId: string;
  callType: string;
  nerisTypeCode: NerisIncidentType;
  address: string;
  districtZone: string;
  lat: number;
  lng: number;
  alarmAt: string;
  respondingUnitIds: string[];
  matchedPreplanId: string | null;
  status: 'ACTIVE' | 'ENROUTE' | 'ON_SCENE' | 'CLEARED';
  notes: string;
  rawPayload?: string;
  createdAt: string;
  updatedAt: string;
}

// ---------- Module 7: Mini-LMS & CE Training Compliance ----------

export type TrainingFormat = 'PPTX' | 'SCORM' | 'PDF' | 'OUTSIDE_CERT';

export type TrainingCategory =
  | 'ISO_FIRE'
  | 'DRIVER_PUMP'
  | 'OFFICER'
  | 'HAZMAT'
  | 'RESCUE'
  | 'TCFP_CE';

export interface TrainingCourse {
  id: string;
  title: string;
  category: TrainingCategory;
  format: TrainingFormat;
  ceHours: number;
  requiredAnnual: boolean;
  fileName?: string;
  fileDataUrl?: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrainingAssignment {
  id: string;
  courseId: string;
  memberId: string;
  stationId: string;
  assignedDate: string;
  dueDate: string;
  status: 'ASSIGNED' | 'COMPLETED';
  completedDate?: string;
  certificateFileName?: string;
  certificateDataUrl?: string;
  notes?: string;
  updatedAt: string;
}

// ---------- Module 8: Shift Pass-On & Station Duty Log ----------

export interface ShiftLogEntry {
  id: string;
  stationId: string;
  date: string;
  shiftLabel: string;
  loggedBy: string;
  dutiesCompleted: string[];
  generalNotes: string;
  callsSummary: string;
  incidentIds: string[];
  createdAt: string;
  updatedAt: string;
}

// ---------- Module 2C: NFPA 1962 Hose Testing Worksheet ----------

export interface HoseTestRecord {
  id: string;
  stationId: string;
  apparatusId: string;
  hoseId: string;
  diameterInches: '1.0' | '1.75' | '2.5' | '3.0' | '4.0' | '5.0';
  lengthFt: number;
  couplingType: string;
  testDate: string;
  testPsi: number;
  result: 'PASS' | 'FAIL';
  failureReason?: string;
  testedBy: string;
  updatedAt: string;
}

// ---------- Sync & Backup ----------

export type SyncTableName =
  | 'departmentSettings'
  | 'stations'
  | 'apparatus'
  | 'members'
  | 'truckCheckSubmissions'
  | 'workOrders'
  | 'shiftAssignments'
  | 'shiftSwaps'
  | 'attendanceExceptions'
  | 'compartmentConfigs'
  | 'incidents'
  | 'preplans'
  | 'hydrants'
  | 'tacticalMarkers'
  | 'activeDispatches'
  | 'equipmentAssets'
  | 'vehicleServiceLogs'
  | 'trainingCourses'
  | 'trainingAssignments'
  | 'shiftLogs'
  | 'hoseTestLogs';

export type SyncOperation = 'UPSERT' | 'DELETE';

export interface SyncOutboxItem {
  id?: number;
  tableName: SyncTableName;
  recordId: string;
  operation: SyncOperation;
  payload: Record<string, unknown> | null;
  createdAt: string;
  retryCount: number;
  lastError?: string;
}

export interface SupabaseSyncConfig {
  url: string;
  anonKey: string;
  enabled: boolean;
  lastSyncedAt: string | null;
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
  app: 'PizFö';
  organization: 'PIZHSE';
  data: {
    departmentSettings: DepartmentSettings[];
    stations: Station[];
    apparatus: Apparatus[];
    members: Member[];
    truckCheckSubmissions?: TruckCheckSubmission[];
    workOrders?: WorkOrder[];
    shiftAssignments?: ShiftAssignment[];
    shiftSwaps?: ShiftSwap[];
    attendanceExceptions?: AttendanceException[];
    compartmentConfigs?: CompartmentConfig[];
    incidents?: NerisIncident[];
    preplans?: TacticalPreplan[];
    hydrants?: Hydrant[];
    tacticalMarkers?: TacticalMarker[];
    activeDispatches?: ActiveDispatch[];
    equipmentAssets?: EquipmentAsset[];
    vehicleServiceLogs?: VehicleServiceLog[];
    trainingCourses?: TrainingCourse[];
    trainingAssignments?: TrainingAssignment[];
    shiftLogs?: ShiftLogEntry[];
    hoseTestLogs?: HoseTestRecord[];
  };
}

export const ALL_QUALIFICATIONS: { code: Qualification; label: string }[] = [
  { code: 'OFFICER', label: 'Company Officer' },
  { code: 'DRIVER_PUMP', label: 'Driver / Pump Op' },
  { code: 'DRIVER_AERIAL', label: 'Aerial Operator' },
  { code: 'FF_BLS', label: 'FF / BLS' },
  { code: 'FF_EMT', label: 'FF / EMT-B' },
  { code: 'PARAMEDIC', label: 'FF / Paramedic' },
  { code: 'HAZMAT_TECH', label: 'HazMat Tech' },
  { code: 'RESCUE_TECH', label: 'Tech Rescue' },
  { code: 'ADMIN', label: 'System Admin' },
];

export const APPARATUS_TYPES: { value: ApparatusType; label: string }[] = [
  { value: 'ENGINE', label: 'Engine / Pumper' },
  { value: 'LADDER', label: 'Ladder / Truck' },
  { value: 'RESCUE', label: 'Rescue / Squad' },
  { value: 'BRUSH', label: 'Brush / Wildland' },
  { value: 'TANKER', label: 'Tanker / Tender' },
  { value: 'MEDIC', label: 'Medic / Ambulance' },
  { value: 'COMMAND', label: 'Command / Chief' },
  { value: 'UTILITY', label: 'Utility / Support' },
];

export const NERIS_INCIDENT_TYPES: { code: NerisIncidentType; label: string; nerisGroup: string }[] = [
  { code: 'FIRE_STRUCTURE', label: 'Structure Fire', nerisGroup: 'FIRE // 111' },
  { code: 'FIRE_WILDLAND', label: 'Wildland / Brush Fire', nerisGroup: 'FIRE // 142' },
  { code: 'FIRE_RUBBISH', label: 'Brush / Rubbish / Outside Fire', nerisGroup: 'FIRE // 151' },
  { code: 'FIRE_VEHICLE', label: 'Vehicle Fire', nerisGroup: 'FIRE // 131' },
  { code: 'RESCUE_MVC', label: 'MVA Fluid Cleanup / Extrication', nerisGroup: 'RESCUE // 322' },
  { code: 'RESCUE_TECH', label: 'Technical / Rope / Water Rescue', nerisGroup: 'RESCUE // 350' },
  { code: 'HAZMAT_GAS', label: 'Natural Gas / HazMat Leak', nerisGroup: 'HAZMAT // 412' },
  { code: 'SERVICE_LIFT_ASSIST', label: 'Service Call / Lift Assist (Non-PHI)', nerisGroup: 'SERVICE // 554' },
  { code: 'GOOD_INTENT_CANCELLED', label: 'Good Intent / Cancelled En Route', nerisGroup: 'GOOD_INTENT // 611' },
  { code: 'FALSE_ALARM_MALFUNCTION', label: 'False Alarm / System Malfunction', nerisGroup: 'ALARM // 735' },
  { code: 'EMS_ASSIST', label: 'EMS First Response Assist (Non-PHI)', nerisGroup: 'MED // 311' },
  { code: 'SERVICE_ALARM', label: 'Fire Alarm / Service Call', nerisGroup: 'ALARM // 745' },
];

export const OCCUPANCY_TYPES: { value: OccupancyType; label: string }[] = [
  { value: 'COMMERCIAL', label: 'Commercial / Mercantile' },
  { value: 'INDUSTRIAL', label: 'Industrial / Warehouse' },
  { value: 'SCHOOL_ASSEMBLY', label: 'School / Assembly' },
  { value: 'MULTIFAMILY', label: 'Multi-Family Residential' },
  { value: 'HEALTHCARE', label: 'Healthcare / Assisted Living' },
  { value: 'AGRICULTURAL', label: 'Agricultural / Grain / Timber' },
];

export const DEFAULT_NERIS_REQUIRED_FIELDS = [
  'incidentNumber',
  'locationAddress',
  'alarmAt',
  'enrouteAt',
  'onSceneAt',
  'respondingUnitIds',
  'commandOfficer',
  'narrative',
];

export function computeNfpa291Color(gpm: number): Nfpa291Color {
  if (gpm >= 1500) return 'BLUE';
  if (gpm >= 1000) return 'GREEN';
  if (gpm >= 500) return 'ORANGE';
  return 'RED';
}
