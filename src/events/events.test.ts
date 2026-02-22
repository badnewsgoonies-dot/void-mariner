// ============================================================
// VOID MARINER — Events & Economy Tests
// ============================================================

import { describe, it, expect } from 'vitest';
import {
  generateEvent,
  resolveChoice,
  generateTradeOffers,
  executeTrade,
  getAvailableQuests,
  advanceQuest,
} from './index.js';
import {
  Sector,
  SectorType,
  Ship,
  CrewMember,
  CrewRole,
  ResourceType,
  EventType,
  TradeOffer,
  QuestStage,
} from '../shared/types.js';

// ---- Test Helpers ----

function makeSector(overrides: Partial<Sector> = {}): Sector {
  return {
    position: { x: 3, y: 4 },
    type: SectorType.DERELICT,
    pointsOfInterest: [],
    visited: false,
    scanned: false,
    resources: {},
    dangerLevel: 5,
    ...overrides,
  };
}

function makeCrew(overrides: Partial<CrewMember> = {}): CrewMember {
  return {
    id: 'crew-1',
    name: 'Test Crew',
    role: CrewRole.ENGINEER,
    skills: {
      [CrewRole.PILOT]: 3,
      [CrewRole.ENGINEER]: 7,
      [CrewRole.MEDIC]: 2,
      [CrewRole.GUNNER]: 3,
      [CrewRole.SCIENTIST]: 2,
    },
    health: 100,
    maxHealth: 100,
    morale: 80,
    alive: true,
    ...overrides,
  };
}

function makeShip(overrides: Partial<Ship> = {}): Ship {
  return {
    hull: 80,
    maxHull: 100,
    shields: 50,
    maxShields: 50,
    fuel: 30,
    maxFuel: 50,
    cargo: {
      [ResourceType.FUEL]: 10,
      [ResourceType.SCRAP]: 5,
      [ResourceType.FOOD]: 8,
      [ResourceType.TECH]: 3,
      [ResourceType.CREDITS]: 100,
    },
    maxCargo: 50,
    crew: [makeCrew()],
    upgrades: [],
    ...overrides,
  };
}

// ============================================================
// 1. Event generation determinism
// ============================================================
describe('Event Generation', () => {
  it('same sector+seed produces the same event (determinism)', () => {
    const sector = makeSector({ type: SectorType.DERELICT });
    const event1 = generateEvent(sector, 42);
    const event2 = generateEvent(sector, 42);

    expect(event1).not.toBeNull();
    expect(event2).not.toBeNull();
    expect(event1!.id).toBe(event2!.id);
    expect(event1!.title).toBe(event2!.title);
    expect(event1!.type).toBe(event2!.type);
    expect(event1!.choices.length).toBe(event2!.choices.length);
  });

  // ============================================================
  // 2. Event generation by sector type
  // ============================================================
  it('derelict sectors produce DERELICT_SHIP events', () => {
    const sector = makeSector({ type: SectorType.DERELICT });
    const event = generateEvent(sector, 99);

    expect(event).not.toBeNull();
    expect(event!.type).toBe(EventType.DERELICT_SHIP);
  });

  it('anomaly sectors produce ANOMALY events', () => {
    const sector = makeSector({ type: SectorType.ANOMALY });
    const event = generateEvent(sector, 99);

    expect(event).not.toBeNull();
    expect(event!.type).toBe(EventType.ANOMALY);
  });

  it('space station sectors produce TRADER events', () => {
    const sector = makeSector({ type: SectorType.SPACE_STATION });
    const event = generateEvent(sector, 99);

    expect(event).not.toBeNull();
    expect(event!.type).toBe(EventType.TRADER);
  });

  // ============================================================
  // 3. Empty sector returns null
  // ============================================================
  it('empty sectors return null', () => {
    const sector = makeSector({ type: SectorType.EMPTY });
    const event = generateEvent(sector, 42);

    expect(event).toBeNull();
  });

  it('EXIT sectors with no POIs return null', () => {
    const sector = makeSector({ type: SectorType.EXIT, pointsOfInterest: [] });
    const event = generateEvent(sector, 42);

    expect(event).toBeNull();
  });

  // ============================================================
  // 4. Event has choices
  // ============================================================
  it('each event has at least 2 choices', () => {
    const sectorTypes = [
      SectorType.DERELICT,
      SectorType.ANOMALY,
      SectorType.SPACE_STATION,
    ];
    for (const type of sectorTypes) {
      const sector = makeSector({ type });
      const event = generateEvent(sector, 123);
      expect(event).not.toBeNull();
      expect(event!.choices.length).toBeGreaterThanOrEqual(2);
    }
  });

  // ============================================================
  // 5. Event outcomes exist
  // ============================================================
  it('every choice has a matching outcome', () => {
    const sector = makeSector({ type: SectorType.DERELICT });
    const event = generateEvent(sector, 42);

    expect(event).not.toBeNull();
    for (const choice of event!.choices) {
      expect(event!.outcomes[choice.id]).toBeDefined();
    }
  });

  // ============================================================
  // PLANET sector has probability-based event generation
  // ============================================================
  it('planet sectors produce DISTRESS_SIGNAL or null depending on seed', () => {
    const sector = makeSector({ type: SectorType.PLANET });
    // Try many seeds; at least one should produce an event and one should return null
    let gotEvent = false;
    let gotNull = false;
    for (let seed = 0; seed < 100; seed++) {
      const event = generateEvent(sector, seed);
      if (event) {
        gotEvent = true;
        expect(event.type).toBe(EventType.DISTRESS_SIGNAL);
      } else {
        gotNull = true;
      }
      if (gotEvent && gotNull) break;
    }
    expect(gotEvent).toBe(true);
    expect(gotNull).toBe(true);
  });
});

// ============================================================
// 6-8. Resolve Choice
// ============================================================
describe('Resolve Choice', () => {
  // 6. Standard resolution
  it('returns the correct outcome for a standard choice', () => {
    const sector = makeSector({ type: SectorType.DERELICT });
    const event = generateEvent(sector, 42)!;
    expect(event).not.toBeNull();

    // Find a choice that has no requirements
    const simpleChoice = event.choices.find(
      (c) => !c.requiredRole && !c.requiredResource
    );
    expect(simpleChoice).toBeDefined();

    const ship = makeShip();
    const outcome = resolveChoice(event, simpleChoice!.id, ship);

    expect(outcome).toBeDefined();
    expect(outcome.text).toBe(event.outcomes[simpleChoice!.id].text);
  });

  // 7. Missing role returns failure outcome
  it('returns failure outcome when required role is missing', () => {
    const sector = makeSector({ type: SectorType.DERELICT });
    // Generate many events to find one with a role requirement
    let event = null;
    let roleChoice = null;
    for (let seed = 0; seed < 200; seed++) {
      event = generateEvent(sector, seed);
      if (event) {
        roleChoice = event.choices.find((c) => c.requiredRole != null);
        if (roleChoice) break;
      }
    }
    expect(event).not.toBeNull();
    expect(roleChoice).toBeDefined();

    // Ship with no crew matching the role
    const wrongRole = roleChoice!.requiredRole === CrewRole.ENGINEER
      ? CrewRole.PILOT
      : CrewRole.ENGINEER;
    const ship = makeShip({
      crew: [makeCrew({ role: wrongRole, skills: {
        [CrewRole.PILOT]: 1,
        [CrewRole.ENGINEER]: 1,
        [CrewRole.MEDIC]: 1,
        [CrewRole.GUNNER]: 1,
        [CrewRole.SCIENTIST]: 1,
      } })],
    });

    const outcome = resolveChoice(event!, roleChoice!.id, ship);

    // The outcome should NOT be the standard success outcome
    expect(outcome.text).not.toBe(event!.outcomes[roleChoice!.id].text);
  });

  // 8. Insufficient skill returns lesser outcome
  it('returns lesser outcome when skill is insufficient', () => {
    const sector = makeSector({ type: SectorType.DERELICT });
    // Generate event with a skill requirement
    let event = null;
    let skillChoice = null;
    for (let seed = 0; seed < 200; seed++) {
      event = generateEvent(sector, seed);
      if (event) {
        skillChoice = event.choices.find(
          (c) => c.requiredRole != null && c.requiredMinSkill != null
        );
        if (skillChoice) break;
      }
    }
    expect(event).not.toBeNull();
    expect(skillChoice).toBeDefined();

    // Ship with crew of the right role but low skill
    const ship = makeShip({
      crew: [makeCrew({
        role: skillChoice!.requiredRole!,
        skills: {
          [CrewRole.PILOT]: 1,
          [CrewRole.ENGINEER]: 1,
          [CrewRole.MEDIC]: 1,
          [CrewRole.GUNNER]: 1,
          [CrewRole.SCIENTIST]: 1,
        },
      })],
    });

    const outcome = resolveChoice(event!, skillChoice!.id, ship);

    // Should not be the standard success outcome
    expect(outcome.text).not.toBe(event!.outcomes[skillChoice!.id].text);
  });

  // Resolve choice with required resource that ship lacks
  it('returns failure when ship lacks required resource', () => {
    const sector = makeSector({ type: SectorType.PLANET });
    let event = null;
    let resourceChoice = null;
    for (let seed = 0; seed < 200; seed++) {
      event = generateEvent(sector, seed);
      if (event) {
        resourceChoice = event.choices.find((c) => c.requiredResource != null);
        if (resourceChoice) break;
      }
    }
    expect(event).not.toBeNull();
    expect(resourceChoice).toBeDefined();

    // Ship with no resources
    const ship = makeShip({
      cargo: { [ResourceType.CREDITS]: 50 },
    });

    const outcome = resolveChoice(event!, resourceChoice!.id, ship);
    expect(outcome.text).not.toBe(event!.outcomes[resourceChoice!.id].text);
  });
});

// ============================================================
// 9-12. Trading System
// ============================================================
describe('Trading System', () => {
  // 9. Trade generation — station sectors produce trade offers with FUEL
  it('generates trade offers for station sectors, always including FUEL', () => {
    const sector = makeSector({ type: SectorType.SPACE_STATION, dangerLevel: 3 });
    const offers = generateTradeOffers(sector, 42);

    expect(offers.length).toBeGreaterThanOrEqual(3);
    expect(offers.length).toBeLessThanOrEqual(5);

    const fuelOffer = offers.find((o) => o.resource === ResourceType.FUEL);
    expect(fuelOffer).toBeDefined();

    // Each offer should have valid properties
    for (const offer of offers) {
      expect(offer.price).toBeGreaterThan(0);
      expect(offer.sellPrice).toBeGreaterThan(0);
      expect(offer.sellPrice).toBeLessThanOrEqual(offer.price);
      expect(offer.quantity).toBeGreaterThanOrEqual(3);
      expect(offer.quantity).toBeLessThanOrEqual(10);
    }
  });

  it('prices scale with danger level', () => {
    const lowDanger = makeSector({ type: SectorType.SPACE_STATION, dangerLevel: 1 });
    const highDanger = makeSector({ type: SectorType.SPACE_STATION, dangerLevel: 9 });

    const lowOffers = generateTradeOffers(lowDanger, 42);
    const highOffers = generateTradeOffers(highDanger, 42);

    const lowFuel = lowOffers.find((o) => o.resource === ResourceType.FUEL)!;
    const highFuel = highOffers.find((o) => o.resource === ResourceType.FUEL)!;

    expect(highFuel.price).toBeGreaterThanOrEqual(lowFuel.price);
  });

  // 10. Trade execution — buy
  it('buy deducts credits and adds resource', () => {
    const ship = makeShip({
      cargo: {
        [ResourceType.CREDITS]: 100,
        [ResourceType.FUEL]: 5,
      },
      maxCargo: 50,
    });

    const offer: TradeOffer = {
      resource: ResourceType.FUEL,
      price: 10,
      quantity: 5,
      sellPrice: 7,
    };

    const result = executeTrade(ship, offer, 'buy', 3);

    expect(result.cargo[ResourceType.CREDITS]).toBe(70); // 100 - 30
    expect(result.cargo[ResourceType.FUEL]).toBe(8); // 5 + 3
    // Original ship unchanged
    expect(ship.cargo[ResourceType.CREDITS]).toBe(100);
    expect(ship.cargo[ResourceType.FUEL]).toBe(5);
  });

  // 11. Trade execution — sell
  it('sell adds credits and removes resource', () => {
    const ship = makeShip({
      cargo: {
        [ResourceType.CREDITS]: 50,
        [ResourceType.SCRAP]: 10,
      },
    });

    const offer: TradeOffer = {
      resource: ResourceType.SCRAP,
      price: 5,
      quantity: 10,
      sellPrice: 3,
    };

    const result = executeTrade(ship, offer, 'sell', 4);

    expect(result.cargo[ResourceType.CREDITS]).toBe(62); // 50 + 12
    expect(result.cargo[ResourceType.SCRAP]).toBe(6); // 10 - 4
    // Original ship unchanged
    expect(ship.cargo[ResourceType.CREDITS]).toBe(50);
    expect(ship.cargo[ResourceType.SCRAP]).toBe(10);
  });

  // 12. Trade — insufficient funds
  it('trades only what is affordable when funds are insufficient', () => {
    const ship = makeShip({
      cargo: {
        [ResourceType.CREDITS]: 15,
        [ResourceType.FUEL]: 2,
      },
      maxCargo: 50,
    });

    const offer: TradeOffer = {
      resource: ResourceType.FUEL,
      price: 10,
      quantity: 5,
      sellPrice: 7,
    };

    const result = executeTrade(ship, offer, 'buy', 5);

    // Can only afford 1 unit (15 / 10 = 1)
    expect(result.cargo[ResourceType.CREDITS]).toBe(5); // 15 - 10
    expect(result.cargo[ResourceType.FUEL]).toBe(3); // 2 + 1
  });

  it('sell is limited by available cargo', () => {
    const ship = makeShip({
      cargo: {
        [ResourceType.CREDITS]: 50,
        [ResourceType.SCRAP]: 2,
      },
    });

    const offer: TradeOffer = {
      resource: ResourceType.SCRAP,
      price: 5,
      quantity: 10,
      sellPrice: 3,
    };

    const result = executeTrade(ship, offer, 'sell', 5);

    // Can only sell 2 units
    expect(result.cargo[ResourceType.CREDITS]).toBe(56); // 50 + 6
    expect(result.cargo[ResourceType.SCRAP]).toBe(0); // 2 - 2
  });
});

// ============================================================
// 13-14. Quest System
// ============================================================
describe('Quest System', () => {
  // 13. Quest generation
  it('produces 2-3 quests with valid stages', () => {
    const quests = getAvailableQuests(42);

    expect(quests.length).toBeGreaterThanOrEqual(2);
    expect(quests.length).toBeLessThanOrEqual(3);

    for (const quest of quests) {
      expect(quest.questId).toBeTruthy();
      expect(quest.stage).toBe(1);
      expect(quest.totalStages).toBeGreaterThanOrEqual(2);
      expect(quest.totalStages).toBeLessThanOrEqual(3);
      expect(quest.targetSector).toBeDefined();
      expect(quest.targetSector.x).toBeGreaterThanOrEqual(0);
      expect(quest.targetSector.x).toBeLessThan(8);
      expect(quest.targetSector.y).toBeGreaterThanOrEqual(0);
      expect(quest.targetSector.y).toBeLessThan(8);
      expect(quest.description).toBeTruthy();
      expect(quest.completed).toBe(false);
    }
  });

  it('quest generation is deterministic', () => {
    const quests1 = getAvailableQuests(123);
    const quests2 = getAvailableQuests(123);

    expect(quests1.length).toBe(quests2.length);
    for (let i = 0; i < quests1.length; i++) {
      expect(quests1[i].questId).toBe(quests2[i].questId);
      expect(quests1[i].targetSector).toEqual(quests2[i].targetSector);
    }
  });

  // 14. Quest advance
  it('increments stage and completes at end', () => {
    const quest: QuestStage = {
      questId: 'test-quest',
      stage: 1,
      totalStages: 3,
      targetSector: { x: 2, y: 5 },
      description: 'Stage 1',
      completed: false,
    };

    // Advance to stage 2
    const stage2 = advanceQuest(quest);
    expect(stage2.stage).toBe(2);
    expect(stage2.completed).toBe(false);
    expect(stage2.questId).toBe('test-quest');

    // Original unchanged
    expect(quest.stage).toBe(1);
    expect(quest.completed).toBe(false);

    // Advance to stage 3
    const stage3 = advanceQuest(stage2);
    expect(stage3.stage).toBe(3);
    expect(stage3.completed).toBe(false);

    // Advance past end — completed
    const stage4 = advanceQuest(stage3);
    expect(stage4.stage).toBe(4);
    expect(stage4.completed).toBe(true);
  });
});

// ============================================================
// 15. Immutability
// ============================================================
describe('Immutability', () => {
  it('generateEvent does not mutate sector', () => {
    const sector = makeSector({ type: SectorType.DERELICT });
    const sectorCopy = JSON.parse(JSON.stringify(sector));

    generateEvent(sector, 42);

    expect(sector).toEqual(sectorCopy);
  });

  it('resolveChoice does not mutate event or ship', () => {
    const sector = makeSector({ type: SectorType.DERELICT });
    const event = generateEvent(sector, 42)!;
    const ship = makeShip();

    const eventCopy = JSON.parse(JSON.stringify(event));
    const shipCopy = JSON.parse(JSON.stringify(ship));

    const simpleChoice = event.choices.find(
      (c) => !c.requiredRole && !c.requiredResource
    )!;
    resolveChoice(event, simpleChoice.id, ship);

    expect(event).toEqual(eventCopy);
    expect(ship).toEqual(shipCopy);
  });

  it('executeTrade does not mutate ship', () => {
    const ship = makeShip({
      cargo: {
        [ResourceType.CREDITS]: 100,
        [ResourceType.FUEL]: 5,
      },
    });
    const shipCopy = JSON.parse(JSON.stringify(ship));

    const offer: TradeOffer = {
      resource: ResourceType.FUEL,
      price: 10,
      quantity: 5,
      sellPrice: 7,
    };

    executeTrade(ship, offer, 'buy', 3);

    expect(ship).toEqual(shipCopy);
  });

  it('advanceQuest does not mutate quest', () => {
    const quest: QuestStage = {
      questId: 'test-quest',
      stage: 1,
      totalStages: 3,
      targetSector: { x: 2, y: 5 },
      description: 'Stage 1',
      completed: false,
    };
    const questCopy = JSON.parse(JSON.stringify(quest));

    advanceQuest(quest);

    expect(quest).toEqual(questCopy);
  });

  it('generateTradeOffers does not mutate sector', () => {
    const sector = makeSector({ type: SectorType.SPACE_STATION, dangerLevel: 5 });
    const sectorCopy = JSON.parse(JSON.stringify(sector));

    generateTradeOffers(sector, 42);

    expect(sector).toEqual(sectorCopy);
  });
});
