// ============================================================
// VOID MARINER — Renderer Public API
// init, render, destroy (RendererAPI) + mapKeyToAction
// ============================================================

import { GameState, GameView } from '../shared/types';
import { COLORS } from './colors';
import { drawSectorMap } from './sectorMap';
import { drawHud } from './hud';
import { drawCombatView } from './combatView';
import { drawShipView } from './shipView';
import { drawEventView } from './eventView';
import { createParticleSystem, ParticleSystem } from './particles';

export { mapKeyToAction } from './input';

// ============================================================
// Module state
// ============================================================

const CANVAS_W = 960;
const CANVAS_H = 640;

let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let particles: ParticleSystem | null = null;

// Pre-computed starfield for title/game-over backgrounds
let starfield: { x: number; y: number; brightness: number }[] = [];

function generateStarfield(): void {
  starfield = [];
  for (let i = 0; i < 200; i++) {
    starfield.push({
      x: Math.random() * CANVAS_W,
      y: Math.random() * CANVAS_H,
      brightness: 0.2 + Math.random() * 0.8,
    });
  }
}

// ============================================================
// Title Screen
// ============================================================

function drawTitleScreen(ctx: CanvasRenderingContext2D): void {
  // Starfield background
  for (const star of starfield) {
    ctx.fillStyle = COLORS.TEXT;
    ctx.globalAlpha = star.brightness;
    ctx.fillRect(star.x, star.y, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Title
  ctx.fillStyle = COLORS.PLAYER;
  ctx.font = 'bold 48px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VOID MARINER', CANVAS_W / 2, CANVAS_H / 2 - 60);

  // Subtitle
  ctx.fillStyle = COLORS.TEXT_DIM;
  ctx.font = '16px monospace';
  ctx.fillText('A Space Roguelike', CANVAS_W / 2, CANVAS_H / 2 - 10);

  // Prompt
  ctx.fillStyle = COLORS.TEXT;
  ctx.font = '14px monospace';
  ctx.fillText('Press ENTER to begin', CANVAS_W / 2, CANVAS_H / 2 + 50);

  // Version info
  ctx.fillStyle = COLORS.TEXT_DIM;
  ctx.font = '10px monospace';
  ctx.fillText('Navigate. Survive. Escape.', CANVAS_W / 2, CANVAS_H / 2 + 90);
}

// ============================================================
// Game Over Screen
// ============================================================

function drawGameOverScreen(ctx: CanvasRenderingContext2D, state: GameState): void {
  // Starfield background
  for (const star of starfield) {
    ctx.fillStyle = COLORS.TEXT;
    ctx.globalAlpha = star.brightness * 0.5;
    ctx.fillRect(star.x, star.y, 2, 2);
  }
  ctx.globalAlpha = 1;

  if (state.victory) {
    // Victory
    ctx.fillStyle = COLORS.PLAYER;
    ctx.font = 'bold 36px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SYSTEM ESCAPED', CANVAS_W / 2, CANVAS_H / 2 - 80);

    ctx.fillStyle = COLORS.HULL;
    ctx.font = 'bold 20px monospace';
    ctx.fillText('YOU SURVIVED', CANVAS_W / 2, CANVAS_H / 2 - 40);
  } else {
    // Defeat
    ctx.fillStyle = COLORS.DANGER;
    ctx.font = 'bold 36px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHIP DESTROYED', CANVAS_W / 2, CANVAS_H / 2 - 80);

    ctx.fillStyle = COLORS.DANGER;
    ctx.font = 'bold 20px monospace';
    ctx.fillText('GAME OVER', CANVAS_W / 2, CANVAS_H / 2 - 40);
  }

  // Final stats
  let statsY = CANVAS_H / 2 + 10;
  ctx.fillStyle = COLORS.TEXT;
  ctx.font = '14px monospace';

  ctx.fillText(`Turns Survived: ${state.turn}`, CANVAS_W / 2, statsY);
  statsY += 24;

  // Count sectors explored
  let explored = 0;
  for (const row of state.system.sectors) {
    for (const sector of row) {
      if (sector.visited) explored++;
    }
  }
  ctx.fillText(`Sectors Explored: ${explored}`, CANVAS_W / 2, statsY);
  statsY += 24;

  // Count discovery log entries (proxy for "enemies defeated" when combat logs exist)
  ctx.fillText(`Discoveries: ${state.discoveryLog.length}`, CANVAS_W / 2, statsY);
  statsY += 40;

  // Restart prompt
  ctx.fillStyle = COLORS.HIGHLIGHT;
  ctx.font = '14px monospace';
  ctx.fillText('Press ENTER to restart', CANVAS_W / 2, statsY);
}

// ============================================================
// RendererAPI
// ============================================================

/**
 * Initialize the renderer. Sets canvas size and obtains 2D context.
 */
export function init(canvasEl: HTMLCanvasElement): void {
  canvas = canvasEl;
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  ctx = canvas.getContext('2d');
  particles = createParticleSystem();
  generateStarfield();
}

/**
 * Render the current game state. Clears the canvas and dispatches
 * to the appropriate view renderer based on state.view.
 */
export function render(state: GameState): void {
  if (!ctx) return;

  // Clear entire canvas
  ctx.fillStyle = COLORS.BACKGROUND;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Reset text baseline for consistent rendering
  ctx.textBaseline = 'alphabetic';

  switch (state.view) {
    case GameView.TITLE:
      drawTitleScreen(ctx);
      break;

    case GameView.SECTOR_MAP:
      drawSectorMap(ctx, state);
      drawHud(ctx, state);
      break;

    case GameView.COMBAT:
      drawCombatView(ctx, state);
      // Draw particles on top
      if (particles) {
        particles.update(1 / 60); // assume ~60fps
        particles.draw(ctx);
      }
      break;

    case GameView.EVENT:
      drawEventView(ctx, state);
      break;

    case GameView.TRADE:
      drawEventView(ctx, state);
      break;

    case GameView.SHIP_MANAGEMENT:
      drawShipView(ctx, state);
      break;

    case GameView.GAME_OVER:
      drawGameOverScreen(ctx, state);
      break;

    default: {
      // Exhaustive check: if a new GameView is added, TypeScript will catch it
      const _exhaustive: never = state.view;
      void _exhaustive;
    }
  }
}

/**
 * Clean up renderer references.
 */
export function destroy(): void {
  canvas = null;
  ctx = null;
  particles = null;
  starfield = [];
}
