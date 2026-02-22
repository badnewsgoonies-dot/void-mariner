# Void Mariner — Architecture

## Overview

Top-down space survival roguelike. Player pilots a ship through a procedurally
generated 8x8 sector star system, scavenging resources, managing crew, trading,
and surviving turn-based combat encounters. Pure TypeScript, canvas-only rendering.

## Directory Structure

```
src/
  shared/types.ts         ← Master type contract (L1 owned, read-only for all domains)
  worldgen/               ← L2: World generation domain
    index.ts              ← Public API (implements WorldGenAPI)
    generator.ts          ← Star system procedural generation
    rng.ts                ← Seeded PRNG utility
    worldgen.test.ts      ← Vitest tests
  ship/                   ← L2: Ship & crew domain
    index.ts              ← Public API (implements ShipAPI)
    ship.ts               ← Ship state functions
    crew.ts               ← Crew management functions
    ship.test.ts          ← Vitest tests
  combat/                 ← L2: Combat domain
    index.ts              ← Public API (implements CombatAPI)
    combat.ts             ← Turn resolution logic
    enemies.ts            ← Enemy generation and AI
    combat.test.ts        ← Vitest tests
  events/                 ← L2: Events & economy domain
    index.ts              ← Public API (implements EventsAPI)
    events.ts             ← Event generation and resolution
    trading.ts            ← Trade system
    quests.ts             ← Quest chain system
    events.test.ts        ← Vitest tests
  renderer/               ← L2: Renderer & UI domain
    index.ts              ← Public API (implements RendererAPI)
    sectorMap.ts          ← Sector map view renderer
    combatView.ts         ← Combat view renderer
    hud.ts                ← HUD overlay
    input.ts              ← Keyboard input mapping
    particles.ts          ← Simple particle effects
  integration/
    main.ts               ← Game loop, wires all domains (L1 owned)
index.html                ← Entry point (L1 owned)
```

## Domain Responsibilities

### worldgen
- Generates star systems from a numeric seed (deterministic)
- Creates 8x8 sector grid with varied sector types
- Places resources, points of interest, start/exit positions
- Manages fog of war (visited/scanned state)
- Does NOT manage game state or ship movement

### ship
- Creates and manages ship state (hull, shields, fuel, cargo)
- Manages crew roster (health, morale, skills, roles)
- Handles cargo add/remove with capacity checks
- Applies ship upgrades
- Does NOT handle combat damage resolution or rendering

### combat
- Initializes turn-based combat encounters
- Generates enemies scaled to danger level
- Resolves combat turns: player actions → enemy actions → damage
- Tracks combat log, retreat, victory/defeat
- Does NOT modify ship state directly — returns damage numbers

### events
- Generates random events based on sector properties
- Resolves event choices with skill checks
- Manages trade offers at stations (buy/sell)
- Manages multi-stage quest chains
- Does NOT modify ship state directly — returns resource deltas

### renderer
- Renders all game views to HTML canvas
- Draws HUD (fuel, hull, shields, crew, cargo)
- Maps keyboard input to InputAction enum
- Manages screen transitions between views
- Simple particle effects for combat
- Does NOT modify game state — read-only consumer

## Cross-Domain Boundaries

All domain interactions flow through `shared/types.ts` interfaces:

```
worldgen → StarSystem, Sector, Position
ship     → Ship, CrewMember
combat   → CombatState, EnemyShip, CombatAction
events   → GameEvent, EventOutcome, TradeOffer, QuestStage
renderer → consumes GameState (read-only)
```

`integration/main.ts` is the ONLY file that imports from multiple domains.
Each domain imports ONLY from `shared/types.ts`.

## Game Loop (integration/main.ts)

```
1. Title screen → player presses Enter → generate system from seed
2. SECTOR_MAP view:
   - Arrow keys: move to adjacent sector (costs 1 fuel, modified by engine upgrade)
   - 'S' key: scan nearby sectors
   - Moving into sector: reveal it, check for encounters
3. If sector has combat encounter → switch to COMBAT view
4. If sector has event → switch to EVENT view
5. If sector is station → enable TRADE view
6. COMBAT view: assign crew actions → resolve turn → repeat or end
7. EVENT view: read description → pick choice → see outcome
8. TRADE view: buy/sell resources
9. Win: reach EXIT sector. Lose: hull=0 or fuel=0 with no station reachable.
```

## State Serialization

GameState is fully JSON-serializable. Save/load via:
- Save: `localStorage.setItem('void-mariner-save', JSON.stringify(gameState))`
- Load: `JSON.parse(localStorage.getItem('void-mariner-save'))`

## Testing Strategy

- Each non-renderer domain has a `.test.ts` file using Vitest
- Tests verify pure functions against the type contract
- No DOM/canvas mocking needed — renderer is excluded from tests
- Run: `npx vitest run`
