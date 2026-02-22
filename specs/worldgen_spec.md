# L2 Spec: World Generation Domain

## Objective
Implement the procedural star system generator that creates deterministic 8x8 sector grids with varied terrain, resources, points of interest, and fog of war management.

## Owned Files
You MUST create these files and ONLY these files:
- `src/worldgen/index.ts` — Public API exporting all WorldGenAPI functions
- `src/worldgen/generator.ts` — Star system generation logic
- `src/worldgen/rng.ts` — Seeded pseudo-random number generator
- `src/worldgen/worldgen.test.ts` — Vitest tests

You MUST NOT modify any files outside `src/worldgen/`.

## Type Contract
Import all types from `../shared/types.ts`. You must implement functions matching the `WorldGenAPI` interface:

```typescript
interface WorldGenAPI {
  generateSystem(seed: number): StarSystem;
  revealSector(system: StarSystem, position: Position): StarSystem;
  scanAdjacentSectors(system: StarSystem, position: Position, scannerLevel: number): StarSystem;
  getSectorAt(system: StarSystem, position: Position): Sector | null;
}
```

Key types you'll use:
- `StarSystem` — contains `seed`, `name`, `sectors` (8x8 `Sector[][]`), `startPosition`, `exitPosition`
- `Sector` — contains `position`, `type` (SectorType enum), `pointsOfInterest`, `visited`, `scanned`, `resources`, `dangerLevel`
- `PointOfInterest` — contains `id`, `type`, `name`, `description`, `resources`, `hasEncounter`, `encounterType`, `visited`
- `Position` — `{x: number, y: number}` where x=0-7, y=0-7
- `ResourceType` enum: FUEL, SCRAP, FOOD, TECH, CREDITS
- `SectorType` enum: EMPTY, ASTEROID_FIELD, NEBULA, STAR, PLANET, SPACE_STATION, DERELICT, ANOMALY, EXIT

## Requirements

### Seeded RNG (`rng.ts`)
- Implement a seeded PRNG (e.g., mulberry32 or similar simple algorithm)
- `createRng(seed: number): () => number` — returns a function that produces deterministic floats in [0, 1)
- Must be deterministic: same seed always produces same sequence

### System Generation (`generator.ts`)
- `generateSystem(seed: number): StarSystem`
- Creates an 8x8 grid of Sectors
- Start position: always (0, 0)
- Exit position: always (7, 7)
- Sector type distribution (approximate):
  - 40% EMPTY
  - 15% ASTEROID_FIELD (tend to have SCRAP)
  - 10% NEBULA
  - 10% PLANET (tend to have FOOD, FUEL)
  - 10% SPACE_STATION (always has trade, FUEL available)
  - 5% DERELICT (tend to have TECH, SCRAP)
  - 5% ANOMALY (random resources, events)
  - 2-3 stations guaranteed placed randomly
  - Exit sector at (7,7) is type EXIT
  - Start sector at (0,0) is SPACE_STATION (player starts with access to trade)
- Danger level increases with Manhattan distance from (0,0), range 1-10
- Each non-EMPTY sector has 1-3 PointsOfInterest
- Resources distributed based on sector type
- Encounters: ~30% of non-station sectors have encounters (combat for high-danger, event for low-danger)
- All sectors start with `visited: false, scanned: false` EXCEPT the start sector which is `visited: true`
- Generate a random system name from seed

### Reveal Sector (`index.ts`)
- `revealSector(system, position)`: returns new StarSystem with that sector's `visited` set to true
- Immutable: returns a new object, does not mutate input

### Scan Adjacent Sectors (`index.ts`)
- `scanAdjacentSectors(system, position, scannerLevel)`: marks sectors within `scannerLevel` Manhattan distance as `scanned: true`
- Scanner level 1: only orthogonal neighbors (4 sectors)
- Scanner level 2: all within distance 2 (up to 12 sectors)
- Scanner level 3: all within distance 3
- Returns new StarSystem, immutable

### Get Sector (`index.ts`)
- `getSectorAt(system, position)`: returns Sector or null if out of bounds (x/y outside 0-7)

## Export Format
`src/worldgen/index.ts` must export:
```typescript
export { generateSystem, revealSector, scanAdjacentSectors, getSectorAt } from './generator';
// or defined locally and re-exported — as long as the names match
```

## Test Requirements (`worldgen.test.ts`)
Write Vitest tests covering:
1. **Determinism**: same seed produces identical system
2. **Grid dimensions**: system.sectors is 8x8
3. **Start/exit positions**: start=(0,0), exit=(7,7)
4. **Start sector**: visited=true, type=SPACE_STATION
5. **Exit sector**: type=EXIT
6. **Sector bounds**: getSectorAt returns null for out-of-bounds
7. **Reveal sector**: visiting sets visited=true, immutable
8. **Scan sectors**: scanner level affects range correctly
9. **Danger scaling**: sectors far from start have higher danger
10. **Resource distribution**: stations have fuel, asteroid fields have scrap

## What NOT To Do
- Do NOT create files outside `src/worldgen/`
- Do NOT import from other domains (ship, combat, events, renderer)
- Do NOT use `Math.random()` — always use seeded RNG
- Do NOT mutate input parameters — all functions return new objects
