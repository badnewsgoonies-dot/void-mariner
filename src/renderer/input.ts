// ============================================================
// VOID MARINER — Keyboard Input to InputAction Mapping
// ============================================================

import { InputAction } from '../shared/types';

const KEY_MAP: Record<string, InputAction> = {
  // Movement
  'ArrowUp': InputAction.MOVE_UP,
  'w': InputAction.MOVE_UP,
  'W': InputAction.MOVE_UP,
  'ArrowDown': InputAction.MOVE_DOWN,
  's': InputAction.MOVE_DOWN,
  'S': InputAction.MOVE_DOWN,
  'ArrowLeft': InputAction.MOVE_LEFT,
  'a': InputAction.MOVE_LEFT,
  'A': InputAction.MOVE_LEFT,
  'ArrowRight': InputAction.MOVE_RIGHT,
  'd': InputAction.MOVE_RIGHT,
  'D': InputAction.MOVE_RIGHT,

  // Confirm / Cancel
  'Enter': InputAction.CONFIRM,
  ' ': InputAction.CONFIRM,
  'Escape': InputAction.CANCEL,
  'Backspace': InputAction.CANCEL,

  // Scan
  'q': InputAction.SCAN,
  'Q': InputAction.SCAN,

  // Menu shortcuts
  '1': InputAction.MENU_1,
  '2': InputAction.MENU_2,
  '3': InputAction.MENU_3,
  '4': InputAction.MENU_4,
  '5': InputAction.MENU_5,
  '6': InputAction.MENU_6,

  // Save / Load
  'F5': InputAction.SAVE,
  'F9': InputAction.LOAD,
};

/**
 * Map a keyboard event key string to a game InputAction.
 * Returns null for unmapped keys.
 */
export function mapKeyToAction(key: string): InputAction | null {
  return KEY_MAP[key] ?? null;
}
