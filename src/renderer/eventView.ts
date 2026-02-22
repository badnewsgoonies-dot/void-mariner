// ============================================================
// VOID MARINER — Event and Trade View Renderer
// Event display with choices, outcome text, and trade listing.
// ============================================================

import { GameState, GameView, ResourceType } from '../shared/types';
import { COLORS } from './colors';

const CANVAS_W = 960;
const CANVAS_H = 640;
const PAD = 24;
const LINE_H = 22;

/**
 * Word-wrap a string to fit within a given character width.
 */
function wordWrap(text: string, maxChars: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = current ? current + ' ' + word : word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Draw the Event view (event title, description, choices, outcome).
 */
function drawEventContent(ctx: CanvasRenderingContext2D, state: GameState): void {
  const activeEvent = state.activeEvent;
  if (!activeEvent) return;

  const { event, selectedChoiceId, outcome, resolved } = activeEvent;
  let y = PAD;

  // Title
  ctx.fillStyle = COLORS.STATION;
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(event.title, CANVAS_W / 2, y);
  y += 32;

  // Event type badge
  ctx.fillStyle = COLORS.TEXT_DIM;
  ctx.font = '11px monospace';
  ctx.fillText(`[${event.type}]`, CANVAS_W / 2, y);
  y += 24;

  // Description (word-wrapped)
  ctx.fillStyle = COLORS.TEXT;
  ctx.font = '13px monospace';
  ctx.textAlign = 'left';
  const descLines = wordWrap(event.description, 80);
  for (const line of descLines) {
    ctx.fillText(line, PAD + 40, y);
    y += LINE_H;
  }
  y += 16;

  // Horizontal divider
  ctx.strokeStyle = COLORS.GRID_LINE;
  ctx.beginPath();
  ctx.moveTo(PAD + 40, y);
  ctx.lineTo(CANVAS_W - PAD - 40, y);
  ctx.stroke();
  y += 16;

  if (!resolved || !selectedChoiceId) {
    // Show choices
    ctx.fillStyle = COLORS.HIGHLIGHT;
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('Choose your action:', PAD + 40, y);
    y += LINE_H + 4;

    event.choices.forEach((choice, index) => {
      const isSelected = selectedChoiceId === choice.id;

      // Choice number and text
      ctx.fillStyle = isSelected ? COLORS.PLAYER : COLORS.TEXT;
      ctx.font = isSelected ? 'bold 13px monospace' : '13px monospace';
      ctx.textAlign = 'left';

      const prefix = isSelected ? '\u25B6 ' : '  ';
      ctx.fillText(`${prefix}[${index + 1}] ${choice.text}`, PAD + 44, y);
      y += LINE_H;

      // Requirements (if any)
      if (choice.requiredRole || choice.requiredResource) {
        ctx.fillStyle = COLORS.TEXT_DIM;
        ctx.font = '10px monospace';
        const reqs: string[] = [];
        if (choice.requiredRole) {
          reqs.push(`Requires ${choice.requiredRole}${choice.requiredMinSkill ? ` ${choice.requiredMinSkill}+` : ''}`);
        }
        if (choice.requiredResource) {
          reqs.push(`Requires ${choice.requiredResource} x${choice.requiredResourceAmount ?? 1}`);
        }
        ctx.fillText(`    ${reqs.join(' | ')}`, PAD + 44, y);
        y += LINE_H - 4;
      }
    });

    y += 12;
    ctx.fillStyle = COLORS.TEXT_DIM;
    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Press 1-6 to select a choice, Enter to confirm', CANVAS_W / 2, y);
  } else {
    // Show outcome
    ctx.fillStyle = COLORS.HIGHLIGHT;
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('Outcome:', PAD + 40, y);
    y += LINE_H + 4;

    if (outcome) {
      // Outcome text
      ctx.fillStyle = COLORS.TEXT;
      ctx.font = '13px monospace';
      const outcomeLines = wordWrap(outcome.text, 80);
      for (const line of outcomeLines) {
        ctx.fillText(line, PAD + 44, y);
        y += LINE_H;
      }
      y += 12;

      // Resource changes
      const changes: string[] = [];
      const resEntries = Object.entries(outcome.resourceChanges) as [ResourceType, number][];
      for (const [res, amount] of resEntries) {
        if (amount > 0) {
          changes.push(`+${amount} ${res}`);
        } else if (amount < 0) {
          changes.push(`${amount} ${res}`);
        }
      }
      if (outcome.hullChange !== 0) {
        changes.push(`${outcome.hullChange > 0 ? '+' : ''}${outcome.hullChange} Hull`);
      }
      if (outcome.moraleChange !== 0) {
        changes.push(`${outcome.moraleChange > 0 ? '+' : ''}${outcome.moraleChange} Morale`);
      }

      if (changes.length > 0) {
        ctx.fillStyle = COLORS.STATION;
        ctx.font = '12px monospace';
        ctx.fillText('Changes:', PAD + 44, y);
        y += LINE_H;

        for (const change of changes) {
          const color = change.startsWith('+') ? COLORS.PLAYER : COLORS.DANGER;
          ctx.fillStyle = color;
          ctx.font = '12px monospace';
          ctx.fillText(`  ${change}`, PAD + 44, y);
          y += LINE_H - 4;
        }
      }

      y += 16;
      ctx.fillStyle = COLORS.TEXT_DIM;
      ctx.font = '11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Press Enter to continue', CANVAS_W / 2, y);
    }
  }
}

/**
 * Draw the Trade view (list of trade offers with buy/sell prices).
 */
function drawTradeContent(ctx: CanvasRenderingContext2D, state: GameState): void {
  const { tradeOffers, ship } = state;
  let y = PAD;

  // Title
  ctx.fillStyle = COLORS.STATION;
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('SPACE STATION TRADE', CANVAS_W / 2, y);
  y += 32;

  // Credits display
  const credits = ship.cargo[ResourceType.CREDITS] ?? 0;
  ctx.fillStyle = COLORS.HIGHLIGHT;
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`Credits: ${credits}`, CANVAS_W / 2, y);
  y += 28;

  if (!tradeOffers || tradeOffers.length === 0) {
    ctx.fillStyle = COLORS.TEXT_DIM;
    ctx.font = '14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('No trade offers available.', CANVAS_W / 2, y);
    return;
  }

  // Column headers
  const colX = {
    idx: PAD + 60,
    resource: PAD + 100,
    buyPrice: PAD + 300,
    sellPrice: PAD + 450,
    stock: PAD + 600,
    yourStock: PAD + 720,
  };

  ctx.fillStyle = COLORS.TEXT_DIM;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('#', colX.idx, y);
  ctx.fillText('RESOURCE', colX.resource, y);
  ctx.fillText('BUY PRICE', colX.buyPrice, y);
  ctx.fillText('SELL PRICE', colX.sellPrice, y);
  ctx.fillText('STOCK', colX.stock, y);
  ctx.fillText('YOURS', colX.yourStock, y);
  y += 6;

  // Divider
  ctx.strokeStyle = COLORS.GRID_LINE;
  ctx.beginPath();
  ctx.moveTo(PAD + 40, y);
  ctx.lineTo(CANVAS_W - PAD - 40, y);
  ctx.stroke();
  y += LINE_H - 4;

  // Trade rows
  tradeOffers.forEach((offer, index) => {
    const yours = ship.cargo[offer.resource] ?? 0;

    ctx.fillStyle = COLORS.STATION;
    ctx.font = '13px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`[${index + 1}]`, colX.idx, y);

    ctx.fillStyle = COLORS.TEXT;
    ctx.fillText(offer.resource, colX.resource, y);

    ctx.fillStyle = COLORS.DANGER;
    ctx.fillText(`${offer.price}cr`, colX.buyPrice, y);

    ctx.fillStyle = COLORS.PLAYER;
    ctx.fillText(`${offer.sellPrice}cr`, colX.sellPrice, y);

    ctx.fillStyle = COLORS.TEXT;
    ctx.fillText(`${offer.quantity}`, colX.stock, y);

    ctx.fillStyle = COLORS.TEXT_DIM;
    ctx.fillText(`${yours}`, colX.yourStock, y);

    y += LINE_H + 2;
  });

  y += 16;
  ctx.fillStyle = COLORS.TEXT_DIM;
  ctx.font = '11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Press 1-6 to select item | B: Buy | S: Sell | Esc: Leave', CANVAS_W / 2, y);
}

/**
 * Draw the event or trade view based on the current GameView.
 */
export function drawEventView(ctx: CanvasRenderingContext2D, state: GameState): void {
  if (state.view === GameView.TRADE) {
    drawTradeContent(ctx, state);
  } else {
    drawEventContent(ctx, state);
  }
}
