// Line of sight and cover. Cinder peaks block shots outright; emberpine forest and old
// ruins grant evasion — and when a shot misses because of that cover, the battle log and
// the floating text say so by name, so the player learns the board instead of cursing dice.

import { terrainAt } from './terrain-and-maps.js';

/** Bresenham sight line between tile centres; mountains in between block the shot. */
export function hasLineOfSight(map, ax, ay, bx, by) {
  let x = ax, y = ay;
  const dx = Math.abs(bx - ax), dy = -Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
  let err = dx + dy;
  let guard = 0;
  while (guard++ < 64) {
    if (x === bx && y === by) return true;
    if (!(x === ax && y === ay) && terrainAt(map, x, y).blocksSight) return false;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
  return true;
}

/** Evasion the defender's tile grants, with the reason named for previews and miss text. */
export function coverBonus(map, defender) {
  const terrain = terrainAt(map, defender.x, defender.y);
  if (terrain.cover > 0) {
    return { amount: terrain.cover, reason: terrain.id === 'forest' ? 'forest cover' : 'ruin cover' };
  }
  return { amount: 0, reason: '' };
}

/** Normalise a direction to a cardinal facing (dominant axis wins, ties go horizontal),
 * so facing is never diagonal and a backstab from directly behind is always possible. */
export function cardinalFacing(dx, dy, fallback = { x: 1, y: 0 }) {
  if (dx === 0 && dy === 0) return { ...fallback };
  if (Math.abs(dx) >= Math.abs(dy)) return { x: Math.sign(dx), y: 0 };
  return { x: 0, y: Math.sign(dy) };
}

/** True when the attacker strikes from directly behind the defender's facing. */
export function isBackstab(attacker, defender) {
  const dx = attacker.x - defender.x;
  const dy = attacker.y - defender.y;
  const facing = cardinalFacing(defender.facing?.x || 0, defender.facing?.y || 0);
  return dx === -facing.x && dy === -facing.y;
}
