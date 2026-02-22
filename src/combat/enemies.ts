import {
  EnemyShip,
  EnemyType,
  ResourceType,
} from '../shared/types.js';

// Mulberry32 seeded PRNG - returns a function that produces values in [0, 1)
function mulberry32(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DRONE_NAMES = [
  'Scout Drone',
  'Patrol Drone',
  'Sentry Drone',
  'Recon Drone',
  'Swarm Drone',
  'Hunter Drone',
];

const PIRATE_NAMES = [
  'Rusty Corsair',
  'Black Nebula',
  'Void Raider',
  'Star Jackal',
  'Iron Marauder',
  'Shadow Fang',
];

const VOID_BEAST_NAMES = [
  'Void Lurker',
  'Abyssal Maw',
  'Nebula Leviathan',
  'Dark Drifter',
  'Cosmic Parasite',
  'Star Wraith',
];

const ROGUE_AI_NAMES = [
  'Rogue Sentinel',
  'AXIOM-7',
  'Corrupted Warden',
  'Malice Protocol',
  'Omega Core',
  'Echo Prime',
];

function pickName(rng: () => number, type: EnemyType): string {
  const names =
    type === EnemyType.DRONE
      ? DRONE_NAMES
      : type === EnemyType.PIRATE
        ? PIRATE_NAMES
        : type === EnemyType.VOID_BEAST
          ? VOID_BEAST_NAMES
          : ROGUE_AI_NAMES;
  const index = Math.floor(rng() * names.length);
  return names[index];
}

function pickEnemyType(rng: () => number, dangerLevel: number): EnemyType {
  const roll = rng();
  if (dangerLevel <= 3) {
    // DRONE (weak) or PIRATE (medium)
    return roll < 0.5 ? EnemyType.DRONE : EnemyType.PIRATE;
  } else if (dangerLevel <= 6) {
    // PIRATE (medium) or VOID_BEAST (strong)
    return roll < 0.5 ? EnemyType.PIRATE : EnemyType.VOID_BEAST;
  } else {
    // VOID_BEAST (strong) or ROGUE_AI (boss-tier)
    return roll < 0.5 ? EnemyType.VOID_BEAST : EnemyType.ROGUE_AI;
  }
}

interface EnemyTemplate {
  hull: (danger: number) => number;
  maxHull: (danger: number) => number;
  shields: (danger: number) => number;
  maxShields: (danger: number) => number;
  weaponDamage: (danger: number) => number;
  accuracy: (danger: number) => number;
  evasion: number;
}

const TEMPLATES: Record<EnemyType, EnemyTemplate> = {
  [EnemyType.DRONE]: {
    hull: (d) => 30 + d * 5,
    maxHull: (d) => 30 + d * 5,
    shields: (d) => 10 + d * 3,
    maxShields: (d) => 10 + d * 3,
    weaponDamage: (d) => 5 + d,
    accuracy: (d) => 0.4 + d * 0.03,
    evasion: 0.3,
  },
  [EnemyType.PIRATE]: {
    hull: (d) => 40 + d * 8,
    maxHull: (d) => 40 + d * 8,
    shields: (d) => 20 + d * 5,
    maxShields: (d) => 20 + d * 5,
    weaponDamage: (d) => 8 + d * 2,
    accuracy: (d) => 0.5 + d * 0.03,
    evasion: 0.2,
  },
  [EnemyType.VOID_BEAST]: {
    hull: (d) => 60 + d * 10,
    maxHull: (d) => 60 + d * 10,
    shields: (_d) => 5,
    maxShields: (_d) => 5,
    weaponDamage: (d) => 12 + d * 3,
    accuracy: (d) => 0.6 + d * 0.02,
    evasion: 0.1,
  },
  [EnemyType.ROGUE_AI]: {
    hull: (d) => 80 + d * 12,
    maxHull: (d) => 80 + d * 12,
    shields: (d) => 40 + d * 8,
    maxShields: (d) => 40 + d * 8,
    weaponDamage: (d) => 10 + d * 2,
    accuracy: (d) => 0.7 + d * 0.02,
    evasion: 0.15,
  },
};

function generateLoot(
  rng: () => number,
  dangerLevel: number,
  type: EnemyType,
): Partial<Record<ResourceType, number>> {
  const loot: Partial<Record<ResourceType, number>> = {};
  const baseAmount = Math.floor(dangerLevel * 1.5) + 1;

  // All enemies drop scrap
  loot[ResourceType.SCRAP] = baseAmount + Math.floor(rng() * dangerLevel);

  // Credits based on danger
  loot[ResourceType.CREDITS] = Math.floor(dangerLevel * 2) + Math.floor(rng() * dangerLevel * 2);

  // Type-specific loot
  if (type === EnemyType.ROGUE_AI || type === EnemyType.DRONE) {
    loot[ResourceType.TECH] = Math.floor(rng() * dangerLevel) + 1;
  }
  if (type === EnemyType.PIRATE) {
    loot[ResourceType.FUEL] = Math.floor(rng() * dangerLevel) + 1;
  }
  if (type === EnemyType.VOID_BEAST) {
    loot[ResourceType.FOOD] = Math.floor(rng() * dangerLevel) + 1;
  }

  return loot;
}

export function generateEnemy(dangerLevel: number, seed: number): EnemyShip {
  const rng = mulberry32(seed);
  const type = pickEnemyType(rng, dangerLevel);
  const template = TEMPLATES[type];
  const name = pickName(rng, type);
  const loot = generateLoot(rng, dangerLevel, type);

  return {
    name,
    type,
    hull: template.hull(dangerLevel),
    maxHull: template.maxHull(dangerLevel),
    shields: template.shields(dangerLevel),
    maxShields: template.maxShields(dangerLevel),
    weaponDamage: template.weaponDamage(dangerLevel),
    accuracy: template.accuracy(dangerLevel),
    evasion: template.evasion,
    loot,
  };
}
