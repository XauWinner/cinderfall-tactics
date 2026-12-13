// Movement and weapon-range overlays. The blue flood is where the unit can stand; the red
// fringe is every tile it could strike after moving — drawn translucent so the board, the
// terrain and the enemy silhouettes stay readable underneath.

import { floodReachable } from './grid-pathfinding.js';
import { tileKey, manhattan } from './config.js';

/** Blue tiles: everywhere this unit can end its move right now. */
export function computeMovementRange(map, units, unit) {
  let budget = Math.max(0, unit.mov - (unit.status.slow > 0 ? 2 : 0) + (unit.bonusMov || 0));
  // A Rally-granted extra move after already moving is capped at the +2 it granted.
  if (unit.moveCap != null) budget = Math.min(budget, unit.moveCap);
  return floodReachable(map, units, unit, budget);
}

/** Tiles within a weapon's [min,max] Manhattan band around a position. */
export function attackTilesFrom(map, x, y, range) {
  const tiles = [];
  for (let ty = 0; ty < map.rows; ty++) {
    for (let tx = 0; tx < map.cols; tx++) {
      const d = manhattan(x, y, tx, ty);
      if (d >= range[0] && d <= range[1]) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

/**
 * Red fringe: the union of weapon bands from every tile the unit can move to, minus the
 * blue tiles themselves — "move here, hit anything red" at a glance.
 */
export function computeThreatFringe(map, units, unit, flood) {
  const fringe = new Map();
  for (const spot of flood.standing.values()) {
    for (const t of attackTilesFrom(map, spot.x, spot.y, unit.range)) {
      const key = tileKey(t.x, t.y);
      if (!flood.standing.has(key)) fringe.set(key, t);
    }
  }
  return fringe;
}

/** Enemies this unit can strike from where it currently stands. */
export function targetsInRange(units, unit, range = unit.range) {
  return units.filter((u) => !u.dead && u.side !== unit.side &&
    manhattan(unit.x, unit.y, u.x, u.y) >= range[0] &&
    manhattan(unit.x, unit.y, u.x, u.y) <= range[1]);
}

/** Allies within a support band (heals, shields, rally). */
export function alliesInRange(units, unit, range) {
  return units.filter((u) => !u.dead && u.side === unit.side && u.id !== unit.id &&
    manhattan(unit.x, unit.y, u.x, u.y) >= range[0] &&
    manhattan(unit.x, unit.y, u.x, u.y) <= range[1]);
}
