// ============================================================
// VOID MARINER — Ship Management View Renderer
// Crew roster, ship stats, upgrades.
// ============================================================

import { GameState, ResourceType, CrewRole } from '../shared/types';
import { COLORS } from './colors';

const CANVAS_W = 960;
const PAD = 20;
const LINE_H = 20;
const BAR_W = 160;
const BAR_H = 12;

/**
 * Draw a small horizontal bar for health/morale.
 */
function drawMiniBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  current: number,
  max: number,
  color: string,
): void {
  ctx.fillStyle = '#111122';
  ctx.fillRect(x, y, w, h);
  const pct = max > 0 ? Math.max(0, Math.min(1, current / max)) : 0;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * pct, h);
  ctx.strokeStyle = COLORS.GRID_LINE;
  ctx.strokeRect(x, y, w, h);
}

/**
 * Draw the ship management view.
 */
export function drawShipView(ctx: CanvasRenderingContext2D, state: GameState): void {
  const { ship } = state;

  // Title
  ctx.fillStyle = COLORS.HIGHLIGHT;
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('SHIP MANAGEMENT', CANVAS_W / 2, PAD);

  ctx.fillStyle = COLORS.TEXT_DIM;
  ctx.font = '11px monospace';
  ctx.fillText('Press Esc to return', CANVAS_W / 2, PAD + 26);

  // ============================================================
  // LEFT COLUMN: Crew Roster
  // ============================================================
  let ly = 70;
  const lx = PAD;

  ctx.fillStyle = COLORS.HIGHLIGHT;
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('CREW ROSTER', lx, ly);
  ly += LINE_H + 4;

  for (const member of ship.crew) {
    // Name and role
    if (!member.alive) {
      ctx.fillStyle = COLORS.TEXT_DIM;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${member.name} (${member.role}) — DECEASED`, lx, ly);
      ly += LINE_H;
      ly += 8;
      continue;
    }

    ctx.fillStyle = COLORS.TEXT;
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${member.name} — ${member.role}`, lx, ly);
    ly += LINE_H;

    // Health bar
    ctx.fillStyle = COLORS.TEXT_DIM;
    ctx.font = '10px monospace';
    ctx.fillText('HP:', lx + 8, ly);
    drawMiniBar(ctx, lx + 36, ly - 8, BAR_W, BAR_H, member.health, member.maxHealth, COLORS.HULL);
    ctx.fillStyle = COLORS.TEXT;
    ctx.font = '10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${member.health}/${member.maxHealth}`, lx + 36 + BAR_W + 4, ly);
    ly += LINE_H - 4;

    // Morale bar
    ctx.fillStyle = COLORS.TEXT_DIM;
    ctx.font = '10px monospace';
    ctx.fillText('MR:', lx + 8, ly);
    const moraleColor = member.morale > 60 ? COLORS.PLAYER : member.morale > 30 ? COLORS.FUEL : COLORS.DANGER;
    drawMiniBar(ctx, lx + 36, ly - 8, BAR_W, BAR_H, member.morale, 100, moraleColor);
    ctx.fillStyle = COLORS.TEXT;
    ctx.font = '10px monospace';
    ctx.fillText(`${member.morale}/100`, lx + 36 + BAR_W + 4, ly);
    ly += LINE_H - 4;

    // Skills
    ctx.fillStyle = COLORS.TEXT_DIM;
    ctx.font = '10px monospace';
    const skills = Object.entries(member.skills)
      .map(([role, level]) => `${(role as CrewRole).substring(0, 3)}:${level}`)
      .join(' ');
    ctx.fillText(`Skills: ${skills}`, lx + 8, ly);
    ly += LINE_H + 4;
  }

  // ============================================================
  // RIGHT COLUMN: Ship Stats and Upgrades
  // ============================================================
  let ry = 70;
  const rx = 500;

  ctx.fillStyle = COLORS.HIGHLIGHT;
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('SHIP STATS', rx, ry);
  ry += LINE_H + 4;

  // Hull
  ctx.fillStyle = COLORS.TEXT;
  ctx.font = '12px monospace';
  ctx.fillText('Hull:', rx, ry);
  drawMiniBar(ctx, rx + 80, ry - 10, BAR_W, BAR_H, ship.hull, ship.maxHull, COLORS.HULL);
  ctx.fillStyle = COLORS.TEXT;
  ctx.fillText(`${Math.floor(ship.hull)}/${ship.maxHull}`, rx + 80 + BAR_W + 8, ry);
  ry += LINE_H + 2;

  // Shields
  ctx.fillText('Shields:', rx, ry);
  drawMiniBar(ctx, rx + 80, ry - 10, BAR_W, BAR_H, ship.shields, ship.maxShields, COLORS.SHIELD);
  ctx.fillStyle = COLORS.TEXT;
  ctx.fillText(`${Math.floor(ship.shields)}/${ship.maxShields}`, rx + 80 + BAR_W + 8, ry);
  ry += LINE_H + 2;

  // Fuel
  ctx.fillText('Fuel:', rx, ry);
  drawMiniBar(ctx, rx + 80, ry - 10, BAR_W, BAR_H, ship.fuel, ship.maxFuel, COLORS.FUEL);
  ctx.fillStyle = COLORS.TEXT;
  ctx.fillText(`${Math.floor(ship.fuel)}/${ship.maxFuel}`, rx + 80 + BAR_W + 8, ry);
  ry += LINE_H + 8;

  // Cargo summary
  ctx.fillStyle = COLORS.HIGHLIGHT;
  ctx.font = 'bold 14px monospace';
  ctx.fillText('CARGO', rx, ry);
  ry += LINE_H;

  const resourceNames: ResourceType[] = [
    ResourceType.FUEL,
    ResourceType.SCRAP,
    ResourceType.FOOD,
    ResourceType.TECH,
    ResourceType.CREDITS,
  ];
  let totalCargo = 0;
  for (const res of resourceNames) {
    const amount = ship.cargo[res] ?? 0;
    totalCargo += amount;
    ctx.fillStyle = COLORS.TEXT;
    ctx.font = '11px monospace';
    ctx.fillText(`${res}: ${amount}`, rx + 8, ry);
    ry += LINE_H - 4;
  }
  ry += 4;
  ctx.fillStyle = COLORS.TEXT_DIM;
  ctx.font = '11px monospace';
  ctx.fillText(`Capacity: ${totalCargo}/${ship.maxCargo}`, rx + 8, ry);
  ry += LINE_H + 8;

  // Upgrades
  ctx.fillStyle = COLORS.HIGHLIGHT;
  ctx.font = 'bold 14px monospace';
  ctx.fillText('UPGRADES', rx, ry);
  ry += LINE_H;

  if (ship.upgrades.length === 0) {
    ctx.fillStyle = COLORS.TEXT_DIM;
    ctx.font = '11px monospace';
    ctx.fillText('No upgrades installed', rx + 8, ry);
  } else {
    for (const upgrade of ship.upgrades) {
      ctx.fillStyle = COLORS.STATION;
      ctx.font = '11px monospace';
      const levelStars = '\u2605'.repeat(upgrade.level) + '\u2606'.repeat(3 - upgrade.level);
      ctx.fillText(`${upgrade.type}: ${levelStars}`, rx + 8, ry);
      ry += LINE_H - 4;
    }
  }
}
