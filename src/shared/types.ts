// ============================================================
// VOID MARINER — Master Type Contract
// All cross-domain interfaces, enums, and API signatures.
// NO implementation. Pure types only.
// ============================================================

// ============================================================
// ENUMS
// ============================================================

export enum GameView {
  TITLE = 'TITLE',
  SECTOR_MAP = 'SECTOR_MAP',
  COMBAT = 'COMBAT',
  EVENT = 'EVENT',
  SHIP_MANAGEMENT = 'SHIP_MANAGEMENT',
  TRADE = 'TRADE',
  GAME_OVER = 'GAME_OVER',
}

export enum SectorType {
  EMPTY = 'EMPTY',
  ASTEROID_FIELD = 'ASTEROID_FIELD',
  NEBULA = 'NEBULA',
  STAR = 'STAR',
  PLANET = 'PLANET',
  SPACE_STATION = 'SPACE_STATION',
  DERELICT = 'DERELICT',
  ANOMALY = 'ANOMALY',
  EXIT = 'EXIT',
}

export enum ResourceType {
  FUEL = 'FUEL',
  SCRAP = 'SCRAP',
  FOOD = 'FOOD',
  TECH = 'TECH',
  CREDITS = 'CREDITS',
}

export enum CrewRole {
  PILOT = 'PILOT',
  ENGINEER = 'ENGINEER',
  MEDIC = 'MEDIC',
  GUNNER = 'GUNNER',
  SCIENTIST = 'SCIENTIST',
}

export enum UpgradeType {
  ENGINE = 'ENGINE',
  WEAPONS = 'WEAPONS',
  SHIELDS = 'SHIELDS',
  SCANNER = 'SCANNER',
  CARGO_BAY = 'CARGO_BAY',
}

export enum CombatActionType {
  FIRE = 'FIRE',
  REPAIR = 'REPAIR',
  SHIELD_BOOST = 'SHIELD_BOOST',
  SCAN_ENEMY = 'SCAN_ENEMY',
  EVADE = 'EVADE',
}

export enum EnemyType {
  PIRATE = 'PIRATE',
  DRONE = 'DRONE',
  VOID_BEAST = 'VOID_BEAST',
  ROGUE_AI = 'ROGUE_AI',
}

export enum EventType {
  DISTRESS_SIGNAL = 'DISTRESS_SIGNAL',
  DERELICT_SHIP = 'DERELICT_SHIP',
  ANOMALY = 'ANOMALY',
  TRADER = 'TRADER',
  QUEST = 'QUEST',
}

export enum InputAction {
  MOVE_UP = 'MOVE_UP',
  MOVE_DOWN = 'MOVE_DOWN',
  MOVE_LEFT = 'MOVE_LEFT',
  MOVE_RIGHT = 'MOVE_RIGHT',
  CONFIRM = 'CONFIRM',
  CANCEL = 'CANCEL',
  SCAN = 'SCAN',
  MENU_1 = 'MENU_1',
  MENU_2 = 'MENU_2',
  MENU_3 = 'MENU_3',
  MENU_4 = 'MENU_4',
  MENU_5 = 'MENU_5',
  MENU_6 = 'MENU_6',
  SAVE = 'SAVE',
  LOAD = 'LOAD',
}

// ============================================================
// WORLD GENERATION TYPES
// ============================================================

export interface Position {
  x: number; // 0-7 column
  y: number; // 0-7 row
}

export interface PointOfInterest {
  id: string;
  type: SectorType;
  name: string;
  description: string;
  resources: Partial<Record<ResourceType, number>>;
  hasEncounter: boolean;
  encounterType?: 'combat' | 'event';
  visited: boolean;
}

export interface Sector {
  position: Position;
  type: SectorType;
  pointsOfInterest: PointOfInterest[];
  visited: boolean;
  scanned: boolean;
  resources: Partial<Record<ResourceType, number>>;
  dangerLevel: number; // 0-10, higher = more dangerous
}

export interface StarSystem {
  seed: number;
  name: string;
  sectors: Sector[][]; // 8x8 grid, indexed as [y][x]
  startPosition: Position;
  exitPosition: Position;
}

// ============================================================
// SHIP & CREW TYPES
// ============================================================

export interface CrewMember {
  id: string;
  name: string;
  role: CrewRole;
  skills: Record<CrewRole, number>; // 1-10, primary role is highest
  health: number;    // 0-100
  maxHealth: number;
  morale: number;    // 0-100
  alive: boolean;
}

export interface ShipUpgrade {
  type: UpgradeType;
  level: number; // 1-3
}

export interface Ship {
  hull: number;       // current hull points
  maxHull: number;
  shields: number;    // current shield points
  maxShields: number;
  fuel: number;       // current fuel
  maxFuel: number;
  cargo: Partial<Record<ResourceType, number>>;
  maxCargo: number;   // total cargo capacity
  crew: CrewMember[];
  upgrades: ShipUpgrade[];
}

// ============================================================
// COMBAT TYPES
// ============================================================

export interface EnemyShip {
  name: string;
  type: EnemyType;
  hull: number;
  maxHull: number;
  shields: number;
  maxShields: number;
  weaponDamage: number;
  accuracy: number;  // 0.0-1.0
  evasion: number;   // 0.0-1.0
  loot: Partial<Record<ResourceType, number>>;
}

export interface CombatAction {
  crewMemberId: string;
  actionType: CombatActionType;
}

export interface CombatLogEntry {
  turn: number;
  actor: string;
  action: string;
  result: string;
  damage?: number;
}

export interface CombatState {
  enemy: EnemyShip;
  turn: number;
  playerActions: CombatAction[];
  log: CombatLogEntry[];
  resolved: boolean;
  retreated: boolean;
  playerWon: boolean;
}

// ============================================================
// EVENT & ECONOMY TYPES
// ============================================================

export interface EventChoice {
  id: string;
  text: string;
  requiredRole?: CrewRole;
  requiredMinSkill?: number;
  requiredResource?: ResourceType;
  requiredResourceAmount?: number;
}

export interface EventOutcome {
  text: string;
  resourceChanges: Partial<Record<ResourceType, number>>; // positive=gain, negative=loss
  hullChange: number;
  moraleChange: number;
  crewHealthChange: number;
  triggerCombat?: EnemyType;
  newQuest?: QuestStage;
}

export interface GameEvent {
  id: string;
  type: EventType;
  title: string;
  description: string;
  choices: EventChoice[];
  outcomes: Record<string, EventOutcome>; // choiceId -> outcome
}

export interface QuestStage {
  questId: string;
  stage: number;
  totalStages: number;
  targetSector: Position;
  description: string;
  completed: boolean;
}

export interface TradeOffer {
  resource: ResourceType;
  price: number;      // buy price in credits
  quantity: number;    // available stock
  sellPrice: number;   // sell price in credits
}

export interface DiscoveryEntry {
  turn: number;
  position: Position;
  description: string;
}

// ============================================================
// ACTIVE EVENT STATE
// ============================================================

export interface ActiveEvent {
  event: GameEvent;
  selectedChoiceId: string | null;
  outcome: EventOutcome | null;
  resolved: boolean;
}

// ============================================================
// MASTER GAME STATE (fully serializable)
// ============================================================

export interface GameState {
  seed: number;
  system: StarSystem;
  ship: Ship;
  playerPosition: Position;
  view: GameView;
  combat: CombatState | null;
  activeEvent: ActiveEvent | null;
  activeQuests: QuestStage[];
  discoveryLog: DiscoveryEntry[];
  tradeOffers: TradeOffer[] | null; // non-null when docked at station
  turn: number;
  gameOver: boolean;
  victory: boolean;
  message: string; // status bar text
}

// ============================================================
// DOMAIN PUBLIC API SIGNATURES
// ============================================================

/** WorldGen: procedural star system creation and sector management */
export interface WorldGenAPI {
  generateSystem(seed: number): StarSystem;
  revealSector(system: StarSystem, position: Position): StarSystem;
  scanAdjacentSectors(system: StarSystem, position: Position, scannerLevel: number): StarSystem;
  getSectorAt(system: StarSystem, position: Position): Sector | null;
}

/** Ship: ship state management, crew, cargo, upgrades */
export interface ShipAPI {
  createStartingShip(): Ship;
  consumeFuel(ship: Ship, amount: number): Ship;
  addCargo(ship: Ship, resource: ResourceType, amount: number): Ship;
  removeCargo(ship: Ship, resource: ResourceType, amount: number): Ship;
  repairHull(ship: Ship, amount: number): Ship;
  rechargeShields(ship: Ship, amount: number): Ship;
  applyUpgrade(ship: Ship, upgrade: UpgradeType): Ship;
  updateMorale(ship: Ship, change: number): Ship;
  updateCrewHealth(ship: Ship, crewId: string, change: number): Ship;
  getCargoCount(ship: Ship): number;
  getCrewByRole(ship: Ship, role: CrewRole): CrewMember | undefined;
  getBestSkillForRole(ship: Ship, role: CrewRole): number;
}

/** Combat: turn-based combat system */
export interface CombatAPI {
  initCombat(enemy: EnemyShip): CombatState;
  setPlayerActions(state: CombatState, actions: CombatAction[]): CombatState;
  resolveTurn(state: CombatState, ship: Ship): { combat: CombatState; shipDamage: number; shieldDamage: number };
  generateEnemy(dangerLevel: number, seed: number): EnemyShip;
  canRetreat(state: CombatState): boolean;
  retreat(state: CombatState): CombatState;
  isCombatOver(state: CombatState): boolean;
}

/** Events: random events, trading, and quest system */
export interface EventsAPI {
  generateEvent(sector: Sector, seed: number): GameEvent | null;
  resolveChoice(event: GameEvent, choiceId: string, ship: Ship): EventOutcome;
  generateTradeOffers(sector: Sector, seed: number): TradeOffer[];
  executeTrade(ship: Ship, offer: TradeOffer, action: 'buy' | 'sell', quantity: number): Ship;
  getAvailableQuests(seed: number): QuestStage[];
  advanceQuest(quest: QuestStage): QuestStage;
}

/** Renderer: canvas rendering and input handling */
export interface RendererAPI {
  init(canvas: HTMLCanvasElement): void;
  render(state: GameState): void;
  destroy(): void;
}
