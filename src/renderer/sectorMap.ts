// ============================================================
// VOID MARINER — Sector Map View Renderer
// Draws the 8x8 sector grid on the left 640x480 area.
// ============================================================

import { GameState, SectorType, Sector, Position } from '../shared/types';
import { COLORS, dangerColor } from './colors';

// Map area layout
const MAP_X = 0;
const MAP_Y = 0;
const MAP_W = 640;
const MAP_H = 480;
const GRID_COLS = 8;
const GRID_ROWS = 8;
const CELL_W = MAP_W / GRID_COLS;  // 80
const CELL_H = MAP_H / GRID_ROWS;  // 60

/** Sector type to display character mapping. */
const SECTOR_ICONS: Record<SectorType, string> = {
  [SectorType.EMPTY]: '',
  [SectorType.ASTEROID_FIELD]: '\u25C6', // ◆
  [SectorType.NEBULA]: '\u224B',         // ≋
  [SectorType.STAR]: '\u2605',           // ★
  [SectorType.PLANET]: '\u25CF',         // ●
  [SectorType.SPACE_STATION]: '\u25A0',  // ■
  [SectorType.DERELICT]: '\u25B3',       // △
  [SectorType.ANOMALY]: '?',
  [SectorType.EXIT]: '\u25B6',           // ▶
};

/** Color for sector type icons. */
function sectorTypeColor(type: SectorType): string {
  switch (type) {
    case SectorType.STAR: return COLORS.STATION;
    case SectorType.SPACE_STATION: return COLORS.STATION;
    case SectorType.PLANET: return '#44aaff';
    case SectorType.ASTEROID_FIELD: return '#aa8844';
    case SectorType.NEBULA: return '#8844aa';
    case SectorType.DERELICT: return COLORS.TEXT_DIM;
    case SectorType.ANOMALY: return COLORS.DANGER;
    case SectorType.EXIT: return COLORS.EXIT;
    default: return COLORS.TEXT;
  }
}

/** Check if a position is adjacent (including diagonals) to the player. */
function isAdjacent(a: Position, b: Position): boolean {
  return Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1 && (a.x !== b.x || a.y !== b.y);
}

/** Check if a position is within the 8x8 grid. */
function inBounds(x: number, y: number): boolean {
  return x >= 0 && x < GRID_COLS && y >= 0 && y < GRID_ROWS;
}

/**
 * Draw a single sector cell.
 */
function drawSector(
  ctx: CanvasRenderingContext2D,
  sector: Sector,
  cellX: number,
  cellY: number,
  isPlayer: boolean,
  isAdjacentToPlayer: boolean,
): void {
  const px = MAP_X + cellX * CELL_W;
  const py = MAP_Y + cellY * CELL_H;

  // Background fill based on visibility
  if (!sector.visited && !sector.scanned) {
    // Fog of war — unexplored
    ctx.fillStyle = COLORS.FOG;
    ctx.fillRect(px, py, CELL_W, CELL_H);
    // Grid line
    ctx.strokeStyle = COLORS.GRID_LINE;
    ctx.strokeRect(px, py, CELL_W, CELL_H);
    return;
  }

  if (sector.scanned && !sector.visited) {
    // Scanned but unvisited — dim view
    ctx.fillStyle = COLORS.SCANNED;
    ctx.fillRect(px, py, CELL_W, CELL_H);
  } else {
    // Visited — full view
    ctx.fillStyle = COLORS.VISITED;
    ctx.fillRect(px, py, CELL_W, CELL_H);
  }

  // Danger level border
  if (sector.dangerLevel > 0) {
    ctx.strokeStyle = dangerColor(sector.dangerLevel);
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, CELL_W - 2, CELL_H - 2);
    ctx.lineWidth = 1;
  }

  // Grid line
  ctx.strokeStyle = COLORS.GRID_LINE;
  ctx.strokeRect(px, py, CELL_W, CELL_H);

  // Sector type icon
  const icon = SECTOR_ICONS[sector.type];
  if (icon) {
    const dim = !sector.visited;
    ctx.fillStyle = dim
      ? COLORS.TEXT_DIM
      : sectorTypeColor(sector.type);
    ctx.font = dim ? '18px monospace' : '22px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, px + CELL_W / 2, py + CELL_H / 2);
  }

  // EXIT label
  if (sector.type === SectorType.EXIT) {
    ctx.fillStyle = COLORS.EXIT;
    ctx.font = '9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('EXIT', px + CELL_W / 2, py + CELL_H - 4);
  }

  // Player marker
  if (isPlayer) {
    ctx.strokeStyle = COLORS.PLAYER;
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 2, py + 2, CELL_W - 4, CELL_H - 4);
    ctx.lineWidth = 1;

    // Small player dot in corner
    ctx.fillStyle = COLORS.PLAYER;
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('@', px + 4, py + 2);
  }

  // Movement hint arrows on adjacent sectors
  if (isAdjacentToPlayer && !isPlayer) {
    ctx.fillStyle = COLORS.PLAYER;
    ctx.globalAlpha = 0.3;
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('\u2022', px + CELL_W / 2, py + 2); // small dot indicator
    ctx.globalAlpha = 1;
  }

  // Resource indicators for visited sectors
  if (sector.visited && sector.type !== SectorType.EMPTY) {
    const resKeys = Object.keys(sector.resources);
    if (resKeys.length > 0) {
      ctx.fillStyle = COLORS.TEXT_DIM;
      ctx.font = '8px monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${resKeys.length}res`, px + CELL_W - 4, py + CELL_H - 2);
    }
  }
}

/**
 * Draw the sector map view onto the canvas.
 */
export function drawSectorMap(ctx: CanvasRenderingContext2D, state: GameState): void {
  const { system, playerPosition } = state;

  // Draw all sectors
  for (let y = 0; y < GRID_ROWS; y++) {
    for (let x = 0; x < GRID_COLS; x++) {
      const sector = system.sectors[y][x];
      const isPlayer = playerPosition.x === x && playerPosition.y === y;
      const isAdj = isAdjacent(playerPosition, { x, y });
      drawSector(ctx, sector, x, y, isPlayer, isAdj);
    }
  }

  // System name
  ctx.fillStyle = COLORS.TEXT;
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`System: ${system.name}`, MAP_X + 8, MAP_H + 8);

  // Player coords
  ctx.fillStyle = COLORS.PLAYER;
  ctx.font = '12px monospace';
  ctx.fillText(
    `Position: (${playerPosition.x}, ${playerPosition.y})`,
    MAP_X + 8,
    MAP_H + 28,
  );

  // Current sector info
  if (inBounds(playerPosition.x, playerPosition.y)) {
    const currentSector = system.sectors[playerPosition.y][playerPosition.x];
    ctx.fillStyle = COLORS.TEXT_DIM;
    ctx.font = '11px monospace';
    ctx.fillText(
      `Sector: ${currentSector.type}  Danger: ${currentSector.dangerLevel}/10`,
      MAP_X + 8,
      MAP_H + 46,
    );
  }

  // Navigation legend at bottom
  ctx.fillStyle = COLORS.TEXT_DIM;
  ctx.font = '10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(
    'WASD/Arrows: Move | Q: Scan | 1: Ship | Enter: Interact',
    MAP_X + 8,
    MAP_H + 66,
  );

  // Legend for sector types (bottom right of map area)
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.TEXT_DIM;
  ctx.font = '9px monospace';
  const legends = [
    { icon: '\u25C6', label: 'Asteroid' },
    { icon: '\u224B', label: 'Nebula' },
    { icon: '\u2605', label: 'Star' },
    { icon: '\u25CF', label: 'Planet' },
    { icon: '\u25A0', label: 'Station' },
    { icon: '\u25B3', label: 'Derelict' },
  ];
  let legendX = MAP_W - 8;
  let legendY = MAP_H + 10;
  for (const leg of legends) {
    ctx.fillStyle = COLORS.TEXT_DIM;
    ctx.fillText(`${leg.icon} ${leg.label}`, legendX, legendY);
    legendY += 12;
  }
}
