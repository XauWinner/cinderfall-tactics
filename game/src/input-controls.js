// Input mapping: mouse pixels to board tiles and buttons, keyboard to game actions.
// The whole game is playable either way — click hero → tile → foe, or drive the golden
// cursor with arrows/WASD and confirm with Enter.

import { BOARD } from './config.js';

/** Board tile under a logical-pixel point, or null outside the board. */
export function tileFromPixel(px, py) {
  const x = Math.floor((px - BOARD.x) / BOARD.tile);
  const y = Math.floor((py - BOARD.y) / BOARD.tile);
  if (x < 0 || y < 0 || x >= BOARD.cols || y >= BOARD.rows) return null;
  return { x, y };
}

/** Topmost button containing a point (later buttons win, so overlays sit above panels). */
export function buttonAt(buttons, px, py) {
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b;
  }
  return null;
}

/** Keyboard event -> named game action, or null when the key is not ours. */
export function keyAction(event) {
  const key = event.key.toLowerCase();
  const map = {
    arrowup: 'cursor-up', w: 'cursor-up',
    arrowdown: 'cursor-down', s: 'cursor-down',
    arrowleft: 'cursor-left', a: 'cursor-left',
    arrowright: 'cursor-right', d: 'cursor-right',
    enter: 'confirm', ' ': 'wait',
    tab: 'next-hero',
    e: 'end-turn', p: 'potion', h: 'help', m: 'mute',
    escape: 'cancel',
    1: 'ability-0', 2: 'ability-1', 3: 'attack', 4: 'wait',
  };
  return map[key] || null;
}

export const CURSOR_DELTAS = {
  'cursor-up': [0, -1], 'cursor-down': [0, 1],
  'cursor-left': [-1, 0], 'cursor-right': [1, 0],
};
