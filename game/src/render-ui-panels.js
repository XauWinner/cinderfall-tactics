// Interface panels: the turn-order strip, objective banner, selected-unit card, the
// damage-preview card, ability buttons, battle log, title, camp shop, help and result
// screens. Text is large and high-contrast — the whole game must read at thumbnail size.

import { FIELD, PANEL, PALETTE, FONT, FONT_DISPLAY, GAME_TITLE, GAME_TAGLINE, clamp } from './config.js';
import { HERO_CLASSES, HERO_ORDER, heroStats } from './unit-classes.js';
import { ENEMY_TYPES } from './enemy-roster.js';
import { ABILITIES } from './abilities-combos.js';
import { SHOP_ITEMS } from './camp-shop-progression.js';
import { CAMPAIGN_MAPS } from './campaign-maps.js';
import { buildTurnOrder, phaseLabel, readyHeroes } from './turn-order.js';
import { recentLog, LOG_COLORS } from './battle-log.js';
import { statusIcons } from './status-effects.js';
import { drawPortrait, drawFigure, unitDef } from './render-unit-sprites.js';
import { describeTerrain } from './terrain-and-maps.js';

export function panelBox(ctx, x, y, w, h, fill = PALETTE.panel) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x + 3, y + 5, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = 'rgba(201,168,106,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
}

function text(ctx, str, x, y, size, color = PALETTE.text, align = 'left', weight = 'bold', font = FONT) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxW, size, color, lineH = size + 5, align = 'left') {
  ctx.font = `bold ${size}px ${FONT}`;
  const words = str.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, ly, size, color, align);
      line = word; ly += lineH;
    } else line = trial;
  }
  if (line) text(ctx, line, x, ly, size, color, align);
  return ly;
}

function drawButton(ctx, b, hovered) {
  const { x, y, w, h } = b;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x + 2, y + 4, w, h);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (!b.enabled) { grad.addColorStop(0, '#332a44'); grad.addColorStop(1, '#28203a'); }
  else if (b.primary) { grad.addColorStop(0, hovered ? '#ffb03c' : '#f08c2a'); grad.addColorStop(1, '#c25e14'); }
  else if (b.active) { grad.addColorStop(0, '#2a7a94'); grad.addColorStop(1, '#1a5a70'); }
  else { grad.addColorStop(0, hovered ? '#4a3a68' : '#3c2f56'); grad.addColorStop(1, '#2c2144'); }
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = b.active ? '#7ee8ff' : b.primary ? '#ffd94d' : PALETTE.panelEdge;
  ctx.lineWidth = b.active || b.primary ? 2.6 : 1.8;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  const labelColor = b.enabled ? (b.primary ? '#2c1604' : PALETTE.text) : PALETTE.faint;
  if (b.sub) {
    text(ctx, b.label, x + w / 2, y + h / 2 - 2, b.labelSize || 18, labelColor, 'center');
    text(ctx, b.sub, x + w / 2, y + h / 2 + 17, 12.5, b.enabled ? (b.primary ? '#5e3410' : PALETTE.muted) : PALETTE.faint, 'center');
  } else {
    text(ctx, b.label, x + w / 2, y + h / 2 + (b.labelSize || 19) * 0.36, b.labelSize || 19, labelColor, 'center');
  }
}

/** Every clickable rectangle for the current screen — input and rendering share this. */
export function getButtons(state) {
  const buttons = [];
  if (state.help) {
    buttons.push({ id: 'help-close', x: 1010, y: 96, w: 150, h: 46, label: 'CLOSE ✕', enabled: true });
    return buttons;
  }
  if (state.screen === 'title') {
    const hasSave = state.hasSave;
    buttons.push({ id: 'title-start', x: 470, y: 496, w: 340, h: 62, primary: true, enabled: true,
      label: hasSave ? `▶ CONTINUE — MAP ${state.mapIndex + 1} OF 6` : '▶ BEGIN THE CAMPAIGN', labelSize: 21 });
    if (hasSave) buttons.push({ id: 'title-new', x: 470, y: 570, w: 164, h: 48, label: '↺ New game', enabled: true, labelSize: 17 });
    buttons.push({ id: 'title-help', x: hasSave ? 646 : 558, y: 570, w: 164, h: 48, label: '? How to play', enabled: true, labelSize: 17 });
    return buttons;
  }
  if (state.screen === 'camp') {
    HERO_ORDER.forEach((classId, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      buttons.push({ id: `camp-hero-${classId}`, x: 36 + col * 252, y: 150 + row * 196, w: 240, h: 184,
        label: '', enabled: true, card: classId, active: state.campSelected === classId });
    });
    SHOP_ITEMS.forEach((item, i) => {
      buttons.push({ id: `shop-${item.id}`, x: 812, y: 150 + i * 66, w: 432, h: 58,
        label: '', enabled: state.coins >= item.price, shop: item });
    });
    buttons.push({ id: 'camp-march', x: 812, y: 556, w: 432, h: 64, primary: true, enabled: true,
      label: `⚔ MARCH TO MAP ${state.mapIndex + 1} — ${CAMPAIGN_MAPS[state.mapIndex].name.split('· ')[1] || ''}`, labelSize: 20 });
    return buttons;
  }
  if (state.screen === 'battle') {
    const sel = state.units.find((u) => u.id === state.selectedId);
    const canAct = state.phase === 'player' && sel && !sel.acted && sel.side === 'hero';
    const abilities = sel && sel.side === 'hero' ? HERO_CLASSES[sel.kind].abilities : [];
    abilities.forEach((abilityId, i) => {
      const ab = ABILITIES[abilityId];
      const cd = sel.cooldowns[abilityId] || 0;
      buttons.push({
        id: `ability-${i}`, x: PANEL.x + 8 + i * 198, y: 368, w: 190, h: 58,
        label: `${ab.icon} ${ab.name} [${ab.key}]`,
        sub: cd > 0 ? `cooldown ${cd} turn${cd > 1 ? 's' : ''}` : ab.short,
        labelSize: 17, active: state.abilityId === abilityId,
        enabled: !!canAct && cd <= 0 && (abilityId !== 'cleave' ||
          state.units.some((u) => !u.dead && u.side === 'enemy' &&
            Math.abs(u.x - sel.x) + Math.abs(u.y - sel.y) === 1)),
      });
    });
    buttons.push({ id: 'attack', x: PANEL.x + 8, y: 432, w: 190, h: 50,
      label: '⚔ ATTACK', sub: sel ? `range ${sel.range[0]}–${sel.range[1]}` : '', labelSize: 18,
      enabled: !!canAct && (state.strikeTargets || []).length > 0, active: state.mode === 'target-attack' });
    buttons.push({ id: 'wait', x: PANEL.x + 206, y: 432, w: 190, h: 50,
      label: '✓ WAIT [Space]', sub: 'end this hero', labelSize: 18, enabled: !!canAct });
    buttons.push({ id: 'potion', x: PANEL.x + 8, y: 594, w: 150, h: 62,
      label: `✚ POTION ×${state.potions}`, sub: 'heal 14 [P]', labelSize: 17,
      enabled: state.phase === 'player' && state.potions > 0 && !!sel && sel.side === 'hero' && !sel.acted && sel.hp < sel.maxHp });
    buttons.push({ id: 'end-turn', x: PANEL.x + 166, y: 594, w: 230, h: 62, primary: true,
      label: 'END TURN ▶ [E]', labelSize: 21, enabled: state.phase === 'player' });
    buttons.push({ id: 'help', x: 1152, y: 10, w: 52, h: 34, label: '?', labelSize: 20, enabled: true });
    buttons.push({ id: 'mute', x: 1212, y: 10, w: 52, h: 34, label: state.muted ? '✕♪' : '♪', labelSize: 19, enabled: true });
    return buttons;
  }
  if (state.screen === 'victory' || state.screen === 'campaign-win') {
    buttons.push({ id: 'victory-continue', x: 490, y: 512, w: 300, h: 60, primary: true, enabled: true,
      label: state.screen === 'campaign-win' ? '▶ NEW CAMPAIGN' : '▶ TO THE CAMP', labelSize: 21 });
    return buttons;
  }
  if (state.screen === 'defeat') {
    buttons.push({ id: 'defeat-retry', x: 420, y: 500, w: 210, h: 58, primary: true, enabled: true, label: '↺ RETRY MAP', labelSize: 20 });
    buttons.push({ id: 'defeat-title', x: 650, y: 500, w: 210, h: 58, enabled: true, label: 'TITLE', labelSize: 20 });
    return buttons;
  }
  return buttons;
}

export function drawButtons(ctx, state, buttons) {
  for (const b of buttons) {
    if (b.card || b.shop) continue; // cards paint themselves
    const hovered = state.mouse && state.mouse.x >= b.x && state.mouse.x <= b.x + b.w &&
      state.mouse.y >= b.y && state.mouse.y <= b.y + b.h;
    drawButton(ctx, b, hovered);
  }
}

/** Top strip: map name, objective, turn counter, phase, and the turn-order portraits. */
export function drawTopBar(ctx, state, time) {
  ctx.fillStyle = 'rgba(24,16,38,0.92)';
  ctx.fillRect(0, 0, FIELD.width, 86);
  ctx.fillStyle = '#c9a86a';
  ctx.fillRect(0, 84, FIELD.width, 2.4);
  text(ctx, state.map.name.toUpperCase(), 18, 30, 19, PALETTE.gold, 'left', 'bold', FONT_DISPLAY);
  text(ctx, `◉ ${state.coins} coins · ✚ ${state.potions} potions`, 18, 54, 15, PALETTE.muted);
  // Objective, dead centre and unmissable.
  const obj = state.map.objectiveText;
  ctx.font = `bold 23px ${FONT}`;
  const ow = ctx.measureText(obj).width + 44;
  panelBox(ctx, FIELD.width / 2 - ow / 2, 6, ow, 40, '#2e1f14');
  text(ctx, `★ ${obj}`, FIELD.width / 2, 34, 23, '#ffd94d', 'center');
  text(ctx, `TURN ${state.turn}`, 1010, 32, 26, PALETTE.text, 'center');
  text(ctx, phaseLabel(state), 1010, 56, 14.5, state.phase === 'player' ? '#8fe3f2' : '#ffb08a', 'center');

  // Turn-order strip.
  ctx.fillStyle = 'rgba(43,33,64,0.95)';
  ctx.fillRect(12, 58, 112, 24);
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.4;
  ctx.strokeRect(12, 58, 112, 24);
  text(ctx, 'TURN ORDER', 20, 75, 13, PALETTE.muted);
  const order = buildTurnOrder(state.units);
  const size = 34, gap = 5;
  const startX = 218;
  order.forEach((unit, i) => {
    const x = startX + i * (size + gap);
    if (x + size > 1140) return;
    const active = unit.id === state.activeUnitId || unit.id === state.selectedId;
    drawPortrait(ctx, unit.kind, unit.side, x, 48, size, time, unit.acted);
    if (active) {
      ctx.strokeStyle = '#ffe97a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x + size / 2, 48 + size / 2, size / 2 + 2.5, 0, 7); ctx.stroke();
    }
    // Mini HP bar under each portrait.
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(x + 2, 80, size - 4, 4.6);
    const frac = clamp(unit.hp / unit.maxHp, 0, 1);
    ctx.fillStyle = frac > 0.5 ? PALETTE.hpGood : frac > 0.28 ? PALETTE.hpMid : PALETTE.hpLow;
    ctx.fillRect(x + 2, 80, (size - 4) * frac, 4.6);
  });
  const heroesLeft = state.units.filter((u) => u.side === 'hero' && !u.dead).length;
  const foesLeft = state.units.filter((u) => u.side === 'enemy' && !u.dead).length;
  text(ctx, `heroes ${heroesLeft} · foes ${foesLeft}`, 1258, 76, 14, PALETTE.muted, 'right');
}

function drawHpBar(ctx, x, y, w, unit, h = 16) {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
  ctx.fillStyle = '#3a1420';
  ctx.fillRect(x, y, w, h);
  const frac = clamp(unit.hp / unit.maxHp, 0, 1);
  ctx.fillStyle = frac > 0.55 ? PALETTE.hpGood : frac > 0.28 ? PALETTE.hpMid : PALETTE.hpLow;
  ctx.fillRect(x, y, w * frac, h);
  if (unit.status.shield > 0) {
    ctx.fillStyle = '#7ec8ff';
    ctx.fillRect(x, y, Math.min(w, (unit.status.shield / unit.maxHp) * w), 5);
  }
  text(ctx, `HP ${unit.hp} / ${unit.maxHp}${unit.status.shield ? `  ⛨${unit.status.shield}` : ''}`,
    x + w / 2, y + h - 3.5, 13.5, '#fff', 'center');
}

/** Right command panel: unit card, damage preview, abilities, log, end turn. */
export function drawSidePanel(ctx, state, time) {
  panelBox(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height);
  const sel = state.units.find((u) => u.id === state.selectedId) ||
    state.units.find((u) => u.id === state.hoverUnitId);
  const x = PANEL.x + 14;

  // --- Selected unit card ---
  if (sel) {
    const def = unitDef(sel);
    drawPortrait(ctx, sel.kind, sel.side, x, PANEL.y + 12, 82, time);
    const name = sel.side === 'hero' ? `${def.hero} · ${def.name}` : def.name;
    text(ctx, name, x + 96, PANEL.y + 34, sel.boss ? 23 : 21,
      sel.side === 'hero' ? '#8fe3f2' : '#ffb08a');
    text(ctx, sel.side === 'hero'
      ? `Lv ${sel.level} · ${def.role}`
      : def.blurb, x + 96, PANEL.y + 56, 14.5, PALETTE.muted);
    drawHpBar(ctx, x + 96, PANEL.y + 64, 262, sel);
    const icons = statusIcons(sel);
    if (icons) text(ctx, icons, x + 96, PANEL.y + 100, 16, '#ffe97a');
    if (sel.side === 'hero') {
      const entry = state.roster[sel.kind];
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x + 196, PANEL.y + 88, 162, 9);
      ctx.fillStyle = '#c77dff';
      ctx.fillRect(x + 196, PANEL.y + 88, 162 * clamp(entry.xp / 100, 0, 1), 9);
      text(ctx, `XP ${entry.xp}/100`, x + 196, PANEL.y + 112, 12.5, '#d8b8ff');
      if (entry.gearNames.length) {
        let gear = `⚒ ${entry.gearNames.join(' · ')}`;
        ctx.font = `bold 12px ${FONT}`;
        while (ctx.measureText(gear).width > 186 && gear.length > 4) gear = `${gear.slice(0, -2)}…`;
        text(ctx, gear, x, PANEL.y + 112, 12, PALETTE.muted);
      }
    }
    const stats = [
      ['⚔ ATK', sel.atk], ['⛨ DEF', sel.def], ['➤ MOV', sel.mov + (sel.bonusMov || 0)],
      ['◎ RNG', `${sel.range[0]}–${sel.range[1]}`], ['✦ CRIT', `${sel.crit}%`],
    ];
    stats.forEach(([label, value], i) => {
      const sx = x + i * 76;
      panelBox(ctx, sx, PANEL.y + 118, 70, 44, PALETTE.panelSoft);
      text(ctx, label, sx + 35, PANEL.y + 136, 12.5, PALETTE.muted, 'center');
      text(ctx, `${value}`, sx + 35, PANEL.y + 157, 19, PALETTE.text, 'center');
    });
  } else {
    text(ctx, 'Select a hero', x, PANEL.y + 44, 24, '#8fe3f2');
    wrapText(ctx, `${readyHeroes(state.units).length} heroes ready. Click one, or press Tab. Blue = move, red fringe = strike range.`,
      x, PANEL.y + 72, 368, 16, PALETTE.muted, 22);
  }

  // --- Damage preview card (the feel-and-polish centrepiece) ---
  const py = PANEL.y + 172;
  panelBox(ctx, PANEL.x + 8, py, PANEL.width - 16, 92, '#2a1830');
  if (state.preview) {
    const p = state.preview;
    const atk = state.units.find((u) => u.id === p.attackerId);
    const def = state.units.find((u) => u.id === p.defenderId);
    text(ctx, '⚔ DAMAGE PREVIEW', x, py + 24, 15, PALETTE.gold);
    text(ctx, `${atk.name} → ${def.name}`, x + 368, py + 24, 16, PALETTE.text, 'right');
    const cells = [
      ['DMG', `${p.damage}`, '#ff8a7a'],
      ['HIT', `${p.hit}%`, p.hit >= 80 ? '#8ff2b0' : p.hit >= 55 ? '#ffd94d' : '#ff8a7a'],
      ['CRIT', `${p.crit}% · ${p.critDamage}`, '#e8b8ff'],
      ['COUNTER', p.counter ? `${p.counter.damage} @ ${p.counter.hit}%` : 'none', '#ffb08a'],
    ];
    cells.forEach(([label, value, color], i) => {
      const cx = x + i * 94;
      text(ctx, label, cx, py + 46, 12.5, PALETTE.muted);
      text(ctx, value, cx, py + 72, i === 2 ? 19 : 24, color);
    });
    const note = [p.lethal ? '☠ LETHAL!' : '', ...p.notes].filter(Boolean).join(' · ') || 'clean shot, no modifiers';
    let noteSize = 13;
    ctx.font = `bold ${noteSize}px ${FONT}`;
    while (ctx.measureText(note).width > 368 && noteSize > 10) {
      noteSize -= 0.5;
      ctx.font = `bold ${noteSize}px ${FONT}`;
    }
    text(ctx, note, x, py + 90, noteSize, p.lethal ? '#ff5a4d' : '#ffd94d');
  } else if (state.abilityPreview) {
    text(ctx, `✦ ${state.abilityPreview.title}`, x, py + 26, 17, '#8fe3f2');
    wrapText(ctx, state.abilityPreview.body, x, py + 50, 368, 15.5, PALETTE.text, 21);
  } else {
    text(ctx, '◎ TACTICAL READOUT', x, py + 24, 15, PALETTE.gold);
    const hover = state.hover;
    const lines = [];
    if (hover) lines.push(describeTerrain(state.map, hover.x, hover.y));
    lines.push(state.map.intro);
    wrapText(ctx, lines.join(' '), x, py + 48, 368, 15, PALETTE.muted, 20);
  }

  // --- Battle log ---
  const ly = PANEL.y + 398;
  panelBox(ctx, PANEL.x + 8, ly, PANEL.width - 16, 96, '#191224');
  text(ctx, 'BATTLE LOG', x, ly + 19, 13, PALETTE.faint);
  recentLog(state, 4).forEach((entry, i) => {
    let str = entry.text;
    ctx.font = `normal 14.5px ${FONT}`;
    while (ctx.measureText(str).width > 368 && str.length > 4) str = `${str.slice(0, -2)}…`;
    text(ctx, str, x, ly + 40 + i * 18, 14.5, LOG_COLORS[entry.kind] || PALETTE.text, 'left', 'normal');
  });
}

/** Big boss HP bar under the objective banner, centred over the board. */
export function drawBossBar(ctx, state) {
  const boss = state.units.find((u) => u.boss && !u.dead);
  if (!boss || state.screen !== 'battle') return;
  const w = 440, x = 432 - w / 2, y = 96;
  panelBox(ctx, x, y, w, 34, '#2e1208');
  text(ctx, '♛ MAGMA WARDEN', x + 14, y + 22, 16, '#ffb08a');
  const bx = x + 186, bw = w - 186 - 76;
  ctx.fillStyle = '#3a1420';
  ctx.fillRect(bx, y + 9, bw, 16);
  const frac = clamp(boss.hp / boss.maxHp, 0, 1);
  const grad = ctx.createLinearGradient(bx, y, bx + bw, y);
  grad.addColorStop(0, '#ff5a2a'); grad.addColorStop(1, '#ffb03c');
  ctx.fillStyle = grad;
  ctx.fillRect(bx, y + 9, bw * frac, 16);
  ctx.strokeStyle = 'rgba(255,180,90,0.8)'; ctx.lineWidth = 1.4;
  ctx.strokeRect(bx, y + 9, bw, 16);
  text(ctx, `${boss.hp} / ${boss.maxHp}`, x + w - 12, y + 23, 17, '#ffd94d', 'right');
}

export function drawFooter(ctx, state) {
  ctx.fillStyle = 'rgba(24,16,38,0.92)';
  ctx.fillRect(0, 672, FIELD.width, 48);
  ctx.fillStyle = '#c9a86a';
  ctx.fillRect(0, 672, FIELD.width, 2);
  const hint = state.phase === 'enemy'
    ? 'The Ashen Host is moving — watch who they target, and why.'
    : 'Click hero → blue tile to move → hover a foe for the damage preview → click to strike · Tab next hero · 1/2 abilities · E end turn · H help · M mute';
  text(ctx, hint, FIELD.width / 2, 702, 16.5, PALETTE.muted, 'center', 'normal');
}

/** Phase / map banner that sweeps across the board centre. */
export function drawBanner(ctx, state) {
  if (!state.banner || state.bannerT <= 0) return;
  const alpha = clamp(state.bannerT / 0.5, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(16,10,26,0.78)';
  ctx.fillRect(0, 300, FIELD.width, 118);
  ctx.fillStyle = '#c9a86a';
  ctx.fillRect(0, 300, FIELD.width, 3);
  ctx.fillRect(0, 415, FIELD.width, 3);
  text(ctx, state.banner, FIELD.width / 2, 356, 52, '#ffd94d', 'center', 'bold', FONT_DISPLAY);
  if (state.bannerSub) text(ctx, state.bannerSub, FIELD.width / 2, 392, 20, PALETTE.text, 'center', 'normal');
  ctx.restore();
}

/** Title screen: the company lined up under the caldera, campaign nodes, feature list. */
export function drawTitle(ctx, state, time) {
  text(ctx, GAME_TITLE, FIELD.width / 2, 128, 84, '#ffd94d', 'center', 'bold', FONT_DISPLAY);
  text(ctx, GAME_TAGLINE, FIELD.width / 2, 166, 23, '#f5eedd', 'center', 'normal');
  text(ctx, 'A turn-based tactics campaign · 6 hero classes · 6 maps that end · combos, cover and counters',
    FIELD.width / 2, 196, 17, PALETTE.muted, 'center', 'normal');
  // Hero lineup.
  HERO_ORDER.forEach((classId, i) => {
    const cx = 340 + i * 120;
    const def = HERO_CLASSES[classId];
    drawFigure(ctx, classId, 'hero', cx, 356, 1.55, 1, time + i * 0.7);
    text(ctx, def.hero, cx, 386, 18, '#8fe3f2', 'center');
    text(ctx, def.name, cx, 408, 14.5, PALETTE.muted, 'center', 'normal');
  });
  // Campaign nodes.
  CAMPAIGN_MAPS.forEach((map, i) => {
    const cx = 290 + i * 140, cy = 452;
    if (i > 0) {
      ctx.strokeStyle = i <= state.mapIndex ? '#ffc94d' : '#4a3a63';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 140 + 22, cy); ctx.lineTo(cx - 22, cy); ctx.stroke();
    }
    ctx.fillStyle = i < state.mapIndex ? '#f08c2a' : i === state.mapIndex ? '#ffd94d' : '#332a44';
    ctx.beginPath(); ctx.arc(cx, cy, 21, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2.4; ctx.stroke();
    text(ctx, i < state.mapIndex ? '✓' : `${i + 1}`, cx, cy + 7, 19, '#2c1604', 'center');
    text(ctx, map.name.split('· ')[1], cx, cy + 42, 13.5, PALETTE.muted, 'center', 'normal');
  });
  text(ctx, 'Push foes into lava · ignite their forest cover · mark, then detonate · every attack previews its damage',
    FIELD.width / 2, 668, 16.5, '#ffd94d', 'center', 'normal');
}

/** Camp between maps: roster cards (click to choose who gets gear) + the shop. */
export function drawCamp(ctx, state, time, buttons) {
  text(ctx, '⛺ THE CAMP', 36, 62, 44, '#ffd94d', 'left', 'bold', FONT_DISPLAY);
  text(ctx, `Map ${state.mapIndex} cleared. Spend coins, then march on — levels and gear carry over.`,
    36, 94, 18, PALETTE.muted, 'left', 'normal');
  text(ctx, `◉ ${state.coins} coins`, 1244, 58, 28, PALETTE.gold, 'right');
  text(ctx, `✚ ${state.potions} potions`, 1244, 88, 18, PALETTE.muted, 'right');
  text(ctx, 'CHOOSE A HERO, THEN BUY GEAR FOR THEM →', 36, 128, 16, '#8fe3f2');

  for (const b of buttons) {
    if (b.card) {
      const classId = b.card;
      const def = HERO_CLASSES[classId];
      const entry = state.roster[classId];
      const stats = heroStats(classId, entry);
      panelBox(ctx, b.x, b.y, b.w, b.h, b.active ? '#2a3a4a' : PALETTE.panel);
      if (b.active) {
        ctx.strokeStyle = '#7ee8ff'; ctx.lineWidth = 3;
        ctx.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
      }
      drawFigure(ctx, classId, 'hero', b.x + 42, b.y + 106, 1.25, 1, time);
      text(ctx, `${def.hero}`, b.x + 96, b.y + 36, 23, '#8fe3f2');
      text(ctx, `${def.name} · Lv ${entry.level}`, b.x + 96, b.y + 59, 14.5, PALETTE.gold);
      text(ctx, `HP ${stats.maxHp} · ATK ${stats.atk} · DEF ${stats.def}`, b.x + 90, b.y + 82, 12.5, PALETTE.text);
      text(ctx, `MOV ${stats.mov} · CRIT ${stats.crit}%`, b.x + 90, b.y + 104, 12.5, PALETTE.text);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(b.x + 16, b.y + 122, b.w - 32, 10);
      ctx.fillStyle = '#c77dff';
      ctx.fillRect(b.x + 16, b.y + 122, (b.w - 32) * clamp(entry.xp / 100, 0, 1), 10);
      text(ctx, `XP ${entry.xp}/100`, b.x + 16, b.y + 150, 13.5, '#d8b8ff');
      const gear = entry.gearNames.length ? entry.gearNames.join(' · ') : 'no gear yet';
      text(ctx, gear.length > 34 ? `${gear.slice(0, 33)}…` : gear, b.x + 16, b.y + 172, 13.5, PALETTE.muted, 'left', 'normal');
    }
    if (b.shop) {
      const item = b.shop;
      panelBox(ctx, b.x, b.y, b.w, b.h, b.enabled ? PALETTE.panelSoft : '#241c34');
      text(ctx, item.icon, b.x + 30, b.y + 40, 30, b.enabled ? PALETTE.gold : PALETTE.faint, 'center');
      text(ctx, item.name, b.x + 62, b.y + 27, 19, b.enabled ? PALETTE.text : PALETTE.faint);
      text(ctx, item.desc, b.x + 62, b.y + 49, 14, PALETTE.muted, 'left', 'normal');
      text(ctx, `${item.price}◉`, b.x + b.w - 18, b.y + 38, 21,
        b.enabled ? PALETTE.gold : '#ff8a7a', 'right');
    }
  }
  const next = CAMPAIGN_MAPS[state.mapIndex];
  panelBox(ctx, 36, 556, 752, 128, '#2e1f14');
  text(ctx, `NEXT: ${next.name.toUpperCase()}`, 56, 592, 23, '#ffd94d', 'left', 'bold', FONT_DISPLAY);
  text(ctx, `★ ${next.objectiveText}`, 56, 622, 18, PALETTE.text);
  wrapText(ctx, next.intro, 56, 650, 712, 16, PALETTE.muted, 21);
  if (state.campMessage) text(ctx, state.campMessage, 812, 552, 15.5, '#8ff2b0');
}

/** Victory / defeat / campaign-complete overlay over the final board. */
export function drawResult(ctx, state, time) {
  ctx.fillStyle = 'rgba(12,8,20,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panelBox(ctx, 340, 128, 600, 452);
  const r = state.result || {};
  if (state.screen === 'defeat') {
    text(ctx, 'THE COMPANY FALLS', FIELD.width / 2, 216, 46, '#ff8a7a', 'center', 'bold', FONT_DISPLAY);
    wrapText(ctx, 'The ash takes another road. But the isles remember every attempt — retry the map with your levels and gear intact.',
      FIELD.width / 2, 262, 500, 18, PALETTE.muted, 25, 'center');
    text(ctx, `Survived to turn ${r.turns || state.turn} · ${r.kills || 0} foes felled this map`,
      FIELD.width / 2, 356, 19, PALETTE.text, 'center');
    return;
  }
  const win = state.screen === 'campaign-win';
  text(ctx, win ? '♛ THE CALDERA IS QUIET' : '★ VICTORY', FIELD.width / 2, 204, win ? 42 : 54,
    '#ffd94d', 'center', 'bold', FONT_DISPLAY);
  text(ctx, win ? 'The Magma Warden is shattered. The six isles breathe again.'
    : `${state.map.name} — objective complete`, FIELD.width / 2, 240, 19, PALETTE.text, 'center', 'normal');
  // Stars.
  for (let i = 0; i < 3; i++) {
    const cx = FIELD.width / 2 - 84 + i * 84, cy = 306;
    const earned = i < (r.stars || 1);
    const pop = 1 + Math.sin(time * 4 + i) * 0.05;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(pop, pop);
    text(ctx, '★', 0, 30, 76, earned ? '#ffd94d' : '#4a3a63', 'center');
    ctx.restore();
  }
  const rows = [
    ['Turns taken', `${r.turns}  (par ${state.map.parTurns})`],
    ['Heroes standing', `${r.alive} / 6`],
    ['Foes felled', `${r.kills}`],
    ['Coins earned', `+${r.coins}◉`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 386 + i * 32;
    text(ctx, label, 470, y, 18, PALETTE.muted);
    text(ctx, value, 810, y, 19, PALETTE.text, 'right');
  });
}

/** Help overlay: controls, terrain legend and the combo cookbook. */
export function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(12,8,20,0.82)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panelBox(ctx, 110, 70, 1060, 580);
  text(ctx, 'HOW TO PLAY — CINDERFALL TACTICS', 150, 124, 34, '#ffd94d', 'left', 'bold', FONT_DISPLAY);
  const left = [
    ['GOAL', 'Clear 6 maps: rout, seize the beacon, survive, slay the boss.'],
    ['YOUR TURN', 'Each hero moves (blue) then acts once. Red fringe = strike range.'],
    ['PREVIEW', 'Hover a foe: DMG / HIT% / CRIT% / counter before you commit.'],
    ['MOUSE', 'Click hero → blue tile → foe. Click ability buttons to aim them.'],
    ['KEYS', 'Arrows/WASD cursor · Enter confirm · Tab next hero · 1/2 ability'],
    ['', 'Space wait · E end turn · P potion · H help · M mute · Esc cancel'],
  ];
  let y = 162;
  for (const [head, body] of left) {
    if (head) text(ctx, head, 150, y, 16, '#8fe3f2');
    wrapText(ctx, body, 150, y + 24, 470, 16, PALETTE.text, 21);
    y += 65;
  }
  const right = [
    ['TERRAIN CHANGES THE PLAN', [
      'Forest +20% evasion (shots MISS — and say why) · Ruin +15%',
      'Highland +10% hit, +1 dmg · Mountains block sight',
      'Lava / water: impassable — push foes in for 8 / 4 damage',
      'Bridges are choke points. Beacons are seized by acting on ★',
    ]],
    ['COMBOS THAT WIN MAPS', [
      '◎ Mark a foe, then ANY hit detonates it for +5',
      '≈ Wave Push into lava · ✹ Fireball torches forest cover',
      '⛨ Taunt pulls the brute onto Bram; ✦ Nyx backstabs for +4',
      '✚ Mend heals + shields · ⚑ Rally grants +2 MOV to allies',
    ]],
    ['BETWEEN MAPS', [
      'XP levels heroes up; coins buy permanent gear at camp.',
      'Progress saves automatically in this browser.',
    ]],
  ];
  y = 168;
  for (const [head, lines] of right) {
    text(ctx, head, 660, y, 16, '#8fe3f2');
    lines.forEach((line, i) => text(ctx, line, 660, y + 26 + i * 23, 15.5, PALETTE.text, 'left', 'normal'));
    y += 40 + lines.length * 23 + 18;
  }
  // Enemy legend along the bottom.
  text(ctx, 'THE ASHEN HOST', 150, 566, 16, '#ffb08a');
  Object.values(ENEMY_TYPES).forEach((def, i) => {
    const x = 150 + i * 168;
    drawPortrait(ctx, def.id, 'enemy', x, 580, 44, 0);
    text(ctx, def.name.replace('MAGMA ', ''), x + 52, 600, 14.5, PALETTE.text);
    text(ctx, `HP ${def.hp} · ATK ${def.atk}`, x + 52, 620, 13, PALETTE.muted, 'left', 'normal');
  });
}
