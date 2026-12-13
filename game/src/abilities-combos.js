// Twelve hero abilities built to combine: mark then detonate, push into lava, ignite the
// forest an archer hides in, taunt the brute onto the tank while the skirmisher circles
// behind it. Cooldowns keep the combos a decision, not a routine.

import { manhattan } from './config.js';
import { terrainAt } from './terrain-and-maps.js';
import { unitAt } from './grid-pathfinding.js';

export const ABILITIES = {
  'cleave': {
    id: 'cleave', short: 'hit ALL adjacent foes', name: 'Cleave', icon: '⚔', key: '1', cooldown: 2, target: 'self',
    desc: 'Hit EVERY adjacent foe for full damage.',
  },
  'rally': {
    id: 'rally', short: 'allies +2 MOV', name: 'Rally', icon: '⚑', key: '2', cooldown: 3, target: 'self',
    desc: 'Allies within 2 gain +2 MOV this turn.',
  },
  'piercing-shot': {
    id: 'piercing-shot', short: 'spear a whole line', name: 'Piercing Shot', icon: '➶', key: '1', cooldown: 2,
    target: 'enemy', range: [2, 3], desc: 'Spear every foe in a straight line, 3 deep.',
  },
  'volley': {
    id: 'volley', short: '3×3 arrow rain', name: 'Volley', icon: '☂', key: '2', cooldown: 3,
    target: 'tile', range: [2, 3], desc: 'Arrow rain on a 3×3 patch (60% damage).',
  },
  'fireball': {
    id: 'fireball', short: '3×3 blast + Burn ♨', name: 'Fireball', icon: '✹', key: '1', cooldown: 2,
    target: 'tile', range: [1, 3], desc: '3×3 blast; survivors Burn. Torches forest.',
  },
  'ignite': {
    id: 'ignite', short: 'torch a forest tile', name: 'Ignite', icon: '♨', key: '2', cooldown: 2,
    target: 'tile', range: [1, 3], desc: 'Burn a forest tile away — cover gone, occupant scorched.',
  },
  'wave-push': {
    id: 'wave-push', short: 'shove a foe 2 tiles', name: 'Wave Push', icon: '≈', key: '1', cooldown: 1,
    target: 'enemy', range: [1, 2], desc: 'Shove a foe 2 tiles. Lava: 8 dmg + Burn.',
  },
  'mend': {
    id: 'mend', short: 'heal 12 + shield 6', name: 'Mend', icon: '✚', key: '2', cooldown: 1,
    target: 'ally', range: [0, 2], desc: 'Heal an ally 12 HP and shield them for 6.',
  },
  'taunt': {
    id: 'taunt', short: 'foes must hit Bram', name: 'Taunt', icon: '⛨', key: '1', cooldown: 3, target: 'self',
    desc: 'Foes within 3 must attack Bram if they can reach him.',
  },
  'bulwark': {
    id: 'bulwark', short: 'shield adjacent allies', name: 'Bulwark', icon: '▣', key: '2', cooldown: 2, target: 'self',
    desc: 'Adjacent allies gain a 8-point shield.',
  },
  'mark': {
    id: 'mark', short: 'next hit +5 ◎', name: 'Mark', icon: '◎', key: '1', cooldown: 1,
    target: 'enemy', range: [1, 3], desc: 'Mark a foe: the next hit on it deals +5.',
  },
  'shadowstep': {
    id: 'shadowstep', short: 'teleport, still strike', name: 'Shadowstep', icon: '✦', key: '2', cooldown: 2,
    target: 'tile', range: [1, 4], desc: 'Teleport to a tile, then you may still strike.',
  },
};

/** Tiles in a square blast of the given radius around a centre tile. */
export function blastTiles(map, cx, cy, radius = 1) {
  const tiles = [];
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x >= 0 && y >= 0 && x < map.cols && y < map.rows) tiles.push({ x, y });
    }
  }
  return tiles;
}

/** Units of one side standing in a blast. */
export function unitsInBlast(units, map, cx, cy, side, radius = 1) {
  const keys = new Set(blastTiles(map, cx, cy, radius).map((t) => `${t.x},${t.y}`));
  return units.filter((u) => !u.dead && u.side === side && keys.has(`${u.x},${u.y}`));
}

/**
 * Where a push sends its victim: step away from the pusher up to `distance` tiles.
 * Stops early on a wall or unit (collision damage); lava and water are valid — and
 * painful — destinations, reported via `hazard`.
 */
export function pushDestination(map, units, pusher, victim, distance = 2) {
  const dx = Math.sign(victim.x - pusher.x);
  const dy = Math.sign(victim.y - pusher.y);
  const stepX = Math.abs(victim.x - pusher.x) >= Math.abs(victim.y - pusher.y) ? dx : 0;
  const stepY = stepX === 0 ? dy : 0;
  let x = victim.x, y = victim.y, collided = false, hazard = null;
  for (let i = 0; i < distance; i++) {
    const nx = x + stepX, ny = y + stepY;
    const terrain = terrainAt(map, nx, ny);
    if (terrain.hazard) { x = nx; y = ny; hazard = terrain.hazard; break; }
    if (!terrain.passable || unitAt(units, nx, ny)) { collided = true; break; }
    x = nx; y = ny;
  }
  return { x, y, collided, hazard, moved: manhattan(victim.x, victim.y, x, y) };
}

/** Straight-line tiles for Piercing Shot: the Bresenham line from the shooter THROUGH
 * the target (diagonals included — the aimed foe is always on it), extended past the
 * target so the spear runs 3 tiles deep beyond the shooter's own tile. */
export function piercingLine(shooter, target) {
  const dx = target.x - shooter.x;
  const dy = target.y - shooter.y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (steps === 0) return [];
  const tiles = [];
  for (let i = 1; i <= Math.max(3, steps); i++) { // 3 tiles deep, target always included
    tiles.push({
      x: shooter.x + Math.round((dx * i) / steps),
      y: shooter.y + Math.round((dy * i) / steps),
    });
  }
  return tiles;
}
