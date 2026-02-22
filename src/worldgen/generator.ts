/**
 * Star system procedural generation logic.
 * All functions are pure -- they never mutate their inputs.
 */

import {
  type StarSystem,
  type Sector,
  type Position,
  type PointOfInterest,
  SectorType,
  ResourceType,
} from '../shared/types';
import { createRng } from './rng';

// ── Constants ────────────────────────────────────────────────

const GRID_SIZE = 8;

const SYSTEM_NAME_PREFIXES = [
  'Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta',
  'Iota', 'Kappa', 'Lambda', 'Mu', 'Nu', 'Xi', 'Omicron', 'Sigma',
];

const SYSTEM_NAME_SUFFIXES = [
  'Centauri', 'Persei', 'Draconis', 'Cygni', 'Orionis', 'Eridani',
  'Hydrae', 'Crucis', 'Lyrae', 'Cassiopeiae', 'Tauri', 'Aquarii',
];

const POI_NAMES: Record<SectorType, string[]> = {
  [SectorType.EMPTY]: ['Void Pocket', 'Dust Cloud', 'Empty Expanse'],
  [SectorType.ASTEROID_FIELD]: ['Dense Asteroid Cluster', 'Mining Vein', 'Shattered Planetoid'],
  [SectorType.NEBULA]: ['Ion Cloud', 'Plasma Drift', 'Stellar Nursery'],
  [SectorType.STAR]: ['Solar Flare Zone', 'Coronal Mass', 'Radiation Belt'],
  [SectorType.PLANET]: ['Habitable World', 'Gas Giant', 'Frozen Moon'],
  [SectorType.SPACE_STATION]: ['Trading Hub', 'Refueling Depot', 'Outpost'],
  [SectorType.DERELICT]: ['Abandoned Freighter', 'Ghost Ship', 'Wreckage Field'],
  [SectorType.ANOMALY]: ['Gravity Distortion', 'Temporal Rift', 'Unknown Signal'],
  [SectorType.EXIT]: ['Warp Gate', 'Jump Point', 'Hyperspace Beacon'],
};

// ── Helpers ──────────────────────────────────────────────────

function pickFromArray<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function manhattanDistance(a: Position, b: Position): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/**
 * Determine the SectorType for a position based on the weighted distribution.
 * Uses cumulative probability thresholds.
 */
function rollSectorType(rng: () => number): SectorType {
  const roll = rng();
  // Cumulative thresholds:
  //   EMPTY           0.00 - 0.40
  //   ASTEROID_FIELD  0.40 - 0.55
  //   NEBULA          0.55 - 0.65
  //   PLANET          0.65 - 0.75
  //   SPACE_STATION   0.75 - 0.85
  //   DERELICT        0.85 - 0.90
  //   ANOMALY         0.90 - 0.95
  //   STAR            0.95 - 1.00
  if (roll < 0.40) return SectorType.EMPTY;
  if (roll < 0.55) return SectorType.ASTEROID_FIELD;
  if (roll < 0.65) return SectorType.NEBULA;
  if (roll < 0.75) return SectorType.PLANET;
  if (roll < 0.85) return SectorType.SPACE_STATION;
  if (roll < 0.90) return SectorType.DERELICT;
  if (roll < 0.95) return SectorType.ANOMALY;
  return SectorType.STAR;
}

/**
 * Compute danger level based on Manhattan distance from origin.
 * Range: 1 (closest) to 10 (farthest). Max distance is 14 for (7,7).
 */
function computeDangerLevel(position: Position): number {
  const origin: Position = { x: 0, y: 0 };
  const dist = manhattanDistance(position, origin);
  // Map distance 0-14 to danger 1-10
  return Math.max(1, Math.min(10, Math.round((dist / 14) * 9) + 1));
}

/**
 * Generate resources appropriate for a sector type.
 */
function generateResources(
  sectorType: SectorType,
  rng: () => number,
): Partial<Record<ResourceType, number>> {
  const resources: Partial<Record<ResourceType, number>> = {};

  switch (sectorType) {
    case SectorType.ASTEROID_FIELD:
      resources[ResourceType.SCRAP] = Math.floor(rng() * 5) + 1;
      if (rng() < 0.3) resources[ResourceType.TECH] = Math.floor(rng() * 2) + 1;
      break;
    case SectorType.PLANET:
      resources[ResourceType.FOOD] = Math.floor(rng() * 5) + 1;
      resources[ResourceType.FUEL] = Math.floor(rng() * 3) + 1;
      if (rng() < 0.2) resources[ResourceType.CREDITS] = Math.floor(rng() * 10) + 5;
      break;
    case SectorType.SPACE_STATION:
      resources[ResourceType.FUEL] = Math.floor(rng() * 5) + 3;
      resources[ResourceType.FOOD] = Math.floor(rng() * 3) + 1;
      resources[ResourceType.CREDITS] = Math.floor(rng() * 15) + 5;
      break;
    case SectorType.DERELICT:
      resources[ResourceType.TECH] = Math.floor(rng() * 3) + 1;
      resources[ResourceType.SCRAP] = Math.floor(rng() * 4) + 2;
      break;
    case SectorType.ANOMALY:
      // Random resources
      const resourceTypes = [ResourceType.FUEL, ResourceType.SCRAP, ResourceType.FOOD, ResourceType.TECH, ResourceType.CREDITS];
      const chosen = pickFromArray(resourceTypes, rng);
      resources[chosen] = Math.floor(rng() * 5) + 1;
      break;
    case SectorType.NEBULA:
      if (rng() < 0.4) resources[ResourceType.FUEL] = Math.floor(rng() * 3) + 1;
      break;
    case SectorType.STAR:
      if (rng() < 0.3) resources[ResourceType.FUEL] = Math.floor(rng() * 2) + 1;
      break;
    case SectorType.EXIT:
      // No resources at exit
      break;
    case SectorType.EMPTY:
    default:
      // Empty sectors generally have nothing
      break;
  }

  return resources;
}

/**
 * Generate points of interest for a sector.
 * Non-EMPTY sectors get 1-3 POIs.
 */
function generatePointsOfInterest(
  sectorType: SectorType,
  position: Position,
  dangerLevel: number,
  rng: () => number,
): PointOfInterest[] {
  if (sectorType === SectorType.EMPTY) return [];

  const count = Math.floor(rng() * 3) + 1; // 1-3
  const pois: PointOfInterest[] = [];

  for (let i = 0; i < count; i++) {
    const name = pickFromArray(POI_NAMES[sectorType], rng);
    const hasEncounter =
      sectorType !== SectorType.SPACE_STATION && rng() < 0.3;
    let encounterType: 'combat' | 'event' | undefined;
    if (hasEncounter) {
      encounterType = dangerLevel >= 5 ? 'combat' : 'event';
    }

    pois.push({
      id: `poi-${position.x}-${position.y}-${i}`,
      type: sectorType,
      name,
      description: `A ${name.toLowerCase()} located in sector (${position.x}, ${position.y}).`,
      resources: generateResources(sectorType, rng),
      hasEncounter,
      encounterType,
      visited: false,
    });
  }

  return pois;
}

// ── Public Functions ─────────────────────────────────────────

/**
 * Generate a full 8x8 StarSystem from a seed.
 * Deterministic: the same seed always produces the identical system.
 */
export function generateSystem(seed: number): StarSystem {
  const rng = createRng(seed);

  // Generate system name
  const prefix = pickFromArray(SYSTEM_NAME_PREFIXES, rng);
  const suffix = pickFromArray(SYSTEM_NAME_SUFFIXES, rng);
  const name = `${prefix} ${suffix}`;

  const startPosition: Position = { x: 0, y: 0 };
  const exitPosition: Position = { x: 7, y: 7 };

  // Build the 8x8 grid: sectors[y][x]
  const sectors: Sector[][] = [];

  for (let y = 0; y < GRID_SIZE; y++) {
    const row: Sector[] = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      const position: Position = { x, y };
      let sectorType: SectorType;

      if (x === 0 && y === 0) {
        sectorType = SectorType.SPACE_STATION;
      } else if (x === 7 && y === 7) {
        sectorType = SectorType.EXIT;
      } else {
        sectorType = rollSectorType(rng);
      }

      const dangerLevel = computeDangerLevel(position);
      const resources = generateResources(sectorType, rng);
      const pointsOfInterest = generatePointsOfInterest(sectorType, position, dangerLevel, rng);

      const visited = x === 0 && y === 0; // Only start sector is visited

      row.push({
        position,
        type: sectorType,
        pointsOfInterest,
        visited,
        scanned: false,
        resources,
        dangerLevel,
      });
    }
    sectors.push(row);
  }

  // Guarantee 2-3 stations are placed randomly (in addition to start).
  // Count how many SPACE_STATION sectors already exist (excluding start).
  let stationCount = 0;
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (x === 0 && y === 0) continue; // skip start
      if (x === 7 && y === 7) continue; // skip exit
      if (sectors[y][x].type === SectorType.SPACE_STATION) stationCount++;
    }
  }

  const neededStations = Math.max(0, 2 - stationCount);
  let placed = 0;
  // Place additional stations if needed
  while (placed < neededStations) {
    const rx = Math.floor(rng() * GRID_SIZE);
    const ry = Math.floor(rng() * GRID_SIZE);
    if (rx === 0 && ry === 0) continue;
    if (rx === 7 && ry === 7) continue;
    if (sectors[ry][rx].type === SectorType.SPACE_STATION) continue;

    const position: Position = { x: rx, y: ry };
    const dangerLevel = computeDangerLevel(position);
    const resources = generateResources(SectorType.SPACE_STATION, rng);
    const pointsOfInterest = generatePointsOfInterest(
      SectorType.SPACE_STATION,
      position,
      dangerLevel,
      rng,
    );

    sectors[ry][rx] = {
      position,
      type: SectorType.SPACE_STATION,
      pointsOfInterest,
      visited: false,
      scanned: false,
      resources,
      dangerLevel,
    };
    placed++;
  }

  return {
    seed,
    name,
    sectors,
    startPosition,
    exitPosition,
  };
}

/**
 * Return a new StarSystem with the sector at `position` marked as visited.
 * Pure function: does not mutate the input.
 */
export function revealSector(system: StarSystem, position: Position): StarSystem {
  const { x, y } = position;
  if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return system;

  const newSectors = system.sectors.map((row, ry) =>
    row.map((sector, rx) => {
      if (rx === x && ry === y) {
        return { ...sector, visited: true };
      }
      return sector;
    }),
  );

  return { ...system, sectors: newSectors };
}

/**
 * Return a new StarSystem with sectors within `scannerLevel` Manhattan distance
 * of `position` marked as scanned.
 * Pure function: does not mutate the input.
 */
export function scanAdjacentSectors(
  system: StarSystem,
  position: Position,
  scannerLevel: number,
): StarSystem {
  const newSectors = system.sectors.map((row, ry) =>
    row.map((sector, rx) => {
      const dist = manhattanDistance(position, { x: rx, y: ry });
      if (dist > 0 && dist <= scannerLevel) {
        return { ...sector, scanned: true };
      }
      return sector;
    }),
  );

  return { ...system, sectors: newSectors };
}

/**
 * Get the sector at the given position, or null if out of bounds.
 */
export function getSectorAt(system: StarSystem, position: Position): Sector | null {
  const { x, y } = position;
  if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return null;
  return system.sectors[y][x];
}
