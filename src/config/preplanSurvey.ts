import type { PreplanPinType, TacticalPreplan } from '../types/models';

export type HazardSeverity = 'CRITICAL' | 'WARNING' | 'TACTICAL';

export type PreplanSurveyCategory =
  | 'STRUCTURAL'
  | 'ENERGY_HAZMAT'
  | 'PROTECTION_ACCESS'
  | 'LIFE_SAFETY_WATER';

export interface PreplanSurveyQuestion {
  id: string;
  category: PreplanSurveyCategory;
  question: string;
  helperText: string;
  hazardTag: string;
  severity: HazardSeverity;
  mapAction: {
    tool: 'PIN' | 'POLYGON' | 'CIRCLE' | 'MEASURE';
    pinType?: PreplanPinType;
    shapeColor?: string;
    circleRadiusFeet?: number;
    defaultLabel: string;
    actionLabel: string;
  };
}

export const PREPLAN_SURVEY_CATEGORIES: { id: PreplanSurveyCategory; label: string }[] = [
  { id: 'STRUCTURAL', label: '1. Structural & Collapse' },
  { id: 'ENERGY_HAZMAT', label: '2. Energy, Solar & HazMat' },
  { id: 'PROTECTION_ACCESS', label: '3. Fire Protection & Access' },
  { id: 'LIFE_SAFETY_WATER', label: '4. Life Safety & Water Supply' },
];

export const PREPLAN_SURVEY_QUESTIONS: PreplanSurveyQuestion[] = [
  {
    id: 'lightweightTruss',
    category: 'STRUCTURAL',
    question: 'Lightweight wood or steel bar-joist roof/floor trusses present?',
    helperText: 'Bowstring, gusset-plate wood, or open-web steel trusses susceptible to early collapse.',
    hazardTag: 'EARLY COLLAPSE RISK: Lightweight Truss Construction',
    severity: 'CRITICAL',
    mapAction: {
      tool: 'POLYGON',
      shapeColor: '#DC2626',
      defaultLabel: 'Truss / Collapse Zone',
      actionLabel: 'Draw Truss Collapse Polygon',
    },
  },
  {
    id: 'heavyRoofLoad',
    category: 'STRUCTURAL',
    question: 'Heavy roof-mounted HVAC/RTUs, parapet walls, or facade signs?',
    helperText: 'Dead loads that accelerate roof failure or create exterior collapse zones.',
    hazardTag: 'ROOF LOAD / PARAPET COLLAPSE HAZARD',
    severity: 'CRITICAL',
    mapAction: {
      tool: 'PIN',
      pinType: 'COLLAPSE_ZONE',
      defaultLabel: 'Heavy Roof Load / Parapet',
      actionLabel: 'Mark Collapse Zone Pin',
    },
  },
  {
    id: 'basementBelowGrade',
    category: 'STRUCTURAL',
    question: 'Basement, sub-basement, or below-grade area with limited egress?',
    helperText: 'High heat retention, ventilation constraints, and interior stair collapse risk.',
    hazardTag: 'BELOW-GRADE / BASEMENT FLASHOVER & EGRESS RISK',
    severity: 'WARNING',
    mapAction: {
      tool: 'PIN',
      pinType: 'BASEMENT_ACCESS',
      defaultLabel: 'Basement / Below-Grade Access',
      actionLabel: 'Mark Basement Access Pin',
    },
  },
  {
    id: 'solarPvBess',
    category: 'ENERGY_HAZMAT',
    question: 'Rooftop Solar PV arrays or Battery Energy Storage System (BESS)?',
    helperText: 'Panels remain energized in daylight; lithium-ion BESS carries thermal runaway risk.',
    hazardTag: 'LIVE DC SHOCK / THERMAL RUNAWAY: Solar PV / BESS',
    severity: 'CRITICAL',
    mapAction: {
      tool: 'PIN',
      pinType: 'SOLAR_BESS',
      defaultLabel: 'Solar PV / BESS Disconnect',
      actionLabel: 'Mark Solar/BESS Pin',
    },
  },
  {
    id: 'hazmatTier2',
    category: 'ENERGY_HAZMAT',
    question: 'Tier II chemicals, compressed gases, anhydrous ammonia, or bulk fuel?',
    helperText: 'Requires upwind staging, isolation perimeter, and SDS / HazMat response.',
    hazardTag: 'TIER II HAZMAT / CHEMICAL STORAGE PRESENT',
    severity: 'CRITICAL',
    mapAction: {
      tool: 'PIN',
      pinType: 'CHEMICAL_STORAGE',
      defaultLabel: 'HazMat / Chemical Storage',
      actionLabel: 'Mark Chemical Storage Pin',
    },
  },
  {
    id: 'highPiledStorage',
    category: 'ENERGY_HAZMAT',
    question: 'High-piled combustible storage (>12 ft racks) or heavy fire load?',
    helperText: 'Rapid fire growth, sprinkler shielding, and rack collapse hazards.',
    hazardTag: 'HIGH FIRE LOAD / RACK COLLAPSE HAZARD',
    severity: 'WARNING',
    mapAction: {
      tool: 'POLYGON',
      shapeColor: '#D97706',
      defaultLabel: 'High-Piled Storage Area',
      actionLabel: 'Draw High-Fire-Load Area',
    },
  },
  {
    id: 'sprinklerStandpipe',
    category: 'PROTECTION_ACCESS',
    question: 'Fire sprinkler or standpipe system with exterior FDC?',
    helperText: 'First-due engine should identify and plan to charge FDC at 150 PSI.',
    hazardTag: 'SUPPRESSIVE SUPPORT: Charge Exterior FDC',
    severity: 'TACTICAL',
    mapAction: {
      tool: 'PIN',
      pinType: 'FDC',
      defaultLabel: 'FDC (Siamese)',
      actionLabel: 'Mark FDC Pin',
    },
  },
  {
    id: 'firePumpRiser',
    category: 'PROTECTION_ACCESS',
    question: 'Dedicated Fire Pump or Sprinkler Riser Control Room on site?',
    helperText: 'Critical for verifying pump operation, valve status, and salvage shutoff.',
    hazardTag: 'FIRE PUMP / RISER CONTROL ROOM',
    severity: 'TACTICAL',
    mapAction: {
      tool: 'PIN',
      pinType: 'RISER_ROOM',
      defaultLabel: 'Fire Pump / Riser Room',
      actionLabel: 'Mark Riser Room Pin',
    },
  },
  {
    id: 'knoxBoxSecurity',
    category: 'PROTECTION_ACCESS',
    question: 'Secured gates, roll-down doors, burglar bars, or Knox Box entry?',
    helperText: 'Identifies forcible entry delays and rapid key-box access points.',
    hazardTag: 'SECURED ACCESS / KNOX BOX ENTRY REQUIRED',
    severity: 'TACTICAL',
    mapAction: {
      tool: 'PIN',
      pinType: 'KNOX_BOX',
      defaultLabel: 'Knox Box / Gate Entry',
      actionLabel: 'Mark Knox Box Pin',
    },
  },
  {
    id: 'utilityGasElec',
    category: 'PROTECTION_ACCESS',
    question: 'Main natural gas meter, LP tank, or high-voltage switchgear to isolate?',
    helperText: 'Document exterior shutoffs for safe overhaul and utility control.',
    hazardTag: 'UTILITY ISOLATION: Gas / High-Voltage Shutoff',
    severity: 'WARNING',
    mapAction: {
      tool: 'PIN',
      pinType: 'UTILITY_SHUTOFF',
      defaultLabel: 'Gas / Elec Main Shutoff',
      actionLabel: 'Mark Utility Shutoff Pin',
    },
  },
  {
    id: 'lifeSafetyOccupancy',
    category: 'LIFE_SAFETY_WATER',
    question: 'High life-safety risk (assembly, school, sleeping, non-ambulatory)?',
    helperText: 'Prioritizes primary search, rescue staging, and evacuation assembly points.',
    hazardTag: 'HIGH LIFE SAFETY / RESCUE PRIORITY',
    severity: 'CRITICAL',
    mapAction: {
      tool: 'PIN',
      pinType: 'LIFE_SAFETY',
      defaultLabel: 'Primary Rescue / Refuge Area',
      actionLabel: 'Mark Life Safety Pin',
    },
  },
  {
    id: 'extendedHoseLay',
    category: 'LIFE_SAFETY_WATER',
    question: 'Nearest hydrant >300 ft away or requires LDH / rural water shuttle?',
    helperText: 'Measure exact hydrant-to-structure / FDC hose lay on the satellite map.',
    hazardTag: 'EXTENDED HOSE LAY / WATER SUPPLY CONSTRAINT',
    severity: 'WARNING',
    mapAction: {
      tool: 'MEASURE',
      defaultLabel: 'Hydrant-to-Structure Hose Lay',
      actionLabel: 'Measure Hose Lay Distance',
    },
  },
];

export function getTriggeredSurveyQuestions(
  surveyAnswers?: Record<string, boolean>
): PreplanSurveyQuestion[] {
  if (!surveyAnswers) return [];
  return PREPLAN_SURVEY_QUESTIONS.filter((q) => Boolean(surveyAnswers[q.id]));
}

export function isSurveyHazardMarkedOnMap(
  q: PreplanSurveyQuestion,
  preplan: TacticalPreplan
): boolean {
  const pins = preplan.mapPins ?? [];
  const shapes = preplan.mapShapes ?? [];
  const measurements = preplan.mapMeasurements ?? [];

  if (q.mapAction.tool === 'PIN' && q.mapAction.pinType) {
    return pins.some((p) => p.iconType === q.mapAction.pinType);
  }
  if (q.mapAction.tool === 'POLYGON') {
    return shapes.some((s) => s.shapeType === 'POLYGON');
  }
  if (q.mapAction.tool === 'CIRCLE') {
    return shapes.some((s) => s.shapeType === 'CIRCLE');
  }
  if (q.mapAction.tool === 'MEASURE') {
    return measurements.length > 0;
  }
  return false;
}
