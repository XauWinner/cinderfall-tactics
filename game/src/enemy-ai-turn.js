// Enemy AI: every foe plans like a player would — it floods its movement range, scores
// every (stand here, hit that hero) pair by expected damage, kill value and the danger of
// the tile, respects Taunt, uses its special ability when it pays, and archers keep their
// distance. No foe walks into lava for fun; several will happily push your plan apart.

import { manhattan } from './config.js';
import { computeMovementRange } from './movement-range.js';
import { previewDamage } from './damage-preview.js';
import { hasLineOfSight } from './line-of-sight-cover.js';
import { terrainAt } from './terrain-and-maps.js';
import { unitsInBlast } from './abilities-combos.js';

/** How dangerous a tile is: heroes who could reach and hit it next phase. */
function tileDanger(state, foe, x, y) {
  let danger = 0;
  for (const hero of state.units) {
    if (hero.dead || hero.side !== 'hero') continue;
    const reach = hero.mov + hero.range[1];
    if (manhattan(x, y, hero.x, hero.y) <= reach) danger += Math.max(0, hero.atk - foe.def) * 0.55;
  }
  const terrain = terrainAt(state.map, x, y);
  if (terrain.cover > 0) danger -= 2.5; // cover is safety
  if (terrain.high) danger -= 1;
  return danger;
}

/**
 * Plan one foe's whole activation. Returns an action the main loop animates:
 * {moveTo:{x,y}, pathFlood, kind:'attack'|'poison'|'summon'|'slam'|'advance'|'wait', targetId, tile}
 */
export function planEnemyAction(state, foe) {
  const heroes = state.units.filter((u) => !u.dead && u.side === 'hero');
  if (!heroes.length) return { kind: 'wait' };
  const flood = computeMovementRange(state.map, state.units, foe);
  const taunter = heroes.find((h) => h.status.taunt > 0);

  // Special abilities first, when they clearly pay.
  if (foe.kind === 'summoner' && foe.cooldowns.summon <= 0) {
    const impCount = state.units.filter((u) => !u.dead && u.kind === 'imp').length;
    if (impCount < 5) return { kind: 'summon', moveTo: null };
  }
  if (foe.boss && foe.cooldowns.slam <= 0) {
    // Slam the densest hero cluster reachable from a tile the boss can stand on.
    let best = null;
    for (const spot of flood.standing.values()) {
      for (const hero of heroes) {
        if (manhattan(spot.x, spot.y, hero.x, hero.y) > 2) continue;
        const caught = unitsInBlast(state.units, state.map, hero.x, hero.y, 'hero').length;
        const score = caught * 14 - tileDanger(state, foe, spot.x, spot.y) * 0.3;
        if (caught >= 2 && (!best || score > best.score)) {
          best = { score, moveTo: spot, tile: { x: hero.x, y: hero.y } };
        }
      }
    }
    if (best) return { kind: 'slam', moveTo: best.moveTo, tile: best.tile, flood };
  }

  // Score every reachable stand-and-strike combination.
  let best = null;
  for (const spot of flood.standing.values()) {
    const ghost = { ...foe, x: spot.x, y: spot.y };
    for (const hero of heroes) {
      const d = manhattan(spot.x, spot.y, hero.x, hero.y);
      if (d < foe.range[0] || d > foe.range[1]) continue;
      if (!hasLineOfSight(state.map, spot.x, spot.y, hero.x, hero.y)) continue;
      const preview = previewDamage(state.map, ghost, hero);
      let score = preview.expected * 2;
      if (preview.lethal) score += 40;                       // finish them
      score += (1 - hero.hp / hero.maxHp) * 10;              // focus the wounded
      if (hero.kind === 'tidecaller' || hero.kind === 'pyromancer') score += 4; // kill the support
      if (taunter && hero.id === taunter.id) score += 60;    // taunt bends the plan
      if (taunter && hero.id !== taunter.id) score -= 25;
      score -= tileDanger(state, foe, spot.x, spot.y);
      if (foe.range[1] >= 3 && d <= 1) score -= 12;          // archers hate melee
      if (foe.kind === 'hexer' && hero.status.poison === 0) score += 6;
      if (!best || score > best.score) {
        best = { score, moveTo: spot, targetId: hero.id, kind: foe.kind === 'hexer' ? 'poison' : 'attack' };
      }
    }
  }
  if (best) return { ...best, flood };

  // Nothing in reach: advance toward the nearest hero (or the taunter), ending on the
  // safest tile that closes the most distance. Archers stop at their preferred band.
  const quarry = taunter || heroes.reduce((a, b) =>
    manhattan(foe.x, foe.y, a.x, a.y) <= manhattan(foe.x, foe.y, b.x, b.y) ? a : b);
  let advance = null;
  for (const spot of flood.standing.values()) {
    const d = manhattan(spot.x, spot.y, quarry.x, quarry.y);
    const preferred = foe.range[1] >= 3 ? Math.abs(d - 3) : d;
    const score = -preferred * 3 - tileDanger(state, foe, spot.x, spot.y) * 0.6 +
      (terrainAt(state.map, spot.x, spot.y).cover > 0 ? 2 : 0);
    if (!advance || score > advance.score) advance = { score, moveTo: spot };
  }
  if (advance && (advance.moveTo.x !== foe.x || advance.moveTo.y !== foe.y)) {
    return { kind: 'advance', moveTo: advance.moveTo, flood };
  }
  return { kind: 'wait', flood };
}
