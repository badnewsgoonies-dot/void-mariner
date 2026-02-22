# L2 Spec: Renderer & UI Domain

## Objective
Implement the canvas-based renderer that draws all game views (sector map, combat, events, ship management, trade, HUD), handles keyboard input mapping, and provides simple particle effects. The renderer is a read-only consumer of GameState — it NEVER modifies game state.

## Owned Files
You MUST create these files and ONLY these files:
- `src/renderer/index.ts` — Public API exporting RendererAPI + input handling
- `src/renderer/sectorMap.ts` — Sector map view renderer
- `src/renderer/combatView.ts` — Combat view renderer
- `src/renderer/shipView.ts` — Ship management view renderer
- `src/renderer/eventView.ts` — Event/trade view renderer
- `src/renderer/hud.ts` — HUD overlay (resource bars, crew status)
- `src/renderer/input.ts` — Keyboard input to InputAction mapping
- `src/renderer/particles.ts` — Simple particle effects for combat
- `src/renderer/colors.ts` — Color constants and theme

You MUST NOT modify any files outside `src/renderer/`.

## Type Contract
Import all types from `../shared/types.ts`. You must implement the `RendererAPI` interface plus input handling:

```typescript
interface RendererAPI {
  init(canvas: HTMLCanvasElement): void;
  render(state: GameState): void;
  destroy(): void;
}
```

Additionally export:
```typescript
export function mapKeyToAction(key: string): InputAction | null;
```

Key types you consume (read-only):
- `GameState` — seed, system, ship, playerPosition, view, combat, activeEvent, activeQuests, discoveryLog, tradeOffers, turn, gameOver, victory, message
- `GameView` enum: TITLE, SECTOR_MAP, COMBAT, EVENT, SHIP_MANAGEMENT, TRADE, GAME_OVER
- `StarSystem`, `Sector`, `Position` — for sector map
- `Ship`, `CrewMember` — for HUD and ship management
- `CombatState`, `EnemyShip` — for combat view
- `ActiveEvent`, `GameEvent` — for event view
- `TradeOffer` — for trade view
- `InputAction` enum — for input mapping

## Requirements

### Canvas Setup (`index.ts`)
- `init(canvas)`: store canvas reference, get 2D context, set canvas size to 960x640
- `render(state)`: clear canvas, then dispatch to view renderer based on `state.view`
- `destroy()`: clean up any references
- Canvas coordinate system: (0,0) top-left, x-right, y-down

### Color Theme (`colors.ts`)
Export color constants:
```
BACKGROUND: '#0a0a1a'     (deep space black-blue)
GRID_LINE: '#1a1a3a'      (subtle grid)
FOG: '#0d0d20'            (unexplored)
SCANNED: '#151530'        (scanned but unvisited)
VISITED: '#1a1a40'        (visited sector bg)
PLAYER: '#00ff88'         (player marker — bright green)
STATION: '#ffaa00'        (station — amber)
DANGER: '#ff3344'         (enemies, danger)
SHIELD: '#4488ff'         (shields — blue)
HULL: '#88cc44'           (hull — green)
FUEL: '#ff8800'           (fuel — orange)
TEXT: '#ccccdd'            (default text)
TEXT_DIM: '#666688'        (secondary text)
HIGHLIGHT: '#ffffff'       (highlighted/selected)
EXIT: '#ff44ff'            (exit sector — magenta)
```

### Sector Map View (`sectorMap.ts`)
- Draw 8x8 grid, each cell ~80x60 pixels (with margin for HUD)
- Map area: 640x480 pixels (left side), HUD: 320x480 (right side)
- Fog of war:
  - Unvisited+unscanned: dark fog color, no details
  - Scanned but unvisited: dim, show sector type icon
  - Visited: full brightness, show type and resources
- Sector type indicators (simple shapes/text):
  - EMPTY: just the dim grid cell
  - ASTEROID_FIELD: small dots/rocks character "◆"
  - NEBULA: wavy "≋"
  - STAR: bright dot "★"
  - PLANET: circle "●"
  - SPACE_STATION: square "■"
  - DERELICT: triangle "△"
  - ANOMALY: question mark "?"
  - EXIT: arrow "▶" or "EXIT" text in magenta
- Player position: bright green marker/border on current cell
- Show sector danger level as colored border (green→yellow→red as 1→10)
- Movement hint: show arrows on navigable adjacent sectors

### Combat View (`combatView.ts`)
- Split screen: player ship info (left), enemy info (right), log (bottom)
- Player side: ship name, hull bar, shield bar, crew list with assigned actions
- Enemy side: enemy name+type, hull bar, shield bar
- Health/shield bars: colored rectangles with numeric values
- Combat log: scrollable text area showing last 8 log entries
- Action menu: list available actions numbered 1-5 (FIRE, REPAIR, SHIELD_BOOST, SCAN, EVADE)
- Current turn number displayed

### Ship Management View (`shipView.ts`)
- Crew roster: list each crew member with role, health bar, morale bar, skills
- Ship stats: hull, shields, fuel, cargo summary
- Upgrade list: show current upgrade levels
- Dead crew shown grayed out with "DECEASED"

### Event View (`eventView.ts`)
- Event title and description text (word-wrapped)
- Choice list numbered 1-N
- If a choice has requirements, show them (e.g., "[Requires Engineer 5+]")
- After choice selected: show outcome text and resource changes
- For trade view (TRADE GameView): list trade offers with buy/sell prices

### HUD Overlay (`hud.ts`)
- Always drawn on right side (320px wide) during SECTOR_MAP view
- Fuel bar (orange), Hull bar (green), Shields bar (blue)
- Each bar: label + colored rectangle + "current/max" text
- Crew summary: names and health indicators (green dot = healthy, yellow = wounded, red = critical, X = dead)
- Cargo summary: resource counts
- Current turn number
- Active quest info (if any)
- Status message at bottom

### Input Mapping (`input.ts`)
```typescript
export function mapKeyToAction(key: string): InputAction | null
```
Mapping:
- ArrowUp / w → MOVE_UP
- ArrowDown / s → MOVE_DOWN
- ArrowLeft / a → MOVE_LEFT
- ArrowRight / d → MOVE_RIGHT
- Enter / Space → CONFIRM
- Escape / Backspace → CANCEL
- q → SCAN
- 1-6 → MENU_1 through MENU_6
- F5 → SAVE
- F9 → LOAD
- Return null for unmapped keys

### Particle Effects (`particles.ts`)
Simple particle system for combat visual feedback:
- `createParticleSystem()`: returns object with `emit(x, y, color, count)` and `update(dt)` and `draw(ctx)`
- Projectile: single bright pixel moving from attacker to target
- Explosion: 5-10 particles radiating outward, fading over 0.5s
- Shield flash: brief blue overlay on hit ship
- Particles have: x, y, vx, vy, life, maxLife, color
- Update: move by velocity, decrease life, remove when life <= 0
- Draw: small filled circles with alpha based on remaining life

### Title Screen (in index.ts or sectorMap.ts)
- When `state.view === TITLE`:
  - Draw "VOID MARINER" in large text, centered
  - "Press ENTER to begin" below
  - Simple starfield background (random dots)

### Game Over Screen
- When `state.view === GAME_OVER`:
  - If victory: "SYSTEM ESCAPED — YOU SURVIVED" in green
  - If defeat: "SHIP DESTROYED — GAME OVER" in red
  - Show final stats: turns survived, sectors explored, enemies defeated
  - "Press ENTER to restart"

## No Tests Required
The renderer domain does NOT need Vitest tests (it's canvas-dependent). There is NO `renderer.test.ts` file.

## Export Format
`src/renderer/index.ts` must export:
```typescript
export { init, render, destroy } from '...';  // RendererAPI functions
export { mapKeyToAction } from './input';
```

## What NOT To Do
- Do NOT create files outside `src/renderer/`
- Do NOT import from other domains (worldgen, ship, combat, events)
- Do NOT modify game state — renderer is read-only
- Do NOT create test files (renderer is exempt from testing)
- Do NOT use external libraries — canvas API only
- Do NOT use images/sprites — use shapes, text characters, and colors only
