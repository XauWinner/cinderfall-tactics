// CINDERFALL TACTICS — main loop and battle orchestration.
// Six heroes, six burning isles, one rule above all: every decision is previewed.
// Blue tiles are where you can stand, the red fringe is what you can strike, and no
// attack commits until its damage, hit chance, crit and counter are on the card.

import { FIELD, BOARD, COMBAT, makeRng, clamp, manhattan, tileKey } from './config.js';
import { HERO_CLASSES, HERO_ORDER, heroStats, freshRoster } from './unit-classes.js';
import { ENEMY_TYPES, enemyStats } from './enemy-roster.js';
import { buildMap } from './campaign-maps.js';
import { terrainAt } from './terrain-and-maps.js';
import { computeMovementRange, computeThreatFringe, attackTilesFrom, targetsInRange } from './movement-range.js';
import { reconstructPath, unitAt } from './grid-pathfinding.js';
import { hasLineOfSight, cardinalFacing } from './line-of-sight-cover.js';
import { previewDamage, forecastLine } from './damage-preview.js';
import { ABILITIES, blastTiles, unitsInBlast, pushDestination, piercingLine } from './abilities-combos.js';
import { freshStatus, applyStatus, absorbWithShield, tickStatusEffects } from './status-effects.js';
import { planEnemyAction } from './enemy-ai-turn.js';
import { nextReadyHero, readyHeroes } from './turn-order.js';
import { logBattle } from './battle-log.js';
import { SHOP_ITEMS, awardXp, buyShopItem, mapRewards } from './camp-shop-progression.js';
import { freshCampaign, loadCampaign, saveCampaign, clearCampaign } from './save-progress.js';
import { sfx, setMuted, startMusic } from './sound-synth.js';
import { drawBackdrop, drawBoard, tileCenter } from './render-board-terrain.js';
import { drawUnit } from './render-unit-sprites.js';
import {
  drawRangeOverlays, drawPathPreview, drawTargetReticles, drawPushArrow,
  drawCursor, drawEffects, drawBoardCompass,
} from './render-overlays.js';
import {
  getButtons, drawButtons, drawTopBar, drawSidePanel, drawFooter, drawBanner, drawBossBar,
  drawTitle, drawCamp, drawResult, drawHelp,
} from './render-ui-panels.js';
import { tileFromPixel, buttonAt, keyAction, CURSOR_DELTAS } from './input-controls.js';
import { setupShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261213);

const saved = loadCampaign();
const campaign = saved || freshCampaign();
const state = {
  screen: 'title',
  hasSave: !!saved && (saved.mapIndex > 0 || saved.totalKills > 0),
  mapIndex: campaign.mapIndex,
  coins: campaign.coins,
  potions: campaign.potions,
  roster: campaign.roster,
  totalKills: campaign.totalKills,
  totalTurns: campaign.totalTurns,
  finished: campaign.finished,
  muted: campaign.muted,
  map: buildMap(Math.min(campaign.mapIndex, 5)),
  units: [],
  turn: 1,
  phase: 'player',
  selectedId: null,
  activeUnitId: null,
  hoverUnitId: null,
  hover: null,
  cursor: { x: 2, y: 4 },
  usingKeyboard: false,
  mouse: { x: -99, y: -99 },
  mode: 'idle',
  abilityId: null,
  moveFlood: null,
  threatFringe: null,
  targetTiles: null,
  strikeTargets: [],
  pathPreview: null,
  preview: null,
  abilityPreview: null,
  blastPreview: null,
  pushPreview: null,
  slamTelegraph: null,
  log: [],
  particles: [],
  floaters: [],
  projectiles: [],
  shake: 0,
  banner: null,
  bannerSub: null,
  bannerT: 0,
  help: false,
  busy: false,
  campSelected: 'bladewarden',
  campMessage: '',
  result: null,
  mapKills: 0,
  rng: makeRng(seed),
  shotMode: false,
  time: 0,
};
setMuted(state.muted);
let nextUnitId = 1;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, state.shotMode ? 0 : ms));
const unitById = (id) => state.units.find((u) => u.id === id) || null;
const selectedUnit = () => unitById(state.selectedId);
const heroesAlive = () => state.units.filter((u) => u.side === 'hero' && !u.dead);
const foesAlive = () => state.units.filter((u) => u.side === 'enemy' && !u.dead);

function announce(text) { if (statusEl) statusEl.textContent = text; }
function showBanner(title, sub = '', seconds = 1.6) {
  state.banner = title;
  state.bannerSub = sub;
  state.bannerT = seconds;
}
function persist() {
  saveCampaign(state);
  state.hasSave = state.mapIndex > 0 || state.totalKills > 0;
}

// ---------- unit & map setup ----------

function makeUnit(side, kind, x, y) {
  const def = side === 'hero' ? HERO_CLASSES[kind] : ENEMY_TYPES[kind];
  const stats = side === 'hero' ? heroStats(kind, state.roster[kind]) : enemyStats(kind, state.mapIndex);
  const centre = tileCenter(x, y);
  const cooldowns = { summon: 0, slam: 0 };
  if (side === 'hero') for (const id of def.abilities) cooldowns[id] = 0;
  return {
    id: nextUnitId++, side, kind,
    name: side === 'hero' ? def.hero : def.name,
    x, y, px: centre.x, py: centre.y,
    hp: stats.maxHp, maxHp: stats.maxHp,
    atk: stats.atk, def: stats.def, mov: stats.mov,
    hit: stats.hit, crit: stats.crit,
    range: def.range,
    level: side === 'hero' ? state.roster[kind].level : 1,
    boss: !!def.boss,
    moved: false, acted: false, abilityUsed: false, bonusMov: 0, moveCap: null,
    status: freshStatus(), cooldowns,
    facing: side === 'hero' ? { x: 1, y: 0 } : { x: -1, y: 0 },
    flash: 0, dead: false, placed: false, preMove: null,
  };
}

function startMap(mapIndex) {
  state.mapIndex = mapIndex;
  state.map = buildMap(mapIndex);
  state.units = [];
  state.turn = 1;
  state.phase = 'player';
  state.mode = 'idle';
  state.abilityId = null;
  state.preview = null;
  state.abilityPreview = null;
  state.blastPreview = null;
  state.pushPreview = null;
  state.slamTelegraph = null;
  state.log = [];
  state.particles = [];
  state.floaters = [];
  state.projectiles = [];
  state.mapKills = 0;
  state.result = null;
  state.busy = false;
  HERO_ORDER.forEach((classId, i) => {
    const [x, y] = state.map.heroSpawns[i];
    state.units.push(makeUnit('hero', classId, x, y));
  });
  for (const [type, x, y] of state.map.enemySpawns) {
    state.units.push(makeUnit('enemy', type, x, y));
  }
  state.screen = 'battle';
  logBattle(state, `${state.map.name} — ${state.map.objectiveText}`, 'objective');
  logBattle(state, state.map.intro, 'system');
  showBanner(state.map.name.toUpperCase(), state.map.objectiveText, 2.0);
  announce(`${state.map.name}. ${state.map.objectiveText}`);
  const first = heroesAlive()[0];
  if (first) selectUnit(first);
  persist();
}

// ---------- selection & overlays ----------

function refreshOverlays() {
  const sel = selectedUnit();
  state.pathPreview = null;
  state.preview = null;
  state.blastPreview = null;
  state.pushPreview = null;
  if (!sel || sel.side !== 'hero' || state.phase !== 'player' || sel.acted) {
    state.moveFlood = null;
    state.threatFringe = null;
    state.strikeTargets = [];
    if (state.mode !== 'target-ability') state.targetTiles = null;
    return;
  }
  if (!sel.moved && state.mode !== 'target-ability') {
    state.moveFlood = computeMovementRange(state.map, state.units, sel);
    state.threatFringe = computeThreatFringe(state.map, state.units, sel, state.moveFlood);
  } else {
    state.moveFlood = null;
    state.threatFringe = new Map(attackTilesFrom(state.map, sel.x, sel.y, sel.range)
      .map((t) => [tileKey(t.x, t.y), t]));
  }
  state.strikeTargets = targetsInRange(state.units, sel)
    .filter((foe) => hasLineOfSight(state.map, sel.x, sel.y, foe.x, foe.y));
  updateHoverPreview();
}

function selectUnit(unit) {
  state.selectedId = unit ? unit.id : null;
  state.mode = 'idle';
  state.abilityId = null;
  state.targetTiles = null;
  state.abilityPreview = null;
  if (unit) {
    state.cursor = { x: unit.x, y: unit.y };
    sfx.select();
  }
  refreshOverlays();
}

/** Hover-driven previews: path, damage forecast, blast footprint, push arrow. */
function updateHoverPreview() {
  const sel = selectedUnit();
  state.pathPreview = null;
  state.preview = null;
  state.blastPreview = null;
  state.pushPreview = null;
  if (!state.hover || state.phase !== 'player') return;
  const { x, y } = state.hover;
  const hovered = unitAt(state.units, x, y);
  state.hoverUnitId = hovered ? hovered.id : null;
  if (!sel || sel.side !== 'hero' || sel.acted) return;

  if (state.mode === 'target-ability' && state.abilityId) {
    const ability = ABILITIES[state.abilityId];
    const valid = (state.targetTiles || []).some((t) => t.x === x && t.y === y);
    if (state.abilityId === 'fireball' || state.abilityId === 'volley') {
      state.blastPreview = { x, y };
      const caught = unitsInBlast(state.units, state.map, x, y, 'enemy').length;
      state.abilityPreview = {
        title: `${ability.name} — 3×3 blast`,
        body: valid
          ? `Catches ${caught} foe${caught === 1 ? '' : 's'}. ${state.abilityId === 'fireball' ? 'Survivors Burn ♨; forest torches away.' : '60% damage to each.'} Click to unleash.`
          : `Out of range (${ability.range[0]}–${ability.range[1]}). ${ability.desc}`,
      };
    } else if (state.abilityId === 'wave-push' && hovered && hovered.side === 'enemy' && valid) {
      const dest = pushDestination(state.map, state.units, sel, hovered);
      state.pushPreview = { ...dest, fromX: hovered.x, fromY: hovered.y };
      state.preview = previewDamage(state.map, sel, hovered, { bonusDamage: -3, noCounter: true, alwaysHit: true });
      state.abilityPreview = {
        title: 'Wave Push',
        body: dest.hazard === 'lava' ? 'Shoves them INTO LAVA: 8 damage + Burning ♨. Click!'
          : dest.hazard === 'water' ? 'Shoves them into deep water: 4 damage, washed ashore.'
            : dest.collided ? 'Blocked — collision for +3 damage.'
              : `Shoves ${hovered.name} ${dest.moved} tile${dest.moved === 1 ? '' : 's'} away.`,
      };
    } else if (hovered && valid) {
      if (ability.target === 'enemy') {
        state.preview = previewDamage(state.map, sel, hovered, { noCounter: true });
      }
      state.abilityPreview = { title: ability.name, body: `${ability.desc} Click ${hovered.name} to confirm.` };
    } else {
      state.abilityPreview = { title: ability.name, body: `${ability.desc} Choose a highlighted target · Esc cancels.` };
    }
    return;
  }

  if (hovered && hovered.side === 'enemy' &&
      state.strikeTargets.some((foe) => foe.id === hovered.id)) {
    state.preview = previewDamage(state.map, sel, hovered);
    return;
  }
  if (state.moveFlood && state.moveFlood.standing.has(tileKey(x, y)) &&
      !(x === sel.x && y === sel.y)) {
    state.pathPreview = reconstructPath(state.moveFlood, sel, x, y);
  }
}

// ---------- effects ----------

function spawnParticles(tileX, tileY, colors, count = 18, speed = 130) {
  const c = tileCenter(tileX, tileY);
  for (let i = 0; i < count; i++) {
    const a = state.rng() * Math.PI * 2;
    const v = speed * (0.35 + state.rng() * 0.85);
    state.particles.push({
      x: c.x, y: c.y - 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70,
      life: 0.55 + state.rng() * 0.5, maxLife: 1.0,
      size: 2 + state.rng() * 3.4, color: colors[i % colors.length],
    });
  }
}

function addFloater(unit, text, color, size = 25) {
  state.floaters.push({
    x: unit.px, y: unit.py - 40, text, color, size, life: 1.25, vy: -42,
  });
}

async function animateMoveAlongPath(unit, path) {
  for (let i = 1; i < path.length; i++) {
    const from = { x: unit.px, y: unit.py };
    const to = tileCenter(path[i].x, path[i].y);
    unit.facing = cardinalFacing(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y, unit.facing);
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      unit.px = from.x + (to.x - from.x) * (s / steps);
      unit.py = from.y + (to.y - from.y) * (s / steps) - Math.sin((s / steps) * Math.PI) * 5;
      await sleep(17);
    }
    sfx.step();
  }
  const centre = tileCenter(unit.x, unit.y);
  unit.px = centre.x; unit.py = centre.y;
}

async function slideUnitTo(unit, x, y, ms = 240) {
  const from = { x: unit.px, y: unit.py };
  const to = tileCenter(x, y);
  const steps = Math.max(4, Math.round(ms / 17));
  for (let s = 1; s <= steps; s++) {
    unit.px = from.x + (to.x - from.x) * (s / steps);
    unit.py = from.y + (to.y - from.y) * (s / steps);
    await sleep(17);
  }
  unit.x = x; unit.y = y;
  unit.px = to.x; unit.py = to.y;
}

async function lungeAt(unit, target) {
  const home = { x: unit.px, y: unit.py };
  const dx = clamp((target.px - unit.px) * 0.32, -26, 26);
  const dy = clamp((target.py - unit.py) * 0.32, -18, 18);
  for (let s = 1; s <= 5; s++) {
    unit.px = home.x + dx * (s / 5); unit.py = home.y + dy * (s / 5);
    await sleep(16);
  }
  for (let s = 4; s >= 0; s--) {
    unit.px = home.x + dx * (s / 5); unit.py = home.y + dy * (s / 5);
    await sleep(16);
  }
  unit.px = home.x; unit.py = home.y;
}

async function fireProjectile(from, to, color, kind = 'arrow') {
  const proj = {
    x: from.px, y: from.py - 30, tx: to.px, ty: to.py - 26,
    t: 0, dur: 0.3, color, kind,
  };
  state.projectiles.push(proj);
  await sleep(300);
  state.projectiles = state.projectiles.filter((p) => p !== proj);
}

// ---------- combat resolution ----------

function awardHeroXp(hero, amount, why) {
  const entry = state.roster[hero.kind];
  if (awardXp(entry, amount)) {
    hero.level = entry.level;
    hero.atk += 1;
    hero.maxHp += 3;
    hero.hp = Math.min(hero.maxHp, hero.hp + 6);
    addFloater(hero, `LEVEL ${entry.level}!`, '#e8b8ff', 27);
    logBattle(state, `${hero.name} reaches level ${entry.level}! (+1 ATK, +3 HP)`, 'system');
    sfx.levelUp();
    spawnParticles(hero.x, hero.y, ['#c77dff', '#ffd94d', '#8fe3f2'], 22);
  } else if (why) {
    logBattle(state, `${hero.name} +${amount} XP (${why})`, 'system');
  }
}

/** Apply damage through shield; handles death, kill credit and objective checks. */
function applyDamage(target, amount, source, label = '') {
  if (target.dead || amount <= 0) return false;
  const { through, absorbed } = absorbWithShield(target, amount);
  target.hp -= through;
  target.flash = 1;
  if (absorbed > 0) addFloater(target, `⛨-${absorbed}`, '#7ec8ff', 19);
  if (through > 0) addFloater(target, `-${through}${label}`, target.side === 'hero' ? '#ff8a7a' : '#ffd94d', 27);
  spawnParticles(target.x, target.y,
    target.side === 'hero' ? ['#ff8a7a', '#ffd94d'] : ['#ffb03c', '#ff7a2a', '#ffe9a8'], 14);
  if (target.hp <= 0) {
    target.hp = 0;
    target.dead = true;
    target.acted = true;
    spawnParticles(target.x, target.y, ['#f5eedd', '#ffb03c', '#8d7fa8'], 30, 170);
    addFloater(target, target.boss ? 'WARDEN SHATTERED!' : 'FELLED!', '#ff5a4d', 26);
    logBattle(state, `${target.name} is felled!`, 'kill');
    sfx.death();
    if (target.side === 'enemy') {
      state.mapKills += 1;
      state.totalKills += 1;
      state.coins += COMBAT.killCoins;
      if (source && source.side === 'hero') awardHeroXp(source, COMBAT.killXp, 'kill');
    }
    return true;
  }
  return false;
}

function healUnit(target, amount, source) {
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  addFloater(target, `+${healed} HP`, '#8ff2b0', 25);
  spawnParticles(target.x, target.y, ['#8ff2b0', '#d8ffe2', '#7ee8ff'], 18, 80);
  sfx.heal();
  if (source && source.side === 'hero' && source.id !== target.id) {
    awardHeroXp(source, COMBAT.healXp, 'heal');
  }
  return healed;
}

/**
 * One attack, resolved against the exact preview the player saw: hit roll, crit roll,
 * mark detonation, backstab, miss-with-a-reason, and the counterattack coming back.
 */
async function doAttack(attacker, defender, opts = {}) {
  const preview = previewDamage(state.map, attacker, defender, opts);
  attacker.facing = cardinalFacing(defender.x - attacker.x, defender.y - attacker.y, attacker.facing);
  logBattle(state, forecastLine(preview, attacker, defender),
    attacker.side === 'hero' ? 'hero' : 'enemy');
  const ranged = manhattan(attacker.x, attacker.y, defender.x, defender.y) > 1;
  if (attacker.kind === 'longbow' || attacker.kind === 'archer') sfx.bow();
  else if (attacker.kind === 'pyromancer' || attacker.kind === 'hexer' || attacker.kind === 'summoner') sfx.fire();
  else sfx.sword();
  if (ranged) {
    await fireProjectile(attacker, defender,
      attacker.kind === 'pyromancer' ? '#ff7a2a' : attacker.kind === 'hexer' ? '#b06ee8' : '#ffe9a8',
      attacker.kind === 'pyromancer' ? 'fire' : 'arrow');
  } else {
    await lungeAt(attacker, defender);
  }
  const roll = state.rng() * 100;
  if (roll >= preview.hit) {
    const reason = preview.coverReason
      ? `MISS — ${preview.coverReason} +${preview.coverAmount}%`
      : 'MISS — slipped aside';
    addFloater(defender, reason, '#ffd94d', preview.coverReason ? 21 : 24);
    logBattle(state, `${attacker.name} → ${defender.name}: ${reason} (needed ${preview.hit}%)`, 'miss');
    sfx.miss();
    return { hit: false };
  }
  const crit = state.rng() * 100 < preview.crit;
  const damage = crit ? preview.critDamage : preview.damage;
  if (defender.status.mark > 0) {
    defender.status.mark = 0;
    addFloater(defender, '◎ MARK DETONATED +5', '#ffd94d', 20);
    logBattle(state, `The mark on ${defender.name} detonates!`, 'hero');
  }
  if (preview.backstab) addFloater(defender, 'BACKSTAB!', '#e8b8ff', 22);
  if (crit) { sfx.crit(); state.shake = Math.max(state.shake, 5); } else sfx.hit();
  const died = applyDamage(defender, damage, attacker, crit ? ' CRIT!' : '');
  logBattle(state, `${attacker.name} hits ${defender.name} for ${damage}${crit ? ' (CRIT)' : ''}`,
    attacker.side === 'hero' ? 'hero' : 'enemy');
  if (opts.poison && !died) {
    applyStatus(defender, 'poison', 3);
    addFloater(defender, 'POISONED ☠', '#7ee06e', 20);
    logBattle(state, `${defender.name} is Poisoned ☠`, 'enemy');
  }
  if (opts.burn && !died) applyStatus(defender, 'burn', 2);
  if (attacker.side === 'hero' && !died) awardHeroXp(attacker, COMBAT.hitXp);
  // Counterattack, exactly as previewed.
  if (!died && preview.counter && !opts.noCounter) {
    await sleep(260);
    logBattle(state, `${defender.name} counters!`, defender.side === 'hero' ? 'hero' : 'enemy');
    await doAttack(defender, attacker, { noCounter: true, isCounter: true });
  }
  return { hit: true, died };
}

function checkBattleEnd() {
  if (state.screen !== 'battle' || state.result) return true;
  const objective = state.map.objective;
  let won = false;
  if (objective === 'rout' && foesAlive().length === 0) won = true;
  if (objective === 'boss' && !state.units.some((u) => u.boss && !u.dead)) won = true;
  if (won) { void winMap(); return true; }
  if (heroesAlive().length === 0) { void loseMap(); return true; }
  return false;
}

async function winMap() {
  const alive = heroesAlive().length;
  const rewards = mapRewards(state.map, state.turn, alive, 6);
  state.coins += rewards.coins;
  state.totalTurns += state.turn;
  state.result = { stars: rewards.stars, coins: rewards.coins, turns: state.turn, alive, kills: state.mapKills };
  await sleep(650);
  sfx.fanfare();
  if (state.mapIndex >= 5) {
    state.finished = true;
    state.screen = 'campaign-win';
  } else {
    state.screen = 'victory';
  }
  announce('Victory!');
  persist();
}

async function loseMap() {
  state.result = { turns: state.turn, kills: state.mapKills };
  await sleep(650);
  sfx.defeat();
  state.screen = 'defeat';
  announce('The company falls.');
}

function finishHeroAction(unit) {
  unit.acted = true;
  unit.bonusMov = 0;
  unit.moveCap = null;
  state.mode = 'idle';
  state.abilityId = null;
  state.targetTiles = null;
  state.abilityPreview = null;
  // Seize: ending any hero action on the beacon claims it.
  if (state.map.objective === 'seize' &&
      terrainAt(state.map, unit.x, unit.y).objective && !state.result) {
    logBattle(state, `${unit.name} seizes the beacon ★!`, 'objective');
    spawnParticles(unit.x, unit.y, ['#ffd94d', '#fff6d8', '#8fe3f2'], 36, 180);
    void winMap();
    return;
  }
  if (checkBattleEnd()) return;
  const next = nextReadyHero(state.units, unit.id);
  if (next) selectUnit(next);
  else {
    selectUnit(unit);
    logBattle(state, 'All heroes have acted — END TURN when ready [E]', 'system');
  }
}

// ---------- abilities ----------

function beginAbilityTargeting(unit, abilityId) {
  const ability = ABILITIES[abilityId];
  if (!unit || unit.acted || unit.abilityUsed || (unit.cooldowns[abilityId] || 0) > 0) return;
  if (ability.target === 'self') {
    if (abilityId === 'cleave' &&
        !foesAlive().some((f) => manhattan(unit.x, unit.y, f.x, f.y) === 1)) {
      // No adjacent foe: refuse without spending the action or the cooldown.
      state.abilityPreview = { title: 'Cleave', body: 'No foe is adjacent — Cleave not spent. Move beside a foe first.' };
      logBattle(state, 'Cleave needs an adjacent foe — not spent.', 'miss');
      return;
    }
    void applyAbility(unit, abilityId, { x: unit.x, y: unit.y }, null);
    return;
  }
  state.mode = 'target-ability';
  state.abilityId = abilityId;
  state.moveFlood = null;
  state.threatFringe = null;
  const tiles = [];
  if (ability.target === 'enemy') {
    for (const foe of foesAlive()) {
      const d = manhattan(unit.x, unit.y, foe.x, foe.y);
      if (d >= ability.range[0] && d <= ability.range[1] &&
          hasLineOfSight(state.map, unit.x, unit.y, foe.x, foe.y)) {
        tiles.push({ x: foe.x, y: foe.y });
      }
    }
  } else if (ability.target === 'ally') {
    for (const ally of heroesAlive()) {
      const d = manhattan(unit.x, unit.y, ally.x, ally.y);
      if (d >= ability.range[0] && d <= ability.range[1]) tiles.push({ x: ally.x, y: ally.y });
    }
  } else { // tile
    for (const t of attackTilesFrom(state.map, unit.x, unit.y, ability.range)) {
      const terrain = terrainAt(state.map, t.x, t.y);
      if (abilityId === 'ignite' && terrain.id !== 'forest') continue;
      if (abilityId === 'shadowstep' && (!terrain.passable || unitAt(state.units, t.x, t.y))) continue;
      if (!hasLineOfSight(state.map, unit.x, unit.y, t.x, t.y)) continue;
      tiles.push(t);
    }
  }
  state.targetTiles = tiles;
  state.abilityPreview = { title: ability.name, body: `${ability.desc} Choose a highlighted target · Esc cancels.` };
  sfx.select();
  updateHoverPreview();
}

async function applyAbility(unit, abilityId, tile, targetUnit) {
  if (state.busy) return;
  if (abilityId === 'cleave' &&
      !foesAlive().some((f) => manhattan(unit.x, unit.y, f.x, f.y) === 1)) {
    logBattle(state, 'Cleave needs an adjacent foe — not spent.', 'miss');
    return;
  }
  state.busy = true;
  const ability = ABILITIES[abilityId];
  unit.cooldowns[abilityId] = ability.cooldown + 1; // decremented at next phase start
  unit.abilityUsed = true;
  state.mode = 'idle';
  state.abilityId = null;
  state.targetTiles = null;
  state.blastPreview = null;
  state.pushPreview = null;
  state.abilityPreview = null;
  logBattle(state, `${unit.name} uses ${ability.name}!`, 'hero');

  if (abilityId === 'cleave') {
    sfx.sword();
    const foes = foesAlive().filter((f) => manhattan(unit.x, unit.y, f.x, f.y) === 1);
    for (const foe of foes) await doAttack(unit, foe, { noCounter: true });
    if (!foes.length) logBattle(state, 'Cleave swings at empty air.', 'miss');
  } else if (abilityId === 'rally') {
    sfx.horn();
    for (const ally of heroesAlive()) {
      if (ally.id !== unit.id && manhattan(unit.x, unit.y, ally.x, ally.y) <= 2 && !ally.acted) {
        ally.bonusMov += 2;
        if (ally.moved) {
          // Already moved: Rally grants exactly 2 extra tiles, never a second full move.
          ally.moved = false;
          ally.moveCap = (ally.moveCap || 0) + 2;
        }
        addFloater(ally, '+2 MOV ⚑', '#8fe3f2', 21);
      }
    }
    spawnParticles(unit.x, unit.y, ['#ffd94d', '#8fe3f2'], 20, 100);
  } else if (abilityId === 'piercing-shot') {
    sfx.bow();
    const line = piercingLine(unit, targetUnit);
    const keys = new Set(line.map((t) => tileKey(t.x, t.y)));
    const foes = foesAlive().filter((f) => keys.has(tileKey(f.x, f.y)));
    await fireProjectile(unit, targetUnit, '#ffe9a8');
    for (const foe of foes) {
      applyDamage(foe, Math.max(1, unit.atk + 2 - foe.def), unit, ' PIERCED');
      logBattle(state, `Piercing Shot spears ${foe.name}!`, 'hero');
    }
    awardHeroXp(unit, COMBAT.hitXp);
  } else if (abilityId === 'volley' || abilityId === 'fireball') {
    if (abilityId === 'fireball') { sfx.fire(); state.shake = Math.max(state.shake, 7); }
    else sfx.bow();
    const centre = tileCenter(tile.x, tile.y);
    await fireProjectile(unit, { px: centre.x, py: centre.y }, abilityId === 'fireball' ? '#ff7a2a' : '#ffe9a8',
      abilityId === 'fireball' ? 'fire' : 'arrow');
    spawnParticles(tile.x, tile.y,
      abilityId === 'fireball' ? ['#ff7a2a', '#ffd94d', '#ff5a2a'] : ['#ffe9a8', '#c9a86a'], 40, 190);
    for (const t of blastTiles(state.map, tile.x, tile.y, 1)) {
      if (abilityId === 'fireball' && state.map.tiles[t.y][t.x] === 'F') {
        state.map.tiles[t.y][t.x] = 'S';
        logBattle(state, 'The emberpines torch away — cover gone!', 'hero');
      }
    }
    const foes = unitsInBlast(state.units, state.map, tile.x, tile.y, 'enemy');
    for (const foe of foes) {
      const base = Math.max(1, unit.atk - foe.def);
      const damage = abilityId === 'fireball' ? base + 2 : Math.max(1, Math.round(base * 0.6));
      const died = applyDamage(foe, damage, unit, abilityId === 'fireball' ? ' BURNED' : '');
      if (abilityId === 'fireball' && !died) {
        applyStatus(foe, 'burn', 2);
        addFloater(foe, 'BURNING ♨', '#ff8a5c', 20);
      }
    }
    if (!foes.length) logBattle(state, `${ability.name} hits empty ground.`, 'miss');
    else awardHeroXp(unit, COMBAT.hitXp);
  } else if (abilityId === 'ignite') {
    sfx.fire();
    state.map.tiles[tile.y][tile.x] = 'S';
    spawnParticles(tile.x, tile.y, ['#ff7a2a', '#ffd94d', '#8d7fa8'], 36, 160);
    const occupant = unitAt(state.units, tile.x, tile.y);
    logBattle(state, 'Ilsa ignites the forest — cover burned away!', 'hero');
    if (occupant && occupant.side === 'enemy') {
      applyStatus(occupant, 'burn', 2);
      applyDamage(occupant, 6, unit, ' SCORCHED');
    }
  } else if (abilityId === 'wave-push') {
    sfx.wave();
    const victim = targetUnit;
    const dest = pushDestination(state.map, state.units, unit, victim);
    applyDamage(victim, Math.max(1, unit.atk - victim.def - 3), unit); // exactly the previewed number
    if (!victim.dead) {
      const home = { x: victim.x, y: victim.y };
      await slideUnitTo(victim, dest.x, dest.y, 260);
      if (dest.hazard === 'lava') {
        spawnParticles(dest.x, dest.y, ['#ff7a2a', '#ffd94d'], 34, 180);
        addFloater(victim, 'INTO LAVA! +8', '#ff5a2a', 24);
        logBattle(state, `${victim.name} is shoved into lava — 8 damage + Burning!`, 'hero');
        applyStatus(victim, 'burn', 2);
        applyDamage(victim, COMBAT.lavaDamage, unit);
        if (!victim.dead) await slideUnitTo(victim, home.x, home.y, 200);
      } else if (dest.hazard === 'water') {
        spawnParticles(dest.x, dest.y, ['#7ee8ff', '#d8f6ff'], 30, 150);
        addFloater(victim, 'INTO WATER! +4', '#7ee8ff', 23);
        logBattle(state, `${victim.name} is washed into deep water — 4 damage!`, 'hero');
        applyDamage(victim, COMBAT.waterDamage, unit);
        if (!victim.dead) await slideUnitTo(victim, home.x, home.y, 200);
      } else if (dest.collided) {
        state.shake = Math.max(state.shake, 4);
        addFloater(victim, 'SLAMMED +3', '#ffd94d', 21);
        applyDamage(victim, 3, unit);
      }
    }
    awardHeroXp(unit, COMBAT.hitXp);
  } else if (abilityId === 'mend') {
    const ally = targetUnit || unit;
    healUnit(ally, 12, unit);
    applyStatus(ally, 'shield', 6);
    addFloater(ally, '⛨ SHIELD 6', '#7ec8ff', 20);
    logBattle(state, `${unit.name} mends ${ally.name} (+12 HP, shield 6)`, 'heal');
  } else if (abilityId === 'taunt') {
    sfx.horn();
    applyStatus(unit, 'taunt', 1);
    addFloater(unit, 'TAUNT ⚑', '#ffb03c', 25);
    spawnParticles(unit.x, unit.y, ['#ffb03c', '#ffd94d'], 20, 110);
    logBattle(state, `${unit.name} taunts the host — foes must come through him!`, 'hero');
  } else if (abilityId === 'bulwark') {
    sfx.horn();
    for (const ally of heroesAlive()) {
      if (manhattan(unit.x, unit.y, ally.x, ally.y) <= 1) {
        applyStatus(ally, 'shield', 8);
        addFloater(ally, '⛨ SHIELD 8', '#7ec8ff', 20);
      }
    }
    logBattle(state, 'Bulwark shields the line ⛨', 'hero');
  } else if (abilityId === 'mark') {
    sfx.select();
    applyStatus(targetUnit, 'mark', 2);
    addFloater(targetUnit, '◎ MARKED', '#ffd94d', 24);
    spawnParticles(targetUnit.x, targetUnit.y, ['#ffd94d'], 12, 70);
    logBattle(state, `${unit.name} marks ${targetUnit.name} — next hit +5 ◎`, 'hero');
  } else if (abilityId === 'shadowstep') {
    spawnParticles(unit.x, unit.y, ['#c77dff', '#3c2060'], 22, 110);
    unit.x = tile.x; unit.y = tile.y;
    const centre = tileCenter(tile.x, tile.y);
    unit.px = centre.x; unit.py = centre.y;
    unit.moved = true;
    spawnParticles(tile.x, tile.y, ['#c77dff', '#e8b8ff'], 22, 110);
    logBattle(state, `${unit.name} shadowsteps — and may still strike!`, 'hero');
    state.busy = false;
    refreshOverlays();
    return; // shadowstep does not end the hero's action
  }
  state.busy = false;
  if (!checkBattleEnd()) finishHeroAction(unit);
}

// ---------- player actions ----------

async function moveSelectedTo(tile) {
  const sel = selectedUnit();
  if (!sel || sel.moved || state.busy) return;
  const flood = state.moveFlood;
  if (!flood || !flood.standing.has(tileKey(tile.x, tile.y))) return;
  if (tile.x === sel.x && tile.y === sel.y) return;
  state.busy = true;
  sel.preMove = { x: sel.x, y: sel.y, bonusMov: sel.bonusMov, moveCap: sel.moveCap };
  const path = reconstructPath(flood, sel, tile.x, tile.y);
  sel.x = tile.x; sel.y = tile.y;
  sel.facing = cardinalFacing(tile.x - sel.preMove.x, tile.y - sel.preMove.y, sel.facing);
  await animateMoveAlongPath(sel, path);
  sel.moved = true;
  sel.moveCap = null;
  sel.bonusMov = 0;
  state.mode = 'moved';
  state.busy = false;
  const terrain = terrainAt(state.map, sel.x, sel.y);
  if (terrain.objective) logBattle(state, `${sel.name} stands on the beacon — act or Wait to seize ★`, 'objective');
  else if (terrain.cover) logBattle(state, `${sel.name} takes cover (${terrain.name}, +${terrain.cover}% evasion)`, 'hero');
  refreshOverlays();
}

async function attackSelectedTarget(foe) {
  const sel = selectedUnit();
  if (!sel || sel.acted || state.busy) return;
  state.busy = true;
  state.preview = null;
  await doAttack(sel, foe);
  state.busy = false;
  if (!checkBattleEnd()) finishHeroAction(sel);
}

function waitSelected() {
  const sel = selectedUnit();
  if (!sel || sel.acted || state.busy || state.phase !== 'player') return;
  logBattle(state, `${sel.name} waits${terrainAt(state.map, sel.x, sel.y).cover ? ' in cover' : ''}.`, 'hero');
  finishHeroAction(sel);
}

function usePotion() {
  const sel = selectedUnit();
  if (!sel || sel.side !== 'hero' || sel.acted || state.potions <= 0 || state.busy) return;
  if (sel.hp >= sel.maxHp) {
    logBattle(state, `${sel.name} is at full HP — potion not spent.`, 'miss');
    return;
  }
  state.potions -= 1;
  healUnit(sel, 14, null);
  logBattle(state, `${sel.name} drinks a Healing Draught (+14 HP). Potions left: ${state.potions}`, 'heal');
  persist();
}

// ---------- phases ----------

function tickSideStatus(side) {
  for (const unit of state.units) {
    if (unit.dead || unit.side !== side) continue;
    for (const event of tickStatusEffects(unit)) {
      const label = event.kind === 'burn' ? 'Burning ♨' : 'Poisoned ☠';
      addFloater(unit, `${label} -${event.damage}`, event.kind === 'burn' ? '#ff8a5c' : '#7ee06e', 20);
      logBattle(state, `${unit.name} suffers ${label} (-${event.damage})`,
        side === 'hero' ? 'enemy' : 'hero');
      applyDamage(unit, event.damage, null);
    }
  }
}

async function runEnemyPhase() {
  state.phase = 'enemy';
  state.preview = null;
  state.moveFlood = null;
  state.threatFringe = null;
  state.strikeTargets = [];
  showBanner('ENEMY TURN', 'The Ashen Host moves', 1.3);
  sfx.horn();
  logBattle(state, `— Enemy turn ${state.turn} —`, 'enemy');
  await sleep(750);
  for (const foe of foesAlive()) {
    if (state.result || state.screen !== 'battle') return;
    if (foe.dead) continue;
    state.activeUnitId = foe.id;
    for (const key of Object.keys(foe.cooldowns)) foe.cooldowns[key] = Math.max(0, foe.cooldowns[key] - 1);
    if (foe.status.stun > 0) {
      foe.status.stun -= 1;
      addFloater(foe, 'STUNNED ✶', '#ffe97a', 22);
      logBattle(state, `${foe.name} is stunned and loses its turn!`, 'hero');
      await sleep(420);
      continue;
    }
    const plan = planEnemyAction(state, foe);
    if (plan.moveTo && (plan.moveTo.x !== foe.x || plan.moveTo.y !== foe.y) && plan.flood) {
      const path = reconstructPath(plan.flood, foe, plan.moveTo.x, plan.moveTo.y);
      foe.x = plan.moveTo.x; foe.y = plan.moveTo.y;
      await animateMoveAlongPath(foe, path);
    }
    if (plan.kind === 'attack' || plan.kind === 'poison') {
      const target = unitById(plan.targetId);
      if (target && !target.dead) {
        await doAttack(foe, target, { poison: plan.kind === 'poison' });
      }
    } else if (plan.kind === 'summon') {
      foe.cooldowns.summon = 2;
      const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => ({ x: foe.x + dx, y: foe.y + dy }))
        .find((t) => terrainAt(state.map, t.x, t.y).passable && !unitAt(state.units, t.x, t.y));
      if (spot) {
        const imp = makeUnit('enemy', 'imp', spot.x, spot.y);
        state.units.push(imp);
        spawnParticles(spot.x, spot.y, ['#e84d6e', '#ffb0c0'], 26, 130);
        addFloater(imp, 'SUMMONED!', '#ff8aa8', 21);
        logBattle(state, `${foe.name} summons an Ash Imp! Kill the summoner!`, 'enemy');
        sfx.fire();
      }
      await sleep(420);
    } else if (plan.kind === 'slam') {
      foe.cooldowns.slam = 2;
      state.slamTelegraph = plan.tile;
      logBattle(state, 'MAGMA WARDEN winds up a slam — clear the red tiles!', 'enemy');
      sfx.horn();
      await sleep(620);
      state.slamTelegraph = null;
      state.shake = 9;
      sfx.fire();
      spawnParticles(plan.tile.x, plan.tile.y, ['#ff7a2a', '#ffd94d', '#ff5a2a'], 46, 210);
      for (const hero of unitsInBlast(state.units, state.map, plan.tile.x, plan.tile.y, 'hero')) {
        const died = applyDamage(hero, Math.max(2, foe.atk - hero.def), foe, ' SLAMMED');
        if (!died) applyStatus(hero, 'burn', 2);
      }
      await sleep(380);
    } else {
      await sleep(180);
    }
    foe.acted = true;
    if (checkBattleEnd()) return;
    await sleep(140);
  }
  state.activeUnitId = null;
  await startPlayerTurn();
}

async function startPlayerTurn() {
  state.turn += 1;
  state.totalTurns += 0;
  if (state.map.objective === 'survive' && state.turn > state.map.surviveTurns) {
    logBattle(state, 'The signal fires — the watch has held!', 'objective');
    await winMap();
    return;
  }
  state.phase = 'player';
  for (const hero of heroesAlive()) {
    hero.moved = false;
    hero.acted = false;
    hero.abilityUsed = false;
    hero.bonusMov = 0;
    hero.moveCap = null;
    hero.preMove = null;
    hero.status.taunt = 0;
    for (const key of Object.keys(hero.cooldowns)) {
      hero.cooldowns[key] = Math.max(0, hero.cooldowns[key] - 1);
    }
  }
  for (const foe of foesAlive()) foe.acted = false;
  tickSideStatus('hero');
  if (checkBattleEnd()) return;
  // Reinforcements arrive on schedule, announced, never silently.
  for (const wave of state.map.reinforcements) {
    if (wave.turn === state.turn && !unitAt(state.units, wave.x, wave.y)) {
      const foe = makeUnit('enemy', wave.type, wave.x, wave.y);
      state.units.push(foe);
      spawnParticles(wave.x, wave.y, ['#ffb08a', '#8d7fa8'], 24, 120);
      addFloater(foe, 'REINFORCEMENT!', '#ffb08a', 20);
      logBattle(state, `Reinforcement: ${foe.name} joins the host!`, 'enemy');
    }
  }
  if (state.map.objective === 'survive') {
    logBattle(state, `Hold! ${state.map.surviveTurns - state.turn + 1} turn(s) to survive.`, 'objective');
  }
  showBanner(`TURN ${state.turn}`, state.map.objectiveText, 1.25);
  logBattle(state, `— Your turn ${state.turn} —`, 'hero');
  const first = readyHeroes(state.units)[0];
  if (first) selectUnit(first);
  announce(`Turn ${state.turn}. ${state.map.objectiveText}`);
  persist();
}

async function endPlayerTurn() {
  if (state.phase !== 'player' || state.busy || state.result) return;
  state.busy = true;
  tickSideStatus('enemy');
  if (checkBattleEnd()) { state.busy = false; return; }
  await runEnemyPhase();
  state.busy = false;
}

// ---------- input ----------

function resetCampaign() {
  const fresh = freshCampaign();
  state.mapIndex = 0;
  state.coins = fresh.coins;
  state.potions = fresh.potions;
  state.roster = fresh.roster;
  state.totalKills = 0;
  state.totalTurns = 0;
  state.finished = false;
  state.hasSave = false;
  clearCampaign();
}

function handleButton(button) {
  if (!button || !button.enabled) return;
  startMusic();
  const id = button.id;
  if (id === 'help-close') { state.help = false; return; }
  if (id === 'help' || id === 'title-help') { state.help = true; sfx.select(); return; }
  if (id === 'mute') {
    state.muted = !state.muted;
    setMuted(state.muted);
    persist();
    return;
  }
  if (id === 'title-start') {
    if (state.hasSave && state.mapIndex > 0 && !state.finished) {
      state.screen = 'camp';
      state.campMessage = '';
    } else {
      if (state.finished) resetCampaign();
      startMap(state.mapIndex);
    }
    return;
  }
  if (id === 'title-new') { resetCampaign(); startMap(0); return; }
  if (id.startsWith('camp-hero-')) {
    state.campSelected = id.slice('camp-hero-'.length);
    sfx.select();
    return;
  }
  if (id.startsWith('shop-')) {
    const item = SHOP_ITEMS.find((i) => i.id === id.slice(5));
    const heroName = HERO_CLASSES[state.campSelected].hero;
    state.campMessage = buyShopItem(state, item, state.campSelected, heroName);
    sfx.coin();
    persist();
    return;
  }
  if (id === 'camp-march') { startMap(state.mapIndex); return; }
  if (id === 'victory-continue') {
    if (state.screen === 'campaign-win') {
      resetCampaign();
      state.screen = 'title';
    } else {
      state.mapIndex += 1;
      state.screen = 'camp';
      state.campMessage = '';
      persist();
    }
    return;
  }
  if (id === 'defeat-retry') { startMap(state.mapIndex); return; }
  if (id === 'defeat-title') { state.screen = 'title'; return; }
  if (state.screen !== 'battle' || state.phase !== 'player' || state.busy) return;
  const sel = selectedUnit();
  if (id === 'end-turn') void endPlayerTurn();
  else if (id === 'wait') waitSelected();
  else if (id === 'potion') usePotion();
  else if (id === 'attack' && sel) {
    state.mode = 'target-attack';
    state.abilityPreview = { title: 'Attack', body: 'Hover a foe ringed in red for the damage preview, click to strike. Esc cancels.' };
    sfx.select();
  } else if ((id === 'ability-0' || id === 'ability-1') && sel && sel.side === 'hero') {
    const abilityId = HERO_CLASSES[sel.kind].abilities[Number(id.slice(-1))];
    beginAbilityTargeting(sel, abilityId);
  }
}

function clickTile(tile) {
  if (state.screen !== 'battle' || state.phase !== 'player' || state.busy || state.result) return;
  startMusic();
  const sel = selectedUnit();
  const clicked = unitAt(state.units, tile.x, tile.y);

  if (state.mode === 'target-ability' && sel) {
    const valid = (state.targetTiles || []).some((t) => t.x === tile.x && t.y === tile.y);
    if (valid) {
      void applyAbility(sel, state.abilityId, tile, clicked);
      return;
    }
    if (clicked && clicked.side === 'hero' && !clicked.acted && clicked.id !== sel.id) {
      selectUnit(clicked);
      return;
    }
    logBattle(state, 'Not a valid target — highlighted tiles only. Esc cancels.', 'miss');
    return;
  }

  if (clicked && clicked.side === 'hero' && !clicked.acted) {
    selectUnit(clicked);
    return;
  }
  if (!sel || sel.side !== 'hero' || sel.acted) {
    if (clicked) { state.selectedId = clicked.id; refreshOverlays(); }
    return;
  }
  if (clicked && clicked.side === 'enemy' &&
      state.strikeTargets.some((foe) => foe.id === clicked.id)) {
    void attackSelectedTarget(clicked);
    return;
  }
  if (!sel.moved && state.moveFlood && state.moveFlood.standing.has(tileKey(tile.x, tile.y))) {
    void moveSelectedTo(tile);
    return;
  }
  if (clicked && clicked.side === 'enemy') {
    const d = manhattan(sel.x, sel.y, clicked.x, clicked.y);
    logBattle(state, d < sel.range[0]
      ? `${clicked.name} is too close — ${sel.name}'s weapon needs range ${sel.range[0]}–${sel.range[1]}.`
      : `${clicked.name} is out of reach (range ${sel.range[0]}–${sel.range[1]}). Move closer first.`, 'miss');
    state.hoverUnitId = clicked.id;
  }
}

function cancelOrUndo() {
  const sel = selectedUnit();
  if (state.mode === 'target-ability' || state.mode === 'target-attack') {
    state.mode = sel && sel.moved ? 'moved' : 'idle';
    state.abilityId = null;
    state.targetTiles = null;
    state.abilityPreview = null;
    refreshOverlays();
    return;
  }
  if (sel && sel.moved && !sel.acted && sel.preMove && !state.busy) {
    sel.x = sel.preMove.x; sel.y = sel.preMove.y;
    const centre = tileCenter(sel.x, sel.y);
    sel.px = centre.x; sel.py = centre.y;
    sel.moved = false;
    sel.bonusMov = sel.preMove.bonusMov || 0;
    sel.moveCap = sel.preMove.moveCap ?? null;
    sel.preMove = null;
    state.mode = 'idle';
    logBattle(state, `${sel.name} steps back — move undone.`, 'system');
    refreshOverlays();
  }
}

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (FIELD.width / rect.width),
    y: (event.clientY - rect.top) * (FIELD.height / rect.height),
  };
}

canvas.addEventListener('mousemove', (event) => {
  const point = toLogical(event);
  state.mouse = point;
  if (state.screen === 'battle') {
    const tile = tileFromPixel(point.x, point.y);
    if (tile && (!state.hover || tile.x !== state.hover.x || tile.y !== state.hover.y)) {
      state.hover = tile;
      state.cursor = tile;
      state.usingKeyboard = false;
      updateHoverPreview();
    }
  }
});

canvas.addEventListener('click', (event) => {
  const point = toLogical(event);
  state.mouse = point;
  const button = buttonAt(getButtons(state), point.x, point.y);
  if (button) { handleButton(button); return; }
  const tile = tileFromPixel(point.x, point.y);
  if (tile) {
    state.hover = tile;
    state.cursor = tile;
    clickTile(tile);
  }
});

canvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  if (state.help) state.help = false;
  else cancelOrUndo();
});

window.addEventListener('keydown', (event) => {
  const action = keyAction(event);
  if (!action) return;
  if (['cursor-up', 'cursor-down', 'cursor-left', 'cursor-right', 'confirm', 'wait', 'next-hero'].includes(action)) {
    event.preventDefault();
  }
  startMusic();
  if (action === 'mute') { handleButton({ id: 'mute', enabled: true }); return; }
  if (action === 'help') { state.help = !state.help; return; }
  if (state.help) {
    if (action === 'cancel' || action === 'confirm') state.help = false;
    return;
  }
  if (state.screen === 'title' && action === 'confirm') {
    handleButton(getButtons(state)[0]);
    return;
  }
  if (state.screen !== 'battle') return;
  if (CURSOR_DELTAS[action]) {
    const [dx, dy] = CURSOR_DELTAS[action];
    state.cursor = {
      x: clamp(state.cursor.x + dx, 0, BOARD.cols - 1),
      y: clamp(state.cursor.y + dy, 0, BOARD.rows - 1),
    };
    state.hover = { ...state.cursor };
    state.usingKeyboard = true;
    updateHoverPreview();
    return;
  }
  if (state.phase !== 'player' || state.busy) return;
  const sel = selectedUnit();
  if (action === 'confirm') {
    state.hover = { ...state.cursor };
    clickTile(state.cursor);
  } else if (action === 'next-hero') {
    const next = nextReadyHero(state.units, state.selectedId);
    if (next) selectUnit(next);
  } else if (action === 'end-turn') void endPlayerTurn();
  else if (action === 'wait') waitSelected();
  else if (action === 'potion') usePotion();
  else if (action === 'cancel') cancelOrUndo();
  else if (action === 'attack') handleButton({ id: 'attack', enabled: true });
  else if ((action === 'ability-0' || action === 'ability-1') && sel && sel.side === 'hero') {
    beginAbilityTargeting(sel, HERO_CLASSES[sel.kind].abilities[Number(action.slice(-1))]);
  }
});

// ---------- rendering ----------

function resizeCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = Math.round(FIELD.width * scale * window.devicePixelRatio);
  canvas.height = Math.round(FIELD.height * scale * window.devicePixelRatio);
  canvas.style.width = `${Math.round(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.round(FIELD.height * scale)}px`;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function updateEffects(dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 260 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) {
    f.y += f.vy * dt;
    f.life -= dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const proj of state.projectiles) {
    proj.t += dt / proj.dur;
    const t = clamp(proj.t, 0, 1);
    proj.cx = proj.x + (proj.tx - proj.x) * t;
    proj.cy = proj.y + (proj.ty - proj.y) * t - Math.sin(t * Math.PI) * 46;
  }
  for (const unit of state.units) unit.flash = Math.max(0, (unit.flash || 0) - dt * 3.2);
  state.shake = Math.max(0, state.shake - dt * 26);
  if (state.bannerT > 0) state.bannerT -= dt;
}

function drawProjectiles() {
  for (const proj of state.projectiles) {
    const x = proj.cx ?? proj.x, y = proj.cy ?? proj.y;
    if (proj.kind === 'fire') {
      const g = ctx.createRadialGradient(x, y, 1, x, y, 17);
      g.addColorStop(0, '#ffd94d'); g.addColorStop(0.5, '#ff7a2a'); g.addColorStop(1, 'rgba(255,60,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.fill();
    } else {
      const angle = Math.atan2(proj.ty - proj.y, proj.tx - proj.x);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = proj.color;
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.fillStyle = '#f5eedd';
      ctx.beginPath(); ctx.moveTo(9, -3.4); ctx.lineTo(16, 0); ctx.lineTo(9, 3.4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
}

function drawBattleScene(time) {
  drawTopBar(ctx, state, time);
  drawBoard(ctx, state, time);
  drawBoardCompass(ctx);
  drawRangeOverlays(ctx, state, time);
  drawPathPreview(ctx, state, time);
  const sorted = [...state.units].sort((a, b) => (a.py - b.py) || (a.side === b.side ? 0 : a.side === 'enemy' ? -1 : 1));
  for (const unit of sorted) {
    drawUnit(ctx, unit, time, {
      selected: unit.id === state.selectedId,
      hovered: unit.id === state.hoverUnitId,
    });
  }
  drawTargetReticles(ctx, state, time);
  drawPushArrow(ctx, state);
  drawCursor(ctx, state, time);
  drawProjectiles();
  drawEffects(ctx, state);
  drawBossBar(ctx, state);
  drawSidePanel(ctx, state, time);
  drawFooter(ctx, state);
}

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  state.time += state.shotMode ? 0 : dt;
  const time = state.shotMode ? 2.35 : state.time;
  if (!state.shotMode) updateEffects(dt);
  const scaleX = canvas.width / FIELD.width;
  const scaleY = canvas.height / FIELD.height;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  if (state.shake > 0 && !state.shotMode) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawBackdrop(ctx, time, FIELD.width, FIELD.height);
  const buttons = getButtons(state);
  if (state.screen === 'title') {
    drawTitle(ctx, state, time);
  } else if (state.screen === 'camp') {
    drawCamp(ctx, state, time, buttons);
  } else {
    drawBattleScene(time);
    if (state.screen !== 'battle') drawResult(ctx, state, time);
  }
  drawButtons(ctx, state, buttons);
  if (state.screen === 'battle') drawBanner(ctx, state);
  if (state.help) {
    drawHelp(ctx, state);
    drawButtons(ctx, state, getButtons(state));
  }
  requestAnimationFrame(frame);
}

// ---------- boot ----------

const shot = params.get('shot');
if (shot) {
  setupShotScene(state, shot, { startMap, selectUnit, beginAbilityTargeting });
} else if (state.mapIndex > 0 && !state.finished && state.hasSave) {
  // Returning player: show the title with CONTINUE; the map behind it is their next one.
  state.map = buildMap(state.mapIndex);
}
announce('Cinderfall Tactics. Press Enter to begin the campaign.');
requestAnimationFrame(frame);

// Playtest / automation surface: the same actions a player can take, named.
window.__cinderfall = {
  state,
  startMap,
  selectUnit,
  clickTile,
  endPlayerTurn,
  beginAbilityTargeting,
  applyAbility,
  attackSelectedTarget,
  moveSelectedTo,
  waitSelected,
  usePotion,
  handleButton,
  getButtons: () => getButtons(state),
  unitByKind: (kind) => state.units.find((u) => u.kind === kind && !u.dead),
};
