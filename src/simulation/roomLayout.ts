export interface RectObstacle {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const ROOM_DIMENSIONS = {
  widthX: 3.0, // meters (-1.5 to +1.5)
  depthZ: 4.0, // meters (-2.0 to +2.0)
  heightY: 2.7, // meters
  areaM2: 12.0,
  volumeM3: 32.4, // 3 * 4 * 2.7 (or standard 2.8m ceiling = 33.6m3)
  effectiveVolumeM3: 33.6,
  halfX: 1.5,
  halfZ: 2.0,
} as const;

export const PURIFIER_SPECS = {
  model: 'AC-M18-SC',
  name: 'Xiaomi Smart Air Purifier 4 Compact',
  radiusM: 0.11, // 220mm diameter
  heightM: 0.355, // 355mm height
  visualScale: 1.15, // subtle hero clarity while preserving 0.20m clearance physics
  minClearanceM: 0.20, // 20 cm minimum recommended clearance
  cadrMaxM3H: 230, // 230 m³/h CADR
  maxPowerW: 27,
  standbyPowerW: 1.4,
  filterCapacityHours: 4320, // ~6 months continuous equivalent (6-12 months)
  sensorCleanIntervalDays: 180, // every 6 months
} as const;

/**
 * Axis-aligned 2D floor obstacles for the 3m x 4m isometric bedroom.
 * Coordinates match the exact 3D furniture placement in BedroomScene.
 */
export const ROOM_OBSTACLES: RectObstacle[] = [
  {
    id: 'wardrobe',
    label: 'Wardrobe',
    minX: -1.48,
    maxX: -0.84,
    minZ: -1.98,
    maxZ: -0.78,
  },
  {
    id: 'bed',
    label: 'Bed',
    minX: -1.48,
    maxX: 0.48,
    minZ: -0.52,
    maxZ: 0.94,
  },
  {
    id: 'nightstand',
    label: 'Nightstand',
    minX: -1.48,
    maxX: -1.00,
    minZ: 1.14,
    maxZ: 1.66,
  },
  {
    id: 'desk',
    label: 'Study Desk',
    minX: -0.58,
    maxX: 0.78,
    minZ: -1.98,
    maxZ: -1.30,
  },
  {
    id: 'chair',
    label: 'Desk Chair',
    minX: -0.20,
    maxX: 0.34,
    minZ: -1.28,
    maxZ: -0.80,
  },
  {
    id: 'plant',
    label: 'Indoor Plant',
    minX: 0.92,
    maxX: 1.38,
    minZ: -1.86,
    maxZ: -1.40,
  },
];

export const INITIAL_PURIFIER_POS = {
  x: 0.68,
  z: 1.34,
};

export interface ClearanceResult {
  minDistanceM: number;
  minDistanceCm: number;
  nearestTarget: string;
  isViolated: boolean;
}

/**
 * Computes minimum edge-to-edge clearance between the cylindrical purifier
 * and all bedroom walls + furniture obstacles.
 */
export function evaluateClearance(x: number, z: number): ClearanceResult {
  const r = PURIFIER_SPECS.radiusM;
  let minDistanceM = Infinity;
  let nearestTarget = 'Wall';

  // Distance from purifier outer shell to back-left wall (X = -halfX) and front-right edge (X = +halfX)
  const distLeftWall = x - -ROOM_DIMENSIONS.halfX - r;
  if (distLeftWall < minDistanceM) {
    minDistanceM = distLeftWall;
    nearestTarget = 'Window Wall';
  }

  // Distance to open cutaway edges (also treated as room boundary / outer perimeter clearance)
  const distBackWall = z - -ROOM_DIMENSIONS.halfZ - r;
  if (distBackWall < minDistanceM) {
    minDistanceM = distBackWall;
    nearestTarget = 'Desk Wall';
  }

  // Distance to front floor edges (keep inside room safely)
  const distFrontX = ROOM_DIMENSIONS.halfX - x - r;
  if (distFrontX < minDistanceM) {
    minDistanceM = distFrontX;
    nearestTarget = 'Room Perimeter';
  }
  const distFrontZ = ROOM_DIMENSIONS.halfZ - z - r;
  if (distFrontZ < minDistanceM) {
    minDistanceM = distFrontZ;
    nearestTarget = 'Room Perimeter';
  }

  // Distance to each furniture AABB
  for (const obs of ROOM_OBSTACLES) {
    const clampedX = Math.max(obs.minX, Math.min(x, obs.maxX));
    const clampedZ = Math.max(obs.minZ, Math.min(z, obs.maxZ));
    const dx = x - clampedX;
    const dz = z - clampedZ;
    const dist = Math.hypot(dx, dz) - r;
    if (dist < minDistanceM) {
      minDistanceM = dist;
      nearestTarget = obs.label;
    }
  }

  const clampedDist = Math.max(0, minDistanceM);
  return {
    minDistanceM: clampedDist,
    minDistanceCm: Math.round(clampedDist * 100),
    nearestTarget,
    isViolated: clampedDist < PURIFIER_SPECS.minClearanceM,
  };
}

/**
 * Clamps purifier position inside the bedroom floor and pushes out of furniture AABBs
 * so the purifier cannot clip inside the bed, desk, wardrobe, or walls during drag.
 */
export function constrainPurifierPosition(rawX: number, rawZ: number): { x: number; z: number } {
  const r = PURIFIER_SPECS.radiusM + 0.02;
  let x = Math.max(-ROOM_DIMENSIONS.halfX + r, Math.min(ROOM_DIMENSIONS.halfX - r, rawX));
  let z = Math.max(-ROOM_DIMENSIONS.halfZ + r, Math.min(ROOM_DIMENSIONS.halfZ - r, rawZ));

  // Push out of each obstacle AABB
  for (const obs of ROOM_OBSTACLES) {
    const closestX = Math.max(obs.minX, Math.min(x, obs.maxX));
    const closestZ = Math.max(obs.minZ, Math.min(z, obs.maxZ));
    const dx = x - closestX;
    const dz = z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < r * r) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = r - dist;
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      } else {
        // Inside AABB: push out along shallowest axis
        const toMinX = Math.abs(x - obs.minX);
        const toMaxX = Math.abs(obs.maxX - x);
        const toMinZ = Math.abs(z - obs.minZ);
        const toMaxZ = Math.abs(obs.maxZ - z);
        const m = Math.min(toMinX, toMaxX, toMinZ, toMaxZ);
        if (m === toMinX) x = obs.minX - r;
        else if (m === toMaxX) x = obs.maxX + r;
        else if (m === toMinZ) z = obs.minZ - r;
        else z = obs.maxZ + r;
      }
    }
  }

  x = Math.max(-ROOM_DIMENSIONS.halfX + r, Math.min(ROOM_DIMENSIONS.halfX - r, x));
  z = Math.max(-ROOM_DIMENSIONS.halfZ + r, Math.min(ROOM_DIMENSIONS.halfZ - r, z));
  return { x, z };
}
