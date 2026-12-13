// Grid pathfinding: Dijkstra over terrain move costs (forest and highland cost 2), so the
// blue movement overlay is honest — a tile is lit only if the unit can truly afford to stand
// there, and the path preview is the exact route the unit will walk.

import { terrainAt } from './terrain-and-maps.js';
import { tileKey } from './config.js';

export const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function inBounds(map, x, y) {
  return x >= 0 && y >= 0 && x < map.cols && y < map.rows;
}

export function unitAt(units, x, y) {
  return units.find((u) => !u.dead && u.x === x && u.y === y) || null;
}

/**
 * Dijkstra flood from a unit: every tile it can reach within its MOV, with the cheapest
 * cost and the parent chain for path reconstruction. Enemies block passage entirely;
 * allies may be passed through but not stopped on.
 */
export function floodReachable(map, units, unit, budget) {
  const dist = new Map();
  const parent = new Map();
  const startKey = tileKey(unit.x, unit.y);
  dist.set(startKey, 0);
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [cost, x, y] = queue.shift();
    if (cost > dist.get(tileKey(x, y))) continue;
    for (const [dx, dy] of DIRECTIONS) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(map, nx, ny)) continue;
      const terrain = terrainAt(map, nx, ny);
      if (!terrain.passable) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue; // cannot pass through foes
      const next = cost + terrain.moveCost;
      if (next > budget) continue;
      const key = tileKey(nx, ny);
      if (next < (dist.get(key) ?? Infinity)) {
        dist.set(key, next);
        parent.set(key, tileKey(x, y));
        queue.push([next, nx, ny]);
      }
    }
  }
  // Standing tiles: reachable, passable and unoccupied (the start tile counts as staying).
  const standing = new Map();
  for (const [key, cost] of dist) {
    const [x, y] = key.split(',').map(Number);
    const occupant = unitAt(units, x, y);
    if (occupant && occupant.id !== unit.id) continue;
    standing.set(key, { x, y, cost });
  }
  return { dist, parent, standing };
}

/** Reconstruct the walked route (start..goal) from a flood's parent chain. */
export function reconstructPath(flood, unit, goalX, goalY) {
  const path = [];
  let key = tileKey(goalX, goalY);
  const startKey = tileKey(unit.x, unit.y);
  let guard = 0;
  while (key && guard++ < 200) {
    const [x, y] = key.split(',').map(Number);
    path.unshift({ x, y });
    if (key === startKey) break;
    key = flood.parent.get(key);
  }
  return path;
}

/** Cheapest route cost between two tiles ignoring units (used by the enemy AI's approach). */
export function routeCost(map, fromX, fromY, toX, toY) {
  const dist = new Map([[tileKey(fromX, fromY), 0]]);
  const queue = [[0, fromX, fromY]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [cost, x, y] = queue.shift();
    if (x === toX && y === toY) return cost;
    if (cost > dist.get(tileKey(x, y))) continue;
    for (const [dx, dy] of DIRECTIONS) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(map, nx, ny)) continue;
      const terrain = terrainAt(map, nx, ny);
      if (!terrain.passable) continue;
      const next = cost + terrain.moveCost;
      const key = tileKey(nx, ny);
      if (next < (dist.get(key) ?? Infinity)) {
        dist.set(key, next);
        queue.push([next, nx, ny]);
      }
    }
  }
  return Infinity;
}
