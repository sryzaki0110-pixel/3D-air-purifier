import { PURIFIER_SPECS, ROOM_DIMENSIONS } from './roomLayout';

export type OperatingMode = 'auto' | 'sleep' | 'manual';
export type DisplayBrightness = 'bright' | 'dim' | 'off';
export type AirQualityCategory = 'good' | 'moderate' | 'light' | 'heavy';

export interface AirQualityStatus {
  category: AirQualityCategory;
  label: string;
  labelId: string;
  hex: string;
  ringHex: number;
  textColorClass: string;
  bgTintClass: string;
}

export function getAirQualityStatus(pm25: number): AirQualityStatus {
  if (pm25 <= 35) {
    return {
      category: 'good',
      label: 'Excellent',
      labelId: 'Sangat Baik',
      hex: '#22C55E',
      ringHex: 0x22c55e,
      textColorClass: 'text-[#15803D]',
      bgTintClass: 'bg-[#22C55E]/10 border-[#22C55E]/25',
    };
  }
  if (pm25 <= 75) {
    return {
      category: 'moderate',
      label: 'Moderate',
      labelId: 'Sedang',
      hex: '#EAB308',
      ringHex: 0xeab308,
      textColorClass: 'text-[#A16207]',
      bgTintClass: 'bg-[#EAB308]/12 border-[#EAB308]/30',
    };
  }
  if (pm25 <= 150) {
    return {
      category: 'light',
      label: 'Light Pollution',
      labelId: 'Polusi Ringan',
      hex: '#F97316',
      ringHex: 0xf97316,
      textColorClass: 'text-[#C2410C]',
      bgTintClass: 'bg-[#F97316]/12 border-[#F97316]/30',
    };
  }
  return {
    category: 'heavy',
    label: 'Heavy Pollution',
    labelId: 'Polusi Berat',
    hex: '#EF4444',
    ringHex: 0xef4444,
    textColorClass: 'text-[#B91C1C]',
    bgTintClass: 'bg-[#EF4444]/12 border-[#EF4444]/30',
  };
}

export interface TelemetryDerived {
  effectiveFanRpmRatio: number; // 0.0 to 1.0
  effectiveCadrM3H: number;
  powerWatts: number;
  noiseDb: number;
  estimatedCleanMinutes: number | null;
  placementEfficiencyPct: number;
}

/**
 * Computes active CADR, power draw, acoustic dB, and room-cleaning ETA
 * for the Xiaomi Smart Air Purifier 4 Compact (AC-M18-SC) in a 33.6 m³ room.
 */
export function computePurifierTelemetry(params: {
  power: boolean;
  mode: OperatingMode;
  manualLevel: 1 | 2 | 3;
  pm25: number;
  isClearanceViolated: boolean;
}): TelemetryDerived {
  const { power, mode, manualLevel, pm25, isClearanceViolated } = params;
  const placementEfficiencyPct = isClearanceViolated ? 72 : 100;
  const placementFactor = placementEfficiencyPct / 100;

  if (!power) {
    return {
      effectiveFanRpmRatio: 0,
      effectiveCadrM3H: 0,
      powerWatts: PURIFIER_SPECS.standbyPowerW,
      noiseDb: 0,
      estimatedCleanMinutes: null,
      placementEfficiencyPct,
    };
  }

  let fanRatio = 0.25;
  let noiseDb = 20.0;
  let powerWatts = 2.4;

  if (mode === 'sleep') {
    fanRatio = 0.24;
    noiseDb = 18.8;
    powerWatts = 2.2;
  } else if (mode === 'manual') {
    if (manualLevel === 1) {
      fanRatio = 0.42;
      noiseDb = 28.5;
      powerWatts = 6.8;
    } else if (manualLevel === 2) {
      fanRatio = 0.70;
      noiseDb = 39.2;
      powerWatts = 14.5;
    } else {
      fanRatio = 1.0;
      noiseDb = 50.0;
      powerWatts = PURIFIER_SPECS.maxPowerW;
    }
  } else {
    // Auto mode adapts smoothly to current PM2.5 threshold
    if (pm25 <= 20) {
      fanRatio = 0.26;
      noiseDb = 20.4;
      powerWatts = 2.8;
    } else if (pm25 <= 35) {
      fanRatio = 0.40;
      noiseDb = 27.6;
      powerWatts = 6.2;
    } else if (pm25 <= 75) {
      fanRatio = 0.65;
      noiseDb = 37.5;
      powerWatts = 13.0;
    } else if (pm25 <= 150) {
      fanRatio = 0.85;
      noiseDb = 44.8;
      powerWatts = 20.4;
    } else {
      fanRatio = 1.0;
      noiseDb = 50.0;
      powerWatts = PURIFIER_SPECS.maxPowerW;
    }
  }

  const effectiveCadrM3H = Math.round(PURIFIER_SPECS.cadrMaxM3H * fanRatio * placementFactor);

  // Exponential decay time to reach target clean baseline (12 µg/m³)
  let estimatedCleanMinutes: number | null = 0;
  if (pm25 > 12 && effectiveCadrM3H > 0) {
    const ach = effectiveCadrM3H / ROOM_DIMENSIONS.effectiveVolumeM3; // air changes per hour
    const hoursNeeded = Math.log(pm25 / 12) / ach;
    estimatedCleanMinutes = Math.max(1, Math.round(hoursNeeded * 60));
  }

  return {
    effectiveFanRpmRatio: fanRatio,
    effectiveCadrM3H,
    powerWatts: Number(powerWatts.toFixed(1)),
    noiseDb: Number(noiseDb.toFixed(1)),
    estimatedCleanMinutes,
    placementEfficiencyPct,
  };
}

/**
 * Advances indoor PM2.5 concentration over dtSeconds using a mass-balance differential model:
 * dC/dt = (ACH_window * (C_out - C_in)) - (CADR_eff / V * (C_in - 2)) + sourceRate
 */
export function stepRoomAirPhysics(params: {
  currentPm25: number;
  outdoorPm25: number;
  windowOpen: boolean;
  effectiveCadrM3H: number;
  ambientSourceUgM3PerSec: number;
  dtSeconds: number;
}): number {
  const { currentPm25, outdoorPm25, windowOpen, effectiveCadrM3H, ambientSourceUgM3PerSec, dtSeconds } = params;
  const V = ROOM_DIMENSIONS.effectiveVolumeM3;

  // Natural infiltration (0.35 ACH closed, 2.8 ACH when bedroom window is open)
  const windowAch = windowOpen ? 2.8 : 0.35;
  const windowExchangePerSec = windowAch / 3600;
  const purifierCleanPerSec = effectiveCadrM3H / V / 3600;

  // Acceleration multiplier (x12 simulation time scale so users see physical cleaning dynamically in seconds)
  const simSpeedMultiplier = 14;
  const effectiveDt = dtSeconds * simSpeedMultiplier;

  const dInfiltration = windowExchangePerSec * (outdoorPm25 - currentPm25);
  const dPurification = purifierCleanPerSec * Math.max(0, currentPm25 - 3);
  const dAmbient = ambientSourceUgM3PerSec;

  const next = currentPm25 + (dInfiltration - dPurification + dAmbient) * effectiveDt;
  // Subtle micro sensor jitter (+/- 0.08)
  return Math.max(2, Math.min(350, next));
}
