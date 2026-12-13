// The six hero classes of the Cinderfall company. Each has a silhouette you can tell apart
// across the board (plumed helm, hood and longbow, pointed hat, wave-hair and trident, horned
// tower shield, twin-dagger cloak), its own weapon range, and two combo abilities.

export const HERO_CLASSES = {
  bladewarden: {
    id: 'bladewarden', name: 'Bladewarden', hero: 'Ser Kael', icon: '⚔',
    role: 'Frontline duellist', hp: 30, atk: 11, def: 4, mov: 5, range: [1, 1],
    hit: 92, crit: 12, color: '#e8b34b', cloak: '#7a4a1e', skin: '#e8b98a',
    abilities: ['cleave', 'rally'],
    blurb: 'Cleave hits every adjacent foe; Rally gives allies +2 MOV.',
  },
  longbow: {
    id: 'longbow', name: 'Longbow', hero: 'Wren', icon: '➶',
    role: 'Marksman · range 2–3', hp: 22, atk: 10, def: 2, mov: 5, range: [2, 3],
    hit: 88, crit: 18, color: '#7ec850', cloak: '#2e5d2a', skin: '#f0c8a0',
    abilities: ['piercing-shot', 'volley'],
    blurb: 'Piercing Shot spears a whole line; Volley rains on a 3×3 patch.',
  },
  pyromancer: {
    id: 'pyromancer', name: 'Pyromancer', hero: 'Ilsa', icon: '✹',
    role: 'AoE fire · burns cover', hp: 21, atk: 12, def: 1, mov: 4, range: [1, 2],
    hit: 86, crit: 10, color: '#ff7a3c', cloak: '#6e2410', skin: '#d99a6c',
    abilities: ['fireball', 'ignite'],
    blurb: 'Fireball bursts 3×3 and sets foes Burning; Ignite torches a forest.',
  },
  tidecaller: {
    id: 'tidecaller', name: 'Tidecaller', hero: 'Maris', icon: '≈',
    role: 'Healer · pushes foes', hp: 24, atk: 8, def: 3, mov: 5, range: [1, 2],
    hit: 90, crit: 6, color: '#39c2d7', cloak: '#144e63', skin: '#a8d8e8',
    abilities: ['wave-push', 'mend'],
    blurb: 'Wave Push shoves foes 2 tiles — into lava, ideally. Mend heals + shields.',
  },
  ironroot: {
    id: 'ironroot', name: 'Ironroot', hero: 'Bram', icon: '⛨',
    role: 'Tank · taunt & shield aura', hp: 38, atk: 9, def: 7, mov: 4, range: [1, 1],
    hit: 90, crit: 5, color: '#9db38a', cloak: '#3d4a2e', skin: '#c89878',
    abilities: ['taunt', 'bulwark'],
    blurb: 'Taunt forces nearby foes onto Bram; Bulwark shields adjacent allies.',
  },
  skirmisher: {
    id: 'skirmisher', name: 'Skirmisher', hero: 'Nyx', icon: '✦',
    role: 'Backstab · mark & detonate', hp: 24, atk: 10, def: 2, mov: 7, range: [1, 1],
    hit: 94, crit: 22, color: '#c77dff', cloak: '#3c2060', skin: '#e0b8d8',
    abilities: ['mark', 'shadowstep'],
    blurb: 'Mark a foe, then any hit detonates it for +5. Backstabs deal +4.',
  },
};

export const HERO_ORDER = ['bladewarden', 'longbow', 'pyromancer', 'tidecaller', 'ironroot', 'skirmisher'];

/** Fresh roster progression record for one hero (level, XP and bought gear bonuses). */
export function freshRosterEntry() {
  return { level: 1, xp: 0, gearAtk: 0, gearDef: 0, gearMov: 0, gearHp: 0, gearCrit: 0, gearNames: [] };
}

export function freshRoster() {
  const roster = {};
  for (const id of HERO_ORDER) roster[id] = freshRosterEntry();
  return roster;
}

/** Stats a hero fields on the map after level-ups and camp gear are folded in. */
export function heroStats(classId, entry) {
  const base = HERO_CLASSES[classId];
  const lvl = entry.level - 1;
  return {
    maxHp: base.hp + lvl * 3 + entry.gearHp,
    atk: base.atk + lvl + entry.gearAtk,
    def: base.def + Math.floor(lvl / 2) + entry.gearDef,
    mov: base.mov + entry.gearMov,
    hit: base.hit + lvl,
    crit: base.crit + lvl + entry.gearCrit,
  };
}
