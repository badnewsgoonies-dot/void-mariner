import { describe, it, expect } from 'vitest';
import { generateSystem, revealSector, scanAdjacentSectors, getSectorAt } from './index';
import { createRng } from './rng';
import { SectorType, ResourceType } from '../shared/types';
import type { StarSystem } from '../shared/types';

// ── RNG Tests ────────────────────────────────────────────────

describe('createRng', () => {
  it('produces deterministic sequences for the same seed', () => {
    const rng1 = createRng(42);
    const rng2 = createRng(42);
    const seq1 = Array.from({ length: 20 }, () => rng1());
    const seq2 = Array.from({ length: 20 }, () => rng2());
    expect(seq1).toEqual(seq2);
  });

  it('produces different sequences for different seeds', () => {
    const rng1 = createRng(1);
    const rng2 = createRng(2);
    const seq1 = Array.from({ length: 10 }, () => rng1());
    const seq2 = Array.from({ length: 10 }, () => rng2());
    expect(seq1).not.toEqual(seq2);
  });

  it('returns values in [0, 1)', () => {
    const rng = createRng(12345);
    for (let i = 0; i < 1000; i++) {
      const val = rng();
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThan(1);
    }
  });
});

// ── System Generation Tests ──────────────────────────────────

describe('generateSystem', () => {
  const SEED = 42;

  it('is deterministic: same seed produces identical system', () => {
    const sys1 = generateSystem(SEED);
    const sys2 = generateSystem(SEED);
    expect(sys1).toEqual(sys2);
  });

  it('produces different systems for different seeds', () => {
    const sys1 = generateSystem(1);
    const sys2 = generateSystem(999);
    // Names or at least sector types should differ
    const types1 = sys1.sectors.flat().map((s) => s.type);
    const types2 = sys2.sectors.flat().map((s) => s.type);
    expect(types1).not.toEqual(types2);
  });

  it('creates an 8x8 grid of sectors', () => {
    const sys = generateSystem(SEED);
    expect(sys.sectors.length).toBe(8);
    for (const row of sys.sectors) {
      expect(row.length).toBe(8);
    }
  });

  it('sets start position to (0, 0)', () => {
    const sys = generateSystem(SEED);
    expect(sys.startPosition).toEqual({ x: 0, y: 0 });
  });

  it('sets exit position to (7, 7)', () => {
    const sys = generateSystem(SEED);
    expect(sys.exitPosition).toEqual({ x: 7, y: 7 });
  });

  it('start sector (0,0) is SPACE_STATION and visited', () => {
    const sys = generateSystem(SEED);
    const start = sys.sectors[0][0];
    expect(start.type).toBe(SectorType.SPACE_STATION);
    expect(start.visited).toBe(true);
  });

  it('exit sector (7,7) is EXIT', () => {
    const sys = generateSystem(SEED);
    const exit = sys.sectors[7][7];
    expect(exit.type).toBe(SectorType.EXIT);
  });

  it('all sectors except start have visited=false', () => {
    const sys = generateSystem(SEED);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        if (x === 0 && y === 0) continue;
        expect(sys.sectors[y][x].visited).toBe(false);
      }
    }
  });

  it('all sectors start with scanned=false', () => {
    const sys = generateSystem(SEED);
    for (const row of sys.sectors) {
      for (const sector of row) {
        expect(sector.scanned).toBe(false);
      }
    }
  });

  it('has a system name', () => {
    const sys = generateSystem(SEED);
    expect(sys.name).toBeTruthy();
    expect(typeof sys.name).toBe('string');
    expect(sys.name.length).toBeGreaterThan(0);
  });

  it('stores the seed', () => {
    const sys = generateSystem(SEED);
    expect(sys.seed).toBe(SEED);
  });

  it('guarantees at least 2 SPACE_STATION sectors (including start)', () => {
    // Test across multiple seeds to increase confidence
    for (const seed of [1, 42, 100, 9999, 77777]) {
      const sys = generateSystem(seed);
      let stationCount = 0;
      for (const row of sys.sectors) {
        for (const sector of row) {
          if (sector.type === SectorType.SPACE_STATION) stationCount++;
        }
      }
      // Start is always a station + at least 2 more guaranteed = minimum 3
      expect(stationCount).toBeGreaterThanOrEqual(3);
    }
  });

  it('each sector has a valid position matching its grid location', () => {
    const sys = generateSystem(SEED);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        expect(sys.sectors[y][x].position).toEqual({ x, y });
      }
    }
  });

  it('sector dangerLevel is between 1 and 10', () => {
    const sys = generateSystem(SEED);
    for (const row of sys.sectors) {
      for (const sector of row) {
        expect(sector.dangerLevel).toBeGreaterThanOrEqual(1);
        expect(sector.dangerLevel).toBeLessThanOrEqual(10);
      }
    }
  });
});

// ── Danger Scaling Tests ─────────────────────────────────────

describe('danger scaling', () => {
  it('sectors far from start have higher danger than sectors close to start', () => {
    const sys = generateSystem(42);
    const startDanger = sys.sectors[0][0].dangerLevel;
    const exitDanger = sys.sectors[7][7].dangerLevel;
    expect(exitDanger).toBeGreaterThan(startDanger);
  });

  it('danger increases with Manhattan distance from (0,0)', () => {
    const sys = generateSystem(42);
    const nearDanger = sys.sectors[0][1].dangerLevel; // distance 1
    const midDanger = sys.sectors[3][3].dangerLevel;  // distance 6
    const farDanger = sys.sectors[7][6].dangerLevel;  // distance 13
    expect(midDanger).toBeGreaterThanOrEqual(nearDanger);
    expect(farDanger).toBeGreaterThanOrEqual(midDanger);
  });
});

// ── Resource Distribution Tests ──────────────────────────────

describe('resource distribution', () => {
  it('SPACE_STATION sectors have FUEL in their resources', () => {
    const sys = generateSystem(42);
    for (const row of sys.sectors) {
      for (const sector of row) {
        if (sector.type === SectorType.SPACE_STATION) {
          expect(sector.resources[ResourceType.FUEL]).toBeDefined();
          expect(sector.resources[ResourceType.FUEL]!).toBeGreaterThan(0);
        }
      }
    }
  });

  it('ASTEROID_FIELD sectors have SCRAP in their resources', () => {
    const sys = generateSystem(42);
    let found = false;
    for (const row of sys.sectors) {
      for (const sector of row) {
        if (sector.type === SectorType.ASTEROID_FIELD) {
          found = true;
          expect(sector.resources[ResourceType.SCRAP]).toBeDefined();
          expect(sector.resources[ResourceType.SCRAP]!).toBeGreaterThan(0);
        }
      }
    }
    // Ensure we actually tested at least one asteroid field
    expect(found).toBe(true);
  });

  it('DERELICT sectors have TECH and SCRAP', () => {
    // Check across multiple seeds to find at least one derelict
    let foundDerelict = false;
    for (const seed of [1, 42, 100, 200, 300, 400, 500]) {
      const sys = generateSystem(seed);
      for (const row of sys.sectors) {
        for (const sector of row) {
          if (sector.type === SectorType.DERELICT) {
            foundDerelict = true;
            expect(sector.resources[ResourceType.TECH]).toBeDefined();
            expect(sector.resources[ResourceType.SCRAP]).toBeDefined();
          }
        }
      }
      if (foundDerelict) break;
    }
    expect(foundDerelict).toBe(true);
  });

  it('PLANET sectors have FOOD and FUEL', () => {
    let foundPlanet = false;
    for (const seed of [1, 42, 100, 200, 300]) {
      const sys = generateSystem(seed);
      for (const row of sys.sectors) {
        for (const sector of row) {
          if (sector.type === SectorType.PLANET) {
            foundPlanet = true;
            expect(sector.resources[ResourceType.FOOD]).toBeDefined();
            expect(sector.resources[ResourceType.FUEL]).toBeDefined();
          }
        }
      }
      if (foundPlanet) break;
    }
    expect(foundPlanet).toBe(true);
  });
});

// ── Points of Interest Tests ─────────────────────────────────

describe('points of interest', () => {
  it('non-EMPTY sectors have 1-3 POIs', () => {
    const sys = generateSystem(42);
    for (const row of sys.sectors) {
      for (const sector of row) {
        if (sector.type !== SectorType.EMPTY) {
          expect(sector.pointsOfInterest.length).toBeGreaterThanOrEqual(1);
          expect(sector.pointsOfInterest.length).toBeLessThanOrEqual(3);
        }
      }
    }
  });

  it('EMPTY sectors have no POIs', () => {
    const sys = generateSystem(42);
    for (const row of sys.sectors) {
      for (const sector of row) {
        if (sector.type === SectorType.EMPTY) {
          expect(sector.pointsOfInterest.length).toBe(0);
        }
      }
    }
  });

  it('POIs have unique IDs within a system', () => {
    const sys = generateSystem(42);
    const ids = new Set<string>();
    for (const row of sys.sectors) {
      for (const sector of row) {
        for (const poi of sector.pointsOfInterest) {
          expect(ids.has(poi.id)).toBe(false);
          ids.add(poi.id);
        }
      }
    }
  });

  it('POIs start with visited=false', () => {
    const sys = generateSystem(42);
    for (const row of sys.sectors) {
      for (const sector of row) {
        for (const poi of sector.pointsOfInterest) {
          expect(poi.visited).toBe(false);
        }
      }
    }
  });
});

// ── getSectorAt Tests ────────────────────────────────────────

describe('getSectorAt', () => {
  const sys = generateSystem(42);

  it('returns the correct sector for valid positions', () => {
    const sector = getSectorAt(sys, { x: 0, y: 0 });
    expect(sector).not.toBeNull();
    expect(sector!.position).toEqual({ x: 0, y: 0 });
    expect(sector!.type).toBe(SectorType.SPACE_STATION);
  });

  it('returns null for negative x', () => {
    expect(getSectorAt(sys, { x: -1, y: 0 })).toBeNull();
  });

  it('returns null for negative y', () => {
    expect(getSectorAt(sys, { x: 0, y: -1 })).toBeNull();
  });

  it('returns null for x >= 8', () => {
    expect(getSectorAt(sys, { x: 8, y: 0 })).toBeNull();
  });

  it('returns null for y >= 8', () => {
    expect(getSectorAt(sys, { x: 0, y: 8 })).toBeNull();
  });

  it('returns null for far out-of-bounds positions', () => {
    expect(getSectorAt(sys, { x: 100, y: 100 })).toBeNull();
    expect(getSectorAt(sys, { x: -50, y: -50 })).toBeNull();
  });

  it('returns the exit sector at (7,7)', () => {
    const sector = getSectorAt(sys, { x: 7, y: 7 });
    expect(sector).not.toBeNull();
    expect(sector!.type).toBe(SectorType.EXIT);
  });
});

// ── revealSector Tests ───────────────────────────────────────

describe('revealSector', () => {
  it('sets visited=true for the given sector', () => {
    const sys = generateSystem(42);
    expect(sys.sectors[1][0].visited).toBe(false);

    const revealed = revealSector(sys, { x: 0, y: 1 });
    expect(revealed.sectors[1][0].visited).toBe(true);
  });

  it('does not mutate the original system (immutable)', () => {
    const sys = generateSystem(42);
    const originalVisited = sys.sectors[1][0].visited;

    revealSector(sys, { x: 0, y: 1 });

    // Original should be unchanged
    expect(sys.sectors[1][0].visited).toBe(originalVisited);
  });

  it('returns a new object, not the same reference', () => {
    const sys = generateSystem(42);
    const revealed = revealSector(sys, { x: 0, y: 1 });
    expect(revealed).not.toBe(sys);
    expect(revealed.sectors).not.toBe(sys.sectors);
  });

  it('does not affect other sectors', () => {
    const sys = generateSystem(42);
    const revealed = revealSector(sys, { x: 3, y: 3 });

    // Check a few other sectors are still false
    expect(revealed.sectors[0][1].visited).toBe(false);
    expect(revealed.sectors[2][2].visited).toBe(false);
    expect(revealed.sectors[7][7].visited).toBe(false);
  });

  it('keeps the start sector as visited', () => {
    const sys = generateSystem(42);
    const revealed = revealSector(sys, { x: 3, y: 3 });
    expect(revealed.sectors[0][0].visited).toBe(true);
  });

  it('handles out-of-bounds gracefully', () => {
    const sys = generateSystem(42);
    const result = revealSector(sys, { x: -1, y: -1 });
    // Should return the system unchanged (or equivalent)
    expect(result).toBeDefined();
  });
});

// ── scanAdjacentSectors Tests ────────────────────────────────

describe('scanAdjacentSectors', () => {
  it('scanner level 1 scans orthogonal neighbors only', () => {
    const sys = generateSystem(42);
    const scanned = scanAdjacentSectors(sys, { x: 3, y: 3 }, 1);

    // Orthogonal neighbors of (3,3): (2,3), (4,3), (3,2), (3,4)
    expect(scanned.sectors[3][2].scanned).toBe(true);
    expect(scanned.sectors[3][4].scanned).toBe(true);
    expect(scanned.sectors[2][3].scanned).toBe(true);
    expect(scanned.sectors[4][3].scanned).toBe(true);

    // Diagonal neighbors should NOT be scanned (distance 2)
    expect(scanned.sectors[2][2].scanned).toBe(false);
    expect(scanned.sectors[4][4].scanned).toBe(false);

    // The center itself should NOT be scanned (distance 0)
    expect(scanned.sectors[3][3].scanned).toBe(false);
  });

  it('scanner level 2 scans within distance 2', () => {
    const sys = generateSystem(42);
    const scanned = scanAdjacentSectors(sys, { x: 3, y: 3 }, 2);

    // Distance 1 neighbors
    expect(scanned.sectors[3][2].scanned).toBe(true);
    expect(scanned.sectors[3][4].scanned).toBe(true);
    expect(scanned.sectors[2][3].scanned).toBe(true);
    expect(scanned.sectors[4][3].scanned).toBe(true);

    // Distance 2 neighbors (diagonals and 2-steps)
    expect(scanned.sectors[2][2].scanned).toBe(true); // distance 2
    expect(scanned.sectors[4][4].scanned).toBe(true); // distance 2
    expect(scanned.sectors[1][3].scanned).toBe(true); // distance 2
    expect(scanned.sectors[5][3].scanned).toBe(true); // distance 2

    // Distance 3 should NOT be scanned
    expect(scanned.sectors[0][3].scanned).toBe(false); // distance 3
    expect(scanned.sectors[6][3].scanned).toBe(false); // distance 3
  });

  it('scanner level 3 scans within distance 3', () => {
    const sys = generateSystem(42);
    const scanned = scanAdjacentSectors(sys, { x: 3, y: 3 }, 3);

    // Distance 3 neighbors should be scanned
    expect(scanned.sectors[0][3].scanned).toBe(true); // distance 3
    expect(scanned.sectors[6][3].scanned).toBe(true); // distance 3

    // Distance 4 should NOT be scanned
    expect(scanned.sectors[7][3].scanned).toBe(false); // distance 4
  });

  it('does not mutate the original system (immutable)', () => {
    const sys = generateSystem(42);
    const originalScanned = sys.sectors[3][2].scanned;

    scanAdjacentSectors(sys, { x: 3, y: 3 }, 1);

    expect(sys.sectors[3][2].scanned).toBe(originalScanned);
  });

  it('returns a new object, not the same reference', () => {
    const sys = generateSystem(42);
    const scanned = scanAdjacentSectors(sys, { x: 3, y: 3 }, 1);
    expect(scanned).not.toBe(sys);
    expect(scanned.sectors).not.toBe(sys.sectors);
  });

  it('handles edge positions correctly (corner scan)', () => {
    const sys = generateSystem(42);
    const scanned = scanAdjacentSectors(sys, { x: 0, y: 0 }, 1);

    // Only (1,0) and (0,1) are valid neighbors
    expect(scanned.sectors[0][1].scanned).toBe(true);
    expect(scanned.sectors[1][0].scanned).toBe(true);
  });

  it('does not scan the center sector itself', () => {
    const sys = generateSystem(42);
    const scanned = scanAdjacentSectors(sys, { x: 4, y: 4 }, 3);
    expect(scanned.sectors[4][4].scanned).toBe(false);
  });
});

// ── Integration: combined operations ─────────────────────────

describe('integration', () => {
  it('reveal then scan does not lose visited state', () => {
    const sys = generateSystem(42);
    const revealed = revealSector(sys, { x: 1, y: 0 });
    const scanned = scanAdjacentSectors(revealed, { x: 1, y: 0 }, 1);

    expect(scanned.sectors[0][1].visited).toBe(true);
    // Neighbors should be scanned
    expect(scanned.sectors[0][0].scanned).toBe(true);
    expect(scanned.sectors[0][2].scanned).toBe(true);
    expect(scanned.sectors[1][1].scanned).toBe(true);
  });

  it('full workflow: generate, reveal, scan, getSectorAt', () => {
    const sys = generateSystem(12345);

    // Verify grid
    expect(sys.sectors.length).toBe(8);

    // Reveal a sector
    const afterReveal = revealSector(sys, { x: 1, y: 0 });
    expect(afterReveal.sectors[0][1].visited).toBe(true);

    // Scan from there
    const afterScan = scanAdjacentSectors(afterReveal, { x: 1, y: 0 }, 2);

    // Get a scanned sector
    const sector = getSectorAt(afterScan, { x: 2, y: 0 });
    expect(sector).not.toBeNull();
    expect(sector!.scanned).toBe(true);

    // Original system is untouched
    expect(sys.sectors[0][1].visited).toBe(false);
    expect(sys.sectors[0][2].scanned).toBe(false);
  });
});
