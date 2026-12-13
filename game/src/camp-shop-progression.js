// Between maps the company camps: coins from kills buy permanent gear for a chosen hero,
// XP from hits and kills levels the roster up, and everything carries into the next map.
// The camp is the campaign's memory — a hero you invested in feels like yours.

import { COMBAT } from './config.js';

export const SHOP_ITEMS = [
  { id: 'ember-edge', name: 'Ember Edge', icon: '⚔', price: 90, stat: 'gearAtk', amount: 2,
    desc: '+2 ATK for the selected hero, forever.' },
  { id: 'aegis-plate', name: 'Aegis Plate', icon: '⛨', price: 80, stat: 'gearDef', amount: 2,
    desc: '+2 DEF. Counters start to tickle.' },
  { id: 'swift-boots', name: 'Swift Boots', icon: '➤', price: 110, stat: 'gearMov', amount: 1,
    desc: '+1 MOV. Positioning is a weapon.' },
  { id: 'vital-charm', name: 'Vital Charm', icon: '♥', price: 70, stat: 'gearHp', amount: 7,
    desc: '+7 max HP for the selected hero.' },
  { id: 'star-sigil', name: 'Star Sigil', icon: '✦', price: 85, stat: 'gearCrit', amount: 10,
    desc: '+10% crit chance. Nyx approves.' },
  { id: 'draught', name: 'Healing Draught', icon: '✚', price: 45, stat: 'potion', amount: 1,
    desc: 'A potion: heal 14 HP in battle (key P).' },
];

/** Award XP; returns true when the hero levelled up (stats grow in heroStats). */
export function awardXp(entry, amount) {
  entry.xp += amount;
  let levelled = false;
  while (entry.xp >= COMBAT.levelXp) {
    entry.xp -= COMBAT.levelXp;
    entry.level += 1;
    levelled = true;
  }
  return levelled;
}

/** Try to buy a shop item for a roster entry; returns a message for the camp log. */
export function buyShopItem(state, item, classId, heroName) {
  if (state.coins < item.price) return `Not enough coins for ${item.name} (${item.price}◉).`;
  state.coins -= item.price;
  if (item.stat === 'potion') {
    state.potions += 1;
    return `Bought a Healing Draught. Potions: ${state.potions}.`;
  }
  const entry = state.roster[classId];
  entry[item.stat] += item.amount;
  entry.gearNames.push(item.name);
  return `${heroName} takes the ${item.name} — ${item.desc}`;
}

/** Coins and stars a cleared map pays out: speed and survivors both count. */
export function mapRewards(map, turnsUsed, heroesAlive, heroesTotal) {
  const coins = COMBAT.mapClearCoins + Math.max(0, map.parTurns - turnsUsed) * 15;
  let stars = 1;
  if (turnsUsed <= map.parTurns + 2) stars += 1;
  if (heroesAlive === heroesTotal) stars += 1;
  return { coins, stars };
}
