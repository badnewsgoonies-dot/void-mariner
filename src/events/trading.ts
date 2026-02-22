// ============================================================
// VOID MARINER — Trading System
// ============================================================

import {
  Sector,
  Ship,
  TradeOffer,
  ResourceType,
} from '../shared/types.js';

import { createRng } from './events.js';

// ---- Base prices ----

const BASE_PRICES: Record<string, number> = {
  [ResourceType.FUEL]: 5,
  [ResourceType.SCRAP]: 3,
  [ResourceType.FOOD]: 4,
  [ResourceType.TECH]: 8,
  [ResourceType.CREDITS]: 1,
};

const TRADEABLE_RESOURCES: ResourceType[] = [
  ResourceType.FUEL,
  ResourceType.SCRAP,
  ResourceType.FOOD,
  ResourceType.TECH,
];

// ---- Public Functions ----

export function generateTradeOffers(sector: Sector, seed: number): TradeOffer[] {
  const rng = createRng(seed);
  const priceMultiplier = 0.8 + sector.dangerLevel * 0.1;

  // Always include FUEL, then pick 2-4 more from the remaining resources
  const offers: TradeOffer[] = [];
  const remaining = TRADEABLE_RESOURCES.filter((r) => r !== ResourceType.FUEL);

  // Shuffle remaining
  for (let i = remaining.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
  }

  // How many extra resources (2-4 to get total of 3-5)
  const extraCount = 2 + Math.floor(rng() * 3); // 2, 3, or 4
  const selectedResources = [ResourceType.FUEL, ...remaining.slice(0, Math.min(extraCount, remaining.length))];

  for (const resource of selectedResources) {
    const basePrice = BASE_PRICES[resource] ?? 5;
    const price = Math.round(basePrice * priceMultiplier);
    const sellPriceRatio = 0.6 + rng() * 0.2; // 60-80%
    const sellPrice = Math.max(1, Math.round(price * sellPriceRatio));
    const quantity = 3 + Math.floor(rng() * 8); // 3-10

    offers.push({
      resource,
      price: Math.max(1, price),
      quantity,
      sellPrice,
    });
  }

  return offers;
}

export function executeTrade(
  ship: Ship,
  offer: TradeOffer,
  action: 'buy' | 'sell',
  quantity: number
): Ship {
  if (action === 'buy') {
    return executeBuy(ship, offer, quantity);
  } else {
    return executeSell(ship, offer, quantity);
  }
}

function executeBuy(ship: Ship, offer: TradeOffer, quantity: number): Ship {
  const currentCredits = ship.cargo[ResourceType.CREDITS] ?? 0;
  const currentResource = ship.cargo[offer.resource] ?? 0;

  // Calculate current cargo count (exclude credits from cargo capacity)
  const cargoCount = Object.entries(ship.cargo)
    .filter(([key]) => key !== ResourceType.CREDITS)
    .reduce((sum, [, val]) => sum + (val ?? 0), 0);
  const cargoSpace = ship.maxCargo - cargoCount;

  // Limit by what's affordable
  const affordableQty = Math.floor(currentCredits / offer.price);
  // Limit by available stock
  const stockQty = Math.min(quantity, offer.quantity);
  // Limit by cargo space
  const actualQty = Math.max(0, Math.min(stockQty, affordableQty, cargoSpace));

  if (actualQty <= 0) {
    // Return unchanged copy
    return {
      ...ship,
      cargo: { ...ship.cargo },
      crew: ship.crew.map((c) => ({ ...c, skills: { ...c.skills } })),
      upgrades: ship.upgrades.map((u) => ({ ...u })),
    };
  }

  const totalCost = actualQty * offer.price;

  const newCargo = { ...ship.cargo };
  newCargo[ResourceType.CREDITS] = currentCredits - totalCost;
  newCargo[offer.resource] = currentResource + actualQty;

  return {
    ...ship,
    cargo: newCargo,
    crew: ship.crew.map((c) => ({ ...c, skills: { ...c.skills } })),
    upgrades: ship.upgrades.map((u) => ({ ...u })),
  };
}

function executeSell(ship: Ship, offer: TradeOffer, quantity: number): Ship {
  const currentCredits = ship.cargo[ResourceType.CREDITS] ?? 0;
  const currentResource = ship.cargo[offer.resource] ?? 0;

  // Can only sell what we have
  const actualQty = Math.max(0, Math.min(quantity, currentResource));

  if (actualQty <= 0) {
    return {
      ...ship,
      cargo: { ...ship.cargo },
      crew: ship.crew.map((c) => ({ ...c, skills: { ...c.skills } })),
      upgrades: ship.upgrades.map((u) => ({ ...u })),
    };
  }

  const totalRevenue = actualQty * offer.sellPrice;

  const newCargo = { ...ship.cargo };
  newCargo[ResourceType.CREDITS] = currentCredits + totalRevenue;
  newCargo[offer.resource] = currentResource - actualQty;

  return {
    ...ship,
    cargo: newCargo,
    crew: ship.crew.map((c) => ({ ...c, skills: { ...c.skills } })),
    upgrades: ship.upgrades.map((u) => ({ ...u })),
  };
}
