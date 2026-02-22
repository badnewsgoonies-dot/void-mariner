// ============================================================
// VOID MARINER — Color Constants and Theme
// ============================================================

export const COLORS = {
  BACKGROUND: '#0a0a1a',
  GRID_LINE: '#1a1a3a',
  FOG: '#0d0d20',
  SCANNED: '#151530',
  VISITED: '#1a1a40',
  PLAYER: '#00ff88',
  STATION: '#ffaa00',
  DANGER: '#ff3344',
  SHIELD: '#4488ff',
  HULL: '#88cc44',
  FUEL: '#ff8800',
  TEXT: '#ccccdd',
  TEXT_DIM: '#666688',
  HIGHLIGHT: '#ffffff',
  EXIT: '#ff44ff',
} as const;

/** Returns a danger-level color from green (1) to yellow (5) to red (10). */
export function dangerColor(level: number): string {
  const clamped = Math.max(0, Math.min(10, level));
  const t = clamped / 10;
  // Interpolate green -> yellow -> red
  const r = Math.floor(Math.min(255, t * 2 * 255));
  const g = Math.floor(Math.min(255, (1 - t) * 2 * 255));
  return `rgb(${r},${g},0)`;
}
