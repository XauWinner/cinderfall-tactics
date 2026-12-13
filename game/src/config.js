// CINDERFALL TACTICS — every tuning number, layout rectangle and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size. Board: 13x9 tiles of 64px on the left,
// command panel on the right, turn-order strip across the top.

export const FIELD = { width: 1280, height: 720 };
export const BOARD = { x: 16, y: 92, cols: 13, rows: 9, tile: 64 };
BOARD.width = BOARD.cols * BOARD.tile;   // 832
BOARD.height = BOARD.rows * BOARD.tile;  // 576, so the board ends at y=668
export const PANEL = { x: 864, y: 92, width: 400, height: 576 };
export const TOPBAR = { x: 0, y: 0, width: 1280, height: 84 };
export const FOOTER_Y = 676;

export const SAVE_KEY = 'cinderfall-tactics.save.v1';
export const GAME_TITLE = 'CINDERFALL TACTICS';
export const GAME_TAGLINE = 'Six heroes. Six burning isles. Every tile is a decision.';

/** Combat constants shared by the preview, the resolver and the enemy AI. */
export const COMBAT = {
  critMultiplier: 1.6,
  backstabBonus: 4,        // extra damage when striking a unit from behind its facing
  markBonus: 5,            // extra damage when a marked unit is hit (the mark is spent)
  highlandHit: 10,         // accuracy bonus for attacking from highland
  highlandDamage: 1,
  forestCover: 20,         // evasion a forest grants its occupant
  ruinCover: 15,
  lavaDamage: 8,           // being pushed into lava
  waterDamage: 4,          // being pushed into deep water (and washed back out)
  burnDamage: 3,           // per turn while burning
  poisonDamage: 2,
  killXp: 34,
  hitXp: 12,
  healXp: 16,
  levelXp: 100,
  mapClearCoins: 140,
  killCoins: 18,
};

/** Palette: deep slate night, ember orange for the enemy, tide cyan for the heroes. */
export const PALETTE = {
  backdrop: '#14101e',
  backdrop2: '#241a33',
  panel: '#211a30',
  panelEdge: '#4a3a63',
  panelSoft: '#2b2140',
  text: '#f5eedd',
  muted: '#b8a888',
  faint: '#8d7fa8',
  hero: '#39c2d7',
  heroDark: '#16697a',
  enemy: '#ff7a3c',
  enemyDark: '#8f3410',
  gold: '#ffc94d',
  moveTile: 'rgba(64,170,255,0.15)',
  moveEdge: 'rgba(140,210,255,0.72)',
  attackTile: 'rgba(255,70,60,0.20)',
  attackEdge: 'rgba(255,120,100,0.95)',
  healTile: 'rgba(80,230,160,0.30)',
  pathLine: '#ffe9a8',
  hpGood: '#5ee06e',
  hpMid: '#ffc94d',
  hpLow: '#ff5a4d',
  gridLine: 'rgba(20,14,30,0.45)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = 'Georgia, "Times New Roman", serif';

/** Deterministic per-tile hash so procedural terrain texture never flickers between frames. */
export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

/** Small seeded RNG (mulberry32) so screenshot scenes and playtests are reproducible. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const tileKey = (x, y) => `${x},${y}`;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
