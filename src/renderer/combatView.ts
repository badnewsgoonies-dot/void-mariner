// ============================================================
// VOID MARINER — Combat View Renderer
// Split screen: player (left), enemy (right), log (bottom).
// ============================================================

import { GameState, CombatActionType } from '../shared/types';
import { COLORS } from './colors';

const CANVAS_W = 960;
const CANVAS_H = 640;
const LOG_H = 200;
const PANEL_H = CANVAS_H - LOG_H;
const LEFT_W = CANVAS_W / 2;
const RIGHT_W = CANVAS_W / 2;
const PAD = 16;
const BAR_W = 180;
const BAR_H = 16;
const LINE_H = 20;

/**
 * Draw a colored health/shield bar.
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
  ctx.fillStyle = COLORS.TEXT;
  ctx.font = '12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 12);

  const barX = x + 80;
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
  // Value
  ctx.fillStyle = COLORS.HIGHLIGHT;
  ctx.font = '11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.floor(current)}/${max}`, barX + BAR_W / 2, y + 12);

  return y + BAR_H + 8;
}

/**
 * Draw the combat view.
 */
export function drawCombatView(ctx: CanvasRenderingContext2D, state: GameState): void {
  const combat = state.combat;
  if (!combat) return;

  const { ship } = state;
  const { enemy } = combat;

  // -- Title bar --
  ctx.fillStyle = COLORS.DANGER;
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('-- COMBAT --', CANVAS_W / 2, 8);

  ctx.fillStyle = COLORS.TEXT_DIM;
  ctx.font = '12px monospace';
  ctx.fillText(`Turn ${combat.turn}`, CANVAS_W / 2, 30);

  // ============================================================
  // LEFT PANEL: Player Ship
  // ============================================================
  let ly = 56;
  const lx = PAD;

  ctx.fillStyle = COLORS.PLAYER;
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('YOUR SHIP', lx, ly);
  ly += LINE_H + 4;

  ly = drawBar(ctx, lx, ly, 'Hull', ship.hull, ship.maxHull, COLORS.HULL);
  ly = drawBar(ctx, lx, ly, 'Shields', ship.shields, ship.maxShields, COLORS.SHIELD);
  ly += 8;

  // Crew list with roles
  ctx.fillStyle = COLORS.HIGHLIGHT;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('CREW', lx, ly);
  ly += LINE_H;

  for (const member of ship.crew) {
    if (!member.alive) {
      ctx.fillStyle = COLORS.TEXT_DIM;
      ctx.font = '11px monospace';
      ctx.fillText(`[DEAD] ${member.name}`, lx + 4, ly);
    } else {
      // Check if crew member has an assigned action
      const assignment = combat.playerActions.find(a => a.crewMemberId === member.id);
      const actionLabel = assignment ? ` -> ${assignment.actionType}` : '';
      ctx.fillStyle = COLORS.TEXT;
      ctx.font = '11px monospace';
      ctx.fillText(
        `${member.name} (${member.role})${actionLabel}`,
        lx + 4,
        ly,
      );
    }
    ly += LINE_H - 4;
  }

  // ============================================================
  // RIGHT PANEL: Enemy
  // ============================================================
  let ry = 56;
  const rx = LEFT_W + PAD;

  ctx.fillStyle = COLORS.DANGER;
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${enemy.name} (${enemy.type})`, rx, ry);
  ry += LINE_H + 4;

  ry = drawBar(ctx, rx, ry, 'Hull', enemy.hull, enemy.maxHull, COLORS.DANGER);
  ry = drawBar(ctx, rx, ry, 'Shields', enemy.shields, enemy.maxShields, COLORS.SHIELD);
  ry += 8;

  // Enemy stats
  ctx.fillStyle = COLORS.TEXT_DIM;
  ctx.font = '11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`Weapon Dmg: ${enemy.weaponDamage}`, rx, ry);
  ry += LINE_H - 4;
  ctx.fillText(`Accuracy: ${Math.floor(enemy.accuracy * 100)}%`, rx, ry);
  ry += LINE_H - 4;
  ctx.fillText(`Evasion: ${Math.floor(enemy.evasion * 100)}%`, rx, ry);
  ry += LINE_H;

  // ============================================================
  // ACTION MENU (right panel, below enemy)
  // ============================================================
  ry += 8;
  ctx.fillStyle = COLORS.HIGHLIGHT;
  ctx.font = 'bold 12px monospace';
  ctx.fillText('ACTIONS', rx, ry);
  ry += LINE_H;

  const actions: { key: string; label: string; type: CombatActionType }[] = [
    { key: '1', label: 'FIRE', type: CombatActionType.FIRE },
    { key: '2', label: 'REPAIR', type: CombatActionType.REPAIR },
    { key: '3', label: 'SHIELD BOOST', type: CombatActionType.SHIELD_BOOST },
    { key: '4', label: 'SCAN ENEMY', type: CombatActionType.SCAN_ENEMY },
    { key: '5', label: 'EVADE', type: CombatActionType.EVADE },
  ];
  for (const act of actions) {
    ctx.fillStyle = COLORS.STATION;
    ctx.font = '12px monospace';
    ctx.fillText(`[${act.key}] ${act.label}`, rx, ry);
    ry += LINE_H - 2;
  }

  ry += 4;
  ctx.fillStyle = COLORS.TEXT_DIM;
  ctx.font = '10px monospace';
  ctx.fillText('Enter: Confirm | Esc: Retreat', rx, ry);

  // ============================================================
  // BOTTOM: Combat Log
  // ============================================================
  const logY = PANEL_H;

  // Log background
  ctx.fillStyle = '#080816';
  ctx.fillRect(0, logY, CANVAS_W, LOG_H);
  ctx.strokeStyle = COLORS.GRID_LINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, logY);
  ctx.lineTo(CANVAS_W, logY);
  ctx.stroke();

  ctx.fillStyle = COLORS.HIGHLIGHT;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('COMBAT LOG', PAD, logY + 16);

  // Show last 8 log entries
  const logEntries = combat.log.slice(-8);
  let logLineY = logY + 34;
  for (const entry of logEntries) {
    ctx.fillStyle = COLORS.TEXT_DIM;
    ctx.font = '11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      `[T${entry.turn}] ${entry.actor}: ${entry.action} - ${entry.result}${entry.damage != null ? ` (${entry.damage} dmg)` : ''}`,
      PAD,
      logLineY,
    );
    logLineY += 16;
  }

  // Combat resolution indicator
  if (combat.resolved) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (combat.playerWon) {
      ctx.fillStyle = COLORS.PLAYER;
      ctx.font = 'bold 28px monospace';
      ctx.fillText('VICTORY!', CANVAS_W / 2, CANVAS_H / 2 - 20);
      ctx.fillStyle = COLORS.TEXT;
      ctx.font = '14px monospace';
      ctx.fillText('Press Enter to continue', CANVAS_W / 2, CANVAS_H / 2 + 20);
    } else if (combat.retreated) {
      ctx.fillStyle = COLORS.FUEL;
      ctx.font = 'bold 28px monospace';
      ctx.fillText('RETREATED', CANVAS_W / 2, CANVAS_H / 2 - 20);
      ctx.fillStyle = COLORS.TEXT;
      ctx.font = '14px monospace';
      ctx.fillText('Press Enter to continue', CANVAS_W / 2, CANVAS_H / 2 + 20);
    } else {
      ctx.fillStyle = COLORS.DANGER;
      ctx.font = 'bold 28px monospace';
      ctx.fillText('DEFEAT', CANVAS_W / 2, CANVAS_H / 2 - 20);
      ctx.fillStyle = COLORS.TEXT;
      ctx.font = '14px monospace';
      ctx.fillText('Press Enter to continue', CANVAS_W / 2, CANVAS_H / 2 + 20);
    }
  }
}
