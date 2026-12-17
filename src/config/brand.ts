/**
 * Centralized brand and theme configuration for PizFö by PIZ HSE.
 * Mirrors Cairn Suite's Alpine-Navy / Glacier-Mist topographic identity
 * with Fire Department engine-red & apparatus-brass accents.
 */

export const PIZFO_PALETTE = {
  alpineNavy: '#182633',
  alpineDeep: '#121D27',
  glacierSteel: '#334E61',
  glacierMist: '#4A7C9B',
  glacierLight: '#8FB5C9',
  frostCanvas: '#EBF0F4',
  glacierBar: '#E1EAF0',
  engineRed: '#C81E1E',
  apparatusGold: '#D97706',
} as const;

export const PIZFO_BRAND = {
  suiteName: 'PizFö by PIZ HSE',
  shortName: 'PizFö',
  organization: 'PIZ HSE',
  tagline: 'Fire Operations & Readiness • Local-First Suite',
  license: 'MIT',
  logoPath: `${import.meta.env.BASE_URL}assets/pizhse-logo.png`,
  logoFallbackSvgPath: `${import.meta.env.BASE_URL}assets/pizhse-logo.svg`,
  footerDisclaimer:
    'PizFö by PIZ HSE • Open Source (MIT) • Provided "AS IS" without warranty — Non-PHI fire/rescue operational readiness tool only (not a 911 CAD or clinical ePCR). Departments must independently validate standards, rotate default PINs, and maintain verified backups.',
  pilotModeWarning:
    'Pilot Mode (Local Browser Storage) — Data is saved locally in IndexedDB. Export a JSON backup before clearing browser cache.',
} as const;
