import {
  Ship,
  CrewMember,
  CrewRole,
  ResourceType,
  UpgradeType,
  ShipUpgrade,
} from '../shared/types.js';
import { createCrewMember } from './crew.js';

// ============================================================
// HELPERS
// ============================================================

/** Clamp a number between min and max (inclusive). */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// ============================================================
// SHIP CREATION
// ============================================================

/**
 * Creates the default starting ship with predetermined crew, cargo, and upgrades.
 */
export function createStartingShip(): Ship {
  const crew: CrewMember[] = [
    createCrewMember('Kira', CrewRole.PILOT),
    createCrewMember('Rex', CrewRole.ENGINEER),
    createCrewMember('Nova', CrewRole.MEDIC),
    createCrewMember('Jace', CrewRole.GUNNER),
  ];

  const upgrades: ShipUpgrade[] = [
    { type: UpgradeType.ENGINE, level: 1 },
    { type: UpgradeType.WEAPONS, level: 1 },
    { type: UpgradeType.SHIELDS, level: 1 },
    { type: UpgradeType.SCANNER, level: 1 },
    { type: UpgradeType.CARGO_BAY, level: 1 },
  ];

  return {
    hull: 100,
    maxHull: 100,
    shields: 50,
    maxShields: 50,
    fuel: 30,
    maxFuel: 30,
    cargo: {
      [ResourceType.FUEL]: 5,
      [ResourceType.FOOD]: 5,
      [ResourceType.SCRAP]: 3,
    },
    maxCargo: 20,
    crew,
    upgrades,
  };
}

// ============================================================
// FUEL MANAGEMENT
// ============================================================

/**
 * Consume fuel by the given amount. Clamps to 0 (never negative).
 */
export function consumeFuel(ship: Ship, amount: number): Ship {
  return {
    ...ship,
    fuel: clamp(ship.fuel - amount, 0, ship.maxFuel),
  };
}

// ============================================================
// CARGO MANAGEMENT
// ============================================================

/**
 * Returns the total cargo count, excluding CREDITS (weightless).
 */
export function getCargoCount(ship: Ship): number {
  let total = 0;
  for (const [resource, amount] of Object.entries(ship.cargo)) {
    if (resource !== ResourceType.CREDITS && amount !== undefined) {
      total += amount;
    }
  }
  return total;
}

/**
 * Add a resource to the ship's cargo, respecting capacity limits.
 * CREDITS are exempt from capacity limits.
 * If the addition would exceed capacity, only adds what fits.
 */
export function addCargo(
  ship: Ship,
  resource: ResourceType,
  amount: number,
): Ship {
  let actualAmount = amount;

  // CREDITS don't count toward cargo capacity
  if (resource !== ResourceType.CREDITS) {
    const currentCount = getCargoCount(ship);
    const available = ship.maxCargo - currentCount;
    actualAmount = Math.min(amount, available);
  }

  if (actualAmount <= 0) {
    return { ...ship };
  }

  const currentResourceAmount = ship.cargo[resource] ?? 0;
  return {
    ...ship,
    cargo: {
      ...ship.cargo,
      [resource]: currentResourceAmount + actualAmount,
    },
  };
}

/**
 * Remove a resource from cargo. If more than available, remove only what exists (clamp to 0).
 */
export function removeCargo(
  ship: Ship,
  resource: ResourceType,
  amount: number,
): Ship {
  const current = ship.cargo[resource] ?? 0;
  const newAmount = Math.max(0, current - amount);

  const newCargo = { ...ship.cargo };
  if (newAmount === 0) {
    delete newCargo[resource];
  } else {
    newCargo[resource] = newAmount;
  }

  return {
    ...ship,
    cargo: newCargo,
  };
}

// ============================================================
// HULL & SHIELDS
// ============================================================

/**
 * Repair hull by the given amount. Clamps to maxHull.
 */
export function repairHull(ship: Ship, amount: number): Ship {
  return {
    ...ship,
    hull: clamp(ship.hull + amount, 0, ship.maxHull),
  };
}

/**
 * Recharge shields by the given amount. Clamps to maxShields.
 */
export function rechargeShields(ship: Ship, amount: number): Ship {
  return {
    ...ship,
    shields: clamp(ship.shields + amount, 0, ship.maxShields),
  };
}

// ============================================================
// UPGRADES
// ============================================================

/**
 * Apply an upgrade to the ship. Increments the upgrade level (max 3).
 * Special effects:
 *   - SHIELDS: +25 maxShields per level, current shields set to new max
 *   - CARGO_BAY: +10 maxCargo per level
 * If already at level 3, returns ship unchanged.
 */
export function applyUpgrade(ship: Ship, upgradeType: UpgradeType): Ship {
  const existingUpgrade = ship.upgrades.find((u) => u.type === upgradeType);
  const currentLevel = existingUpgrade ? existingUpgrade.level : 0;

  if (currentLevel >= 3) {
    return ship;
  }

  const newLevel = currentLevel + 1;

  const newUpgrades = ship.upgrades.map((u) =>
    u.type === upgradeType ? { ...u, level: newLevel } : { ...u },
  );

  // If there was no existing upgrade entry, add one
  if (!existingUpgrade) {
    newUpgrades.push({ type: upgradeType, level: newLevel });
  }

  let newShip: Ship = {
    ...ship,
    upgrades: newUpgrades,
  };

  // SHIELDS upgrade: +25 maxShields, set current shields to new max
  if (upgradeType === UpgradeType.SHIELDS) {
    const newMaxShields = ship.maxShields + 25;
    newShip = {
      ...newShip,
      maxShields: newMaxShields,
      shields: newMaxShields,
    };
  }

  // CARGO_BAY upgrade: +10 maxCargo
  if (upgradeType === UpgradeType.CARGO_BAY) {
    newShip = {
      ...newShip,
      maxCargo: ship.maxCargo + 10,
    };
  }

  return newShip;
}

// ============================================================
// MORALE
// ============================================================

/**
 * Update morale for ALL alive crew members by the given change amount.
 * Clamps morale to 0-100.
 */
export function updateMorale(ship: Ship, change: number): Ship {
  return {
    ...ship,
    crew: ship.crew.map((member) => {
      if (!member.alive) {
        return { ...member };
      }
      return {
        ...member,
        morale: clamp(member.morale + change, 0, 100),
      };
    }),
  };
}

// ============================================================
// CREW HEALTH
// ============================================================

/**
 * Update a specific crew member's health by the given change amount.
 * Clamps health to 0-maxHealth. If health reaches 0, sets alive to false.
 */
export function updateCrewHealth(
  ship: Ship,
  crewId: string,
  change: number,
): Ship {
  return {
    ...ship,
    crew: ship.crew.map((member) => {
      if (member.id !== crewId) {
        return { ...member };
      }
      const newHealth = clamp(member.health + change, 0, member.maxHealth);
      return {
        ...member,
        health: newHealth,
        alive: newHealth > 0,
      };
    }),
  };
}

// ============================================================
// QUERY FUNCTIONS
// ============================================================

/**
 * Returns the first alive crew member with the given role, or undefined if none found.
 */
export function getCrewByRole(
  ship: Ship,
  role: CrewRole,
): CrewMember | undefined {
  return ship.crew.find((member) => member.role === role && member.alive);
}

/**
 * Returns the highest skill value for the given role among alive crew members, or 0.
 */
export function getBestSkillForRole(ship: Ship, role: CrewRole): number {
  let best = 0;
  for (const member of ship.crew) {
    if (member.alive && member.skills[role] > best) {
      best = member.skills[role];
    }
  }
  return best;
}
