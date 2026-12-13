// Unit sprites, drawn in code: twelve distinct silhouettes — plumed helm and tower shield,
// hood and longbow, pointed hat, wave-hair trident, twin daggers; horned imp, masked
// hexer, hulking brute and a magma golem boss that overflows its tile. Team rings, HP
// bars and status icons keep every figure readable at a glance.

import { BOARD, PALETTE, clamp } from './config.js';
import { HERO_CLASSES } from './unit-classes.js';
import { ENEMY_TYPES } from './enemy-roster.js';
import { statusIcons } from './status-effects.js';

export function unitDef(unit) {
  return unit.side === 'hero' ? HERO_CLASSES[unit.kind] : ENEMY_TYPES[unit.kind];
}

const OUTLINE = 'rgba(18,10,24,0.85)';

function shape(ctx, fill, points, stroke = true) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
  if (stroke) { ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2; ctx.stroke(); }
}

function blob(ctx, fill, x, y, rx, ry, stroke = true) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill();
  if (stroke) { ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2; ctx.stroke(); }
}

function limb(ctx, color, x1, y1, x2, y2, w = 6) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

/**
 * Draw one figure centred at (cx, baseY) — baseY is the feet. `s` scales a ~58px hero;
 * the boss uses s≈1.5 and towers over its tile on purpose.
 */
export function drawFigure(ctx, kind, side, cx, baseY, s, flip = 1, time = 0, flash = 0) {
  const def = side === 'hero' ? HERO_CLASSES[kind] : ENEMY_TYPES[kind];
  const bob = Math.sin(time * 2.6 + cx * 0.05) * 1.6 * s;
  ctx.save();
  ctx.translate(cx, baseY + bob);
  ctx.scale(flip * s, s);
  const C = def.color, D = def.cloak || def.dark, SKIN = def.skin || '#e8b98a';

  // Cloak / robe body shared by most figures, shaped per kind below.
  const robe = (topW, botW, topY, color) =>
    shape(ctx, color, [[-topW, topY], [topW, topY], [botW, 0], [-botW, 0]]);
  const head = (y, r, skin = SKIN) => blob(ctx, skin, 0, y, r, r * 1.05);
  const eyes = (y, color = '#241a20', spread = 4) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(-spread, y, 1.7, 0, 7); ctx.arc(spread, y, 1.7, 0, 7); ctx.fill();
  };

  if (kind === 'bladewarden') {
    robe(11, 16, -34, D);
    shape(ctx, '#c8ccd4', [[-10, -36], [10, -36], [12, -14], [-12, -14]]); // breastplate
    ctx.fillStyle = C; ctx.fillRect(-2.5, -36, 5, 22);
    limb(ctx, '#8a5f36', 10, -30, 24, -40, 6);                              // sword arm
    shape(ctx, '#e8ecf2', [[22, -42], [38, -58], [40, -54], [26, -38]]);   // greatsword
    blob(ctx, C, -15, -22, 10, 13);                                         // round shield
    blob(ctx, '#f5d98a', -15, -22, 4.5, 6, false);
    head(-44, 10);
    shape(ctx, '#d8dce4', [[-11, -46], [11, -46], [9, -56], [-9, -56]]);   // helm
    shape(ctx, '#d84a3c', [[-3, -56], [13, -66], [16, -58], [2, -52]]);    // plume
    eyes(-43);
  } else if (kind === 'longbow') {
    robe(10, 15, -33, D);
    shape(ctx, C, [[-9, -35], [9, -35], [11, -16], [-11, -16]]);
    ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(16, -30, 21, -1.25, 1.25); ctx.stroke();      // longbow
    ctx.strokeStyle = '#f5eedd'; ctx.lineWidth = 1.4;
    const bx = 16 + Math.cos(1.25) * 21, by = -30 + Math.sin(1.25) * 21;
    ctx.beginPath(); ctx.moveTo(bx, -30 - Math.sin(1.25) * 21); ctx.lineTo(bx, by); ctx.stroke();
    limb(ctx, C, 8, -28, 20, -30, 5.5);
    shape(ctx, '#8a5f36', [[-14, -38], [-8, -40], [-10, -22], [-16, -20]]); // quiver
    head(-43, 9.5);
    shape(ctx, D, [[-11, -40], [0, -60], [12, -40], [7, -36], [-7, -36]]); // hood peak
    eyes(-42);
  } else if (kind === 'pyromancer') {
    robe(10, 17, -32, D);
    shape(ctx, C, [[-9, -34], [9, -34], [13, -6], [-13, -6]]);
    ctx.fillStyle = '#ffd94d';
    for (const [fx, fy] of [[-6, -16], [5, -24], [0, -10]]) {
      ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, 7); ctx.fill();
    }
    limb(ctx, '#5e3a1c', 11, -26, 19, -8, 4.5);                             // staff
    const flick = 1 + Math.sin(time * 9 + cx) * 0.18;
    blob(ctx, '#ff7a2a', 20, -34, 7.5 * flick, 9.5 * flick, false);         // flame orb
    blob(ctx, '#ffd94d', 20, -33, 4 * flick, 5.5 * flick, false);
    head(-42, 9.5);
    shape(ctx, '#8f3410', [[-15, -46], [15, -46], [4, -50], [-2, -74]]);   // tall hat
    ctx.fillStyle = '#ffd94d'; ctx.fillRect(-13, -49, 26, 4);
    eyes(-41);
  } else if (kind === 'tidecaller') {
    shape(ctx, D, [[-10, -33], [10, -33], [16, -2], [9, -6], [3, -1], [-3, -6], [-9, -1], [-16, -5]]);
    shape(ctx, C, [[-9, -35], [9, -35], [11, -18], [-11, -18]]);
    limb(ctx, '#c8a86a', 12, -30, 17, -6, 4);                               // trident shaft
    ctx.strokeStyle = '#e8d8a8'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const ox of [-5, 0, 5]) {
      ctx.beginPath(); ctx.moveTo(17 + ox, -34); ctx.lineTo(17 + ox, -46); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(12, -34); ctx.lineTo(22, -34); ctx.stroke();
    head(-43, 9.5);
    ctx.fillStyle = '#1d7a94';                                              // wave hair
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(-9 + i * 6, -50 + Math.sin(i * 1.7) * 2.5, 5.5, 0, 7);
      ctx.fill();
    }
    shape(ctx, '#1d7a94', [[-12, -48], [-8, -48], [-10, -30], [-14, -32]]);
    shape(ctx, '#1d7a94', [[8, -48], [12, -48], [14, -32], [10, -30]]);
    eyes(-42, '#0d3a4a');
  } else if (kind === 'ironroot') {
    robe(14, 19, -32, D);
    limb(ctx, '#5e4a30', 13, -28, 24, -16, 8);                              // club arm
    blob(ctx, '#7a5c38', 27, -13, 7, 10);
    head(-46, 10);
    shape(ctx, '#8d887c', [[-12, -48], [12, -48], [10, -58], [-10, -58]]); // horned helm
    shape(ctx, '#e8dcc0', [[-11, -54], [-22, -64], [-20, -52], [-10, -48]]);
    shape(ctx, '#e8dcc0', [[11, -54], [22, -64], [20, -52], [10, -48]]);
    eyes(-45);
    shape(ctx, '#5d6e4a', [[-21, -40], [3, -40], [3, -4], [-9, 1], [-21, -4]]); // tower shield
    ctx.strokeStyle = '#c9d8a8'; ctx.lineWidth = 2.4;
    ctx.beginPath();                                                        // root emblem
    ctx.moveTo(-9, -34); ctx.lineTo(-9, -18);
    ctx.moveTo(-9, -26); ctx.lineTo(-16, -18);
    ctx.moveTo(-9, -26); ctx.lineTo(-2, -18);
    ctx.moveTo(-9, -18); ctx.lineTo(-14, -9);
    ctx.moveTo(-9, -18); ctx.lineTo(-4, -9);
    ctx.stroke();
  } else if (kind === 'skirmisher') {
    shape(ctx, D, [[-9, -34], [10, -34], [17, -4], [6, -8], [-4, -2], [-15, -10]]);
    shape(ctx, '#2c1a44', [[-8, -35], [8, -35], [10, -18], [-10, -18]]);
    limb(ctx, '#3c2060', -9, -28, -21, -18, 5.5);                           // twin daggers
    limb(ctx, '#3c2060', 9, -28, 22, -36, 5.5);
    shape(ctx, '#e8ecf2', [[-21, -18], [-30, -10], [-24, -12], [-18, -15]]);
    shape(ctx, '#e8ecf2', [[22, -36], [31, -44], [27, -34], [20, -31]]);
    head(-43, 9.5);
    shape(ctx, D, [[-11, -41], [-4, -58], [8, -56], [12, -41], [6, -37], [-6, -37]]);
    ctx.fillStyle = '#241433'; ctx.fillRect(-8, -46, 16, 7);                // mask
    eyes(-42.5, '#e8b8ff');
    blob(ctx, C, 0, -26, 3.4, 3.4, false);                                 // amethyst clasp
  } else if (kind === 'imp') {
    blob(ctx, C, 0, -20, 12, 14);
    blob(ctx, '#ffb08a', 0, -16, 7, 9, false);
    limb(ctx, D, -10, -24, -20, -12, 5.5);
    limb(ctx, D, 10, -24, 20, -30, 5.5);
    ctx.strokeStyle = D; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -8); ctx.quadraticCurveTo(-22, -4, -19, -16); ctx.stroke(); // tail
    shape(ctx, D, [[-19, -16], [-25, -22], [-15, -21]]);
    head(-40, 11, C);
    shape(ctx, '#f5e0c0', [[-9, -47], [-17, -60], [-4, -51]]);             // horns
    shape(ctx, '#f5e0c0', [[9, -47], [17, -60], [4, -51]]);
    eyes(-40, '#3d0d04', 4.5);
    ctx.fillStyle = '#fff';
    shape(ctx, '#fff', [[-4, -33], [-1, -33], [-2.5, -28]], false);        // fangs
    shape(ctx, '#fff', [[1, -33], [4, -33], [2.5, -28]], false);
  } else if (kind === 'archer') {
    robe(10, 15, -33, D);
    shape(ctx, '#4a2c10', [[-9, -35], [9, -35], [11, -16], [-11, -16]]);
    ctx.strokeStyle = '#3d2410'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-16, -30, 20, Math.PI - 1.2, Math.PI + 1.2); ctx.stroke();
    limb(ctx, C, -8, -28, -19, -30, 5.5);
    head(-43, 9.5, '#c89878');
    shape(ctx, D, [[-11, -40], [2, -58], [12, -40], [7, -36], [-7, -36]]);
    eyes(-42, '#ffb03c');
  } else if (kind === 'hexer') {
    robe(10, 17, -32, D);
    shape(ctx, '#2c1444', [[-9, -34], [9, -34], [13, -6], [-13, -6]]);
    limb(ctx, '#4a3060', 11, -26, 18, -8, 4.5);
    blob(ctx, '#b06ee8', 19, -36, 6.5, 6.5, false);                        // hex orb
    blob(ctx, '#e8ccff', 17, -38, 2.4, 2.4, false);
    head(-42, 9.5, '#e8e0d0');                                              // pale mask
    shape(ctx, D, [[-11, -44], [0, -62], [11, -44], [6, -48], [-6, -48]]);
    eyes(-42, '#7ee06e', 4);
    ctx.strokeStyle = '#3c1a5e'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-4, -34); ctx.quadraticCurveTo(0, -31, 4, -34); ctx.stroke();
  } else if (kind === 'summoner') {
    robe(11, 18, -34, D);
    shape(ctx, '#571c2c', [[-10, -36], [10, -36], [14, -6], [-14, -6]]);
    ctx.fillStyle = C;
    for (const [fx, fy] of [[-6, -14], [6, -20], [0, -8]]) {
      ctx.beginPath(); ctx.arc(fx, fy, 2.4, 0, 7); ctx.fill();
    }
    limb(ctx, '#3d1220', 12, -28, 19, -8, 4.5);
    ctx.strokeStyle = '#e8d8a8'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(20, -40, 8, 0, 7); ctx.stroke();              // summoning ring
    blob(ctx, '#ff8aa8', 20, -40, 3.6, 3.6, false);
    head(-44, 10, '#d8a888');
    shape(ctx, '#2c0d18', [[-12, -48], [12, -48], [9, -56], [-9, -56]]);
    shape(ctx, '#e8dcc0', [[-10, -54], [-19, -68], [-5, -57]]);
    shape(ctx, '#e8dcc0', [[10, -54], [19, -68], [5, -57]]);
    eyes(-43, '#ff5a7a');
  } else if (kind === 'brute') {
    robe(15, 20, -30, D);
    blob(ctx, C, 0, -34, 17, 15);                                           // barrel chest
    blob(ctx, '#e88a5c', 0, -28, 10, 10, false);
    limb(ctx, C, -15, -38, -27, -20, 10);
    limb(ctx, C, 15, -38, 28, -46, 10);                                     // raised club arm
    shape(ctx, '#6e4a26', [[26, -48], [38, -66], [44, -60], [32, -42]]);
    blob(ctx, '#54381c', 40, -63, 7, 7);
    head(-56, 11, '#d88a62');
    shape(ctx, '#3d1c0c', [[-12, -58], [12, -58], [10, -66], [-10, -66]]);
    eyes(-55, '#2c0d04', 4.5);
    shape(ctx, '#fff', [[-6, -48], [-2, -48], [-4, -42]], false);
    shape(ctx, '#fff', [[2, -48], [6, -48], [4, -42]], false);
  } else if (kind === 'warden') {
    // Magma golem: cracked rock plates over a glowing core, crown of horns.
    // A bright magma halo + rim lifts the silhouette off dark caldera tiles.
    const halo = ctx.createRadialGradient(0, -44, 6, 0, -44, 58);
    halo.addColorStop(0, 'rgba(255,122,42,0.5)');
    halo.addColorStop(0.65, 'rgba(255,90,42,0.22)');
    halo.addColorStop(1, 'rgba(255,90,42,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, -44, 58, 0, 7); ctx.fill();
    shape(ctx, '#7a3418', [[-20, -38], [20, -38], [26, 0], [-26, 0]]);
    shape(ctx, '#8f4520', [[-22, -52], [22, -52], [20, -30], [-20, -30]]);
    ctx.strokeStyle = '#ffb03c'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-22, -52); ctx.lineTo(22, -52); ctx.lineTo(26, 0); ctx.lineTo(-26, 0);
    ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,217,77,0.9)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-22, -52); ctx.lineTo(-26, 0);
    ctx.moveTo(22, -52); ctx.lineTo(26, 0);
    ctx.stroke();
    const pulse = 0.8 + Math.sin(time * 3.2) * 0.2;
    blob(ctx, '#ff7a2a', 0, -40, 11 * pulse, 12 * pulse, false);            // magma core
    blob(ctx, '#ffd94d', 0, -40, 6 * pulse, 7 * pulse, false);
    ctx.strokeStyle = 'rgba(255,140,50,0.85)'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-18, -50); ctx.lineTo(-8, -42); ctx.lineTo(-14, -32);
    ctx.moveTo(18, -48); ctx.lineTo(9, -40); ctx.lineTo(15, -30);
    ctx.moveTo(-6, -28); ctx.lineTo(0, -18); ctx.lineTo(-4, -6);
    ctx.stroke();
    limb(ctx, '#571c0c', -20, -46, -36, -22, 13);                           // boulder arms
    limb(ctx, '#571c0c', 20, -46, 37, -58, 13);
    blob(ctx, '#6e2c14', -38, -18, 11, 11);
    blob(ctx, '#6e2c14', 39, -62, 12, 12);
    blob(ctx, '#ff9a5c', 39, -62, 5, 5, false);
    head(-66, 13, '#9a5028');
    shape(ctx, '#f5e0c0', [[-12, -74], [-26, -92], [-6, -79]]);             // crown horns
    shape(ctx, '#f5e0c0', [[12, -74], [26, -92], [6, -79]]);
    shape(ctx, '#f5e0c0', [[-4, -77], [0, -94], [4, -77]]);
    eyes(-65, '#ffd94d', 5.5);
    shape(ctx, '#fff', [[-7, -57], [-3, -57], [-5, -50]], false);
    shape(ctx, '#fff', [[3, -57], [7, -57], [5, -50]], false);
  }

  if (flash > 0) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = `rgba(255,240,220,${flash * 0.75})`;
    ctx.fillRect(-48, -100, 96, 104);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

/** A unit on the board: team ring, shadow, figure, HP bar, status icons, acted marker. */
export function drawUnit(ctx, unit, time, { selected = false, hovered = false } = {}) {
  if (unit.dead) return;
  const cx = unit.px;
  const baseY = unit.py + BOARD.tile / 2 - 6;
  const def = unitDef(unit);
  const scale = (def.scale || 1) * 0.98;

  // Team ring on the tile.
  ctx.save();
  if (unit.acted && unit.side === 'hero') ctx.globalAlpha = 0.62;
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 2, 24 * scale, 8.5 * scale, 0, 0, 7);
  ctx.fillStyle = unit.side === 'hero' ? 'rgba(57,194,215,0.30)' : 'rgba(255,90,42,0.32)';
  ctx.fill();
  ctx.strokeStyle = selected ? '#ffe97a' : unit.side === 'hero' ? PALETTE.hero : PALETTE.enemy;
  ctx.lineWidth = selected ? 3.4 : 2.2;
  ctx.stroke();
  if (selected) {
    const r = 27 + Math.sin(time * 5) * 2.4;
    ctx.beginPath(); ctx.ellipse(cx, baseY + 2, r, r * 0.36, 0, 0, 7);
    ctx.strokeStyle = 'rgba(255,233,122,0.75)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath(); ctx.ellipse(cx + 3, baseY + 3, 17 * scale, 6 * scale, 0, 0, 7); ctx.fill();

  drawFigure(ctx, unit.kind, unit.side, cx, baseY, scale, unit.facing.x < 0 ? -1 : 1, time, unit.flash || 0);
  ctx.restore();

  // HP bar with numeric HP for heroes and the boss — exact numbers, no guessing.
  const barW = unit.boss ? 80 : 46;
  const barX = cx - barW / 2;
  const barY = unit.py - BOARD.tile / 2 + (unit.boss ? -16 : 1);
  const frac = clamp(unit.hp / unit.maxHp, 0, 1);
  ctx.fillStyle = 'rgba(10,6,16,0.82)';
  ctx.fillRect(barX - 1.5, barY - 1.5, barW + 3, 10);
  ctx.fillStyle = '#3a1420';
  ctx.fillRect(barX, barY, barW, 7);
  ctx.fillStyle = frac > 0.55 ? PALETTE.hpGood : frac > 0.28 ? PALETTE.hpMid : PALETTE.hpLow;
  ctx.fillRect(barX, barY, barW * frac, 7);
  if (unit.status.shield > 0) {
    ctx.fillStyle = '#7ec8ff';
    ctx.fillRect(barX, barY, Math.min(barW, (unit.status.shield / unit.maxHp) * barW), 3);
  }
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,6,16,0.9)';
  const hpText = unit.boss ? `${unit.hp}/${unit.maxHp}` : `${unit.hp}`;
  ctx.strokeText(hpText, cx, barY + 6.5);
  ctx.fillStyle = '#fff';
  ctx.fillText(hpText, cx, barY + 6.5);

  const icons = statusIcons(unit);
  if (icons) {
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.strokeText(icons, cx, barY - 4);
    ctx.fillStyle = '#ffe97a';
    ctx.fillText(icons, cx, barY - 4);
  }
  if (unit.acted && unit.side === 'hero') {
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.strokeText('✓', cx + 24, baseY - 34);
    ctx.fillStyle = '#9fe8a8';
    ctx.fillText('✓', cx + 24, baseY - 34);
  }
  if (hovered && !selected) {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 30, unit.py - 30, 60, 60);
  }
}

/** Small portrait for the turn-order strip, unit panel and camp roster. */
export function drawPortrait(ctx, kind, side, x, y, size, time = 0, dimmed = false) {
  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.42;
  const def = side === 'hero' ? HERO_CLASSES[kind] : ENEMY_TYPES[kind];
  ctx.fillStyle = side === 'hero' ? 'rgba(57,194,215,0.16)' : 'rgba(255,90,42,0.16)';
  ctx.beginPath(); ctx.arc(x + size / 2, y + size / 2, size / 2, 0, 7); ctx.fill();
  ctx.strokeStyle = def.color;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath(); ctx.arc(x + size / 2, y + size / 2, size / 2 - 1, 0, 7); ctx.clip();
  drawFigure(ctx, kind, side, x + size / 2, y + size + 6, size / 62, 1, time, 0);
  ctx.restore();
}
