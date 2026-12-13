// Board and terrain rendering: every tile is painted procedurally — emberpine forests,
// glowing lava crust, animated water, highland plateaus, ruined pillars, a beacon that
// throws light. Texture is seeded per tile so it never flickers, and the grid stays
// readable: dark seams, high contrast, no tile hides the unit standing on it.

import { BOARD, PALETTE, tileHash } from './config.js';
import { terrainCharAt } from './terrain-and-maps.js';

export function tileRect(x, y) {
  return { x: BOARD.x + x * BOARD.tile, y: BOARD.y + y * BOARD.tile, w: BOARD.tile, h: BOARD.tile };
}
export function tileCenter(x, y) {
  const r = tileRect(x, y);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function speckle(ctx, x, y, w, h, count, color, salt, size = 2.2) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const px = x + tileHash(x, y, salt + i) * w;
    const py = y + tileHash(y, x, salt + 40 + i) * h;
    ctx.fillRect(px, py, size, size * 0.7);
  }
}

function drawPlain(ctx, r, tx, ty, scorched = false) {
  const warm = tileHash(tx, ty, 3);
  ctx.fillStyle = scorched ? '#2b2320' : (warm > 0.5 ? '#47684e' : '#40604a');
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = scorched ? '#3a2c24' : '#52755a';
  ctx.fillRect(r.x, r.y, r.w, 5);
  if (scorched) {
    speckle(ctx, r.x, r.y, r.w, r.h, 9, '#171210', 7);
    speckle(ctx, r.x, r.y, r.w, r.h, 4, '#ff7a3c', 9, 2.6);
    return;
  }
  speckle(ctx, r.x, r.y, r.w, r.h, 10, '#38543f', 5);
  speckle(ctx, r.x, r.y, r.w, r.h, 5, '#5d8666', 6);
  // Grass tufts and the odd ember flower.
  ctx.strokeStyle = '#6fae72';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 5; i++) {
    const gx = r.x + 6 + tileHash(tx, ty, 20 + i) * (r.w - 12);
    const gy = r.y + 14 + tileHash(ty, tx, 20 + i) * (r.h - 20);
    ctx.beginPath();
    ctx.moveTo(gx, gy); ctx.lineTo(gx - 2.5, gy - 6);
    ctx.moveTo(gx + 2, gy); ctx.lineTo(gx + 3.5, gy - 7);
    ctx.stroke();
  }
  if (tileHash(tx, ty, 31) > 0.72) {
    ctx.fillStyle = '#ffb03c';
    const fx = r.x + 12 + tileHash(tx, ty, 32) * 40, fy = r.y + 12 + tileHash(ty, tx, 32) * 40;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 3.4, fy + Math.sin(a) * 3.4, 2.4, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(fx, fy, 2, 0, 7); ctx.fill();
  }
}

function drawPine(ctx, cx, baseY, s, hue) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(cx + 3, baseY, 13 * s, 4.5 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#4a2f1c';
  ctx.fillRect(cx - 2.4 * s, baseY - 10 * s, 4.8 * s, 10 * s);
  const layers = [[17, 0], [13.5, 13], [9.5, 25]];
  layers.forEach(([halfW, lift], i) => {
    ctx.fillStyle = ['#1e4630', '#265c3a', '#2f7047'][i];
    if (hue > 0.8 && i === 2) ctx.fillStyle = '#3d7a3a';
    ctx.beginPath();
    ctx.moveTo(cx - halfW * s, baseY - (8 + lift) * s);
    ctx.lineTo(cx, baseY - (30 + lift) * s);
    ctx.lineTo(cx + halfW * s, baseY - (8 + lift) * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,190,90,0.20)';
    ctx.beginPath();
    ctx.moveTo(cx, baseY - (30 + lift) * s);
    ctx.lineTo(cx + halfW * s, baseY - (8 + lift) * s);
    ctx.lineTo(cx + halfW * 0.35 * s, baseY - (8 + lift) * s);
    ctx.closePath(); ctx.fill();
  });
}

function drawForest(ctx, r, tx, ty) {
  ctx.fillStyle = '#2c4f38';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  speckle(ctx, r.x, r.y, r.w, r.h, 8, '#22402c', 11);
  const spots = [[18, 52, 0.95], [44, 56, 1.08], [31, 40, 0.8]];
  spots.forEach(([ox, oy, s], i) => {
    const jx = (tileHash(tx, ty, 50 + i) - 0.5) * 7;
    drawPine(ctx, r.x + ox + jx, r.y + oy, s, tileHash(tx, ty, 60 + i));
  });
}

function drawHighland(ctx, r, tx, ty) {
  ctx.fillStyle = '#8a7355';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = '#a0865f';
  ctx.fillRect(r.x + 3, r.y + 3, r.w - 6, r.h - 14);
  ctx.fillStyle = '#6e5940';
  ctx.fillRect(r.x, r.y + r.h - 11, r.w, 11);
  ctx.fillStyle = '#59452f';
  for (let i = 0; i < 4; i++) {
    const cx = r.x + 6 + tileHash(tx, ty, 70 + i) * (r.w - 14);
    ctx.fillRect(cx, r.y + r.h - 11, 3, 8);
  }
  speckle(ctx, r.x, r.y, r.w, r.h - 12, 8, '#b89a6e', 71);
  ctx.strokeStyle = 'rgba(70,52,32,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const cx = r.x + 12 + tileHash(tx, ty, 72) * 34, cy = r.y + 10 + tileHash(ty, tx, 72) * 26;
  ctx.moveTo(cx, cy); ctx.lineTo(cx + 9, cy + 6); ctx.lineTo(cx + 5, cy + 13);
  ctx.stroke();
  // A little pennant: high ground worth holding.
  if (tileHash(tx, ty, 73) > 0.55) {
    ctx.strokeStyle = '#3d2c18'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(r.x + 52, r.y + 26); ctx.lineTo(r.x + 52, r.y + 8); ctx.stroke();
    ctx.fillStyle = '#ffc94d';
    ctx.beginPath();
    ctx.moveTo(r.x + 52, r.y + 8); ctx.lineTo(r.x + 63, r.y + 12); ctx.lineTo(r.x + 52, r.y + 16);
    ctx.closePath(); ctx.fill();
  }
}

function drawWater(ctx, r, tx, ty, time) {
  const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  g.addColorStop(0, '#1d5f7a'); g.addColorStop(1, '#123f5c');
  ctx.fillStyle = g;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = 'rgba(160,225,255,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const wy = r.y + 14 + i * 18 + Math.sin(time * 1.6 + tx + i * 2) * 2;
    const wx = r.x + 6 + tileHash(tx, ty, 80 + i) * 22;
    ctx.beginPath();
    ctx.arc(wx + 8, wy, 8, Math.PI * 1.08, Math.PI * 1.92);
    ctx.arc(wx + 24, wy, 8, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  }
  speckle(ctx, r.x, r.y, r.w, r.h, 4, 'rgba(200,240,255,0.5)', 84, 2.6);
}

function drawLava(ctx, r, tx, ty, time) {
  ctx.fillStyle = '#38160c';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  const pulse = 0.75 + Math.sin(time * 2.2 + tx * 1.7 + ty) * 0.25;
  for (let i = 0; i < 4; i++) {
    const lx = r.x + 8 + tileHash(tx, ty, 90 + i) * (r.w - 16);
    const ly = r.y + 8 + tileHash(ty, tx, 90 + i) * (r.h - 16);
    const rad = (7 + tileHash(tx, ty, 95 + i) * 9) * pulse;
    const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, rad);
    g.addColorStop(0, '#ffd94d'); g.addColorStop(0.45, '#ff7a2a'); g.addColorStop(1, 'rgba(200,50,10,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(lx, ly, rad, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = `rgba(255,140,50,${0.55 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  let cx = r.x + tileHash(tx, ty, 99) * r.w, cy = r.y;
  ctx.moveTo(cx, cy);
  for (let s = 0; s < 4; s++) { cx += (tileHash(tx, ty, 100 + s) - 0.5) * 26; cy += r.h / 4; ctx.lineTo(cx, cy); }
  ctx.stroke();
  speckle(ctx, r.x, r.y, r.w, r.h, 6, '#1e0d06', 101, 3.4);
}

function drawMountain(ctx, r, tx, ty) {
  ctx.fillStyle = '#4c4458';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  const peaks = [[20, 54, 40], [45, 58, 50]];
  for (const [ox, baseY, h] of peaks) {
    const cx = r.x + ox + (tileHash(tx, ty, ox) - 0.5) * 6;
    ctx.fillStyle = '#6a5f7d';
    ctx.beginPath();
    ctx.moveTo(cx - h * 0.52, r.y + baseY);
    ctx.lineTo(cx, r.y + baseY - h);
    ctx.lineTo(cx + h * 0.52, r.y + baseY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8d7fa8';
    ctx.beginPath();
    ctx.moveTo(cx, r.y + baseY - h);
    ctx.lineTo(cx + h * 0.52, r.y + baseY);
    ctx.lineTo(cx + h * 0.1, r.y + baseY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2e9d8';
    ctx.beginPath();
    ctx.moveTo(cx - h * 0.16, r.y + baseY - h * 0.72);
    ctx.lineTo(cx, r.y + baseY - h);
    ctx.lineTo(cx + h * 0.16, r.y + baseY - h * 0.72);
    ctx.lineTo(cx + h * 0.05, r.y + baseY - h * 0.8);
    ctx.lineTo(cx - h * 0.05, r.y + baseY - h * 0.66);
    ctx.closePath(); ctx.fill();
  }
}

function drawRuin(ctx, r, tx, ty) {
  ctx.fillStyle = '#5d5a52';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = 'rgba(30,28,24,0.5)';
  ctx.lineWidth = 1.6;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(r.x + i * 21, r.y); ctx.lineTo(r.x + i * 21, r.y + r.h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(r.x, r.y + i * 21); ctx.lineTo(r.x + r.w, r.y + i * 21); ctx.stroke();
  }
  speckle(ctx, r.x, r.y, r.w, r.h, 7, '#6e6a5e', 110);
  // Broken pillar.
  const px = r.x + 12 + tileHash(tx, ty, 111) * 30;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(px + 7, r.y + 52, 13, 4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#9a958a';
  ctx.fillRect(px, r.y + 18, 13, 34);
  ctx.fillStyle = '#b5b0a4';
  ctx.fillRect(px - 2, r.y + 13, 17, 7);
  ctx.fillStyle = '#7d786c';
  ctx.fillRect(px + 8, r.y + 20, 5, 32);
  ctx.fillStyle = '#8d887c';
  ctx.beginPath(); ctx.arc(px + 24, r.y + 52, 6, 0, 7); ctx.fill();
}

function drawBridge(ctx, r, tx, ty, time, map) {
  const below = ['L', 'W'].includes(terrainCharAt(map, tx, ty + 1)) ||
    ['L', 'W'].includes(terrainCharAt(map, tx, ty - 1)) ? 'L' : 'W';
  if (below === 'L') drawLava(ctx, r, tx, ty, time); else drawWater(ctx, r, tx, ty, time);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(r.x, r.y + 12, r.w, r.h - 16);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#8a5f36' : '#9a6c3e';
    ctx.fillRect(r.x + 2 + i * 12.4, r.y + 10, 11, r.h - 20);
    ctx.fillStyle = 'rgba(60,36,16,0.6)';
    ctx.fillRect(r.x + 2 + i * 12.4, r.y + 10, 11, 2.4);
  }
  ctx.fillStyle = '#6e4a26';
  ctx.fillRect(r.x, r.y + 7, r.w, 5);
  ctx.fillRect(r.x, r.y + r.h - 12, r.w, 5);
  ctx.fillStyle = '#54381c';
  for (const ox of [4, 30, 56]) {
    ctx.fillRect(r.x + ox, r.y + 4, 5, 10);
    ctx.fillRect(r.x + ox, r.y + r.h - 14, 5, 10);
  }
}

function drawBeacon(ctx, r, tx, ty, time) {
  drawPlain(ctx, r, tx, ty);
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2 + 8;
  const glow = 0.75 + Math.sin(time * 3) * 0.25;
  const g = ctx.createRadialGradient(cx, cy - 16, 2, cx, cy - 16, 74);
  g.addColorStop(0, `rgba(255,217,77,${0.8 * glow})`);
  g.addColorStop(0.55, `rgba(255,190,60,${0.38 * glow})`);
  g.addColorStop(1, 'rgba(255,217,77,0)');
  ctx.fillStyle = g;
  ctx.fillRect(r.x - 34, r.y - 34, r.w + 68, r.h + 56);
  // Pulsing claim ring so the objective tile reads across the whole board.
  ctx.strokeStyle = `rgba(255,217,77,${0.55 + glow * 0.35})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 14, 27 + Math.sin(time * 3) * 2.5, 10, 0, 0, 7);
  ctx.stroke();
  ctx.fillStyle = '#6e6a5e';
  ctx.beginPath(); ctx.ellipse(cx, cy + 12, 22, 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#8d887c';
  ctx.fillRect(cx - 7, cy - 6, 14, 20);
  // Floating crystal.
  const bob = Math.sin(time * 2.4) * 3;
  ctx.fillStyle = '#ffd94d';
  ctx.strokeStyle = '#a8741a'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 46 + bob); ctx.lineTo(cx + 14, cy - 22 + bob);
  ctx.lineTo(cx, cy - 2 + bob); ctx.lineTo(cx - 14, cy - 22 + bob);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 46 + bob); ctx.lineTo(cx + 6, cy - 22 + bob); ctx.lineTo(cx, cy - 10 + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a2c10';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('★', cx, r.y + 17);
}

/** Paint the whole board: tiles, seams, frame and a soft vignette over the play area. */
export function drawBoard(ctx, state, time) {
  const map = state.map;
  // Frame shadow and rim.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(BOARD.x - 6, BOARD.y - 4, BOARD.width + 12, BOARD.height + 14);
  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < map.cols; x++) {
      const r = tileRect(x, y);
      const ch = map.tiles[y][x];
      if (ch === 'F') drawForest(ctx, r, x, y);
      else if (ch === 'H') drawHighland(ctx, r, x, y);
      else if (ch === 'W') drawWater(ctx, r, x, y, time);
      else if (ch === 'L') drawLava(ctx, r, x, y, time);
      else if (ch === 'M') drawMountain(ctx, r, x, y);
      else if (ch === 'R') drawRuin(ctx, r, x, y);
      else if (ch === 'B') drawBridge(ctx, r, x, y, time, map);
      else if (ch === '*') drawBeacon(ctx, r, x, y, time);
      else if (ch === 'S') drawPlain(ctx, r, x, y, true);
      else drawPlain(ctx, r, x, y);
    }
  }
  // Grid seams over everything: the board must read as a grid at thumbnail size.
  ctx.strokeStyle = PALETTE.gridLine;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let x = 0; x <= map.cols; x++) {
    ctx.moveTo(BOARD.x + x * BOARD.tile, BOARD.y);
    ctx.lineTo(BOARD.x + x * BOARD.tile, BOARD.y + BOARD.height);
  }
  for (let y = 0; y <= map.rows; y++) {
    ctx.moveTo(BOARD.x, BOARD.y + y * BOARD.tile);
    ctx.lineTo(BOARD.x + BOARD.width, BOARD.y + y * BOARD.tile);
  }
  ctx.stroke();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 3;
  ctx.strokeRect(BOARD.x - 2, BOARD.y - 2, BOARD.width + 4, BOARD.height + 4);
}

/** Volcanic dusk backdrop behind every screen: gradient sky, distant peaks, drifting embers. */
export function drawBackdrop(ctx, time, width, height) {
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, '#241a33');
  g.addColorStop(0.55, '#1a1226');
  g.addColorStop(1, '#120c1c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  // Distant caldera silhouette.
  ctx.fillStyle = 'rgba(58,38,72,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, 120);
  ctx.lineTo(180, 46); ctx.lineTo(340, 96); ctx.lineTo(560, 30); ctx.lineTo(760, 92);
  ctx.lineTo(980, 40); ctx.lineTo(1160, 96); ctx.lineTo(1280, 56); ctx.lineTo(1280, 130);
  ctx.lineTo(0, 130);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,122,60,0.5)';
  ctx.beginPath(); ctx.ellipse(560, 34, 46, 7, 0, 0, 7); ctx.fill();
  // Drifting embers.
  for (let i = 0; i < 42; i++) {
    const ex = (tileHash(i, 7, 1) * width + time * (6 + tileHash(i, 7, 2) * 14)) % width;
    const ey = height - ((tileHash(i, 7, 3) * height + time * (10 + tileHash(i, 7, 4) * 20)) % height);
    ctx.fillStyle = `rgba(255,${150 + Math.floor(tileHash(i, 7, 5) * 70)},60,${0.25 + tileHash(i, 7, 6) * 0.5})`;
    ctx.beginPath(); ctx.arc(ex, ey, 1.4 + tileHash(i, 7, 7) * 1.8, 0, 7); ctx.fill();
  }
}
