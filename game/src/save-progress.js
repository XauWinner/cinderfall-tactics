// Campaign persistence in localStorage: which map you reached, the roster's levels and
// gear, coins, potions and the mute setting. No network, no account — the save is yours.
// A corrupt or hand-edited save must never brick the boot: every field is validated and
// clamped, and the roster is merged hero-by-hero over a fresh one.

import { SAVE_KEY, clamp } from './config.js';
import { HERO_ORDER, freshRoster, freshRosterEntry } from './unit-classes.js';

export function freshCampaign() {
  return {
    mapIndex: 0,
    coins: 120,
    potions: 2,
    roster: freshRoster(),
    totalKills: 0,
    totalTurns: 0,
    muted: false,
    finished: false,
  };
}

const num = (value, fallback, lo, hi) =>
  (typeof value === 'number' && Number.isFinite(value) ? clamp(Math.floor(value), lo, hi) : fallback);

function sanitizeRoster(saved) {
  const roster = {};
  for (const id of HERO_ORDER) {
    const entry = { ...freshRosterEntry() };
    const raw = saved && typeof saved === 'object' ? saved[id] : null;
    if (raw && typeof raw === 'object') {
      entry.level = num(raw.level, 1, 1, 20);
      entry.xp = num(raw.xp, 0, 0, 99);
      entry.gearAtk = num(raw.gearAtk, 0, 0, 20);
      entry.gearDef = num(raw.gearDef, 0, 0, 20);
      entry.gearMov = num(raw.gearMov, 0, 0, 5);
      entry.gearHp = num(raw.gearHp, 0, 0, 60);
      entry.gearCrit = num(raw.gearCrit, 0, 0, 60);
      entry.gearNames = Array.isArray(raw.gearNames)
        ? raw.gearNames.filter((n) => typeof n === 'string').slice(0, 8) : [];
    }
    roster[id] = entry;
  }
  return roster;
}

export function loadCampaign() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;
    const fresh = freshCampaign();
    return {
      mapIndex: num(data.mapIndex, 0, 0, 5),
      coins: num(data.coins, fresh.coins, 0, 99999),
      potions: num(data.potions, fresh.potions, 0, 99),
      roster: sanitizeRoster(data.roster),
      totalKills: num(data.totalKills, 0, 0, 99999),
      totalTurns: num(data.totalTurns, 0, 0, 99999),
      muted: data.muted === true,
      finished: data.finished === true,
    };
  } catch {
    return null;
  }
}

export function saveCampaign(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      mapIndex: state.mapIndex,
      coins: state.coins,
      potions: state.potions,
      roster: state.roster,
      totalKills: state.totalKills,
      totalTurns: state.totalTurns,
      muted: state.muted,
      finished: state.finished,
    }));
  } catch {
    // Storage can be unavailable (private mode); the campaign simply will not persist.
  }
}

export function clearCampaign() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* nothing to clear */ }
}
