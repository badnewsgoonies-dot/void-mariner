# L2 Spec: Ship & Crew Domain

## Objective
Implement ship state management including hull/shields/fuel, crew roster with roles and skills, cargo management with capacity limits, and ship upgrades. All functions are pure — they take state in, return new state out.

## Owned Files
You MUST create these files and ONLY these files:
- `src/ship/index.ts` — Public API exporting all ShipAPI functions
- `src/ship/ship.ts` — Ship state management functions
- `src/ship/crew.ts` — Crew creation and management functions
- `src/ship/ship.test.ts` — Vitest tests

You MUST NOT modify any files outside `src/ship/`.

## Type Contract
Import all types from `../shared/types.ts`. You must implement functions matching the `ShipAPI` interface:

```typescript
interface ShipAPI {
  createStartingShip(): Ship;
  consumeFuel(ship: Ship, amount: number): Ship;
  addCargo(ship: Ship, resource: ResourceType, amount: number): Ship;
  removeCargo(ship: Ship, resource: ResourceType, amount: number): Ship;
  repairHull(ship: Ship, amount: number): Ship;
  rechargeShields(ship: Ship, amount: number): Ship;
  applyUpgrade(ship: Ship, upgrade: UpgradeType): Ship;
  updateMorale(ship: Ship, change: number): Ship;
  updateCrewHealth(ship: Ship, crewId: string, change: number): Ship;
  getCargoCount(ship: Ship): number;
  getCrewByRole(ship: Ship, role: CrewRole): CrewMember | undefined;
  getBestSkillForRole(ship: Ship, role: CrewRole): number;
}
```

Key types:
- `Ship` — hull, maxHull, shields, maxShields, fuel, maxFuel, cargo (Partial<Record<ResourceType, number>>), maxCargo, crew (CrewMember[]), upgrades (ShipUpgrade[])
- `CrewMember` — id, name, role, skills (Record<CrewRole, number>), health (0-100), maxHealth, morale (0-100), alive
- `ShipUpgrade` — type (UpgradeType), level (1-3)
- `ResourceType` enum: FUEL, SCRAP, FOOD, TECH, CREDITS
- `CrewRole` enum: PILOT, ENGINEER, MEDIC, GUNNER, SCIENTIST
- `UpgradeType` enum: ENGINE, WEAPONS, SHIELDS, SCANNER, CARGO_BAY

## Requirements

### Starting Ship (`createStartingShip`)
- Hull: 100/100
- Shields: 50/50
- Fuel: 30/30
- Max cargo: 20
- Starting cargo: { FUEL: 5, FOOD: 5, SCRAP: 3 }
- Crew: 4 members — Pilot, Engineer, Medic, Gunner
- Each crew member: health 100, morale 80, primary skill 7, other skills 3-5
- Upgrades: all at level 1
- Generate crew names (hardcoded list is fine, e.g., "Kira", "Rex", "Nova", "Jace")

### Crew Creation (`crew.ts`)
- `createCrewMember(name: string, role: CrewRole): CrewMember`
- Primary role skill: 7
- Other skills: random between 3-5 (use simple deterministic values, not Math.random)
- Health: 100/100, Morale: 80, alive: true
- Generate unique ID (simple counter or name-based)

### Fuel Management
- `consumeFuel(ship, amount)`: reduce fuel by amount, clamp to 0
- If fuel would go negative, set to 0 (caller checks for game over)

### Cargo Management
- `addCargo(ship, resource, amount)`: add resource to cargo
  - Check capacity: `getCargoCount(ship) + amount <= ship.maxCargo`
  - If would exceed, add only what fits
  - CREDITS do not count toward cargo capacity (they're weightless)
- `removeCargo(ship, resource, amount)`: remove resource from cargo
  - If more than available, remove only what exists (clamp to 0)
- `getCargoCount(ship)`: sum of all cargo values EXCEPT CREDITS

### Hull & Shields
- `repairHull(ship, amount)`: increase hull, clamp to maxHull
- `rechargeShields(ship, amount)`: increase shields, clamp to maxShields

### Upgrades
- `applyUpgrade(ship, upgradeType)`: increment upgrade level (max 3)
  - ENGINE: reduces fuel consumption (flavor — integration uses this)
  - WEAPONS: +10 maxHull per level? No — weapons don't affect hull. Just level up.
  - SHIELDS: +25 maxShields per level, also set current shields to new max
  - SCANNER: level stored for worldgen to use
  - CARGO_BAY: +10 maxCargo per level
- If upgrade already at level 3, return ship unchanged

### Morale
- `updateMorale(ship, change)`: apply `change` to ALL alive crew members' morale, clamp 0-100

### Crew Health
- `updateCrewHealth(ship, crewId, change)`: modify specific crew member's health, clamp 0-maxHealth
  - If health reaches 0, set `alive: false`

### Query Functions
- `getCrewByRole(ship, role)`: returns first alive crew member with that role, or undefined
- `getBestSkillForRole(ship, role)`: returns highest skill value for that role among alive crew, or 0

## All Functions Are Pure
- NEVER mutate input parameters
- Always return new objects (use spread operator or structuredClone)
- This is critical for game state management

## Export Format
`src/ship/index.ts` must export all ShipAPI function names as named exports.

## Test Requirements (`ship.test.ts`)
Write Vitest tests covering:
1. **Starting ship**: correct initial values for hull, shields, fuel, cargo, crew count
2. **Fuel consumption**: reduces fuel, clamps to 0
3. **Cargo add**: adds resource, respects capacity limit
4. **Cargo remove**: removes resource, clamps to 0
5. **Credits exemption**: credits don't count toward cargo capacity
6. **Hull repair**: increases hull, clamps to max
7. **Shield recharge**: increases shields, clamps to max
8. **Upgrade application**: level increases, max level 3, shield upgrade increases maxShields
9. **Cargo bay upgrade**: increases maxCargo
10. **Morale update**: applies to all alive crew, clamps 0-100
11. **Crew health**: reduces health, marks dead at 0
12. **getCrewByRole**: finds correct crew member, returns undefined if none alive
13. **getBestSkillForRole**: returns highest skill
14. **Immutability**: original ship is not mutated

## What NOT To Do
- Do NOT create files outside `src/ship/`
- Do NOT import from other domains
- Do NOT use `Math.random()` — use deterministic values
- Do NOT mutate input parameters
