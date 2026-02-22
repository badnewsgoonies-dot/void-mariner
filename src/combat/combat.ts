import {
  CombatState,
  CombatAction,
  CombatActionType,
  CombatLogEntry,
  EnemyShip,
  Ship,
  CrewRole,
} from '../shared/types.js';

/**
 * Initialize a new combat encounter.
 */
export function initCombat(enemy: EnemyShip): CombatState {
  return {
    enemy: { ...enemy, loot: { ...enemy.loot } },
    turn: 1,
    playerActions: [],
    log: [],
    resolved: false,
    retreated: false,
    playerWon: false,
  };
}

/**
 * Assign player actions for the current turn.
 * Each crew member may only perform one action per turn.
 */
export function setPlayerActions(
  state: CombatState,
  actions: CombatAction[],
): CombatState {
  // Deduplicate: keep only the first action per crew member
  const seen = new Set<string>();
  const dedupedActions: CombatAction[] = [];
  for (const action of actions) {
    if (!seen.has(action.crewMemberId)) {
      seen.add(action.crewMemberId);
      dedupedActions.push({ ...action });
    }
  }

  return {
    ...state,
    enemy: { ...state.enemy, loot: { ...state.enemy.loot } },
    playerActions: dedupedActions,
    log: [...state.log],
  };
}

/**
 * Look up the best skill value for a given role among alive crew.
 */
function getBestSkillForRole(ship: Ship, role: CrewRole): number {
  let best = 0;
  for (const crew of ship.crew) {
    if (crew.alive && crew.skills[role] > best) {
      best = crew.skills[role];
    }
  }
  return best;
}

/**
 * Resolve a single turn of combat.
 * Returns the updated CombatState plus damage values for the integration layer to apply to the player ship.
 */
export function resolveTurn(
  state: CombatState,
  ship: Ship,
): { combat: CombatState; shipDamage: number; shieldDamage: number } {
  // Deep-copy enemy so we can track damage to it
  const enemy: EnemyShip = {
    ...state.enemy,
    loot: { ...state.enemy.loot },
  };

  const newLog: CombatLogEntry[] = [...state.log];
  const turn = state.turn;

  // Skill lookups
  const gunnerSkill = getBestSkillForRole(ship, CrewRole.GUNNER);
  const pilotSkill = getBestSkillForRole(ship, CrewRole.PILOT);
  const engineerSkill = getBestSkillForRole(ship, CrewRole.ENGINEER);
  const scientistSkill = getBestSkillForRole(ship, CrewRole.SCIENTIST);

  // Track cumulative effects this turn
  let scanBonus = 0; // extra accuracy from SCAN_ENEMY
  let evadeBonus = 0; // reduction to enemy accuracy from EVADE
  let repairAmount = 0;
  let shieldRestoreAmount = 0;

  // --- Player Phase ---
  // First pass: process SCAN_ENEMY and EVADE so they affect subsequent FIRE actions and enemy phase
  for (const action of state.playerActions) {
    if (action.actionType === CombatActionType.SCAN_ENEMY) {
      scanBonus += 0.15;
      const resultMsg =
        scientistSkill >= 7
          ? `Scan complete. Enemy evasion: ${enemy.evasion.toFixed(2)}`
          : 'Scan complete. Accuracy boosted.';
      newLog.push({
        turn,
        actor: action.crewMemberId,
        action: 'SCAN_ENEMY',
        result: resultMsg,
      });
    } else if (action.actionType === CombatActionType.EVADE) {
      evadeBonus += 0.2;
      newLog.push({
        turn,
        actor: action.crewMemberId,
        action: 'EVADE',
        result: 'Evasive maneuvers! Enemy accuracy reduced.',
      });
    }
  }

  // Second pass: process FIRE, REPAIR, SHIELD_BOOST
  // Use a simple deterministic "pseudo-random" for hit/crit rolls based on turn + action index
  let actionIndex = 0;
  for (const action of state.playerActions) {
    if (action.actionType === CombatActionType.FIRE) {
      const baseDamage = 10 + gunnerSkill * 2;
      const hitChance = Math.min(
        0.95,
        Math.max(0.1, 0.7 + pilotSkill * 0.03 - enemy.evasion + scanBonus),
      );

      // Deterministic hit roll based on turn and action index
      const hitRoll = deterministicRoll(turn, actionIndex, 1);
      const hit = hitRoll < hitChance;

      if (hit) {
        // Check for crit
        const critThreshold = 0.1 * (gunnerSkill / 10);
        const critRoll = deterministicRoll(turn, actionIndex, 2);
        const isCrit = critRoll < critThreshold;
        const finalDamage = isCrit ? baseDamage * 2 : baseDamage;

        // Apply to shields first, overflow to hull
        let shieldDmg = 0;
        let hullDmg = 0;
        if (enemy.shields > 0) {
          shieldDmg = Math.min(enemy.shields, finalDamage);
          hullDmg = finalDamage - shieldDmg;
          enemy.shields -= shieldDmg;
          enemy.hull -= hullDmg;
        } else {
          hullDmg = finalDamage;
          enemy.hull -= hullDmg;
        }

        const critText = isCrit ? ' CRITICAL HIT!' : '';
        newLog.push({
          turn,
          actor: action.crewMemberId,
          action: 'FIRE',
          result: `Hit!${critText} Dealt ${finalDamage} damage (${shieldDmg} to shields, ${hullDmg} to hull).`,
          damage: finalDamage,
        });
      } else {
        newLog.push({
          turn,
          actor: action.crewMemberId,
          action: 'FIRE',
          result: 'Missed!',
          damage: 0,
        });
      }
    } else if (action.actionType === CombatActionType.REPAIR) {
      const repairVal = 5 + engineerSkill;
      repairAmount += repairVal;
      newLog.push({
        turn,
        actor: action.crewMemberId,
        action: 'REPAIR',
        result: `Repaired ${repairVal} hull points.`,
      });
    } else if (action.actionType === CombatActionType.SHIELD_BOOST) {
      const shieldVal = 10 + engineerSkill;
      shieldRestoreAmount += shieldVal;
      newLog.push({
        turn,
        actor: action.crewMemberId,
        action: 'SHIELD_BOOST',
        result: `Boosted shields by ${shieldVal}.`,
      });
    }
    // SCAN_ENEMY and EVADE already processed in first pass
    actionIndex++;
  }

  // --- Enemy Phase ---
  let shipDamage = 0;
  let shieldDamage = 0;

  // Only fire if enemy is still alive
  if (enemy.hull > 0) {
    const enemyHitChance = Math.min(
      0.95,
      Math.max(0.1, enemy.accuracy - pilotSkill * 0.03 - evadeBonus),
    );
    const enemyHitRoll = deterministicRoll(turn, 99, 3);
    const enemyHit = enemyHitRoll < enemyHitChance;

    if (enemyHit) {
      const dmg = enemy.weaponDamage;
      // Apply to player shields first (tracked via shieldDamage), overflow to hull (shipDamage)
      // We use ship.shields to figure out how much shield is available
      const effectiveShields = Math.max(0, ship.shields - shieldDamage + shieldRestoreAmount);
      if (effectiveShields > 0) {
        const absorbedByShield = Math.min(effectiveShields, dmg);
        shieldDamage += absorbedByShield;
        shipDamage += dmg - absorbedByShield;
      } else {
        shipDamage += dmg;
      }

      newLog.push({
        turn,
        actor: enemy.name,
        action: 'FIRE',
        result: `Enemy hit! Dealt ${dmg} damage.`,
        damage: dmg,
      });
    } else {
      newLog.push({
        turn,
        actor: enemy.name,
        action: 'FIRE',
        result: 'Enemy missed!',
        damage: 0,
      });
    }
  }

  // Apply repair/shield offset
  shipDamage = Math.max(0, shipDamage - repairAmount);
  shieldDamage = Math.max(0, shieldDamage - shieldRestoreAmount);

  // --- Post-phase checks ---
  let resolved = state.resolved;
  let playerWon = state.playerWon;

  if (enemy.hull <= 0) {
    enemy.hull = 0;
    playerWon = true;
    resolved = true;
    newLog.push({
      turn,
      actor: 'system',
      action: 'COMBAT_END',
      result: 'Enemy destroyed! Victory!',
    });
  }

  const newCombat: CombatState = {
    enemy,
    turn: turn + 1,
    playerActions: [],
    log: newLog,
    resolved,
    retreated: state.retreated,
    playerWon,
  };

  return {
    combat: newCombat,
    shipDamage,
    shieldDamage,
  };
}

/**
 * Check if retreat is available (must be turn >= 2).
 */
export function canRetreat(state: CombatState): boolean {
  return state.turn >= 2 && !state.resolved;
}

/**
 * Execute a retreat.
 */
export function retreat(state: CombatState): CombatState {
  return {
    ...state,
    enemy: { ...state.enemy, loot: { ...state.enemy.loot } },
    playerActions: [...state.playerActions],
    log: [
      ...state.log,
      {
        turn: state.turn,
        actor: 'player',
        action: 'RETREAT',
        result: 'Player retreated from combat.',
      },
    ],
    retreated: true,
    resolved: true,
  };
}

/**
 * Check whether combat has ended (victory, defeat, or retreat).
 */
export function isCombatOver(state: CombatState): boolean {
  return state.resolved;
}

/**
 * Deterministic roll for combat actions, based on turn and action index.
 * Produces a value in [0, 1) that is consistent for the same inputs.
 */
function deterministicRoll(
  turn: number,
  actionIndex: number,
  phase: number,
): number {
  let seed = ((turn * 73856093) ^ (actionIndex * 19349663) ^ (phase * 83492791)) >>> 0;
  // One round of mulberry32
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
