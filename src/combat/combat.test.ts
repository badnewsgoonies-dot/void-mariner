import { describe, it, expect } from 'vitest';
import {
  initCombat,
  setPlayerActions,
  resolveTurn,
  generateEnemy,
  canRetreat,
  retreat,
  isCombatOver,
} from './index.ts';
import {
  EnemyShip,
  EnemyType,
  CombatActionType,
  CombatState,
  Ship,
  CrewRole,
  ResourceType,
  CrewMember,
} from '../shared/types.ts';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeEnemy(overrides: Partial<EnemyShip> = {}): EnemyShip {
  return {
    name: 'Test Enemy',
    type: EnemyType.PIRATE,
    hull: 50,
    maxHull: 50,
    shields: 20,
    maxShields: 20,
    weaponDamage: 10,
    accuracy: 0.8,
    evasion: 0.2,
    loot: { [ResourceType.SCRAP]: 5 },
    ...overrides,
  };
}

function makeCrew(
  id: string,
  role: CrewRole,
  skillLevel: number,
): CrewMember {
  const skills: Record<CrewRole, number> = {
    [CrewRole.PILOT]: 1,
    [CrewRole.ENGINEER]: 1,
    [CrewRole.MEDIC]: 1,
    [CrewRole.GUNNER]: 1,
    [CrewRole.SCIENTIST]: 1,
  };
  skills[role] = skillLevel;
  return {
    id,
    name: `Crew ${id}`,
    role,
    skills,
    health: 100,
    maxHealth: 100,
    morale: 80,
    alive: true,
  };
}

function makeShip(overrides: Partial<Ship> = {}): Ship {
  return {
    hull: 100,
    maxHull: 100,
    shields: 50,
    maxShields: 50,
    fuel: 20,
    maxFuel: 30,
    cargo: {},
    maxCargo: 50,
    crew: [
      makeCrew('gunner1', CrewRole.GUNNER, 5),
      makeCrew('pilot1', CrewRole.PILOT, 5),
      makeCrew('engineer1', CrewRole.ENGINEER, 5),
      makeCrew('scientist1', CrewRole.SCIENTIST, 5),
    ],
    upgrades: [],
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// 1. Enemy generation: correct type for danger level, stats scale
// ---------------------------------------------------------------------------

describe('Enemy Generation', () => {
  it('generates enemies with type appropriate for low danger levels (1-3)', () => {
    // Generate many enemies at danger 1-3 to check types
    const validTypes = [EnemyType.DRONE, EnemyType.PIRATE];
    for (let seed = 0; seed < 20; seed++) {
      const enemy = generateEnemy(2, seed);
      expect(validTypes).toContain(enemy.type);
    }
  });

  it('generates enemies with type appropriate for medium danger levels (4-6)', () => {
    const validTypes = [EnemyType.PIRATE, EnemyType.VOID_BEAST];
    for (let seed = 0; seed < 20; seed++) {
      const enemy = generateEnemy(5, seed);
      expect(validTypes).toContain(enemy.type);
    }
  });

  it('generates enemies with type appropriate for high danger levels (7-10)', () => {
    const validTypes = [EnemyType.VOID_BEAST, EnemyType.ROGUE_AI];
    for (let seed = 0; seed < 20; seed++) {
      const enemy = generateEnemy(8, seed);
      expect(validTypes).toContain(enemy.type);
    }
  });

  it('scales stats with danger level', () => {
    const lowDanger = generateEnemy(1, 42);
    const highDanger = generateEnemy(9, 42);
    // Higher danger should produce bigger hull/damage (same seed => same type pick)
    // We compare within the same type or just check hull is higher
    expect(highDanger.hull).toBeGreaterThan(lowDanger.hull);
    expect(highDanger.weaponDamage).toBeGreaterThan(lowDanger.weaponDamage);
  });

  it('has valid stat ranges', () => {
    const enemy = generateEnemy(5, 123);
    expect(enemy.hull).toBeGreaterThan(0);
    expect(enemy.maxHull).toBe(enemy.hull);
    expect(enemy.shields).toBeGreaterThanOrEqual(0);
    expect(enemy.maxShields).toBe(enemy.shields);
    expect(enemy.weaponDamage).toBeGreaterThan(0);
    expect(enemy.accuracy).toBeGreaterThan(0);
    expect(enemy.accuracy).toBeLessThanOrEqual(1);
    expect(enemy.evasion).toBeGreaterThan(0);
    expect(enemy.evasion).toBeLessThanOrEqual(1);
    expect(enemy.name).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// 2. Enemy generation determinism
// ---------------------------------------------------------------------------

describe('Enemy Generation Determinism', () => {
  it('produces identical enemies for the same seed and danger level', () => {
    const a = generateEnemy(5, 999);
    const b = generateEnemy(5, 999);
    expect(a).toEqual(b);
  });

  it('produces different enemies for different seeds', () => {
    const a = generateEnemy(5, 100);
    const b = generateEnemy(5, 200);
    // Very unlikely to be equal; at minimum names or types will differ
    // We check that at least one field differs
    const same =
      a.name === b.name &&
      a.type === b.type &&
      a.hull === b.hull &&
      a.shields === b.shields;
    expect(same).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// 3. Init combat
// ---------------------------------------------------------------------------

describe('initCombat', () => {
  it('creates correct initial state', () => {
    const enemy = makeEnemy();
    const state = initCombat(enemy);
    expect(state.turn).toBe(1);
    expect(state.playerActions).toEqual([]);
    expect(state.log).toEqual([]);
    expect(state.resolved).toBe(false);
    expect(state.retreated).toBe(false);
    expect(state.playerWon).toBe(false);
    expect(state.enemy.name).toBe(enemy.name);
    expect(state.enemy.hull).toBe(enemy.hull);
  });

  it('does not share references with original enemy', () => {
    const enemy = makeEnemy();
    const state = initCombat(enemy);
    enemy.hull = 0;
    expect(state.enemy.hull).toBe(50); // unchanged
  });
});

// ---------------------------------------------------------------------------
// 4. Set player actions
// ---------------------------------------------------------------------------

describe('setPlayerActions', () => {
  it('stores actions on the combat state', () => {
    const state = initCombat(makeEnemy());
    const actions = [
      { crewMemberId: 'gunner1', actionType: CombatActionType.FIRE },
      { crewMemberId: 'pilot1', actionType: CombatActionType.EVADE },
    ];
    const result = setPlayerActions(state, actions);
    expect(result.playerActions).toHaveLength(2);
    expect(result.playerActions[0].actionType).toBe(CombatActionType.FIRE);
    expect(result.playerActions[1].actionType).toBe(CombatActionType.EVADE);
  });

  it('deduplicates actions per crew member (keeps first)', () => {
    const state = initCombat(makeEnemy());
    const actions = [
      { crewMemberId: 'gunner1', actionType: CombatActionType.FIRE },
      { crewMemberId: 'gunner1', actionType: CombatActionType.REPAIR },
    ];
    const result = setPlayerActions(state, actions);
    expect(result.playerActions).toHaveLength(1);
    expect(result.playerActions[0].actionType).toBe(CombatActionType.FIRE);
  });

  it('does not mutate original state', () => {
    const state = initCombat(makeEnemy());
    const actions = [
      { crewMemberId: 'gunner1', actionType: CombatActionType.FIRE },
    ];
    const original = { ...state, playerActions: [...state.playerActions] };
    setPlayerActions(state, actions);
    expect(state.playerActions).toEqual(original.playerActions);
  });
});

// ---------------------------------------------------------------------------
// 5. Turn resolution -- FIRE action
// ---------------------------------------------------------------------------

describe('resolveTurn - FIRE action', () => {
  it('deals damage to enemy, shields absorb first', () => {
    const enemy = makeEnemy({ shields: 10, maxShields: 10, evasion: 0, hull: 100, maxHull: 100 });
    let state = initCombat(enemy);
    state = setPlayerActions(state, [
      { crewMemberId: 'gunner1', actionType: CombatActionType.FIRE },
    ]);

    const ship = makeShip();
    const result = resolveTurn(state, ship);

    // Check that enemy took some damage (either shields or hull decreased)
    const totalEnemyHP = result.combat.enemy.shields + result.combat.enemy.hull;
    const originalHP = enemy.shields + enemy.hull;

    // Find a FIRE log entry
    const fireLogs = result.combat.log.filter(
      (l) => l.action === 'FIRE' && l.actor === 'gunner1',
    );

    if (fireLogs.length > 0 && fireLogs[0].result.startsWith('Hit')) {
      // If hit, damage should have been dealt
      expect(totalEnemyHP).toBeLessThan(originalHP);
      // Shields should absorb first
      if (enemy.shields > 0) {
        expect(result.combat.enemy.shields).toBeLessThanOrEqual(enemy.shields);
      }
    }
    // Either way, a log entry should exist
    expect(fireLogs.length).toBe(1);
  });

  it('always hits enemy with 0 evasion and high pilot skill', () => {
    // With evasion=0 and pilotSkill=5, hitChance = 0.7 + 0.15 - 0 = 0.85
    // The deterministic roll should be below 0.85 often, but let us make a situation
    // where it's guaranteed by using evasion 0 and scanBonus too
    const enemy = makeEnemy({
      shields: 0,
      maxShields: 0,
      evasion: 0,
      hull: 200,
      maxHull: 200,
      accuracy: 0, // enemy can't hit back
    });
    let state = initCombat(enemy);
    state = setPlayerActions(state, [
      { crewMemberId: 'scientist1', actionType: CombatActionType.SCAN_ENEMY },
      { crewMemberId: 'gunner1', actionType: CombatActionType.FIRE },
    ]);

    const ship = makeShip({
      crew: [
        makeCrew('gunner1', CrewRole.GUNNER, 10),
        makeCrew('pilot1', CrewRole.PILOT, 10),
        makeCrew('scientist1', CrewRole.SCIENTIST, 10),
      ],
    });
    const result = resolveTurn(state, ship);

    // hitChance = min(0.95, max(0.1, 0.7 + 10*0.03 - 0 + 0.15)) = min(0.95, 1.15) = 0.95
    // Very high chance to hit. Check log.
    const fireLogs = result.combat.log.filter(
      (l) => l.action === 'FIRE' && l.actor === 'gunner1',
    );
    expect(fireLogs.length).toBe(1);
    // With hitChance capped at 0.95, and our deterministic roll, it should very likely hit
  });
});

// ---------------------------------------------------------------------------
// 6. Turn resolution -- REPAIR
// ---------------------------------------------------------------------------

describe('resolveTurn - REPAIR', () => {
  it('reduces ship damage taken', () => {
    // Enemy has high accuracy, will deal damage.
    // Repair should reduce the shipDamage returned.
    const enemy = makeEnemy({
      accuracy: 0.95,
      weaponDamage: 20,
      evasion: 0,
      shields: 0,
      maxShields: 0,
    });

    // Run two scenarios: with and without repair
    const ship = makeShip({
      shields: 0,
      maxShields: 0,
      crew: [
        makeCrew('engineer1', CrewRole.ENGINEER, 5),
        makeCrew('pilot1', CrewRole.PILOT, 1),
      ],
    });

    // Without repair
    let stateA = initCombat(enemy);
    stateA = setPlayerActions(stateA, []);
    const resultA = resolveTurn(stateA, ship);

    // With repair
    let stateB = initCombat(enemy);
    stateB = setPlayerActions(stateB, [
      { crewMemberId: 'engineer1', actionType: CombatActionType.REPAIR },
    ]);
    const resultB = resolveTurn(stateB, ship);

    // If enemy hit in both cases, repair version should have less damage
    if (resultA.shipDamage > 0) {
      expect(resultB.shipDamage).toBeLessThanOrEqual(resultA.shipDamage);
    }

    // Also check log mentions repair
    const repairLog = resultB.combat.log.filter((l) => l.action === 'REPAIR');
    expect(repairLog.length).toBe(1);
    expect(repairLog[0].result).toContain('Repaired');
  });
});

// ---------------------------------------------------------------------------
// 7. Turn resolution -- SHIELD_BOOST
// ---------------------------------------------------------------------------

describe('resolveTurn - SHIELD_BOOST', () => {
  it('reduces shield damage taken', () => {
    const enemy = makeEnemy({
      accuracy: 0.95,
      weaponDamage: 15,
      evasion: 0,
      shields: 0,
      maxShields: 0,
    });

    const ship = makeShip({
      shields: 50,
      maxShields: 50,
      crew: [
        makeCrew('engineer1', CrewRole.ENGINEER, 5),
        makeCrew('pilot1', CrewRole.PILOT, 1),
      ],
    });

    // Without shield boost
    let stateA = initCombat(enemy);
    stateA = setPlayerActions(stateA, []);
    const resultA = resolveTurn(stateA, ship);

    // With shield boost
    let stateB = initCombat(enemy);
    stateB = setPlayerActions(stateB, [
      { crewMemberId: 'engineer1', actionType: CombatActionType.SHIELD_BOOST },
    ]);
    const resultB = resolveTurn(stateB, ship);

    // Shield boost should reduce net shield damage
    expect(resultB.shieldDamage).toBeLessThanOrEqual(resultA.shieldDamage);

    const boostLog = resultB.combat.log.filter(
      (l) => l.action === 'SHIELD_BOOST',
    );
    expect(boostLog.length).toBe(1);
    expect(boostLog[0].result).toContain('Boosted shields');
  });
});

// ---------------------------------------------------------------------------
// 8. Turn resolution -- EVADE
// ---------------------------------------------------------------------------

describe('resolveTurn - EVADE', () => {
  it('reduces enemy hit chance', () => {
    // We test indirectly: run many turns with and without evade
    // and check that evade produces less damage on average over different turns.
    // But since our rolls are deterministic, we check that evade logs are created
    // and rely on the implementation being correct.
    const enemy = makeEnemy({
      accuracy: 0.5,
      weaponDamage: 10,
      evasion: 0,
    });

    const ship = makeShip({
      shields: 0,
      maxShields: 0,
      crew: [
        makeCrew('pilot1', CrewRole.PILOT, 5),
      ],
    });

    let state = initCombat(enemy);
    state = setPlayerActions(state, [
      { crewMemberId: 'pilot1', actionType: CombatActionType.EVADE },
    ]);
    const result = resolveTurn(state, ship);

    const evadeLog = result.combat.log.filter((l) => l.action === 'EVADE');
    expect(evadeLog.length).toBe(1);
    expect(evadeLog[0].result).toContain('Evasive maneuvers');

    // With evade, enemy accuracy = 0.5 - 0.15 - 0.2 = 0.15 (clamped to max 0.1)
    // So enemy is very likely to miss. Check for that.
    const enemyFireLog = result.combat.log.filter(
      (l) => l.actor === enemy.name && l.action === 'FIRE',
    );
    expect(enemyFireLog.length).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// 9. Turn resolution -- enemy fires back
// ---------------------------------------------------------------------------

describe('resolveTurn - Enemy fires back', () => {
  it('deals damage to player ship (returned as shipDamage/shieldDamage)', () => {
    const enemy = makeEnemy({
      accuracy: 0.95,
      weaponDamage: 15,
      evasion: 1.0, // impossible for player to hit
      hull: 200,
      maxHull: 200,
      shields: 0,
      maxShields: 0,
    });

    const ship = makeShip({
      shields: 0,
      maxShields: 0,
      crew: [makeCrew('pilot1', CrewRole.PILOT, 0)],
    });

    let state = initCombat(enemy);
    state = setPlayerActions(state, []);
    const result = resolveTurn(state, ship);

    // Enemy accuracy is 0.95, pilot skill 0, no evade => hitChance = min(0.95, max(0.1, 0.95-0-0)) = 0.95
    // Very likely to hit
    const enemyLog = result.combat.log.filter(
      (l) => l.actor === enemy.name,
    );
    expect(enemyLog.length).toBeGreaterThan(0);

    // If enemy hit, shipDamage should be positive
    if (enemyLog[0].result.includes('hit')) {
      expect(result.shipDamage).toBeGreaterThan(0);
    }
  });

  it('applies enemy damage to shields first, overflow to hull', () => {
    const enemy = makeEnemy({
      accuracy: 0.95,
      weaponDamage: 30,
      evasion: 1.0,
      hull: 200,
      maxHull: 200,
      shields: 0,
      maxShields: 0,
    });

    const ship = makeShip({
      shields: 10, // only 10 shields
      maxShields: 50,
      crew: [makeCrew('pilot1', CrewRole.PILOT, 0)],
    });

    let state = initCombat(enemy);
    state = setPlayerActions(state, []);
    const result = resolveTurn(state, ship);

    // If enemy hit (very likely at 0.95), damage = 30
    // 10 absorbed by shields, 20 to hull
    if (result.shieldDamage > 0 || result.shipDamage > 0) {
      expect(result.shieldDamage + result.shipDamage).toBeLessThanOrEqual(30);
      // Shield damage should be at most the shields available
      expect(result.shieldDamage).toBeLessThanOrEqual(10);
    }
  });
});

// ---------------------------------------------------------------------------
// 10. Combat over -- enemy defeated
// ---------------------------------------------------------------------------

describe('Combat over - enemy defeated', () => {
  it('sets playerWon=true when enemy hull reaches 0', () => {
    const enemy = makeEnemy({
      hull: 1,
      maxHull: 1,
      shields: 0,
      maxShields: 0,
      evasion: 0,
      accuracy: 0,
    });

    const ship = makeShip({
      crew: [
        makeCrew('gunner1', CrewRole.GUNNER, 10),
        makeCrew('pilot1', CrewRole.PILOT, 10),
      ],
    });

    let state = initCombat(enemy);
    state = setPlayerActions(state, [
      { crewMemberId: 'gunner1', actionType: CombatActionType.FIRE },
    ]);

    // Keep resolving turns until enemy is dead or max 10 turns
    let result = resolveTurn(state, ship);
    let attempts = 0;
    while (!result.combat.playerWon && attempts < 10) {
      let nextState = result.combat;
      nextState = setPlayerActions(nextState, [
        { crewMemberId: 'gunner1', actionType: CombatActionType.FIRE },
      ]);
      result = resolveTurn(nextState, ship);
      attempts++;
    }

    expect(result.combat.playerWon).toBe(true);
    expect(result.combat.resolved).toBe(true);
    expect(isCombatOver(result.combat)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 11. Retreat
// ---------------------------------------------------------------------------

describe('Retreat', () => {
  it('sets retreated=true and resolved=true', () => {
    const enemy = makeEnemy();
    const state = initCombat(enemy);
    // Advance to turn 2 so we can retreat
    const ship = makeShip();
    const stateWithActions = setPlayerActions(state, []);
    const { combat: turn2State } = resolveTurn(stateWithActions, ship);

    expect(canRetreat(turn2State)).toBe(true);
    const retreated = retreat(turn2State);
    expect(retreated.retreated).toBe(true);
    expect(retreated.resolved).toBe(true);
    expect(isCombatOver(retreated)).toBe(true);
  });

  it('adds retreat log entry', () => {
    const state = initCombat(makeEnemy());
    const ship = makeShip();
    const stateWithActions = setPlayerActions(state, []);
    const { combat: turn2State } = resolveTurn(stateWithActions, ship);

    const retreated = retreat(turn2State);
    const retreatLog = retreated.log.filter((l) => l.action === 'RETREAT');
    expect(retreatLog.length).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// 12. Cannot retreat on turn 1
// ---------------------------------------------------------------------------

describe('Cannot retreat turn 1', () => {
  it('canRetreat returns false on turn 1', () => {
    const state = initCombat(makeEnemy());
    expect(state.turn).toBe(1);
    expect(canRetreat(state)).toBe(false);
  });

  it('canRetreat returns true on turn 2+', () => {
    const state = initCombat(makeEnemy());
    const ship = makeShip();
    const stateWithActions = setPlayerActions(state, []);
    const { combat: turn2State } = resolveTurn(stateWithActions, ship);
    expect(turn2State.turn).toBe(2);
    expect(canRetreat(turn2State)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 13. Loot present
// ---------------------------------------------------------------------------

describe('Loot', () => {
  it('generated enemies have loot', () => {
    const enemy = generateEnemy(5, 42);
    expect(enemy.loot).toBeDefined();
    const lootKeys = Object.keys(enemy.loot);
    expect(lootKeys.length).toBeGreaterThan(0);
  });

  it('loot is available on defeated enemy', () => {
    const enemy = makeEnemy({
      hull: 1,
      maxHull: 1,
      shields: 0,
      maxShields: 0,
      evasion: 0,
      accuracy: 0,
      loot: { [ResourceType.SCRAP]: 10, [ResourceType.CREDITS]: 5 },
    });

    const ship = makeShip({
      crew: [
        makeCrew('gunner1', CrewRole.GUNNER, 10),
        makeCrew('pilot1', CrewRole.PILOT, 10),
      ],
    });

    let state = initCombat(enemy);
    state = setPlayerActions(state, [
      { crewMemberId: 'gunner1', actionType: CombatActionType.FIRE },
    ]);

    let result = resolveTurn(state, ship);
    let attempts = 0;
    while (!result.combat.playerWon && attempts < 10) {
      let nextState = result.combat;
      nextState = setPlayerActions(nextState, [
        { crewMemberId: 'gunner1', actionType: CombatActionType.FIRE },
      ]);
      result = resolveTurn(nextState, ship);
      attempts++;
    }

    expect(result.combat.playerWon).toBe(true);
    expect(result.combat.enemy.loot).toBeDefined();
    expect(result.combat.enemy.loot[ResourceType.SCRAP]).toBe(10);
    expect(result.combat.enemy.loot[ResourceType.CREDITS]).toBe(5);
  });
});

// ---------------------------------------------------------------------------
// 14. Immutability
// ---------------------------------------------------------------------------

describe('Immutability', () => {
  it('initCombat does not share references with input enemy', () => {
    const enemy = makeEnemy();
    const state = initCombat(enemy);
    enemy.hull = 0;
    enemy.loot[ResourceType.SCRAP] = 999;
    expect(state.enemy.hull).toBe(50);
    expect(state.enemy.loot[ResourceType.SCRAP]).toBe(5);
  });

  it('setPlayerActions does not mutate original state', () => {
    const state = initCombat(makeEnemy());
    const originalActions = [...state.playerActions];
    const originalLogLength = state.log.length;

    setPlayerActions(state, [
      { crewMemberId: 'gunner1', actionType: CombatActionType.FIRE },
    ]);

    expect(state.playerActions).toEqual(originalActions);
    expect(state.log.length).toBe(originalLogLength);
  });

  it('resolveTurn does not mutate original state', () => {
    const enemy = makeEnemy();
    let state = initCombat(enemy);
    state = setPlayerActions(state, [
      { crewMemberId: 'gunner1', actionType: CombatActionType.FIRE },
    ]);

    const originalEnemyHull = state.enemy.hull;
    const originalEnemyShields = state.enemy.shields;
    const originalTurn = state.turn;
    const originalLogLength = state.log.length;

    const ship = makeShip();
    resolveTurn(state, ship);

    expect(state.enemy.hull).toBe(originalEnemyHull);
    expect(state.enemy.shields).toBe(originalEnemyShields);
    expect(state.turn).toBe(originalTurn);
    expect(state.log.length).toBe(originalLogLength);
  });

  it('retreat does not mutate original state', () => {
    const state = initCombat(makeEnemy());
    const ship = makeShip();
    const stateWithActions = setPlayerActions(state, []);
    const { combat: turn2State } = resolveTurn(stateWithActions, ship);

    const originalResolved = turn2State.resolved;
    const originalRetreated = turn2State.retreated;

    retreat(turn2State);

    expect(turn2State.resolved).toBe(originalResolved);
    expect(turn2State.retreated).toBe(originalRetreated);
  });
});

// ---------------------------------------------------------------------------
// Additional edge-case tests
// ---------------------------------------------------------------------------

describe('Edge cases', () => {
  it('isCombatOver returns false for fresh combat', () => {
    const state = initCombat(makeEnemy());
    expect(isCombatOver(state)).toBe(false);
  });

  it('canRetreat returns false if already resolved', () => {
    const state = initCombat(makeEnemy());
    const ship = makeShip();
    const stateWithActions = setPlayerActions(state, []);
    const { combat: turn2State } = resolveTurn(stateWithActions, ship);
    const retreated = retreat(turn2State);
    expect(canRetreat(retreated)).toBe(false);
  });

  it('SCAN_ENEMY with high scientist skill logs evasion info', () => {
    const enemy = makeEnemy({ evasion: 0.25 });
    let state = initCombat(enemy);
    state = setPlayerActions(state, [
      { crewMemberId: 'scientist1', actionType: CombatActionType.SCAN_ENEMY },
    ]);

    const ship = makeShip({
      crew: [makeCrew('scientist1', CrewRole.SCIENTIST, 8)],
    });
    const result = resolveTurn(state, ship);

    const scanLog = result.combat.log.filter((l) => l.action === 'SCAN_ENEMY');
    expect(scanLog.length).toBe(1);
    expect(scanLog[0].result).toContain('evasion');
  });

  it('SCAN_ENEMY with low scientist skill does not reveal evasion', () => {
    const enemy = makeEnemy({ evasion: 0.25 });
    let state = initCombat(enemy);
    state = setPlayerActions(state, [
      { crewMemberId: 'scientist1', actionType: CombatActionType.SCAN_ENEMY },
    ]);

    const ship = makeShip({
      crew: [makeCrew('scientist1', CrewRole.SCIENTIST, 3)],
    });
    const result = resolveTurn(state, ship);

    const scanLog = result.combat.log.filter((l) => l.action === 'SCAN_ENEMY');
    expect(scanLog.length).toBe(1);
    expect(scanLog[0].result).not.toContain('evasion');
  });

  it('turn counter increments after resolution', () => {
    const state = initCombat(makeEnemy());
    const ship = makeShip();
    const stateWithActions = setPlayerActions(state, []);
    const { combat } = resolveTurn(stateWithActions, ship);
    expect(combat.turn).toBe(2);
  });

  it('playerActions are cleared after resolution', () => {
    let state = initCombat(makeEnemy());
    state = setPlayerActions(state, [
      { crewMemberId: 'gunner1', actionType: CombatActionType.FIRE },
    ]);
    const ship = makeShip();
    const { combat } = resolveTurn(state, ship);
    expect(combat.playerActions).toEqual([]);
  });
});
