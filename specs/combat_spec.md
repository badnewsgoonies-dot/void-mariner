# L2 Spec: Combat Domain

## Objective
Implement the turn-based combat system: enemy generation, combat initialization, player action assignment, turn resolution with damage calculation, retreat mechanics, and victory/defeat detection.

## Owned Files
You MUST create these files and ONLY these files:
- `src/combat/index.ts` — Public API exporting all CombatAPI functions
- `src/combat/combat.ts` — Combat turn resolution logic
- `src/combat/enemies.ts` — Enemy generation and templates
- `src/combat/combat.test.ts` — Vitest tests

You MUST NOT modify any files outside `src/combat/`.

## Type Contract
Import all types from `../shared/types.ts`. You must implement functions matching the `CombatAPI` interface:

```typescript
interface CombatAPI {
  initCombat(enemy: EnemyShip): CombatState;
  setPlayerActions(state: CombatState, actions: CombatAction[]): CombatState;
  resolveTurn(state: CombatState, ship: Ship): { combat: CombatState; shipDamage: number; shieldDamage: number };
  generateEnemy(dangerLevel: number, seed: number): EnemyShip;
  canRetreat(state: CombatState): boolean;
  retreat(state: CombatState): CombatState;
  isCombatOver(state: CombatState): boolean;
}
```

Key types:
- `CombatState` — enemy (EnemyShip), turn, playerActions (CombatAction[]), log (CombatLogEntry[]), resolved, retreated, playerWon
- `CombatAction` — crewMemberId, actionType (CombatActionType enum)
- `CombatActionType` enum: FIRE, REPAIR, SHIELD_BOOST, SCAN_ENEMY, EVADE
- `EnemyShip` — name, type (EnemyType), hull, maxHull, shields, maxShields, weaponDamage, accuracy, evasion, loot
- `EnemyType` enum: PIRATE, DRONE, VOID_BEAST, ROGUE_AI
- `CombatLogEntry` — turn, actor, action, result, damage?
- `Ship` — full player ship state (used for crew skill lookups)
- `CrewRole` enum — used for skill-based damage/effects

## Requirements

### Enemy Generation (`enemies.ts`)
- `generateEnemy(dangerLevel: number, seed: number): EnemyShip`
- Use a seeded RNG (implement simple mulberry32 or similar, or import from worldgen — actually, do NOT import from worldgen. Implement your own simple seeded RNG in enemies.ts or a local util)
- Enemy type selection based on danger level:
  - Danger 1-3: DRONE (weak), PIRATE (medium)
  - Danger 4-6: PIRATE (medium), VOID_BEAST (strong)
  - Danger 7-10: VOID_BEAST (strong), ROGUE_AI (boss-tier)
- Base stats scaled by danger level:
  - DRONE: hull 30+danger*5, shields 10+danger*3, weaponDamage 5+danger, accuracy 0.4+danger*0.03, evasion 0.3
  - PIRATE: hull 40+danger*8, shields 20+danger*5, weaponDamage 8+danger*2, accuracy 0.5+danger*0.03, evasion 0.2
  - VOID_BEAST: hull 60+danger*10, shields 5, weaponDamage 12+danger*3, accuracy 0.6+danger*0.02, evasion 0.1
  - ROGUE_AI: hull 80+danger*12, shields 40+danger*8, weaponDamage 10+danger*2, accuracy 0.7+danger*0.02, evasion 0.15
- Loot scales with danger: more resources for harder enemies
- Generate thematic names: "Rusty Corsair", "Void Lurker", "Rogue Sentinel", etc.

### Combat Init (`combat.ts`)
- `initCombat(enemy)`: create CombatState with turn=1, empty playerActions, empty log, resolved=false, retreated=false, playerWon=false

### Set Player Actions
- `setPlayerActions(state, actions)`: set the playerActions array on combat state
- Validates: each action's crewMemberId should be unique (one action per crew member)
- Returns new state with actions set

### Turn Resolution (`combat.ts`)
- `resolveTurn(state, ship)`: this is the core combat logic
- Returns `{ combat: CombatState, shipDamage: number, shieldDamage: number }`
- The caller (integration) applies damage to the ship — combat domain does NOT modify ship

**Player phase** (process each player action):
1. **FIRE**: Base damage = 10. Modified by gunner skill: `damage = 10 + getBestSkillForRole(GUNNER) * 2`. Hit chance = 0.7 + pilot_skill * 0.03 - enemy.evasion. If hit, apply to enemy shields first, overflow to hull.
2. **REPAIR**: Restores 5 + engineer_skill hull to enemy? No — REPAIR reduces `shipDamage` that will be returned (the integration layer applies this as hull repair). Record as negative shipDamage contribution: `repairAmount = 5 + engineerSkill`. Actually, simpler: track a `repairAmount` during resolution and subtract it from final shipDamage.
3. **SHIELD_BOOST**: Restores 10 + engineer_skill to shields. Record as negative shieldDamage.
4. **SCAN_ENEMY**: Increases accuracy of all subsequent FIRE actions this turn by +0.15. If scientist skill >= 7, also reveals enemy evasion (log entry).
5. **EVADE**: Reduces enemy accuracy this turn by 0.2. Stacks with pilot skill.

**Enemy phase**:
- Enemy fires: hit chance = enemy.accuracy - (pilot_skill * 0.03) - evade_bonus
- If hit: damage = enemy.weaponDamage. Apply to shields first (shieldDamage), overflow to hull (shipDamage).
- Clamp hit chance between 0.1 and 0.95

**Crit system**: If hit roll < 0.1 * gunner_skill/10, it's a crit: double damage.

**After both phases**:
- Check if enemy hull <= 0: set playerWon=true, resolved=true
- The caller checks if player hull <= 0 after applying shipDamage
- Increment turn counter
- Append log entries for all actions

### Retreat
- `canRetreat(state)`: can retreat if turn >= 2 (can't flee immediately)
- `retreat(state)`: sets retreated=true, resolved=true

### Combat Over
- `isCombatOver(state)`: returns true if `resolved` is true

## Skill Lookups
The `resolveTurn` function receives the player's `Ship` to look up crew skills. Use:
- `ship.crew.filter(c => c.alive)` to find alive crew
- Look up skills via `crew.skills[CrewRole.GUNNER]` etc.
- If no alive crew member has the relevant role, use skill level 0

## All Functions Are Pure
- NEVER mutate input parameters
- Always return new objects

## Export Format
`src/combat/index.ts` must export all CombatAPI function names as named exports.

## Test Requirements (`combat.test.ts`)
Write Vitest tests covering:
1. **Enemy generation**: correct type for danger level, stats scale with danger
2. **Enemy generation determinism**: same seed+danger = same enemy
3. **Init combat**: correct initial state
4. **Set player actions**: actions are stored, one per crew member
5. **Turn resolution — FIRE action**: damage dealt to enemy, shields absorb first
6. **Turn resolution — REPAIR**: reduces ship damage taken
7. **Turn resolution — SHIELD_BOOST**: reduces shield damage taken
8. **Turn resolution — EVADE**: reduces enemy hit chance
9. **Turn resolution — enemy fires back**: ship takes damage
10. **Combat over — enemy defeated**: playerWon=true when hull<=0
11. **Retreat**: sets retreated and resolved
12. **Cannot retreat turn 1**: canRetreat returns false on turn 1
13. **Loot present**: defeated enemy has loot
14. **Immutability**: input state not mutated

## What NOT To Do
- Do NOT create files outside `src/combat/`
- Do NOT import from other domains (worldgen, ship, events, renderer)
- Do NOT mutate input parameters
- Do NOT use `Math.random()` — use seeded RNG for enemy generation
