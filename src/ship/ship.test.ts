import { describe, it, expect } from 'vitest';
import {
  createStartingShip,
  consumeFuel,
  addCargo,
  removeCargo,
  repairHull,
  rechargeShields,
  applyUpgrade,
  updateMorale,
  updateCrewHealth,
  getCargoCount,
  getCrewByRole,
  getBestSkillForRole,
} from './ship.js';
import { CrewRole, ResourceType, UpgradeType, Ship } from '../shared/types.js';

// ============================================================
// 1. Starting Ship
// ============================================================

describe('createStartingShip', () => {
  it('should create a ship with correct initial hull', () => {
    const ship = createStartingShip();
    expect(ship.hull).toBe(100);
    expect(ship.maxHull).toBe(100);
  });

  it('should create a ship with correct initial shields', () => {
    const ship = createStartingShip();
    expect(ship.shields).toBe(50);
    expect(ship.maxShields).toBe(50);
  });

  it('should create a ship with correct initial fuel', () => {
    const ship = createStartingShip();
    expect(ship.fuel).toBe(30);
    expect(ship.maxFuel).toBe(30);
  });

  it('should create a ship with correct initial cargo', () => {
    const ship = createStartingShip();
    expect(ship.cargo[ResourceType.FUEL]).toBe(5);
    expect(ship.cargo[ResourceType.FOOD]).toBe(5);
    expect(ship.cargo[ResourceType.SCRAP]).toBe(3);
    expect(ship.maxCargo).toBe(20);
  });

  it('should create a ship with 4 crew members', () => {
    const ship = createStartingShip();
    expect(ship.crew).toHaveLength(4);
  });

  it('should have crew with correct roles', () => {
    const ship = createStartingShip();
    const roles = ship.crew.map((c) => c.role);
    expect(roles).toContain(CrewRole.PILOT);
    expect(roles).toContain(CrewRole.ENGINEER);
    expect(roles).toContain(CrewRole.MEDIC);
    expect(roles).toContain(CrewRole.GUNNER);
  });

  it('should have crew with primary skill 7 and secondaries 3-5', () => {
    const ship = createStartingShip();
    for (const member of ship.crew) {
      expect(member.skills[member.role]).toBe(7);
      for (const role of Object.values(CrewRole)) {
        if (role !== member.role) {
          expect(member.skills[role]).toBeGreaterThanOrEqual(3);
          expect(member.skills[role]).toBeLessThanOrEqual(5);
        }
      }
    }
  });

  it('should have crew with correct health and morale', () => {
    const ship = createStartingShip();
    for (const member of ship.crew) {
      expect(member.health).toBe(100);
      expect(member.maxHealth).toBe(100);
      expect(member.morale).toBe(80);
      expect(member.alive).toBe(true);
    }
  });

  it('should have all upgrades at level 1', () => {
    const ship = createStartingShip();
    expect(ship.upgrades).toHaveLength(5);
    for (const upgrade of ship.upgrades) {
      expect(upgrade.level).toBe(1);
    }
    const upgradeTypes = ship.upgrades.map((u) => u.type);
    expect(upgradeTypes).toContain(UpgradeType.ENGINE);
    expect(upgradeTypes).toContain(UpgradeType.WEAPONS);
    expect(upgradeTypes).toContain(UpgradeType.SHIELDS);
    expect(upgradeTypes).toContain(UpgradeType.SCANNER);
    expect(upgradeTypes).toContain(UpgradeType.CARGO_BAY);
  });
});

// ============================================================
// 2. Fuel Consumption
// ============================================================

describe('consumeFuel', () => {
  it('should reduce fuel by the given amount', () => {
    const ship = createStartingShip();
    const result = consumeFuel(ship, 10);
    expect(result.fuel).toBe(20);
  });

  it('should clamp fuel to 0 when consuming more than available', () => {
    const ship = createStartingShip();
    const result = consumeFuel(ship, 50);
    expect(result.fuel).toBe(0);
  });

  it('should handle consuming 0 fuel', () => {
    const ship = createStartingShip();
    const result = consumeFuel(ship, 0);
    expect(result.fuel).toBe(30);
  });
});

// ============================================================
// 3. Cargo Add
// ============================================================

describe('addCargo', () => {
  it('should add a resource to cargo', () => {
    const ship = createStartingShip();
    const result = addCargo(ship, ResourceType.TECH, 3);
    expect(result.cargo[ResourceType.TECH]).toBe(3);
  });

  it('should add to existing resource amount', () => {
    const ship = createStartingShip();
    const result = addCargo(ship, ResourceType.FUEL, 2);
    expect(result.cargo[ResourceType.FUEL]).toBe(7); // 5 + 2
  });

  it('should respect cargo capacity limit', () => {
    const ship = createStartingShip();
    // Starting cargo: 5 + 5 + 3 = 13, maxCargo = 20, available = 7
    const result = addCargo(ship, ResourceType.TECH, 10);
    expect(result.cargo[ResourceType.TECH]).toBe(7);
    expect(getCargoCount(result)).toBe(20);
  });

  it('should not add anything when cargo is full', () => {
    let ship = createStartingShip();
    // Fill cargo to max: currently 13, need 7 more
    ship = addCargo(ship, ResourceType.TECH, 7);
    expect(getCargoCount(ship)).toBe(20);
    // Now try to add more
    const result = addCargo(ship, ResourceType.SCRAP, 5);
    expect(getCargoCount(result)).toBe(20);
  });
});

// ============================================================
// 4. Cargo Remove
// ============================================================

describe('removeCargo', () => {
  it('should remove a resource from cargo', () => {
    const ship = createStartingShip();
    const result = removeCargo(ship, ResourceType.FUEL, 2);
    expect(result.cargo[ResourceType.FUEL]).toBe(3);
  });

  it('should clamp to 0 when removing more than available', () => {
    const ship = createStartingShip();
    const result = removeCargo(ship, ResourceType.FUEL, 100);
    expect(result.cargo[ResourceType.FUEL]).toBeUndefined();
  });

  it('should handle removing a resource that does not exist', () => {
    const ship = createStartingShip();
    const result = removeCargo(ship, ResourceType.TECH, 5);
    expect(result.cargo[ResourceType.TECH]).toBeUndefined();
  });
});

// ============================================================
// 5. Credits Exemption
// ============================================================

describe('credits exemption', () => {
  it('should not count credits toward cargo capacity', () => {
    const ship = createStartingShip();
    const result = addCargo(ship, ResourceType.CREDITS, 1000);
    expect(result.cargo[ResourceType.CREDITS]).toBe(1000);
    // Credits should not count toward cargo count
    expect(getCargoCount(result)).toBe(13); // same as before: 5 + 5 + 3
  });

  it('should allow adding credits even when cargo is full', () => {
    let ship = createStartingShip();
    // Fill cargo to max
    ship = addCargo(ship, ResourceType.TECH, 7);
    expect(getCargoCount(ship)).toBe(20);
    // Should still be able to add credits
    const result = addCargo(ship, ResourceType.CREDITS, 500);
    expect(result.cargo[ResourceType.CREDITS]).toBe(500);
  });
});

// ============================================================
// 6. Hull Repair
// ============================================================

describe('repairHull', () => {
  it('should increase hull by the given amount', () => {
    const ship = { ...createStartingShip(), hull: 50 };
    const result = repairHull(ship, 20);
    expect(result.hull).toBe(70);
  });

  it('should clamp hull to maxHull', () => {
    const ship = { ...createStartingShip(), hull: 90 };
    const result = repairHull(ship, 50);
    expect(result.hull).toBe(100);
  });

  it('should handle repairing already full hull', () => {
    const ship = createStartingShip();
    const result = repairHull(ship, 10);
    expect(result.hull).toBe(100);
  });
});

// ============================================================
// 7. Shield Recharge
// ============================================================

describe('rechargeShields', () => {
  it('should increase shields by the given amount', () => {
    const ship = { ...createStartingShip(), shields: 20 };
    const result = rechargeShields(ship, 15);
    expect(result.shields).toBe(35);
  });

  it('should clamp shields to maxShields', () => {
    const ship = { ...createStartingShip(), shields: 40 };
    const result = rechargeShields(ship, 50);
    expect(result.shields).toBe(50);
  });
});

// ============================================================
// 8. Upgrade Application
// ============================================================

describe('applyUpgrade', () => {
  it('should increase upgrade level', () => {
    const ship = createStartingShip();
    const result = applyUpgrade(ship, UpgradeType.ENGINE);
    const engineUpgrade = result.upgrades.find(
      (u) => u.type === UpgradeType.ENGINE,
    );
    expect(engineUpgrade?.level).toBe(2);
  });

  it('should not exceed max level 3', () => {
    let ship = createStartingShip();
    ship = applyUpgrade(ship, UpgradeType.ENGINE); // level 2
    ship = applyUpgrade(ship, UpgradeType.ENGINE); // level 3
    const result = applyUpgrade(ship, UpgradeType.ENGINE); // should stay 3
    const engineUpgrade = result.upgrades.find(
      (u) => u.type === UpgradeType.ENGINE,
    );
    expect(engineUpgrade?.level).toBe(3);
  });

  it('should return ship unchanged when upgrade at max level', () => {
    let ship = createStartingShip();
    ship = applyUpgrade(ship, UpgradeType.WEAPONS);
    ship = applyUpgrade(ship, UpgradeType.WEAPONS);
    const level3Ship = applyUpgrade(ship, UpgradeType.WEAPONS);
    const result = applyUpgrade(level3Ship, UpgradeType.WEAPONS);
    // Should be the same reference since it's unchanged
    expect(result).toBe(level3Ship);
  });

  it('should increase maxShields by 25 and set current shields to new max for SHIELDS upgrade', () => {
    const ship = createStartingShip();
    const result = applyUpgrade(ship, UpgradeType.SHIELDS);
    expect(result.maxShields).toBe(75); // 50 + 25
    expect(result.shields).toBe(75);
  });

  it('should stack shield upgrades', () => {
    let ship = createStartingShip();
    ship = applyUpgrade(ship, UpgradeType.SHIELDS); // 75
    ship = applyUpgrade(ship, UpgradeType.SHIELDS); // 100
    expect(ship.maxShields).toBe(100);
    expect(ship.shields).toBe(100);
  });
});

// ============================================================
// 9. Cargo Bay Upgrade
// ============================================================

describe('cargo bay upgrade', () => {
  it('should increase maxCargo by 10', () => {
    const ship = createStartingShip();
    const result = applyUpgrade(ship, UpgradeType.CARGO_BAY);
    expect(result.maxCargo).toBe(30); // 20 + 10
  });

  it('should stack cargo bay upgrades', () => {
    let ship = createStartingShip();
    ship = applyUpgrade(ship, UpgradeType.CARGO_BAY); // 30
    ship = applyUpgrade(ship, UpgradeType.CARGO_BAY); // 40
    expect(ship.maxCargo).toBe(40);
  });
});

// ============================================================
// 10. Morale Update
// ============================================================

describe('updateMorale', () => {
  it('should apply morale change to all alive crew', () => {
    const ship = createStartingShip();
    const result = updateMorale(ship, 10);
    for (const member of result.crew) {
      expect(member.morale).toBe(90);
    }
  });

  it('should clamp morale to 100', () => {
    const ship = createStartingShip();
    const result = updateMorale(ship, 50);
    for (const member of result.crew) {
      expect(member.morale).toBe(100);
    }
  });

  it('should clamp morale to 0', () => {
    const ship = createStartingShip();
    const result = updateMorale(ship, -100);
    for (const member of result.crew) {
      expect(member.morale).toBe(0);
    }
  });

  it('should not update morale for dead crew members', () => {
    const ship = createStartingShip();
    // Kill the first crew member
    const deadShip = updateCrewHealth(ship, ship.crew[0].id, -100);
    const result = updateMorale(deadShip, 20);
    // Dead member should keep their morale unchanged
    expect(result.crew[0].morale).toBe(80);
    expect(result.crew[0].alive).toBe(false);
    // Alive members should get the boost
    expect(result.crew[1].morale).toBe(100);
  });
});

// ============================================================
// 11. Crew Health
// ============================================================

describe('updateCrewHealth', () => {
  it('should reduce crew health', () => {
    const ship = createStartingShip();
    const crewId = ship.crew[0].id;
    const result = updateCrewHealth(ship, crewId, -30);
    expect(result.crew[0].health).toBe(70);
    expect(result.crew[0].alive).toBe(true);
  });

  it('should mark crew as dead when health reaches 0', () => {
    const ship = createStartingShip();
    const crewId = ship.crew[0].id;
    const result = updateCrewHealth(ship, crewId, -100);
    expect(result.crew[0].health).toBe(0);
    expect(result.crew[0].alive).toBe(false);
  });

  it('should clamp health to maxHealth', () => {
    const ship = createStartingShip();
    const crewId = ship.crew[0].id;
    const result = updateCrewHealth(ship, crewId, 50);
    expect(result.crew[0].health).toBe(100); // already at max
  });

  it('should only affect the specified crew member', () => {
    const ship = createStartingShip();
    const crewId = ship.crew[0].id;
    const result = updateCrewHealth(ship, crewId, -50);
    expect(result.crew[0].health).toBe(50);
    expect(result.crew[1].health).toBe(100);
    expect(result.crew[2].health).toBe(100);
    expect(result.crew[3].health).toBe(100);
  });
});

// ============================================================
// 12. getCrewByRole
// ============================================================

describe('getCrewByRole', () => {
  it('should find crew member by role', () => {
    const ship = createStartingShip();
    const pilot = getCrewByRole(ship, CrewRole.PILOT);
    expect(pilot).toBeDefined();
    expect(pilot?.role).toBe(CrewRole.PILOT);
  });

  it('should return undefined if no alive crew member with that role', () => {
    const ship = createStartingShip();
    // Kill the pilot
    const pilot = getCrewByRole(ship, CrewRole.PILOT)!;
    const deadShip = updateCrewHealth(ship, pilot.id, -100);
    const result = getCrewByRole(deadShip, CrewRole.PILOT);
    expect(result).toBeUndefined();
  });

  it('should return undefined for a role not in the crew', () => {
    const ship = createStartingShip();
    const result = getCrewByRole(ship, CrewRole.SCIENTIST);
    expect(result).toBeUndefined();
  });
});

// ============================================================
// 13. getBestSkillForRole
// ============================================================

describe('getBestSkillForRole', () => {
  it('should return highest skill value for the role', () => {
    const ship = createStartingShip();
    const bestPilot = getBestSkillForRole(ship, CrewRole.PILOT);
    // The Pilot has skill 7 for PILOT
    expect(bestPilot).toBe(7);
  });

  it('should return 0 if no alive crew has the skill', () => {
    const ship = createStartingShip();
    // Kill all crew
    let deadShip = ship;
    for (const member of ship.crew) {
      deadShip = updateCrewHealth(deadShip, member.id, -100);
    }
    const result = getBestSkillForRole(deadShip, CrewRole.PILOT);
    expect(result).toBe(0);
  });

  it('should only consider alive crew members', () => {
    const ship = createStartingShip();
    const pilot = getCrewByRole(ship, CrewRole.PILOT)!;
    // Kill the pilot (who has the best PILOT skill = 7)
    const deadPilotShip = updateCrewHealth(ship, pilot.id, -100);
    const bestPilot = getBestSkillForRole(deadPilotShip, CrewRole.PILOT);
    // Remaining crew should have PILOT skills of 3-5
    expect(bestPilot).toBeLessThan(7);
    expect(bestPilot).toBeGreaterThanOrEqual(3);
  });
});

// ============================================================
// 14. Immutability
// ============================================================

describe('immutability', () => {
  it('should not mutate the original ship on consumeFuel', () => {
    const ship = createStartingShip();
    const originalFuel = ship.fuel;
    consumeFuel(ship, 10);
    expect(ship.fuel).toBe(originalFuel);
  });

  it('should not mutate the original ship on addCargo', () => {
    const ship = createStartingShip();
    const originalCargo = { ...ship.cargo };
    addCargo(ship, ResourceType.TECH, 5);
    expect(ship.cargo).toEqual(originalCargo);
  });

  it('should not mutate the original ship on removeCargo', () => {
    const ship = createStartingShip();
    const originalCargo = { ...ship.cargo };
    removeCargo(ship, ResourceType.FUEL, 3);
    expect(ship.cargo).toEqual(originalCargo);
  });

  it('should not mutate the original ship on repairHull', () => {
    const ship = { ...createStartingShip(), hull: 50 };
    repairHull(ship, 20);
    expect(ship.hull).toBe(50);
  });

  it('should not mutate the original ship on rechargeShields', () => {
    const ship = { ...createStartingShip(), shields: 20 };
    rechargeShields(ship, 15);
    expect(ship.shields).toBe(20);
  });

  it('should not mutate the original ship on applyUpgrade', () => {
    const ship = createStartingShip();
    const originalUpgrades = ship.upgrades.map((u) => ({ ...u }));
    applyUpgrade(ship, UpgradeType.ENGINE);
    expect(ship.upgrades).toEqual(originalUpgrades);
  });

  it('should not mutate the original ship on updateMorale', () => {
    const ship = createStartingShip();
    const originalMorale = ship.crew[0].morale;
    updateMorale(ship, 10);
    expect(ship.crew[0].morale).toBe(originalMorale);
  });

  it('should not mutate the original ship on updateCrewHealth', () => {
    const ship = createStartingShip();
    const originalHealth = ship.crew[0].health;
    updateCrewHealth(ship, ship.crew[0].id, -30);
    expect(ship.crew[0].health).toBe(originalHealth);
  });
});
