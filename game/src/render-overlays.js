// Tactical overlays: the blue movement flood, the red weapon fringe, the golden path
// preview, AoE blast footprints, push arrows and target reticles. Everything is
// translucent with a bright rim — the overlay informs, it never hides the board.

import { BOARD, PALETTE } from './config.js';
import { tileRect, tileCenter } from './render-board-terrain.js';
import { blastTiles } from './abilities-combos.js';

function fillTile(ctx, x, y, fill, edge, inset = 2) {
  const r = tileRect(x, y);
  ctx.fillStyle = fill;
  ctx.fillRect(r.x + inset, r.y + inset, r.w - inset * 2, r.h - inset * 2);
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x + inset + 1, r.y + inset + 1, r.w - inset * 2 - 2, r.h - inset * 2 - 2);
  }
}

/** Blue movement tiles + red attack fringe for the selected hero. */
export function drawRangeOverlays(ctx, state, time) {
  const pulse = 0.9 + Math.sin(time * 4) * 0.1;
  if (state.threatFringe) {
    for (const t of state.threatFringe.values()) {
      fillTile(ctx, t.x, t.y, 'rgba(255,70,60,0.13)', 'rgba(255,110,90,0.42)', 5);
    }
  }
  if (state.moveFlood) {
    for (const spot of state.moveFlood.standing.values()) {
      fillTile(ctx, spot.x, spot.y, PALETTE.moveTile, PALETTE.moveEdge, 2);
      const c = tileCenter(spot.x, spot.y);
      ctx.fillStyle = `rgba(190,230,255,${0.75 * pulse})`;
      ctx.beginPath(); ctx.arc(c.x, c.y + 22, 3, 0, 7); ctx.fill();
    }
  }
  // Ability / attack target band.
  if (state.targetTiles) {
    const heal = state.abilityId === 'mend';
    for (const t of state.targetTiles) {
      fillTile(ctx, t.x, t.y,
        heal ? PALETTE.healTile : 'rgba(255,70,60,0.26)',
        heal ? 'rgba(120,255,190,0.95)' : PALETTE.attackEdge, 2);
    }
  }
  // AoE footprint under the cursor (fireball / volley / ignite / boss slam telegraph).
  if (state.blastPreview) {
    for (const t of blastTiles(state.map, state.blastPreview.x, state.blastPreview.y, 1)) {
      fillTile(ctx, t.x, t.y, 'rgba(255,140,40,0.42)', 'rgba(255,200,90,0.98)', 1);
      const c = tileCenter(t.x, t.y);
      ctx.fillStyle = 'rgba(255,230,160,0.9)';
      ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✹', c.x, c.y + 7);
    }
  }
  if (state.slamTelegraph) {
    for (const t of blastTiles(state.map, state.slamTelegraph.x, state.slamTelegraph.y, 1)) {
      fillTile(ctx, t.x, t.y, 'rgba(255,40,30,0.4)', 'rgba(255,90,70,0.98)', 1);
    }
  }
}

/** Golden path preview: the exact route, with an arrowhead and its move cost. */
export function drawPathPreview(ctx, state, time) {
  const path = state.pathPreview;
  if (!path || path.length < 2) return;
  ctx.save();
  ctx.strokeStyle = PALETTE.pathLine;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([10, 7]);
  ctx.lineDashOffset = -time * 34;
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 4;
  ctx.beginPath();
  path.forEach((p, i) => {
    const c = tileCenter(p.x, p.y);
    if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  const last = tileCenter(path[path.length - 1].x, path[path.length - 1].y);
  const prev = tileCenter(path[path.length - 2].x, path[path.length - 2].y);
  const angle = Math.atan2(last.y - prev.y, last.x - prev.x);
  ctx.fillStyle = PALETTE.pathLine;
  ctx.beginPath();
  ctx.moveTo(last.x + Math.cos(angle) * 16, last.y + Math.sin(angle) * 16);
  ctx.lineTo(last.x + Math.cos(angle + 2.5) * 13, last.y + Math.sin(angle + 2.5) * 13);
  ctx.lineTo(last.x + Math.cos(angle - 2.5) * 13, last.y + Math.sin(angle - 2.5) * 13);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

/** Reticles on every foe the selected hero can strike right now. */
export function drawTargetReticles(ctx, state, time) {
  if (!state.strikeTargets) return;
  for (const foe of state.strikeTargets) {
    const c = tileCenter(foe.x, foe.y);
    const r = 27 + Math.sin(time * 5.5) * 2.5;
    ctx.strokeStyle = '#ff5a4d';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, a - 0.42, a + 0.42);
      ctx.stroke();
    }
    ctx.fillStyle = '#ff5a4d';
    ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚔', c.x + 25, c.y - 20);
  }
}

/** Arrow showing where a Wave Push will send its victim — lava included. */
export function drawPushArrow(ctx, state) {
  const push = state.pushPreview;
  if (!push) return;
  const from = tileCenter(push.fromX, push.fromY);
  const to = tileCenter(push.x, push.y);
  ctx.save();
  ctx.strokeStyle = push.hazard ? '#ff5a2a' : '#7ee8ff';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 4;
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.beginPath();
  ctx.moveTo(to.x + Math.cos(angle) * 20, to.y + Math.sin(angle) * 20);
  ctx.lineTo(to.x + Math.cos(angle + 2.6) * 15, to.y + Math.sin(angle + 2.6) * 15);
  ctx.lineTo(to.x + Math.cos(angle - 2.6) * 15, to.y + Math.sin(angle - 2.6) * 15);
  ctx.closePath(); ctx.fill();
  if (push.hazard) {
    ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,8,4,0.9)';
    const label = push.hazard === 'lava' ? 'INTO LAVA! +8' : 'INTO WATER! +4';
    ctx.strokeText(label, to.x, to.y - 34);
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(label, to.x, to.y - 34);
  }
  ctx.restore();
}

/** Keyboard cursor + mouse hover tile. */
export function drawCursor(ctx, state, time) {
  const { cursor, hover } = state;
  if (hover && state.phase === 'player') {
    const r = tileRect(hover.x, hover.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
  }
  if (cursor && state.usingKeyboard) {
    const r = tileRect(cursor.x, cursor.y);
    const inset = 4 + Math.sin(time * 6) * 1.6;
    ctx.strokeStyle = '#ffe97a';
    ctx.lineWidth = 3;
    const L = 15;
    ctx.beginPath();
    for (const [cx, cy, dx, dy] of [
      [r.x + inset, r.y + inset, 1, 1], [r.x + r.w - inset, r.y + inset, -1, 1],
      [r.x + inset, r.y + r.h - inset, 1, -1], [r.x + r.w - inset, r.y + r.h - inset, -1, -1],
    ]) {
      ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L);
    }
    ctx.stroke();
  }
}

/** Particles (sparks, splashes, heal motes) and floating combat text. */
export function drawEffects(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    const alpha = Math.max(0, Math.min(1, f.life / 0.45));
    ctx.globalAlpha = alpha;
    ctx.font = `bold ${f.size}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(14,8,20,0.92)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

/** Board coordinates label in the corner — a small cartographer's touch. */
export function drawBoardCompass(ctx) {
  ctx.fillStyle = 'rgba(245,238,221,0.55)';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('N ↑', 140, 76); // clear of the TURN ORDER pill
}
