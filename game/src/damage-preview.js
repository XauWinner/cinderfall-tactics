// The damage preview: before you commit to an attack you see exactly what you are buying —
// damage, hit chance, crit chance, the counterattack coming back, and every terrain or
// positioning modifier named. The resolver rolls against these same numbers.

import { COMBAT, clamp, manhattan } from './config.js';
import { terrainAt } from './terrain-and-maps.js';
import { coverBonus, hasLineOfSight, isBackstab } from './line-of-sight-cover.js';

/**
 * Full forecast for attacker -> defender. `opts` can add ability damage, force a hit
 * (AoE), or suppress the counter (abilities never draw one).
 */
export function previewDamage(map, attacker, defender, opts = {}) {
  const notes = [];
  let damage = Math.max(1, attacker.atk + (opts.bonusDamage || 0) - defender.def);
  let hit = attacker.hit + (opts.bonusHit || 0);

  const attackerTile = terrainAt(map, attacker.x, attacker.y);
  if (attackerTile.high) {
    hit += COMBAT.highlandHit;
    damage += COMBAT.highlandDamage;
    notes.push(`highland +${COMBAT.highlandHit}% hit`);
  }
  const cover = coverBonus(map, defender);
  if (cover.amount > 0 && !opts.ignoreCover) {
    hit -= cover.amount;
    notes.push(`${cover.reason} −${cover.amount}%`);
  }
  const backstab = isBackstab(attacker, defender);
  if (backstab) {
    damage += COMBAT.backstabBonus;
    hit += 10;
    notes.push(`BACKSTAB +${COMBAT.backstabBonus} dmg`);
  }
  if (defender.status.mark > 0) {
    damage += COMBAT.markBonus;
    notes.push(`mark detonates +${COMBAT.markBonus}`);
  }
  if (defender.status.shield > 0) notes.push(`shield absorbs ${defender.status.shield}`);

  hit = opts.alwaysHit ? 100 : clamp(hit, 5, 100);
  const critDamage = Math.round(damage * COMBAT.critMultiplier);
  const lethal = damage >= defender.hp + defender.status.shield;

  // Counterattack: only a basic attack draws one, only if the defender survives and can
  // reach the attacker with its own weapon band and a clear sight line.
  let counter = null;
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  if (!opts.noCounter && !lethal && dist >= defender.range[0] && dist <= defender.range[1] &&
      hasLineOfSight(map, defender.x, defender.y, attacker.x, attacker.y)) {
    const cCover = coverBonus(map, attacker);
    counter = {
      damage: Math.max(1, defender.atk - attacker.def),
      hit: clamp(defender.hit - cCover.amount, 5, 100),
      crit: defender.crit,
    };
  }

  return {
    attackerId: attacker.id, defenderId: defender.id,
    damage, critDamage, hit, crit: attacker.crit,
    counter, notes, lethal, backstab,
    coverReason: cover.amount > 0 ? cover.reason : '',
    coverAmount: cover.amount,
    expected: (damage * hit) / 100,
  };
}

/** One-line forecast for the battle log: "Kael → Ash Imp · 9 dmg · 72% hit · counter 3". */
export function forecastLine(preview, attacker, defender) {
  const counter = preview.counter ? ` · counter ${preview.counter.damage} @ ${preview.counter.hit}%` : ' · no counter';
  return `${attacker.name} → ${defender.name}: ${preview.damage} dmg @ ${preview.hit}%${counter}`;
}
