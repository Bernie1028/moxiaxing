'use strict';
// ===== 世界繪製（水墨武俠・月夜）：偽 3D 透視方塊、三頭身俠客、墨妖、烏鴉、燈火 =====
const PERSP = 0.032; // 透視偏移強度：越靠畫面邊緣，越能看到方塊側面
const DEPTH = 5;     // 方塊頂面深度（像素）
const INK = '#2a2622';
const OUTLINE = '#141218';
const persp = (sx) => (VW / 2 - sx) * PERSP;

const TILE_PAL = {
  '#': { top: '#9aa57c', sideR: '#6d604c', sideL: '#55493a' },
  B: { top: '#aaa69c', sideR: '#6c6860', sideL: '#54504a', front: '#8a867c', dark: '#3a3632', light: '#b8b4a9' },
  '?': { top: '#d9705a', sideR: '#7a2a1e', sideL: '#5e2016', front: '#b8432f', dark: '#6e2216', light: '#d9654c' },
  U: { top: '#a39684', sideR: '#5e544a', sideL: '#4a4238', front: '#7e7264', dark: '#4a4238', light: '#958877' },
  '=': { top: '#b8946a', sideR: '#5e4630', sideL: '#46341f', front: '#8a6a48' },
};
const DIRT = ['#b3a283', '#a29174', '#8f7f64', '#7a6c55'];
// 符文方塊上的「銅錢」紋
const COIN_GLYPH = ['..####..', '.#....#.', '#..##..#', '#.#..#.#', '#.#..#.#', '#..##..#', '.#....#.', '..####..'];
const WARM = '255,170,90';

// ---------- 共用繪圖工具 ----------
function poly(ctx, color, ...pts) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

const glowCache = new Map();
function glowSprite(rgb) {
  let s = glowCache.get(rgb);
  if (s) return s;
  s = makeLayer(64, 64, true).c;
  const ctx = s.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, `rgba(${rgb},1)`);
  g.addColorStop(0.25, `rgba(${rgb},0.5)`);
  g.addColorStop(0.6, `rgba(${rgb},0.15)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  glowCache.set(rgb, s);
  return s;
}

function glow(gctx, x, y, r, rgb, alpha = 1) {
  if (alpha <= 0.01 || !gctx) return;
  gctx.globalAlpha = Math.min(1, alpha);
  gctx.drawImage(glowSprite(rgb), x - r, y - r, r * 2, r * 2);
  gctx.globalAlpha = 1;
}

// 光照貼圖（由 main.js 每幀清成環境光後設定）
let lightCtx = null;
function light(x, y, r, rgb, alpha = 1) {
  glow(lightCtx, x, y, r, rgb, alpha);
}

// 光源：同時寫入光照貼圖（照亮周遭）與光暈圖層（泛光）
function emit(gctx, x, y, r, rgb, alpha = 1, reach = 2.6) {
  glow(gctx, x, y, r, rgb, alpha);
  light(x, y, r * reach, rgb, Math.min(1, alpha * 1.1));
}

// shapes: [x, y, w, h, color]；shapes 會加描邊，details 不加
function drawSprite(ctx, sx, sy, w, h, shapes, details, mirror = false, flipY = false, tint = null) {
  const fx = (x, ww) => (mirror ? w - x - ww : x);
  const fy = (y, hh) => (flipY ? h - y - hh : y);
  ctx.fillStyle = OUTLINE;
  for (const s of shapes) ctx.fillRect(sx + fx(s[0], s[2]) - 1, sy + fy(s[1], s[3]) - 1, s[2] + 2, s[3] + 2);
  for (const s of tint ? shapes : shapes.concat(details)) {
    ctx.fillStyle = tint || s[4];
    ctx.fillRect(sx + fx(s[0], s[2]), sy + fy(s[1], s[3]), s[2], s[3]);
  }
}

function bumpOffset(tx, ty) {
  const b = G.bumps.get(tx + ',' + ty);
  return b ? -Math.round(Math.sin((b / 10) * Math.PI) * 5) : 0;
}

// ---------- 圖塊：背面（頂面、側面） ----------
function drawTileBack(ctx, tx, ty, c, sx, sy) {
  const pal = TILE_PAL[c];
  if (!pal) return;
  const dxL = persp(sx);
  const dxR = persp(sx + TILE);
  const dy = -DEPTH;
  const h = c === '=' ? 5 : TILE;
  const surface = !solidAt(tx, ty - 1);
  const sideOpen = (n) => !isSolid(n) && !(c === '=' && n === '=');
  if (dxR > 0 && sideOpen(tileAt(tx + 1, ty))) {
    const x = sx + TILE;
    poly(ctx, pal.sideR, x, sy, x + dxR, sy + dy, x + dxR, sy + h + dy, x, sy + h);
    if (c === '#' && surface) poly(ctx, '#6e7a56', x, sy, x + dxR, sy + dy, x + dxR, sy + dy + 3, x, sy + 3);
  }
  if (dxL < 0 && sideOpen(tileAt(tx - 1, ty))) {
    poly(ctx, pal.sideL, sx, sy, sx + dxL, sy + dy, sx + dxL, sy + h + dy, sx, sy + h);
    if (c === '#' && surface) poly(ctx, '#5c6748', sx, sy, sx + dxL, sy + dy, sx + dxL, sy + dy + 3, sx, sy + 3);
  }
  if (!surface) return;
  poly(ctx, pal.top, sx, sy, sx + TILE, sy, sx + TILE + dxR, sy + dy, sx + dxL, sy + dy);
  if (c === '#') drawGrassTop(ctx, tx, ty, sx, sy, dxL);
}

function drawGrassTop(ctx, tx, ty, sx, sy, dxL) {
  const colors = ['#c3c9a4', '#7c8a5e', '#e2a6a8', '#5d6a48'];
  for (let k = 0; k < 4; k++) {
    const r = hash2(tx * 9 + k, ty * 5);
    const depth = 1 + Math.floor(hash2(tx + k * 3, ty) * 3);
    const x = sx + 1 + Math.floor(r * 14) + Math.round(dxL * (depth / DEPTH));
    ctx.fillStyle = colors[Math.floor(hash2(tx * 3 + k, ty * 7) * colors.length)];
    ctx.fillRect(x, sy - depth, 1, 1);
  }
}

// ---------- 圖塊：正面 ----------
function drawGroundFront(ctx, tx, ty, sx, sy) {
  let depth = 0;
  while (depth < 3 && solidAt(tx, ty - depth - 1)) depth++;
  ctx.fillStyle = DIRT[depth];
  ctx.fillRect(sx, sy, TILE, TILE);
  for (let i = 0; i < 5; i++) {
    const r = hash2(tx * 31 + i, ty * 17);
    const px = sx + Math.floor(hash2(tx + i * 7, ty * 3) * 15);
    const py = sy + Math.floor(hash2(tx * 5, ty + i * 11) * 15);
    ctx.fillStyle = r > 0.5 ? '#cfc2a4' : '#5a4e40';
    ctx.fillRect(px, py, r > 0.8 ? 3 : 1, 1); // 乾筆皴擦
  }
  if (hash2(tx, ty * 7) < 0.22) {
    const px = sx + 3 + Math.floor(hash2(tx, ty) * 8);
    const py = sy + 5 + Math.floor(hash2(ty, tx) * 7);
    ctx.fillStyle = '#6e6a62';
    ctx.fillRect(px, py, 4, 3);
    ctx.fillStyle = '#a9a59a';
    ctx.fillRect(px, py, 3, 1);
  }
  ctx.fillStyle = 'rgba(42,38,34,0.75)';
  if (!solidAt(tx - 1, ty)) ctx.fillRect(sx, sy, 1, TILE);
  if (!solidAt(tx + 1, ty)) ctx.fillRect(sx + 15, sy, 1, TILE);
  if (depth > 0) return;
  ctx.fillStyle = '#7d8a62';
  ctx.fillRect(sx, sy, TILE, 3);
  ctx.fillStyle = INK;
  ctx.fillRect(sx, sy, TILE, 1);
  ctx.fillStyle = '#5c6a48';
  for (let x = 0; x < TILE; x++) {
    const len = Math.floor(hash2(tx * 16 + x, ty) * 4);
    if (len) ctx.fillRect(sx + x, sy + 3, 1, len);
  }
}

function drawBlockFront(ctx, gctx, c, sx, sy, t) {
  const pal = TILE_PAL[c];
  ctx.fillStyle = pal.front;
  ctx.fillRect(sx, sy, TILE, TILE);
  ctx.fillStyle = pal.light;
  ctx.fillRect(sx + 1, sy + 1, TILE - 2, 1);
  ctx.fillStyle = INK;
  ctx.fillRect(sx, sy, TILE, 1);
  ctx.fillRect(sx, sy + 15, TILE, 1);
  ctx.fillRect(sx, sy, 1, TILE);
  ctx.fillRect(sx + 15, sy, 1, TILE);
  ctx.fillStyle = pal.dark;
  if (c === 'B') {
    ctx.fillRect(sx, sy + 7, TILE, 1);
    ctx.fillRect(sx + 7, sy, 1, 7);
    ctx.fillRect(sx + 3, sy + 8, 1, 7);
    ctx.fillRect(sx + 11, sy + 8, 1, 7);
  } else if (c === '?') {
    const pulse = 0.5 + 0.5 * Math.sin(t * 0.08 + sx * 0.05);
    ctx.fillStyle = pulse > 0.5 ? '#ffe7a8' : '#f2c56a';
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) if (COIN_GLYPH[y][x] === '#') ctx.fillRect(sx + 4 + x, sy + 4 + y, 1, 1);
    }
    emit(gctx, sx + 8, sy + 8, 9, '255,170,80', 0.35 + pulse * 0.25, 2);
  } else if (c === 'U') {
    ctx.fillRect(sx + 3, sy + 3, 2, 2);
    ctx.fillRect(sx + 11, sy + 3, 2, 2);
    ctx.fillRect(sx + 3, sy + 11, 2, 2);
    ctx.fillRect(sx + 11, sy + 11, 2, 2);
  }
}

function drawPlankFront(ctx, sx, sy) {
  ctx.fillStyle = TILE_PAL['='].front;
  ctx.fillRect(sx, sy, TILE, 5);
  ctx.fillStyle = '#b8946a';
  ctx.fillRect(sx, sy + 1, TILE, 1);
  ctx.fillStyle = INK;
  ctx.fillRect(sx, sy, TILE, 1);
  ctx.fillRect(sx, sy + 4, TILE, 1);
  ctx.fillRect(sx + 15, sy, 1, 5);
  ctx.fillRect(sx + 4, sy + 2, 1, 2);
  ctx.fillRect(sx + 11, sy + 2, 1, 2);
}

function drawSpikes(ctx, sx, sy) {
  const base = sy + TILE - LIFT;
  for (let k = 0; k < 3; k++) {
    const bx = sx + 1 + k * 5;
    poly(ctx, INK, bx - 1, base + 1, bx + 2.5, base - 10, bx + 6, base + 1);
    poly(ctx, '#c7c5bf', bx, base, bx + 2.5, base - 9, bx + 5, base);
    poly(ctx, '#6c6a65', bx, base, bx + 2.5, base - 9, bx + 2.5, base);
  }
}

function drawTileFront(ctx, gctx, tx, ty, c, sx, sy, t) {
  if (c === '#') drawGroundFront(ctx, tx, ty, sx, sy);
  else if (c === '=') drawPlankFront(ctx, sx, sy);
  else if (c === '^') drawSpikes(ctx, sx, sy);
  else drawBlockFront(ctx, gctx, c, sx, sy, t);
}

function forVisibleTiles(camX, camY, fn) {
  const x0 = Math.max(0, Math.floor(camX / TILE) - 1);
  const x1 = Math.min(LW - 1, Math.floor((camX + VW) / TILE) + 1);
  for (let ty = 0; ty < LH; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const c = level.grid[ty][tx];
      if (c !== '.') fn(tx, ty, c, tx * TILE - camX, ty * TILE - camY + bumpOffset(tx, ty));
    }
  }
}

// ---------- 陰影 ----------
function drawShadow(ctx, x, w, bottom, camX, camY) {
  const tx = Math.floor((x + w / 2) / TILE);
  let ty = Math.max(0, Math.floor(bottom / TILE));
  for (let k = 0; k < 8 && ty < LH; k++, ty++) {
    const c = tileAt(tx, ty);
    if (!isSolid(c) && c !== '=') continue;
    const dist = ty * TILE - bottom;
    const a = 0.45 * (1 - dist / 128);
    if (a <= 0) return;
    ctx.fillStyle = `rgba(20,18,24,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(x + w / 2 - camX, ty * TILE - camY - LIFT, w * 0.7 * (1 - dist / 256) + 2, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
}

// ---------- 銅錢、浮雲、燈籠、石燈、驛站、劍塚 ----------
function drawCoin(ctx, gctx, cx, cy, t, phase) {
  const hw = Math.max(0.8, 4 * Math.abs(Math.cos(t * 0.06 + phase)));
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(cx, cy, hw + 1, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b85a';
  ctx.beginPath();
  ctx.ellipse(cx, cy, hw, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff0b8';
  ctx.fillRect(Math.round(cx - hw * 0.6), cy - 3, 1, 2);
  if (hw > 1.8) {
    ctx.fillStyle = INK;
    ctx.fillRect(Math.round(cx - hw * 0.3), cy - 1, Math.max(1, Math.round(hw * 0.6)), 2);
  }
  emit(gctx, cx, cy, 7, '255,200,110', 0.45, 2.2);
}

function drawPlatform(ctx, gctx, pl, camX, camY, t) {
  const sx = Math.round(pl.x - camX);
  const sy = Math.round(pl.y - camY);
  const bob = Math.sin(t * 0.05 + pl.phase) * 0.8;
  const puffs = [[5, 4, 5], [14, 3, 7], [25, 2, 8], [36, 3, 7], [44, 4, 5]];
  for (const [x, y, r] of puffs) disc(ctx, sx + x, sy + y + bob, r + 1, INK);
  for (const [x, y, r] of puffs) disc(ctx, sx + x, sy + y + bob, r, '#f7f3ea');
  for (const [x, y, r] of puffs) disc(ctx, sx + x + 1, sy + y + bob + r * 0.45, r * 0.6, '#c9cdd8');
  emit(gctx, sx + pl.w / 2, sy + 4, 16, '170,200,255', 0.3, 2);
}

function drawLamp(ctx, gctx, x, y, t) {
  const sway = Math.sin(t * 0.03 + x) * 1;
  ctx.fillStyle = INK;
  ctx.fillRect(x - 1, y - 34, 2, 34);
  ctx.fillRect(x - 1, y - 34, 7, 2);
  ctx.fillRect(x - 4, y - 2, 8, 2);
  const lx = x + 5 + sway;
  ctx.fillRect(lx - 4, y - 30, 8, 10);
  ctx.fillStyle = '#e0503a';
  ctx.fillRect(lx - 3, y - 29, 6, 8);
  ctx.fillStyle = '#ffb07a';
  ctx.fillRect(lx - 1, y - 28, 2, 6);
  ctx.fillStyle = '#d9a03a';
  ctx.fillRect(lx - 2, y - 31, 4, 1);
  ctx.fillRect(lx - 2, y - 20, 4, 1);
  ctx.fillStyle = '#b8432f';
  ctx.fillRect(lx, y - 19, 1, 4);
  const flick = 0.85 + 0.15 * Math.sin(t * 0.21 + x * 0.3);
  emit(gctx, lx, y - 25, 16, '255,120,70', 0.75 * flick, 5.5);
  glow(gctx, lx, y - 25, 5, '255,230,190', 0.9);
}

function drawStoneLantern(ctx, gctx, x, y, t) {
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 6, y - 4, 12, 4);
  ctx.fillRect(x - 2, y - 16, 4, 12);
  ctx.fillRect(x - 6, y - 19, 12, 3);
  ctx.fillRect(x - 5, y - 27, 10, 8);
  poly(ctx, OUTLINE, x - 9, y - 27, x, y - 34, x + 9, y - 27);
  ctx.fillStyle = '#7c7a76';
  ctx.fillRect(x - 5, y - 3, 10, 2);
  ctx.fillRect(x - 1, y - 15, 2, 10);
  ctx.fillRect(x - 5, y - 18, 10, 1);
  poly(ctx, '#8e8b85', x - 7, y - 28, x, y - 33, x + 7, y - 28);
  const flick = 0.85 + 0.15 * Math.sin(t * 0.27 + x);
  ctx.fillStyle = '#ffcf7a';
  ctx.fillRect(x - 3, y - 25, 6, 4);
  ctx.fillStyle = '#fff4d8';
  ctx.fillRect(x - 1, y - 24, 2, 2);
  emit(gctx, x, y - 23, 12, WARM, 0.75 * flick, 5.5);
}

function drawCheckpoint(ctx, gctx, x, y, t) {
  const on = G.checkpointReached;
  const wave = Math.floor(t / 12) % 2;
  ctx.fillStyle = INK;
  ctx.fillRect(x - 1, y - 50, 2, 50);
  ctx.fillRect(x - 1, y - 50, 16, 2);
  ctx.fillRect(x + 1, y - 48, 14, 22 + wave);
  ctx.fillStyle = on ? '#c8452f' : '#e8e0cc';
  ctx.fillRect(x + 2, y - 47, 12, 20 + wave);
  ctx.fillStyle = on ? '#f4efe2' : INK;
  ctx.font = '10px "Kaiti TC","STKaiti","KaiTi","Songti TC",serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('驛', x + 8, y - 37 + wave * 0.5);
  ctx.fillStyle = INK;
  ctx.fillRect(x - 5, y - 58, 8, 8);
  ctx.fillStyle = on ? '#ffd27a' : '#6a6660';
  ctx.fillRect(x - 4, y - 57, 6, 6);
  if (on) emit(gctx, x - 1, y - 54, 16, '255,150,80', 0.8, 4.5);
  else emit(gctx, x - 1, y - 54, 10, '255,150,80', 0.25, 2);
}

function drawGoal(ctx, gctx, x, y, t) {
  poly(ctx, INK, x - 24, y + 1, x - 15, y - 9, x + 15, y - 9, x + 24, y + 1);
  poly(ctx, '#8a8276', x - 22, y, x - 14, y - 8, x + 14, y - 8, x + 22, y);
  ctx.fillStyle = '#6e6a62';
  ctx.fillRect(x - 12, y - 5, 5, 3);
  ctx.fillRect(x + 6, y - 4, 6, 3);
  ctx.fillStyle = INK;
  ctx.fillRect(x - 10, y - 44, 18, 36);
  ctx.fillStyle = '#a8a397';
  ctx.fillRect(x - 9, y - 43, 16, 34);
  ctx.fillStyle = '#c2bdb0';
  ctx.fillRect(x - 9, y - 43, 16, 2);
  ctx.fillStyle = INK;
  ctx.font = '8px "Kaiti TC","STKaiti","KaiTi","Songti TC",serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('劍', x - 1, y - 33);
  ctx.fillText('塚', x - 1, y - 22);
  const lit = G.goalLit;
  ctx.fillStyle = INK;
  ctx.fillRect(x + 11, y - 40, 4, 34);
  ctx.fillStyle = lit ? '#fff6d8' : '#d8dde0';
  ctx.fillRect(x + 12, y - 30, 2, 23);
  ctx.fillStyle = '#b8943a';
  ctx.fillRect(x + 9, y - 32, 8, 2);
  ctx.fillStyle = '#3a3632';
  ctx.fillRect(x + 12, y - 39, 2, 7);
  ctx.fillStyle = '#c8452f';
  ctx.fillRect(x + 14 + Math.round(Math.sin(t * 0.08)), y - 37, 1, 6);
  // 劍塚兩側常明燈
  drawStoneLantern(ctx, gctx, x - 34, y, t);
  drawStoneLantern(ctx, gctx, x + 40, y, t + 30);
  if (!lit) {
    emit(gctx, x + 13, y - 20, 14, '160,200,255', 0.4 + 0.2 * Math.sin(t * 0.05), 2.5);
    return;
  }
  emit(gctx, x + 13, y - 30, 50, '255,210,130', 0.7, 2.5);
  glow(gctx, x + 13, y - 25, 16, '255,250,230', 0.8);
  gctx.globalAlpha = 0.25 + 0.1 * Math.sin(t * 0.1);
  gctx.fillStyle = 'rgb(255,225,160)';
  gctx.fillRect(x + 9, 0, 8, y - 30);
  gctx.globalAlpha = 1;
}

const PROP_DRAW = { lamp: drawLamp, stone: drawStoneLantern };

function drawProps(ctx, gctx, camX, camY, t) {
  const base = (p) => [p.tx * TILE + 8 - camX, (p.ty + 1) * TILE - camY - LIFT];
  for (const pr of level.props) {
    const [x, y] = base(pr);
    if (x > -80 && x < VW + 80) (PROP_DRAW[pr.type] || drawLamp)(ctx, gctx, x, y, t);
  }
  const [cx, cy] = base(level.checkpoint);
  if (cx > -80 && cx < VW + 80) drawCheckpoint(ctx, gctx, cx, cy, t);
  const [gx, gy] = base(level.goal);
  if (gx > -200 && gx < VW + 200) drawGoal(ctx, gctx, gx, gy, t);
}

function drawParticles(ctx, gctx, camX, camY, t) {
  for (const p of G.particles) {
    const x = p.x - camX;
    const y = p.y - camY;
    const a = clamp(p.life / p.max, 0, 1);
    if (p.kind === 'ember') {
      drawCoin(ctx, gctx, x, y, t * 4, 0);
      continue;
    }
    if (p.kind === 'ring') {
      ctx.strokeStyle = `rgba(255,248,230,${a.toFixed(2)})`;
      ctx.lineWidth = 1 + a * 2;
      ctx.beginPath();
      ctx.arc(x, y, 3 + (1 - a) * 14, 0, Math.PI * 2);
      ctx.stroke();
      glow(gctx, x, y, 14, '255,230,190', a * 0.6);
      continue;
    }
    if (p.kind === 'streak') {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - p.vx * 2.5, y - p.vy * 2.5);
      ctx.stroke();
      ctx.globalAlpha = 1;
      glow(gctx, x, y, 4, p.glow, a * 0.6);
      continue;
    }
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(x), Math.round(y), p.size, p.size);
    ctx.globalAlpha = 1;
    if (p.glow) emit(gctx, x, y, 5, p.glow, a * 0.7, 2);
  }
}

// 夜空螢火：本身發光，也照亮周遭
function drawFireflies(ctx, gctx, camX, camY, t) {
  const S = 50;
  for (let i = Math.floor(camX / S) - 1; i <= Math.floor((camX + VW) / S) + 1; i++) {
    if (hash2(i, 40) > 0.6) continue;
    const x = i * S + hash2(i, 41) * S + Math.sin(t * 0.011 + i) * 16 - camX;
    const y = 50 + hash2(i, 42) * 170 + Math.sin(t * 0.017 + i * 1.7) * 12 - camY;
    const a = 0.5 + 0.5 * Math.sin(t * 0.05 + i * 2.3);
    if (a < 0.12) continue;
    ctx.fillStyle = `rgba(230,255,170,${a.toFixed(2)})`;
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    emit(gctx, x, y, 4, '200,255,140', a * 0.7, 3);
  }
}

// ---------- 主世界圖層 ----------
// view：畫面插值後的玩家與平台（物理狀態本身不被修改）
function drawWorld(ctx, gctx, camX, camY, t, view) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  forVisibleTiles(camX, camY, (tx, ty, c, sx, sy) => { if (c !== '^') drawTileBack(ctx, tx, ty, c, sx, sy); });
  const p = view.player;
  for (const e of G.enemies) if (e.type === 'blob' && !e.dead) drawShadow(ctx, e.x, e.w, e.y + e.h, camX, camY);
  if (G.state !== 'dying') drawShadow(ctx, p.x, p.w, p.y + p.h, camX, camY);
  forVisibleTiles(camX, camY, (tx, ty, c, sx, sy) => drawTileFront(ctx, gctx, tx, ty, c, sx, sy, t));
  drawProps(ctx, gctx, camX, camY, t);
  for (const pl of view.platforms) drawPlatform(ctx, gctx, pl, camX, camY, t);
  for (const em of G.embers) {
    const x = em.x + 4 - camX;
    if (x > -10 && x < VW + 10) drawCoin(ctx, gctx, x, em.y + 5 - camY - LIFT + Math.sin(t * 0.08 + em.phase) * 1.5, t, em.phase);
  }
  for (const e of G.enemies) {
    if (!e.active) continue;
    if (e.type === 'blob') drawWraith(ctx, gctx, e, camX, camY, t);
    else drawSkullCrow(ctx, gctx, e, camX, camY);
  }
  drawBoss(ctx, gctx, camX, camY, t);
  drawBossShots(ctx, gctx, camX, camY, t);
  drawHero(ctx, gctx, p, camX, camY, t);
  drawParticles(ctx, gctx, camX, camY, t);
  drawFireflies(ctx, gctx, camX, camY, t);
}
