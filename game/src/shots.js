// Deterministic screenshot scenes behind ?shot=1..4&seed=7. Each one sets up a real
// mid-game state through the same startMap/selectUnit machinery a player uses — units
// repositioned to a believable mid-battle, HP spent, statuses on, log lines written by
// the real logger — then the ordinary renderer paints it. No compositing, no mock UI.
// Staging is campaign-consistent: levels, XP, coins, potions and gear grow with the
// map number (cover Lv2 on map 2 → camp → fireball Lv4 on map 5 → boss Lv5 on map 6),
// and units are spread so HP bars and silhouettes never stack.

import { logBattle } from './battle-log.js';
import { previewDamage } from './damage-preview.js';
import { reconstructPath } from './grid-pathfinding.js';
import { tileCenter } from './render-board-terrain.js';
import { ABILITIES } from './abilities-combos.js';

const GEAR_STATS = {
  'Ember Edge': ['gearAtk', 2], 'Aegis Plate': ['gearDef', 2], 'Swift Boots': ['gearMov', 1],
  'Vital Charm': ['gearHp', 7], 'Star Sigil': ['gearCrit', 10],
};

/** Set roster level/XP/gear BEFORE startMap so unit stats are computed from them. */
function stageRoster(state, levels, gear, coins, potions) {
  for (const [classId, [level, xp]] of Object.entries(levels)) {
    const entry = state.roster[classId];
    entry.level = level;
    entry.xp = xp;
    entry.gearAtk = 0; entry.gearDef = 0; entry.gearMov = 0; entry.gearHp = 0; entry.gearCrit = 0;
    entry.gearNames = gear[classId] || [];
    for (const name of entry.gearNames) {
      const [stat, amount] = GEAR_STATS[name];
      entry[stat] += amount;
    }
  }
  state.coins = coins;
  state.potions = potions;
}

function place(state, kind, x, y, hp = null, status = null) {
  const unit = state.units.find((u) => u.kind === kind && !u.placed);
  if (!unit) return null;
  unit.placed = true;
  unit.x = x; unit.y = y;
  const c = tileCenter(x, y);
  unit.px = c.x; unit.py = c.y;
  if (hp !== null) unit.hp = hp;
  if (status) Object.assign(unit.status, status);
  return unit;
}

function scatterParticles(state, cx, cy, colors, count, spread = 90) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (i % 5) * 0.37;
    const r = 14 + ((i * 37) % spread);
    state.particles.push({
      x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.72,
      vx: Math.cos(a) * 30, vy: Math.sin(a) * 30 - 24,
      life: 0.9, maxLife: 1.1, size: 2.6 + (i % 4),
      color: colors[i % colors.length],
    });
  }
}

function floater(state, x, y, text, color, size = 26, dx = 0, dy = -34) {
  const c = tileCenter(x, y);
  state.floaters.push({ x: c.x + dx, y: c.y + dy, text, color, size, life: 1.4, vy: -16 });
}

/** Shot 1 — the cover: lava crossing, move+range overlays, path, damage preview, turn order. */
function shotCover(state, api) {
  stageRoster(state,
    { bladewarden: [2, 30], longbow: [2, 45], pyromancer: [2, 20], tidecaller: [2, 15], ironroot: [2, 35], skirmisher: [2, 50] },
    { bladewarden: ['Ember Edge'], longbow: ['Star Sigil'], ironroot: ['Aegis Plate'] },
    214, 3);
  api.startMap(1);
  state.turn = 4;
  const longbow = place(state, 'longbow', 4, 2, 19);
  place(state, 'bladewarden', 5, 4, 26);
  place(state, 'ironroot', 5, 6, 34, { shield: 8, taunt: 1 });
  place(state, 'skirmisher', 3, 3, 22);
  place(state, 'pyromancer', 2, 5, 20);
  place(state, 'tidecaller', 3, 7, 23);
  const imp = place(state, 'imp', 7, 2, 14, { mark: 1 });
  place(state, 'imp', 8, 4, 9);
  place(state, 'imp', 9, 6, 14);
  place(state, 'archer', 10, 2, 15);
  place(state, 'archer', 11, 7, 18);
  place(state, 'hexer', 10, 5, 19);
  place(state, 'imp', 7, 6, 11, { burn: 2 });
  api.selectUnit(longbow);
  state.hover = { x: imp.x, y: imp.y };
  state.hoverUnitId = imp.id;
  state.preview = previewDamage(state.map, longbow, imp);
  state.pathPreview = reconstructPath(state.moveFlood, longbow, 1, 4);
  logBattle(state, 'Nyx marked the Ash Imp — next hit +5 ◎', 'hero');
  logBattle(state, 'Wren → Cinder Archer: MISS — forest cover +20%', 'miss');
  logBattle(state, 'Bram taunts the host — foes must come through him', 'hero');
  logBattle(state, 'Turn 4 — seize the beacon ★ across the lava', 'objective');
}

/** Shot 2 — Fireball AoE footprint, burning foes, miss feedback in the log. */
function shotFireball(state, api) {
  stageRoster(state,
    { bladewarden: [4, 25], longbow: [4, 60], pyromancer: [4, 35], tidecaller: [4, 15], ironroot: [4, 70], skirmisher: [4, 85] },
    {
      bladewarden: ['Ember Edge'], longbow: ['Star Sigil'], pyromancer: ['Ember Edge'],
      tidecaller: ['Vital Charm'], ironroot: ['Aegis Plate', 'Vital Charm'], skirmisher: ['Swift Boots'],
    },
    498, 4);
  api.startMap(4);
  state.turn = 5;
  const pyro = place(state, 'pyromancer', 7, 5, 24);
  place(state, 'bladewarden', 4, 4, 31);
  place(state, 'ironroot', 5, 6, 42, { shield: 6 });
  place(state, 'longbow', 3, 2, 27);
  place(state, 'tidecaller', 4, 7, 26);
  const nyx = place(state, 'skirmisher', 6, 2, 25);
  nyx.acted = true;
  place(state, 'imp', 8, 4, 8, { burn: 2 });
  place(state, 'archer', 9, 3, 13);
  place(state, 'hexer', 9, 5, 16, { mark: 1 });
  place(state, 'brute', 10, 4, 29);
  place(state, 'archer', 6, 0, 18);
  place(state, 'imp', 5, 4, 14);
  place(state, 'summoner', 12, 2, 22);
  place(state, 'imp', 11, 6, 12);
  api.selectUnit(pyro);
  api.beginAbilityTargeting(pyro, 'fireball');
  state.hover = { x: 9, y: 4 };
  state.blastPreview = { x: 9, y: 4 };
  state.abilityPreview = {
    title: 'Fireball — 3×3 blast',
    body: 'Hits 4 foes in the pines. Survivors Burn ♨, forest cover torches away. Click to unleash.',
  };
  const c = tileCenter(9, 4);
  scatterParticles(state, c.x, c.y, ['#ff7a2a', '#ffd94d', '#ff5a2a', '#ffb03c'], 46, 105);
  floater(state, 8, 3, '-12', '#ffb03c', 30);
  floater(state, 9, 2, 'MISS — forest cover +20%', '#ffd94d', 21);
  floater(state, 10, 6, 'BURNING ♨', '#ff8a5c', 22);
  logBattle(state, 'Wren → Cinder Archer: MISS — forest cover +20%', 'miss');
  logBattle(state, 'Ilsa ignites the emberpines — cover gone!', 'hero');
  logBattle(state, 'Ash Imp is Burning ♨ (-3/turn)', 'enemy');
  logBattle(state, 'Nyx marked the Gloom Hexer ◎ — detonate it!', 'hero');
}

/** Shot 3 — the camp: roster levels, gear, shop prices, next map briefing. */
function shotCamp(state, api) {
  stageRoster(state,
    { bladewarden: [3, 40], longbow: [3, 65], pyromancer: [4, 20], tidecaller: [3, 10], ironroot: [4, 55], skirmisher: [3, 80] },
    {
      bladewarden: ['Ember Edge'], longbow: ['Star Sigil'], pyromancer: ['Ember Edge'],
      ironroot: ['Aegis Plate', 'Vital Charm'], skirmisher: ['Swift Boots'],
    },
    386, 3);
  api.startMap(2);
  state.screen = 'camp';
  state.mapIndex = 2;
  state.campSelected = 'pyromancer';
  state.campMessage = 'Ilsa takes the Ember Edge — +2 ATK, forever.';
  state.bannerT = 0;
}

/** Shot 4 — the boss: Magma Warden slam telegraph, backstab preview, marked boss. */
function shotBoss(state, api) {
  stageRoster(state,
    { bladewarden: [5, 40], longbow: [5, 55], pyromancer: [5, 30], tidecaller: [5, 65], ironroot: [5, 20], skirmisher: [5, 75] },
    {
      bladewarden: ['Ember Edge'], longbow: ['Star Sigil'], pyromancer: ['Ember Edge'],
      tidecaller: ['Vital Charm'], ironroot: ['Aegis Plate', 'Vital Charm'],
      skirmisher: ['Swift Boots', 'Star Sigil'],
    },
    612, 4);
  api.startMap(5);
  state.turn = 7;
  const nyx = place(state, 'skirmisher', 9, 4, 27);
  nyx.moved = true; // she has just slipped behind the Warden — no blue flood over the board
  place(state, 'ironroot', 5, 4, 44, { shield: 8, taunt: 1 });
  place(state, 'bladewarden', 4, 3, 33);
  place(state, 'longbow', 3, 2, 25);
  place(state, 'pyromancer', 2, 6, 24);
  place(state, 'tidecaller', 4, 5, 29);
  const boss = place(state, 'warden', 8, 4, 41, { mark: 1, burn: 1 });
  place(state, 'summoner', 12, 2, 14);
  place(state, 'hexer', 11, 6, 19);
  place(state, 'archer', 12, 4, 11);
  place(state, 'imp', 6, 1, 7);
  place(state, 'imp', 10, 6, 14);
  place(state, 'brute', 9, 7, 30);
  place(state, 'imp', 7, 6, 10);
  boss.facing = { x: -1, y: 0 };
  api.selectUnit(nyx);
  state.hover = { x: boss.x, y: boss.y };
  state.hoverUnitId = boss.id;
  state.preview = previewDamage(state.map, nyx, boss);
  state.slamTelegraph = { x: 5, y: 4 };
  const c = tileCenter(8, 4);
  scatterParticles(state, c.x, c.y - 10, ['#ff7a2a', '#ffd94d', '#ff5a2a'], 26, 70);
  // Offset right of the Warden's head so the label never covers the silhouette.
  floater(state, 8, 4, 'MARKED ◎', '#ffd94d', 20, 124, -104);
  logBattle(state, 'Maris shoved the Imp into lava — 8 dmg!', 'hero');
  logBattle(state, 'MAGMA WARDEN winds up a slam — clear red!', 'enemy');
  logBattle(state, 'Nyx slips behind the Warden… BACKSTAB ready', 'hero');
  logBattle(state, `Turn 7 — slay the Warden ♛ (HP ${boss.hp}/${boss.maxHp})`, 'objective');
}

export function setupShotScene(state, shot, api) {
  state.shotMode = true;
  if (shot === '1' || shot === 'cover') shotCover(state, api);
  else if (shot === '2' || shot === 'fireball') shotFireball(state, api);
  else if (shot === '3' || shot === 'camp') shotCamp(state, api);
  else if (shot === '4' || shot === 'boss') shotBoss(state, api);
  state.bannerT = 0;
  state.banner = null;
  // Freeze effect timers so the frame is stable whenever the shutter fires.
  for (const p of state.particles) { p.life = p.maxLife; }
  void ABILITIES;
}
