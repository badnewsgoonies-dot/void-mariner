# L2 Spec: Events & Economy Domain

## Objective
Implement the random event system (distress signals, derelicts, anomalies), the trading system for space stations, and the multi-stage quest system. All functions are pure and return outcomes — they do NOT modify ship state directly.

## Owned Files
You MUST create these files and ONLY these files:
- `src/events/index.ts` — Public API exporting all EventsAPI functions
- `src/events/events.ts` — Event generation and resolution
- `src/events/trading.ts` — Trade offer generation and execution
- `src/events/quests.ts` — Quest chain system
- `src/events/events.test.ts` — Vitest tests

You MUST NOT modify any files outside `src/events/`.

## Type Contract
Import all types from `../shared/types.ts`. You must implement functions matching the `EventsAPI` interface:

```typescript
interface EventsAPI {
  generateEvent(sector: Sector, seed: number): GameEvent | null;
  resolveChoice(event: GameEvent, choiceId: string, ship: Ship): EventOutcome;
  generateTradeOffers(sector: Sector, seed: number): TradeOffer[];
  executeTrade(ship: Ship, offer: TradeOffer, action: 'buy' | 'sell', quantity: number): Ship;
  getAvailableQuests(seed: number): QuestStage[];
  advanceQuest(quest: QuestStage): QuestStage;
}
```

Key types:
- `GameEvent` — id, type (EventType), title, description, choices (EventChoice[]), outcomes (Record<string, EventOutcome>)
- `EventChoice` — id, text, requiredRole?, requiredMinSkill?, requiredResource?, requiredResourceAmount?
- `EventOutcome` — text, resourceChanges, hullChange, moraleChange, crewHealthChange, triggerCombat?, newQuest?
- `EventType` enum: DISTRESS_SIGNAL, DERELICT_SHIP, ANOMALY, TRADER, QUEST
- `TradeOffer` — resource, price, quantity, sellPrice
- `QuestStage` — questId, stage, totalStages, targetSector (Position), description, completed
- `Sector` — position, type, pointsOfInterest, visited, scanned, resources, dangerLevel
- `Ship` — full ship state for skill checks and cargo during trades
- `ResourceType` enum: FUEL, SCRAP, FOOD, TECH, CREDITS

## Requirements

### Seeded RNG
Implement a simple seeded PRNG locally (mulberry32 or similar). Do NOT import from other domains.
```typescript
function createRng(seed: number): () => number // returns float in [0, 1)
```

### Event Generation (`events.ts`)
- `generateEvent(sector, seed)`: returns a GameEvent or null
- Return null for EMPTY sectors and EXIT sectors with no POIs
- Event type based on sector type:
  - DERELICT → DERELICT_SHIP event
  - ANOMALY → ANOMALY event
  - PLANET → DISTRESS_SIGNAL event (50%) or null
  - ASTEROID_FIELD → DERELICT_SHIP event (30%) or null
  - SPACE_STATION → TRADER event (always)
  - NEBULA → ANOMALY event (40%) or null
- Each event has 2-3 choices

**Event Templates** (create at least 3 per type):

DISTRESS_SIGNAL examples:
- "Stranded Freighter": choices = [Help (needs engineer skill 5+, gain resources), Ignore (no effect), Loot wreckage (gain scrap, lose morale)]
- "Escape Pod": choices = [Rescue (gain crew morale, use food), Ignore, Sell to slavers (gain credits, lose morale big)]

DERELICT_SHIP examples:
- "Abandoned Research Vessel": choices = [Explore (risk: hull damage OR gain tech), Salvage exterior (safe, gain scrap), Leave]
- "Pirate Wreck": choices = [Search carefully (engineer check, gain loot), Rush in (combat trigger possible), Leave]

ANOMALY examples:
- "Spatial Rift": choices = [Investigate (scientist check: gain tech or hull damage), Scan from distance (small tech gain), Avoid]
- "Energy Signature": choices = [Approach (random: shield recharge or overload), Analyze (scientist check: always positive), Ignore]

TRADER examples:
- Just return the event with trade-related flavor text; actual trade uses generateTradeOffers

### Event Resolution (`events.ts`)
- `resolveChoice(event, choiceId, ship)`: returns the EventOutcome from `event.outcomes[choiceId]`
- If the choice has `requiredRole` and no alive crew has that role, return a failure outcome
- If the choice has `requiredMinSkill` and best skill for that role < required, return a lesser outcome
- If the choice has `requiredResource` and ship doesn't have enough, return a failure outcome
- Otherwise return the standard outcome

### Trading System (`trading.ts`)
- `generateTradeOffers(sector, seed)`: generate 3-5 TradeOffers for a station
  - Always include FUEL
  - Prices vary by sector danger level (higher danger = higher prices)
  - Base prices: FUEL=5, SCRAP=3, FOOD=4, TECH=8
  - Price multiplier: 0.8 + dangerLevel * 0.1
  - Sell price = 60-80% of buy price
  - Quantity: 3-10 per resource

- `executeTrade(ship, offer, action, quantity)`: returns new Ship with cargo/credits adjusted
  - BUY: deduct credits, add resource to cargo, respect cargo capacity
  - SELL: add credits, remove resource from cargo
  - If insufficient credits/cargo/quantity, trade only what's possible
  - Return new Ship (immutable)

### Quest System (`quests.ts`)
- `getAvailableQuests(seed)`: generate 2-3 quest chains
  - Each quest has 2-3 stages
  - Each stage has a target sector position and description
  - Example quests:
    1. "The Lost Expedition" (3 stages): Visit sector A → Find clue → Reach sector B for reward
    2. "Smuggler's Run" (2 stages): Pick up cargo at sector A → Deliver to sector B
    3. "Void Research" (3 stages): Scan anomaly at A → Scan anomaly at B → Return to station

- `advanceQuest(quest)`: returns new QuestStage with stage incremented and completed if stage >= totalStages

## All Functions Are Pure
- NEVER mutate input parameters
- Always return new objects

## Export Format
`src/events/index.ts` must export all EventsAPI function names as named exports.

## Test Requirements (`events.test.ts`)
Write Vitest tests covering:
1. **Event generation determinism**: same sector+seed = same event
2. **Event generation by sector type**: derelict sectors produce DERELICT_SHIP events
3. **Empty sector**: returns null
4. **Event has choices**: at least 2 choices per event
5. **Event outcomes exist**: every choice has a matching outcome
6. **Resolve choice — standard**: returns correct outcome
7. **Resolve choice — missing role**: returns failure outcome
8. **Resolve choice — insufficient skill**: returns lesser outcome
9. **Trade generation**: station sectors produce trade offers with FUEL
10. **Trade execution — buy**: deducts credits, adds resource
11. **Trade execution — sell**: adds credits, removes resource
12. **Trade — insufficient funds**: trades only what affordable
13. **Quest generation**: produces quests with stages
14. **Quest advance**: increments stage, completes at end
15. **Immutability**: inputs not mutated

## What NOT To Do
- Do NOT create files outside `src/events/`
- Do NOT import from other domains (worldgen, ship, combat, renderer)
- Do NOT mutate input parameters
- Do NOT use `Math.random()` — use seeded RNG
