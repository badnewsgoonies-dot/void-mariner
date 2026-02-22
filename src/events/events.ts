// ============================================================
// VOID MARINER — Event Generation & Resolution
// ============================================================

import {
  Sector,
  SectorType,
  Ship,
  GameEvent,
  EventType,
  EventChoice,
  EventOutcome,
  ResourceType,
  CrewRole,
  EnemyType,
} from '../shared/types.js';

// ---- Seeded RNG (mulberry32) ----

export function createRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Event Templates ----

interface EventTemplate {
  title: string;
  description: string;
  choices: EventChoice[];
  outcomes: Record<string, EventOutcome>;
  failureOutcomes?: Record<string, EventOutcome>;
  lesserOutcomes?: Record<string, EventOutcome>;
}

const DISTRESS_TEMPLATES: EventTemplate[] = [
  {
    title: 'Stranded Freighter',
    description: 'A damaged freighter sends out a distress signal. The crew appears stranded and desperate for help.',
    choices: [
      { id: 'help', text: 'Send an engineer to help repair their ship', requiredRole: CrewRole.ENGINEER, requiredMinSkill: 5 },
      { id: 'ignore', text: 'Ignore the signal and move on' },
      { id: 'loot', text: 'Loot the wreckage while they are vulnerable' },
    ],
    outcomes: {
      help: { text: 'Your engineer repairs their ship. The grateful crew shares supplies with you.', resourceChanges: { [ResourceType.SCRAP]: 3, [ResourceType.FUEL]: 2 }, hullChange: 0, moraleChange: 10, crewHealthChange: 0 },
      ignore: { text: 'You pass by without stopping. The crew watches in silence.', resourceChanges: {}, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
      loot: { text: 'You salvage what you can from the wreckage. Your crew feels uneasy.', resourceChanges: { [ResourceType.SCRAP]: 5 }, hullChange: 0, moraleChange: -15, crewHealthChange: 0 },
    },
    failureOutcomes: {
      help: { text: 'You have no engineer available to help. You move on.', resourceChanges: {}, hullChange: 0, moraleChange: -5, crewHealthChange: 0 },
    },
    lesserOutcomes: {
      help: { text: 'Your engineer tries but lacks the skill. A partial repair earns some thanks.', resourceChanges: { [ResourceType.SCRAP]: 1 }, hullChange: 0, moraleChange: 5, crewHealthChange: 0 },
    },
  },
  {
    title: 'Escape Pod',
    description: 'You detect a lone escape pod drifting in space. Life signs are faint but present.',
    choices: [
      { id: 'rescue', text: 'Rescue the survivor', requiredResource: ResourceType.FOOD, requiredResourceAmount: 2 },
      { id: 'ignore', text: 'Leave the pod' },
      { id: 'sell', text: 'Capture and sell to slavers for credits' },
    ],
    outcomes: {
      rescue: { text: 'You rescue the survivor. They are grateful and morale improves.', resourceChanges: { [ResourceType.FOOD]: -2 }, hullChange: 0, moraleChange: 15, crewHealthChange: 0 },
      ignore: { text: 'You leave the pod behind. No one speaks of it.', resourceChanges: {}, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
      sell: { text: 'You hand the survivor over to slavers. Credits are gained but at a terrible cost.', resourceChanges: { [ResourceType.CREDITS]: 20 }, hullChange: 0, moraleChange: -25, crewHealthChange: 0 },
    },
    failureOutcomes: {
      rescue: { text: 'You lack the food to sustain another survivor. The pod drifts away.', resourceChanges: {}, hullChange: 0, moraleChange: -5, crewHealthChange: 0 },
    },
  },
  {
    title: 'Burning Colony Ship',
    description: 'A massive colony vessel is venting atmosphere. Hundreds of lives hang in the balance.',
    choices: [
      { id: 'assist', text: 'Dock and help with repairs', requiredRole: CrewRole.ENGINEER, requiredMinSkill: 3 },
      { id: 'supplies', text: 'Send medical supplies', requiredResource: ResourceType.FOOD, requiredResourceAmount: 3 },
      { id: 'leave', text: 'It is too dangerous — leave' },
    ],
    outcomes: {
      assist: { text: 'Your crew helps stabilize the ship. They reward you generously.', resourceChanges: { [ResourceType.TECH]: 2, [ResourceType.CREDITS]: 10 }, hullChange: 0, moraleChange: 20, crewHealthChange: -5 },
      supplies: { text: 'Your supplies save many lives. The colonists share their technology.', resourceChanges: { [ResourceType.FOOD]: -3, [ResourceType.TECH]: 3 }, hullChange: 0, moraleChange: 15, crewHealthChange: 0 },
      leave: { text: 'You leave the colony ship to its fate. The crew is somber.', resourceChanges: {}, hullChange: 0, moraleChange: -10, crewHealthChange: 0 },
    },
    failureOutcomes: {
      assist: { text: 'No engineer is available. You watch helplessly.', resourceChanges: {}, hullChange: 0, moraleChange: -10, crewHealthChange: 0 },
      supplies: { text: 'You lack the food to help. The colony ship drifts away.', resourceChanges: {}, hullChange: 0, moraleChange: -5, crewHealthChange: 0 },
    },
    lesserOutcomes: {
      assist: { text: 'Your engineer manages basic repairs but cannot fully fix the vessel.', resourceChanges: { [ResourceType.CREDITS]: 5 }, hullChange: 0, moraleChange: 10, crewHealthChange: 0 },
    },
  },
];

const DERELICT_TEMPLATES: EventTemplate[] = [
  {
    title: 'Abandoned Research Vessel',
    description: 'A derelict research vessel floats silently. Its hull shows signs of internal explosions.',
    choices: [
      { id: 'explore', text: 'Explore the interior' },
      { id: 'salvage', text: 'Salvage the exterior' },
      { id: 'leave', text: 'Leave it alone' },
    ],
    outcomes: {
      explore: { text: 'You find valuable tech data but trigger a hull breach!', resourceChanges: { [ResourceType.TECH]: 4 }, hullChange: -10, moraleChange: 0, crewHealthChange: -5 },
      salvage: { text: 'You carefully strip useful materials from the hull.', resourceChanges: { [ResourceType.SCRAP]: 4 }, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
      leave: { text: 'You decide not to risk it and move on.', resourceChanges: {}, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
    },
  },
  {
    title: 'Pirate Wreck',
    description: 'A destroyed pirate vessel drifts nearby. Scorch marks tell of a fierce battle.',
    choices: [
      { id: 'search', text: 'Search carefully with an engineer', requiredRole: CrewRole.ENGINEER, requiredMinSkill: 4 },
      { id: 'rush', text: 'Rush in to grab what you can' },
      { id: 'leave', text: 'Leave the wreck' },
    ],
    outcomes: {
      search: { text: 'Your engineer safely disarms traps and recovers valuable loot.', resourceChanges: { [ResourceType.CREDITS]: 15, [ResourceType.SCRAP]: 3 }, hullChange: 0, moraleChange: 5, crewHealthChange: 0 },
      rush: { text: 'You grab supplies but trigger a booby trap!', resourceChanges: { [ResourceType.SCRAP]: 2 }, hullChange: -15, moraleChange: -5, crewHealthChange: -10, triggerCombat: EnemyType.DRONE },
      leave: { text: 'You leave the pirate wreck undisturbed.', resourceChanges: {}, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
    },
    failureOutcomes: {
      search: { text: 'No engineer available. You cannot safely search the wreck.', resourceChanges: {}, hullChange: 0, moraleChange: -5, crewHealthChange: 0 },
    },
    lesserOutcomes: {
      search: { text: 'Your engineer finds some loot but misses the hidden cache.', resourceChanges: { [ResourceType.SCRAP]: 2 }, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
    },
  },
  {
    title: 'Ghost Ship',
    description: 'An ancient vessel appears on sensors. It matches no known design in the database.',
    choices: [
      { id: 'board', text: 'Board the mysterious vessel', requiredRole: CrewRole.SCIENTIST, requiredMinSkill: 3 },
      { id: 'scan', text: 'Scan from a safe distance' },
      { id: 'flee', text: 'Get away quickly' },
    ],
    outcomes: {
      board: { text: 'Inside you discover alien technology beyond comprehension.', resourceChanges: { [ResourceType.TECH]: 6 }, hullChange: 0, moraleChange: 10, crewHealthChange: 0 },
      scan: { text: 'Scans reveal unusual material compositions. You collect data remotely.', resourceChanges: { [ResourceType.TECH]: 2 }, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
      flee: { text: 'You put distance between yourself and the unknown vessel.', resourceChanges: {}, hullChange: 0, moraleChange: -5, crewHealthChange: 0 },
    },
    failureOutcomes: {
      board: { text: 'Without a scientist you dare not board the alien vessel.', resourceChanges: {}, hullChange: 0, moraleChange: -5, crewHealthChange: 0 },
    },
    lesserOutcomes: {
      board: { text: 'Your scientist understands some of the technology but not all.', resourceChanges: { [ResourceType.TECH]: 3 }, hullChange: 0, moraleChange: 5, crewHealthChange: 0 },
    },
  },
];

const ANOMALY_TEMPLATES: EventTemplate[] = [
  {
    title: 'Spatial Rift',
    description: 'A shimmering tear in space-time pulses with energy. It could be a doorway to great power or destruction.',
    choices: [
      { id: 'investigate', text: 'Investigate the rift', requiredRole: CrewRole.SCIENTIST, requiredMinSkill: 5 },
      { id: 'scan', text: 'Scan from a safe distance' },
      { id: 'avoid', text: 'Steer clear of the anomaly' },
    ],
    outcomes: {
      investigate: { text: 'Your scientist deciphers the rift and extracts valuable data.', resourceChanges: { [ResourceType.TECH]: 5 }, hullChange: 0, moraleChange: 10, crewHealthChange: 0 },
      scan: { text: 'Remote scans yield some useful readings.', resourceChanges: { [ResourceType.TECH]: 2 }, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
      avoid: { text: 'You give the anomaly a wide berth.', resourceChanges: {}, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
    },
    failureOutcomes: {
      investigate: { text: 'Without a scientist, the rift is too dangerous to approach.', resourceChanges: {}, hullChange: -10, moraleChange: -10, crewHealthChange: 0 },
    },
    lesserOutcomes: {
      investigate: { text: 'Your scientist gains partial readings. The rift destabilizes slightly.', resourceChanges: { [ResourceType.TECH]: 2 }, hullChange: -5, moraleChange: 0, crewHealthChange: 0 },
    },
  },
  {
    title: 'Energy Signature',
    description: 'An intense energy signature emanates from a nearby coordinate. Its origin is unknown.',
    choices: [
      { id: 'approach', text: 'Approach the energy source' },
      { id: 'analyze', text: 'Have a scientist analyze it', requiredRole: CrewRole.SCIENTIST, requiredMinSkill: 4 },
      { id: 'ignore', text: 'Ignore the signal' },
    ],
    outcomes: {
      approach: { text: 'The energy recharges your shields but overloads some systems.', resourceChanges: {}, hullChange: -5, moraleChange: 0, crewHealthChange: 0 },
      analyze: { text: 'Your scientist safely harnesses the energy. Systems recharged!', resourceChanges: { [ResourceType.TECH]: 3 }, hullChange: 5, moraleChange: 10, crewHealthChange: 0 },
      ignore: { text: 'You pass the energy source without incident.', resourceChanges: {}, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
    },
    failureOutcomes: {
      analyze: { text: 'No scientist available. The energy dissipates before you can act.', resourceChanges: {}, hullChange: 0, moraleChange: -5, crewHealthChange: 0 },
    },
    lesserOutcomes: {
      analyze: { text: 'Your scientist captures some data but cannot fully harness the energy.', resourceChanges: { [ResourceType.TECH]: 1 }, hullChange: 0, moraleChange: 5, crewHealthChange: 0 },
    },
  },
  {
    title: 'Void Whispers',
    description: 'Strange transmissions flood your comms. They seem to carry encoded knowledge from deep space.',
    choices: [
      { id: 'decode', text: 'Attempt to decode the transmissions', requiredRole: CrewRole.SCIENTIST, requiredMinSkill: 6 },
      { id: 'record', text: 'Record the transmissions for later' },
      { id: 'block', text: 'Block all incoming signals' },
    ],
    outcomes: {
      decode: { text: 'The decoded transmissions reveal star charts and research data.', resourceChanges: { [ResourceType.TECH]: 4 }, hullChange: 0, moraleChange: 15, crewHealthChange: 0 },
      record: { text: 'You store the transmissions. Some fragments are immediately useful.', resourceChanges: { [ResourceType.TECH]: 1 }, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
      block: { text: 'You block the signals. The noise fades away.', resourceChanges: {}, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
    },
    failureOutcomes: {
      decode: { text: 'No scientist to decode the transmissions. The signals scramble your systems.', resourceChanges: {}, hullChange: -5, moraleChange: -5, crewHealthChange: 0 },
    },
    lesserOutcomes: {
      decode: { text: 'Your scientist partially decodes the transmissions.', resourceChanges: { [ResourceType.TECH]: 2 }, hullChange: 0, moraleChange: 5, crewHealthChange: 0 },
    },
  },
];

const TRADER_TEMPLATES: EventTemplate[] = [
  {
    title: 'Wandering Merchant',
    description: 'A merchant vessel hails you with offers of trade. Their cargo bays appear well-stocked.',
    choices: [
      { id: 'trade', text: 'Open trade negotiations' },
      { id: 'decline', text: 'Decline and move on' },
    ],
    outcomes: {
      trade: { text: 'The merchant is happy to do business.', resourceChanges: {}, hullChange: 0, moraleChange: 5, crewHealthChange: 0 },
      decline: { text: 'The merchant waves goodbye and continues on their way.', resourceChanges: {}, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
    },
  },
  {
    title: 'Station Market',
    description: 'The space station market is bustling with traders from across the sector.',
    choices: [
      { id: 'trade', text: 'Browse the marketplace' },
      { id: 'decline', text: 'Skip the market' },
    ],
    outcomes: {
      trade: { text: 'You find plenty of goods available for trade.', resourceChanges: {}, hullChange: 0, moraleChange: 5, crewHealthChange: 0 },
      decline: { text: 'You skip the market today.', resourceChanges: {}, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
    },
  },
  {
    title: 'Black Market Dealer',
    description: 'A shady figure contacts you on a private frequency, offering "special" goods.',
    choices: [
      { id: 'trade', text: 'See what they have' },
      { id: 'decline', text: 'Refuse the offer' },
    ],
    outcomes: {
      trade: { text: 'The dealer has some interesting items available.', resourceChanges: {}, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
      decline: { text: 'You cut the comm channel.', resourceChanges: {}, hullChange: 0, moraleChange: 0, crewHealthChange: 0 },
    },
  },
];

// ---- Helpers ----

function pickTemplate(rng: () => number, templates: EventTemplate[]): EventTemplate {
  const idx = Math.floor(rng() * templates.length);
  return templates[idx];
}

function makeEventId(type: EventType, seed: number): string {
  return `evt-${type}-${seed}`;
}

// ---- Public Functions ----

export function generateEvent(sector: Sector, seed: number): GameEvent | null {
  const rng = createRng(seed);

  // Return null for EMPTY sectors and EXIT sectors with no POIs
  if (sector.type === SectorType.EMPTY) return null;
  if (sector.type === SectorType.EXIT && sector.pointsOfInterest.length === 0) return null;

  let eventType: EventType;
  let templates: EventTemplate[];

  switch (sector.type) {
    case SectorType.DERELICT:
      eventType = EventType.DERELICT_SHIP;
      templates = DERELICT_TEMPLATES;
      break;

    case SectorType.ANOMALY:
      eventType = EventType.ANOMALY;
      templates = ANOMALY_TEMPLATES;
      break;

    case SectorType.PLANET: {
      const roll = rng();
      if (roll >= 0.5) return null; // 50% chance
      eventType = EventType.DISTRESS_SIGNAL;
      templates = DISTRESS_TEMPLATES;
      break;
    }

    case SectorType.ASTEROID_FIELD: {
      const roll = rng();
      if (roll >= 0.3) return null; // 30% chance
      eventType = EventType.DERELICT_SHIP;
      templates = DERELICT_TEMPLATES;
      break;
    }

    case SectorType.SPACE_STATION:
      eventType = EventType.TRADER;
      templates = TRADER_TEMPLATES;
      break;

    case SectorType.NEBULA: {
      const roll = rng();
      if (roll >= 0.4) return null; // 40% chance
      eventType = EventType.ANOMALY;
      templates = ANOMALY_TEMPLATES;
      break;
    }

    default:
      // STAR, EXIT with POIs, etc. — no event
      return null;
  }

  const template = pickTemplate(rng, templates);

  return {
    id: makeEventId(eventType, seed),
    type: eventType,
    title: template.title,
    description: template.description,
    choices: template.choices.map((c) => ({ ...c })),
    outcomes: Object.fromEntries(
      Object.entries(template.outcomes).map(([k, v]) => [k, { ...v, resourceChanges: { ...v.resourceChanges } }])
    ),
  };
}

export function resolveChoice(event: GameEvent, choiceId: string, ship: Ship): EventOutcome {
  const choice = event.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return {
      text: 'Invalid choice.',
      resourceChanges: {},
      hullChange: 0,
      moraleChange: 0,
      crewHealthChange: 0,
    };
  }

  const standardOutcome = event.outcomes[choiceId];

  // Check required resource
  if (choice.requiredResource != null && choice.requiredResourceAmount != null) {
    const available = ship.cargo[choice.requiredResource] ?? 0;
    if (available < choice.requiredResourceAmount) {
      // Look for a failure outcome in our templates
      return findFailureOutcome(event, choiceId) ?? {
        text: `Insufficient ${choice.requiredResource}. You cannot complete this action.`,
        resourceChanges: {},
        hullChange: 0,
        moraleChange: -5,
        crewHealthChange: 0,
      };
    }
  }

  // Check required role
  if (choice.requiredRole != null) {
    const crewWithRole = ship.crew.filter((c) => c.alive && c.role === choice.requiredRole);
    if (crewWithRole.length === 0) {
      return findFailureOutcome(event, choiceId) ?? {
        text: `No crew member with the ${choice.requiredRole} role available.`,
        resourceChanges: {},
        hullChange: 0,
        moraleChange: -5,
        crewHealthChange: 0,
      };
    }

    // Check skill level
    if (choice.requiredMinSkill != null) {
      const bestSkill = Math.max(
        ...ship.crew
          .filter((c) => c.alive)
          .map((c) => c.skills[choice.requiredRole!] ?? 0)
      );
      if (bestSkill < choice.requiredMinSkill) {
        return findLesserOutcome(event, choiceId) ?? {
          text: `Your crew lacks the skill required. The result is suboptimal.`,
          resourceChanges: {},
          hullChange: 0,
          moraleChange: 0,
          crewHealthChange: 0,
        };
      }
    }
  }

  // Return standard outcome (deep copy to be pure)
  return standardOutcome
    ? {
        ...standardOutcome,
        resourceChanges: { ...standardOutcome.resourceChanges },
      }
    : {
        text: 'Nothing happens.',
        resourceChanges: {},
        hullChange: 0,
        moraleChange: 0,
        crewHealthChange: 0,
      };
}

// ---- Template outcome lookup helpers ----
// We embed failure/lesser outcomes in the event by convention:
// outcomes["_fail_<choiceId>"] and outcomes["_lesser_<choiceId>"]
// But the spec says outcomes is Record<string, EventOutcome> keyed by choiceId.
// Instead, we look them up from the template arrays directly.

function findTemplateForEvent(event: GameEvent): EventTemplate | undefined {
  const allTemplates: EventTemplate[][] = [
    DISTRESS_TEMPLATES,
    DERELICT_TEMPLATES,
    ANOMALY_TEMPLATES,
    TRADER_TEMPLATES,
  ];
  for (const templates of allTemplates) {
    const found = templates.find((t) => t.title === event.title);
    if (found) return found;
  }
  return undefined;
}

function findFailureOutcome(event: GameEvent, choiceId: string): EventOutcome | undefined {
  const template = findTemplateForEvent(event);
  if (!template?.failureOutcomes?.[choiceId]) return undefined;
  const fo = template.failureOutcomes[choiceId];
  return { ...fo, resourceChanges: { ...fo.resourceChanges } };
}

function findLesserOutcome(event: GameEvent, choiceId: string): EventOutcome | undefined {
  const template = findTemplateForEvent(event);
  if (!template?.lesserOutcomes?.[choiceId]) return undefined;
  const lo = template.lesserOutcomes[choiceId];
  return { ...lo, resourceChanges: { ...lo.resourceChanges } };
}
