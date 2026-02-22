/**
 * Void Mariner — Integration / Game Loop
 * Wires all domains together into a playable game.
 */

import type {
  GameState,
  Position,
  InputAction,
  CombatAction,
  Ship,
} from '../shared/types.js';
import {
  GameView,
  ResourceType,
  SectorType,
  CrewRole,
  CombatActionType,
} from '../shared/types.js';

// Domain imports
import {
  generateSystem,
  revealSector,
  scanAdjacentSectors,
  getSectorAt,
} from '../worldgen/index.js';
import {
  createStartingShip,
  consumeFuel,
  addCargo,
  removeCargo,
  repairHull,
  rechargeShields,
  updateMorale,
  getCargoCount,
  getCrewByRole,
  getBestSkillForRole,
} from '../ship/index.js';
import {
  initCombat,
  setPlayerActions,
  resolveTurn,
  generateEnemy,
  canRetreat,
  retreat,
  isCombatOver,
} from '../combat/index.js';
import {
  generateEvent,
  resolveChoice,
  generateTradeOffers,
  executeTrade,
  advanceQuest,
  getAvailableQuests,
} from '../events/index.js';
import { init as rendererInit, render, destroy, mapKeyToAction } from '../renderer/index.js';

// ── State ──────────────────────────────────────────────

let gameState: GameState;
let canvas: HTMLCanvasElement;
let combatActionQueue: CombatAction[] = [];
let menuCursor = 0;
let tradeCursor = 0;

// ── Helpers ────────────────────────────────────────────

function newSeed(): number {
  return Math.floor(Math.random() * 2147483647);
}

function fuelCostForMove(ship: Ship): number {
  const engineUpgrade = ship.upgrades.find(u => u.type === 'ENGINE');
  const level = engineUpgrade?.level ?? 1;
  return Math.max(1, 3 - level); // level 1=2 fuel, level 2=1, level 3=1
}

function manhattanDist(a: Position, b: Position): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function collectSectorResources(state: GameState): GameState {
  const sector = getSectorAt(state.system, state.playerPosition);
  if (!sector) return state;

  let ship = state.ship;
  const entries = Object.entries(sector.resources) as [ResourceType, number][];
  const descriptions: string[] = [];

  for (const [resource, amount] of entries) {
    if (amount > 0) {
      ship = addCargo(ship, resource, amount);
      descriptions.push(`+${amount} ${resource}`);
    }
  }

  const message = descriptions.length > 0
    ? `Found: ${descriptions.join(', ')}`
    : 'Nothing of interest here.';

  return { ...state, ship, message };
}

function checkEncounter(state: GameState): GameState {
  const sector = getSectorAt(state.system, state.playerPosition);
  if (!sector) return state;

  // Check for combat encounters
  for (const poi of sector.pointsOfInterest) {
    if (poi.hasEncounter && !poi.visited && poi.encounterType === 'combat') {
      const enemy = generateEnemy(sector.dangerLevel, state.seed + state.turn);
      const combat = initCombat(enemy);
      return {
        ...state,
        combat,
        view: GameView.COMBAT,
        message: `Hostile contact: ${enemy.name}!`,
      };
    }
    if (poi.hasEncounter && !poi.visited && poi.encounterType === 'event') {
      const event = generateEvent(sector, state.seed + state.turn);
      if (event) {
        return {
          ...state,
          activeEvent: { event, selectedChoiceId: null, outcome: null, resolved: false },
          view: GameView.EVENT,
          message: event.title,
        };
      }
    }
  }

  // Space station → offer trade
  if (sector.type === SectorType.SPACE_STATION) {
    const offers = generateTradeOffers(sector, state.seed + state.turn);
    return {
      ...state,
      tradeOffers: offers,
      message: 'Docked at station. Press T to trade.',
    };
  }

  return state;
}

function markPOIsVisited(state: GameState): GameState {
  const pos = state.playerPosition;
  const sectors = state.system.sectors.map((row, y) =>
    row.map((sector, x) => {
      if (x === pos.x && y === pos.y) {
        return {
          ...sector,
          pointsOfInterest: sector.pointsOfInterest.map(p => ({ ...p, visited: true })),
        };
      }
      return sector;
    })
  );
  return { ...state, system: { ...state.system, sectors } };
}

// ── Game Initialization ────────────────────────────────

function initGame(seed?: number): GameState {
  const s = seed ?? newSeed();
  const system = generateSystem(s);
  const ship = createStartingShip();
  const quests = getAvailableQuests(s);

  return {
    seed: s,
    system,
    ship,
    playerPosition: { ...system.startPosition },
    view: GameView.TITLE,
    combat: null,
    activeEvent: null,
    activeQuests: quests,
    discoveryLog: [],
    tradeOffers: null,
    turn: 0,
    gameOver: false,
    victory: false,
    message: 'Welcome to Void Mariner. Press ENTER to begin.',
  };
}

// ── Input Handling ─────────────────────────────────────

function handleInput(action: InputAction): void {
  if (!gameState) return;

  switch (gameState.view) {
    case GameView.TITLE:
      handleTitleInput(action);
      break;
    case GameView.SECTOR_MAP:
      handleMapInput(action);
      break;
    case GameView.COMBAT:
      handleCombatInput(action);
      break;
    case GameView.EVENT:
      handleEventInput(action);
      break;
    case GameView.TRADE:
      handleTradeInput(action);
      break;
    case GameView.SHIP_MANAGEMENT:
      handleShipManagementInput(action);
      break;
    case GameView.GAME_OVER:
      handleGameOverInput(action);
      break;
  }

  renderFrame();
}

function handleTitleInput(action: InputAction): void {
  if (action === 'CONFIRM') {
    gameState = { ...gameState, view: GameView.SECTOR_MAP, message: 'Navigate the sector grid. Arrow keys to move.' };
  }
}

function handleMapInput(action: InputAction): void {
  const pos = gameState.playerPosition;
  let newPos: Position | null = null;

  switch (action) {
    case 'MOVE_UP':    newPos = { x: pos.x, y: pos.y - 1 }; break;
    case 'MOVE_DOWN':  newPos = { x: pos.x, y: pos.y + 1 }; break;
    case 'MOVE_LEFT':  newPos = { x: pos.x - 1, y: pos.y }; break;
    case 'MOVE_RIGHT': newPos = { x: pos.x + 1, y: pos.y }; break;
    case 'SCAN': {
      const scannerLevel = gameState.ship.upgrades.find(u => u.type === 'SCANNER')?.level ?? 1;
      const newSystem = scanAdjacentSectors(gameState.system, pos, scannerLevel);
      gameState = { ...gameState, system: newSystem, message: 'Scanning nearby sectors...' };
      return;
    }
    case 'MENU_1':
      gameState = { ...gameState, view: GameView.SHIP_MANAGEMENT, message: 'Ship management' };
      return;
    case 'CONFIRM':
      // If at station with trade offers, enter trade view
      if (gameState.tradeOffers) {
        tradeCursor = 0;
        gameState = { ...gameState, view: GameView.TRADE, message: 'Trading at station.' };
      }
      return;
    case 'SAVE': {
      try {
        localStorage.setItem('void-mariner-save', JSON.stringify(gameState));
        gameState = { ...gameState, message: 'Game saved.' };
      } catch {
        gameState = { ...gameState, message: 'Save failed.' };
      }
      return;
    }
    case 'LOAD': {
      try {
        const saved = localStorage.getItem('void-mariner-save');
        if (saved) {
          gameState = JSON.parse(saved) as GameState;
          gameState = { ...gameState, message: 'Game loaded.' };
        } else {
          gameState = { ...gameState, message: 'No save found.' };
        }
      } catch {
        gameState = { ...gameState, message: 'Load failed.' };
      }
      return;
    }
  }

  if (!newPos) return;

  // Bounds check
  const targetSector = getSectorAt(gameState.system, newPos);
  if (!targetSector) {
    gameState = { ...gameState, message: 'Cannot move outside the system.' };
    return;
  }

  // Fuel check
  const fuelCost = fuelCostForMove(gameState.ship);
  if (gameState.ship.fuel < fuelCost) {
    gameState = { ...gameState, message: 'Not enough fuel to move!' };
    // Check for game over: no fuel
    if (gameState.ship.fuel <= 0) {
      gameState = { ...gameState, gameOver: true, victory: false, view: GameView.GAME_OVER, message: 'Stranded in space. No fuel remaining.' };
    }
    return;
  }

  // Move
  let state = { ...gameState };
  state.ship = consumeFuel(state.ship, fuelCost);
  state.playerPosition = newPos;
  state.turn += 1;
  state.tradeOffers = null;

  // Reveal sector
  state.system = revealSector(state.system, newPos);

  // Food consumption every 5 turns
  if (state.turn % 5 === 0) {
    const food = state.ship.cargo[ResourceType.FOOD] ?? 0;
    if (food > 0) {
      state.ship = removeCargo(state.ship, ResourceType.FOOD, 1);
    } else {
      state.ship = updateMorale(state.ship, -10);
      state = { ...state, message: 'No food! Crew morale drops.' };
    }
  }

  // Discovery log
  state.discoveryLog = [
    ...state.discoveryLog,
    { turn: state.turn, position: newPos, description: `Visited ${targetSector.type} sector at (${newPos.x},${newPos.y})` },
  ];

  // Check for quests
  state.activeQuests = state.activeQuests.map(q => {
    if (!q.completed && q.targetSector.x === newPos!.x && q.targetSector.y === newPos!.y) {
      const advanced = advanceQuest(q);
      state = { ...state, message: `Quest "${q.questId}" advanced!` };
      return advanced;
    }
    return q;
  });

  // Collect resources
  state = collectSectorResources(state);

  // Check for victory (exit sector)
  if (targetSector.type === SectorType.EXIT) {
    gameState = { ...state, gameOver: true, victory: true, view: GameView.GAME_OVER, message: 'You escaped the system! Victory!' };
    return;
  }

  // Check encounters
  state = checkEncounter(state);

  // Mark POIs as visited
  state = markPOIsVisited(state);

  gameState = state;
}

function handleCombatInput(action: InputAction): void {
  if (!gameState.combat) return;

  if (gameState.combat.resolved) {
    // Combat is over — press CONFIRM to return to map
    if (action === 'CONFIRM') {
      if (gameState.combat.playerWon) {
        // Collect loot
        let ship = gameState.ship;
        const loot = gameState.combat.enemy.loot;
        for (const [res, amt] of Object.entries(loot) as [ResourceType, number][]) {
          if (amt > 0) ship = addCargo(ship, res, amt);
        }
        gameState = { ...gameState, ship, combat: null, view: GameView.SECTOR_MAP, message: 'Victory! Loot collected.' };
      } else if (gameState.combat.retreated) {
        // Retreat costs fuel
        const ship = consumeFuel(gameState.ship, 1);
        gameState = { ...gameState, ship, combat: null, view: GameView.SECTOR_MAP, message: 'Retreated. Lost 1 fuel.' };
      } else {
        // Player lost
        gameState = { ...gameState, gameOver: true, victory: false, view: GameView.GAME_OVER, message: 'Ship destroyed in combat.' };
      }
    }
    return;
  }

  // Retreat
  if (action === 'CANCEL' && canRetreat(gameState.combat)) {
    gameState = { ...gameState, combat: retreat(gameState.combat) };
    return;
  }

  // Assign crew actions via number keys
  const aliveCrew = gameState.ship.crew.filter(c => c.alive);
  const actionTypes: CombatActionType[] = [
    CombatActionType.FIRE, CombatActionType.REPAIR, CombatActionType.SHIELD_BOOST,
    CombatActionType.SCAN_ENEMY, CombatActionType.EVADE,
  ];

  const menuActions: Record<string, number> = {
    MENU_1: 0, MENU_2: 1, MENU_3: 2, MENU_4: 3, MENU_5: 4,
  };

  if (action in menuActions) {
    const idx = menuActions[action as keyof typeof menuActions];
    if (idx < actionTypes.length && combatActionQueue.length < aliveCrew.length) {
      const crewMember = aliveCrew[combatActionQueue.length];
      combatActionQueue.push({
        crewMemberId: crewMember.id,
        actionType: actionTypes[idx],
      });
      gameState = { ...gameState, message: `${crewMember.name}: ${actionTypes[idx]}` };
    }
  }

  // CONFIRM: if all crew assigned, resolve turn
  if (action === 'CONFIRM' && combatActionQueue.length >= aliveCrew.length && gameState.combat) {
    let combat = setPlayerActions(gameState.combat, combatActionQueue);
    const result = resolveTurn(combat, gameState.ship);
    combat = result.combat;

    // Apply damage to player ship
    let ship = gameState.ship;
    if (result.shieldDamage > 0) {
      const newShields = Math.max(0, ship.shields - result.shieldDamage);
      const overflow = result.shieldDamage - (ship.shields - newShields);
      ship = { ...ship, shields: newShields };
      if (overflow > 0) {
        ship = { ...ship, hull: Math.max(0, ship.hull - overflow) };
      }
    }
    if (result.shipDamage > 0) {
      ship = { ...ship, hull: Math.max(0, ship.hull - result.shipDamage) };
    }

    // Check player death
    if (ship.hull <= 0) {
      combat = { ...combat, resolved: true, playerWon: false };
    }

    gameState = { ...gameState, ship, combat };
    combatActionQueue = [];

    // Shield regen: small amount each turn
    if (!combat.resolved) {
      ship = rechargeShields(ship, 2);
      gameState = { ...gameState, ship };
    }
  }
}

function handleEventInput(action: InputAction): void {
  if (!gameState.activeEvent) return;

  if (gameState.activeEvent.resolved) {
    // Event resolved — press CONFIRM to return to map
    if (action === 'CONFIRM') {
      const outcome = gameState.activeEvent.outcome;
      let ship = gameState.ship;

      if (outcome) {
        // Apply resource changes
        for (const [res, amt] of Object.entries(outcome.resourceChanges) as [ResourceType, number][]) {
          if (amt > 0) ship = addCargo(ship, res, amt);
          else if (amt < 0) ship = removeCargo(ship, res, -amt);
        }
        // Apply hull change
        if (outcome.hullChange > 0) ship = repairHull(ship, outcome.hullChange);
        else if (outcome.hullChange < 0) ship = { ...ship, hull: Math.max(0, ship.hull + outcome.hullChange) };
        // Apply morale
        if (outcome.moraleChange !== 0) ship = updateMorale(ship, outcome.moraleChange);

        // Check for triggered combat
        if (outcome.triggerCombat) {
          const sector = getSectorAt(gameState.system, gameState.playerPosition);
          const enemy = generateEnemy(sector?.dangerLevel ?? 3, gameState.seed + gameState.turn + 999);
          const combat = initCombat(enemy);
          gameState = { ...gameState, ship, activeEvent: null, combat, view: GameView.COMBAT, message: `Ambush! ${enemy.name} attacks!` };
          return;
        }
      }

      gameState = { ...gameState, ship, activeEvent: null, view: GameView.SECTOR_MAP, message: 'Continuing journey...' };
    }
    return;
  }

  // Choose an option
  const choiceMap: Record<string, number> = {
    MENU_1: 0, MENU_2: 1, MENU_3: 2, MENU_4: 3,
  };

  if (action in choiceMap) {
    const idx = choiceMap[action as keyof typeof choiceMap];
    const event = gameState.activeEvent.event;
    if (idx < event.choices.length) {
      const choice = event.choices[idx];
      const outcome = resolveChoice(event, choice.id, gameState.ship);
      gameState = {
        ...gameState,
        activeEvent: {
          ...gameState.activeEvent,
          selectedChoiceId: choice.id,
          outcome,
          resolved: true,
        },
        message: outcome.text,
      };
    }
  }
}

function handleTradeInput(action: InputAction): void {
  if (!gameState.tradeOffers) return;

  if (action === 'CANCEL') {
    gameState = { ...gameState, view: GameView.SECTOR_MAP, message: 'Left the trading post.' };
    return;
  }

  // Navigate offers
  if (action === 'MOVE_UP') tradeCursor = Math.max(0, tradeCursor - 1);
  if (action === 'MOVE_DOWN') tradeCursor = Math.min(gameState.tradeOffers.length - 1, tradeCursor + 1);

  const offer = gameState.tradeOffers[tradeCursor];
  if (!offer) return;

  // Buy with CONFIRM, sell with MENU_1
  if (action === 'CONFIRM') {
    const newShip = executeTrade(gameState.ship, offer, 'buy', 1);
    gameState = { ...gameState, ship: newShip, message: `Bought 1 ${offer.resource} for ${offer.price} credits.` };
  }
  if (action === 'MENU_1') {
    const newShip = executeTrade(gameState.ship, offer, 'sell', 1);
    gameState = { ...gameState, ship: newShip, message: `Sold 1 ${offer.resource} for ${offer.sellPrice} credits.` };
  }
}

function handleShipManagementInput(action: InputAction): void {
  if (action === 'CANCEL') {
    gameState = { ...gameState, view: GameView.SECTOR_MAP, message: '' };
  }
}

function handleGameOverInput(action: InputAction): void {
  if (action === 'CONFIRM') {
    gameState = initGame();
    gameState = { ...gameState, view: GameView.TITLE };
  }
}

// ── Render Loop ────────────────────────────────────────

function renderFrame(): void {
  render(gameState);
}

// ── Bootstrap ──────────────────────────────────────────

export function startGame(): void {
  canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  if (!canvas) {
    throw new Error('Canvas element #game-canvas not found');
  }

  rendererInit(canvas);
  gameState = initGame();

  // Input listener
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    const action = mapKeyToAction(e.key);
    if (action) {
      e.preventDefault();
      handleInput(action);
    }
  });

  // Initial render
  renderFrame();
}
