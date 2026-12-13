// The Ashen Host: six enemy kinds, each with its own silhouette and battlefield job —
// swarming imps, a ranged archer, a poison hexer, a summoner who refills the ranks,
// a hulking brute, and the Magma Warden boss who ends the campaign.

export const ENEMY_TYPES = {
  imp: {
    id: 'imp', name: 'Ash Imp', icon: '♟', hp: 14, atk: 7, def: 1, mov: 6, range: [1, 1],
    hit: 86, crit: 8, color: '#ff9a5c', dark: '#7a2c10', scale: 0.78,
    blurb: 'Fast, fragile, everywhere at once.',
  },
  archer: {
    id: 'archer', name: 'Cinder Archer', icon: '➶', hp: 18, atk: 9, def: 2, mov: 5, range: [2, 3],
    hit: 87, crit: 12, color: '#ffb03c', dark: '#6e3c08', scale: 0.95,
    blurb: 'Keeps its distance and shoots over the line.',
  },
  hexer: {
    id: 'hexer', name: 'Gloom Hexer', icon: '☠', hp: 19, atk: 8, def: 2, mov: 4, range: [1, 2],
    hit: 88, crit: 6, color: '#b06ee8', dark: '#3c1a5e', scale: 0.95,
    ability: 'poison-bolt', blurb: 'Its bolts leave heroes Poisoned for 3 turns.',
  },
  summoner: {
    id: 'summoner', name: 'Ash Summoner', icon: '♜', hp: 22, atk: 9, def: 3, mov: 4, range: [1, 2],
    hit: 86, crit: 6, color: '#e84d6e', dark: '#5e1226', scale: 1.0,
    ability: 'summon-imp', blurb: 'Raises a fresh Ash Imp beside itself every other turn.',
  },
  brute: {
    id: 'brute', name: 'Cinder Brute', icon: '♞', hp: 36, atk: 13, def: 5, mov: 4, range: [1, 1],
    hit: 84, crit: 10, color: '#d84a2a', dark: '#571c0c', scale: 1.18,
    blurb: 'A walking siege engine. Do not trade blows fairly.',
  },
  warden: {
    id: 'warden', name: 'MAGMA WARDEN', icon: '♛', hp: 78, atk: 15, def: 6, mov: 4, range: [1, 2],
    hit: 88, crit: 12, color: '#ff5a2a', dark: '#3d0d04', scale: 1.8, boss: true,
    ability: 'magma-slam', blurb: 'Boss of the caldera. Its slam scorches a 3×3 patch.',
  },
};

/** Enemy stats scaled gently by campaign depth so later maps stay dangerous. */
export function enemyStats(typeId, mapIndex) {
  const base = ENEMY_TYPES[typeId];
  const depth = Math.max(0, mapIndex - 1);
  return {
    maxHp: base.hp + depth * 3,
    atk: base.atk + Math.floor(depth / 2),
    def: base.def + Math.floor(depth / 3),
    mov: base.mov,
    hit: base.hit,
    crit: base.crit,
  };
}
