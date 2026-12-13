// Status effects with icons the player can read at a glance: Burning and Poisoned tick at
// the start of a unit's phase, Shield absorbs damage, Mark waits to be detonated, Slow
// cuts movement, Stun steals a turn, Taunt bends the enemy AI toward the tank.

import { COMBAT } from './config.js';

export const STATUS_DEFS = {
  burn: { icon: '♨', name: 'Burning', color: '#ff7a3c' },
  poison: { icon: '☠', name: 'Poisoned', color: '#7ee06e' },
  shield: { icon: '⛨', name: 'Shielded', color: '#7ec8ff' },
  mark: { icon: '◎', name: 'Marked', color: '#ffd94d' },
  slow: { icon: '❄', name: 'Slowed', color: '#a8e8ff' },
  stun: { icon: '✶', name: 'Stunned', color: '#ffe97a' },
  taunt: { icon: '⚑', name: 'Taunting', color: '#ffb03c' },
};

export function freshStatus() {
  return { burn: 0, poison: 0, shield: 0, mark: 0, slow: 0, stun: 0, taunt: 0 };
}

export function applyStatus(unit, kind, amount) {
  if (kind === 'shield') unit.status.shield = Math.max(unit.status.shield, amount);
  else unit.status[kind] = Math.max(unit.status[kind], amount);
}

/** Damage after shield absorption; returns what actually reached the HP bar. */
export function absorbWithShield(unit, damage) {
  const absorbed = Math.min(unit.status.shield, damage);
  unit.status.shield -= absorbed;
  return { through: damage - absorbed, absorbed };
}

/**
 * Start-of-phase ticks for one unit. Returns events [{kind, damage}] for the caller to
 * animate and log; a unit burned to death here never gets its turn.
 */
export function tickStatusEffects(unit) {
  const events = [];
  if (unit.status.burn > 0) {
    unit.status.burn -= 1;
    events.push({ kind: 'burn', damage: COMBAT.burnDamage });
  }
  if (unit.status.poison > 0) {
    unit.status.poison -= 1;
    events.push({ kind: 'poison', damage: COMBAT.poisonDamage });
  }
  if (unit.status.slow > 0) unit.status.slow -= 1;
  return events;
}

/** Compact icon strip for the sprite and the unit panel, e.g. "♨2 ◎ ⛨6". */
export function statusIcons(unit) {
  const parts = [];
  for (const [kind, def] of Object.entries(STATUS_DEFS)) {
    const value = unit.status[kind];
    if (value > 0) parts.push(kind === 'shield' ? `${def.icon}${value}` : `${def.icon}${value > 1 ? value : ''}`);
  }
  return parts.join(' ');
}
