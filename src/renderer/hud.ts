// ============================================================
// VOID MARINER — HUD Overlay Drawing
// Drawn on the right side (320px wide) during SECTOR_MAP view.
// ============================================================

import { GameState, ResourceType } from '../shared/types';
import { COLORS } from './colors';

// HUD layout constants
const HUD_X = 640;
const HUD_W = 320;
const BAR_H = 14;
const BAR_W = 200;
const PADDING = 16;
const LINE_H = 20;

/**
 * Draw a labeled resource bar.
 * Returns the y position after drawing.
 */
function drawBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  current: number,
  max: number,
  color: string,
): number {
  // Label
  ctx.fillStyle = COLORS.TEXT;
  ctx.font = '12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 11);

  const barX = x + 70;
  // Background
  ctx.fillStyle = '#111122';
  ctx.fillRect(barX, y, BAR_W, BAR_H);
  // Fill
  const pct = max > 0 ? Math.max(0, Math.min(1, current / max)) : 0;
  ctx.fillStyle = color;
  ctx.fillRect(barX, y, BAR_W * pct, BAR_H);
  // Border
  ctx.strokeStyle = COLORS.GRID_LINE;
  ctx.strokeRect(barX, y, BAR_W, BAR_H);
  // Value text
  ctx.fillStyle = COLORS.HIGHLIGHT;
  ctx.font = '11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.floor(current)}/${max}`, barX + BAR_W / 2, y + 11);

  return y + BAR_H + 6;
}

/**
 * Draw the HUD overlay on the right side of the screen.
 */
export function drawHud(ctx: CanvasRenderingContext2D, state: GameState): void {
  const { ship, turn, activeQuests, message } = state;
  let y = PADDING;
  const x = HUD_X + PADDING;

  // HUD background
  ctx.fillStyle = '#0c0c1e';
  ctx.fillRect(HUD_X, 0, HUD_W, 640);
  ctx.strokeStyle = COLORS.GRID_LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(HUD_X, 0);
  ctx.lineTo(HUD_X, 640);
  ctx.stroke();
  ctx.lineWidth = 1;

  // Title
  ctx.fillStyle = COLORS.HIGHLIGHT;
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('SHIP STATUS', x, y + 12);
  y += LINE_H + 4;

  // Resource bars
  y = drawBar(ctx, x, y, 'HULL', ship.hull, ship.maxHull, COLORS.HULL);
  y = drawBar(ctx, x, y, 'SHIELDS', ship.shields, ship.maxShields, COLORS.SHIELD);
  y = drawBar(ctx, x, y, 'FUEL', ship.fuel, ship.maxFuel, COLORS.FUEL);
  y += 6;

  // Crew summary
  ctx.fillStyle = COLORS.HIGHLIGHT;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('CREW', x, y + 12);
  y += LINE_H;

  for (const member of ship.crew) {
    let indicator: string;
    let indicatorColor: string;
    if (!member.alive) {
      indicator = 'X';
      indicatorColor = COLORS.TEXT_DIM;
    } else if (member.health > 70) {
      indicator = '\u25CF'; // filled circle
      indicatorColor = COLORS.HULL;
    } else if (member.health > 30) {
      indicator = '\u25CF';
      indicatorColor = COLORS.FUEL;
    } else {
      indicator = '\u25CF';
      indicatorColor = COLORS.DANGER;
    }

    ctx.fillStyle = indicatorColor;
    ctx.font = '12px monospace';
    ctx.fillText(indicator, x, y + 11);

    ctx.fillStyle = member.alive ? COLORS.TEXT : COLORS.TEXT_DIM;
    ctx.fillText(
      `${member.name} (${member.role})`,
      x + 16,
      y + 11,
    );
    y += LINE_H - 4;
  }
  y += 8;

  // Cargo summary
  ctx.fillStyle = COLORS.HIGHLIGHT;
  ctx.font = 'bold 12px monospace';
  ctx.fillText('CARGO', x, y + 12);
  y += LINE_H;

  const resourceNames: ResourceType[] = [
    ResourceType.FUEL,
    ResourceType.SCRAP,
    ResourceType.FOOD,
    ResourceType.TECH,
    ResourceType.CREDITS,
  ];
  for (const res of resourceNames) {
    const amount = ship.cargo[res] ?? 0;
    if (amount > 0) {
      ctx.fillStyle = COLORS.TEXT;
      ctx.font = '11px monospace';
      ctx.fillText(`${res}: ${amount}`, x + 4, y + 11);
      y += LINE_H - 4;
    }
  }
  y += 8;

  // Turn
  ctx.fillStyle = COLORS.TEXT_DIM;
  ctx.font = '11px monospace';
  ctx.fillText(`Turn: ${turn}`, x, y + 11);
  y += LINE_H;

  // Active quests
  if (activeQuests.length > 0) {
    y += 4;
    ctx.fillStyle = COLORS.STATION;
    ctx.font = 'bold 12px monospace';
    ctx.fillText('ACTIVE QUESTS', x, y + 12);
    y += LINE_H;

    for (const quest of activeQuests) {
      if (!quest.completed) {
        ctx.fillStyle = COLORS.TEXT;
        ctx.font = '10px monospace';
        const desc = quest.description.length > 36
          ? quest.description.substring(0, 33) + '...'
          : quest.description;
        ctx.fillText(desc, x + 4, y + 10);
        y += LINE_H - 4;
        ctx.fillStyle = COLORS.TEXT_DIM;
        ctx.fillText(
          `Stage ${quest.stage}/${quest.totalStages} @ (${quest.targetSector.x},${quest.targetSector.y})`,
          x + 4,
          y + 10,
        );
        y += LINE_H - 4;
      }
    }
  }

  // Status message at bottom
  if (message) {
    ctx.fillStyle = COLORS.TEXT;
    ctx.font = '11px monospace';
    ctx.textAlign = 'left';
    // Word-wrap message to fit HUD width
    const maxChars = 34;
    const words = message.split(' ');
    let line = '';
    let msgY = 600;
    for (const word of words) {
      if ((line + ' ' + word).trim().length > maxChars) {
        ctx.fillText(line, x, msgY);
        msgY += 14;
        line = word;
      } else {
        line = line ? line + ' ' + word : word;
      }
    }
    if (line) {
      ctx.fillText(line, x, msgY);
    }
  }
}
