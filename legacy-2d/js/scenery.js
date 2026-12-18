'use strict';
// ===== 背景／前景景深圖層（月夜水墨山水，多層視差） =====
// 注意：這裡的 camX 是「浮點」鏡頭座標，讓視差層平滑捲動、不抖動
const MOON = { x: 372, y: 70 };
const PAGODA_SPAN = 1500;
let skyGrad = null;

const wrap = (v, span) => ((v % span) + span) % span;

// ---------- 夜空、明月、星點、雲帶 ----------
function drawSkyLayer(ctx, t, camX) {
  if (!skyGrad) {
    skyGrad = ctx.createLinearGradient(0, 0, 0, VH);
    skyGrad.addColorStop(0, '#0b0e1a');
    skyGrad.addColorStop(0.5, '#161c2e');
    skyGrad.addColorStop(1, '#262d44');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 90; i++) {
    const y = hash2(i, 2) * 150;
    const a = (0.25 + 0.75 * hash2(i, 3)) * (0.55 + 0.45 * Math.sin(t * 0.03 + i)) * (1 - y / 170);
    ctx.fillStyle = `rgba(230,232,255,${a.toFixed(2)})`;
    ctx.fillRect(Math.floor(wrap(hash2(i, 1) * VW - camX * 0.01, VW)), Math.floor(y), 1, 1);
  }
  disc(ctx, MOON.x, MOON.y, 30, 'rgba(200,210,240,0.08)');
  disc(ctx, MOON.x, MOON.y, 19, '#f3eedb');
  disc(ctx, MOON.x - 5, MOON.y - 4, 4, 'rgba(200,195,175,0.6)');
  disc(ctx, MOON.x + 6, MOON.y + 5, 3, 'rgba(200,195,175,0.5)');
  disc(ctx, MOON.x + 3, MOON.y - 8, 2, 'rgba(200,195,175,0.5)');
  drawNightClouds(ctx, t, camX);
}

function drawNightClouds(ctx, t, camX) {
  const span = VW + 300;
  for (let i = 0; i < 6; i++) {
    const x = wrap(hash2(i, 5) * span - t * (0.015 + hash2(i, 6) * 0.02) - camX * 0.03, span) - 150;
    const y = 40 + hash2(i, 7) * 70;
    const w = 50 + hash2(i, 8) * 70;
    ctx.fillStyle = 'rgba(8,10,18,0.55)';
    ctx.beginPath();
    ctx.ellipse(x, y, w, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(170,185,225,0.28)';
    ctx.beginPath();
    ctx.ellipse(x + 6, y - 2.5, w * 0.7, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------- 遠山：水墨峰巒，峰頂濃、山腳隱入月下雲霧 ----------
function peakY(x, seed, spacing, hMin, hMax, base) {
  const i0 = Math.floor(x / spacing);
  let best = base;
  for (let i = i0 - 2; i <= i0 + 2; i++) {
    const cx = i * spacing + hash2(i, seed) * spacing * 0.6;
    const h = hMin + hash2(i, seed + 1) * (hMax - hMin);
    const w = spacing * (0.3 + hash2(i, seed + 2) * 0.25);
    const d = (x - cx) / w;
    best = Math.min(best, base - h * Math.exp(-d * d * 1.4));
  }
  return best + Math.sin(x * 0.21 + seed) * 1.2;
}

// 以 2px 取樣點繪製稜線：取樣點對齊「世界座標」而非螢幕，捲動時形狀不會閃動
function ridgePath(ctx, off, opt, close) {
  const { seed, spacing, hMin, hMax, base } = opt;
  const STEP_X = 2;
  const start = Math.floor(off / STEP_X) * STEP_X;
  ctx.beginPath();
  if (close) ctx.moveTo(-STEP_X, base + 12);
  for (let wx = start - STEP_X; wx <= off + VW + STEP_X; wx += STEP_X) {
    const y = peakY(wx, seed, spacing, hMin, hMax, base);
    if (!close && wx === start - STEP_X) ctx.moveTo(wx - off, y);
    else ctx.lineTo(wx - off, y);
  }
  if (close) {
    ctx.lineTo(VW + STEP_X, base + 12);
    ctx.closePath();
  }
}

function drawInkRange(ctx, off, opt) {
  const { base, hMax, rgb, alpha, rim } = opt;
  const g = ctx.createLinearGradient(0, base - hMax, 0, base + 12);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(0.6, `rgba(${rgb},${alpha * 0.7})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ridgePath(ctx, off, opt, true);
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1;
  ridgePath(ctx, off, opt, false);
  ctx.stroke();
}

function mistBand(ctx, y0, y1, alpha) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, 'rgba(90,105,145,0)');
  g.addColorStop(0.6, `rgba(90,105,145,${alpha})`);
  g.addColorStop(1, `rgba(60,70,100,${alpha * 0.6})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, VW, y1 - y0);
}

const FAR_A = { seed: 11, spacing: 120, hMin: 60, hMax: 125, base: 205, rgb: '30,36,56', alpha: 0.85, rim: 'rgba(160,175,215,0.35)' };
const FAR_B = { seed: 23, spacing: 95, hMin: 40, hMax: 90, base: 222, rgb: '14,17,28', alpha: 0.92, rim: 'rgba(140,155,200,0.3)' };

function pagodaX(camX) {
  return wrap(640 - camX * 0.05, PAGODA_SPAN) - 200;
}

function pagodaBaseY(camX) {
  const px = pagodaX(camX);
  return peakY(px + camX * 0.05, FAR_A.seed, FAR_A.spacing, FAR_A.hMin, FAR_A.hMax, FAR_A.base) + 3;
}

function drawPagoda(ctx, x, y) {
  const col = 'rgba(12,14,24,0.95)';
  ctx.fillStyle = col;
  for (let k = 0; k < 5; k++) {
    const w = 12 - k * 2;
    const yy = y - k * 7;
    ctx.fillRect(x - w / 2, yy - 5, w, 5);
    poly(ctx, col, x - w / 2 - 3, yy - 5, x + w / 2 + 3, yy - 5, x + w / 2, yy - 7, x - w / 2, yy - 7);
  }
  ctx.fillRect(x - 0.5, y - 44, 1, 8);
  ctx.fillStyle = '#ffcf7a';
  for (let k = 0; k < 4; k++) ctx.fillRect(x - 0.5, y - 3 - k * 7, 1, 2);
}

function drawFarLayer(ctx, t, camX) {
  ctx.clearRect(0, 0, VW, VH);
  const offA = camX * 0.05;
  drawInkRange(ctx, offA, FAR_A);
  const px = pagodaX(camX);
  if (px > -30 && px < VW + 30) drawPagoda(ctx, px, pagodaBaseY(camX));
  mistBand(ctx, 150, 215, 0.5);
  drawInkRange(ctx, camX * 0.12, FAR_B);
  mistBand(ctx, 185, 240, 0.55);
}

// ---------- 中景：丘陵與水墨松 ----------
function drawPine(ctx, x, gy, h, s) {
  ctx.fillStyle = 'rgba(6,8,12,0.95)';
  let tx = x;
  for (let y = gy; y > gy - h; y -= 3) {
    tx += (hash2(s, y) - 0.5) * 1.6;
    ctx.fillRect(tx, y - 3, 2, 3);
  }
  for (let k = 0; k < 4; k++) {
    const cy = gy - h + k * (h / 5) + 2;
    const cx = tx + (k % 2 ? 6 : -5) * (0.6 + hash2(s, k) * 0.6);
    const w = 7 + hash2(s, k + 9) * 7;
    ctx.fillStyle = 'rgba(110,130,170,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx + 1, cy - 1.5, w, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(8,10,14,0.95)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, w + 1, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

const HILL = { seed: 37, spacing: 150, hMin: 15, hMax: 35, base: 236, rgb: '10,12,18', alpha: 0.95, rim: 'rgba(130,145,190,0.3)' };

function drawMidLayer(ctx, t, camX) {
  ctx.clearRect(0, 0, VW, VH);
  const off = camX * 0.35;
  drawInkRange(ctx, off, HILL);
  const S = 60;
  for (let i = Math.floor(off / S) - 1; i <= Math.floor((off + VW) / S) + 1; i++) {
    if (hash2(i, 11) > 0.55) continue;
    const wx = i * S + hash2(i, 12) * 30;
    const gy = peakY(wx, HILL.seed, HILL.spacing, HILL.hMin, HILL.hMax, HILL.base) + 4;
    drawPine(ctx, wx - off, gy, 26 + hash2(i, 13) * 26, i);
  }
  // 遠處村落燈火
  ctx.fillStyle = '#ffc070';
  for (let i = Math.floor(off / 37) - 1; i <= Math.floor((off + VW) / 37) + 1; i++) {
    if (hash2(i, 17) > 0.3) continue;
    const wx = i * 37 + hash2(i, 18) * 30;
    ctx.fillRect(wx - off, peakY(wx, HILL.seed, HILL.spacing, HILL.hMin, HILL.hMax, HILL.base) + 6, 1, 1);
  }
  mistBand(ctx, 210, 270, 0.4);
}

// ---------- 近景：竹林與山石 ----------
function drawBamboo(ctx, x, gy, h, s, t) {
  const sway = Math.sin(t * 0.015 + s) * 2;
  for (let k = 0; k < 3; k++) {
    const bx = x + k * 7 + hash2(s, k) * 4;
    const hh = h * (0.75 + hash2(s, k + 3) * 0.35);
    const lean = sway * (hh / h);
    poly(ctx, 'rgba(22,32,28,0.97)', bx, gy, bx + 3, gy, bx + 3 + lean, gy - hh, bx + lean, gy - hh);
    poly(ctx, 'rgba(110,135,150,0.35)', bx + 2, gy, bx + 3, gy, bx + 3 + lean, gy - hh, bx + 2 + lean, gy - hh);
    ctx.fillStyle = 'rgba(4,6,6,0.95)';
    for (let j = 16; j < hh; j += 16) ctx.fillRect(bx + lean * (j / hh), gy - j, 3, 1);
    ctx.fillStyle = 'rgba(14,22,18,0.97)';
    for (let j = 0; j < 4; j++) {
      const ly = gy - hh * (0.45 + j * 0.15);
      const lx = bx + lean * ((gy - ly) / hh) + (j % 2 ? 4 : -2);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate((j % 2 ? 0.5 : -0.5) + sway * 0.05);
      ctx.beginPath();
      ctx.ellipse(j % 2 ? 6 : -6, 0, 7, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawRock(ctx, x, gy, s) {
  const w = 16 + hash2(s, 1) * 16;
  const h = 10 + hash2(s, 2) * 14;
  poly(ctx, 'rgba(6,6,10,0.95)', x, gy, x + w * 0.15, gy - h, x + w * 0.6, gy - h - 3, x + w, gy - h * 0.4, x + w, gy);
  poly(ctx, 'rgba(48,54,72,0.95)', x + 2, gy - 1, x + w * 0.17, gy - h + 2, x + w * 0.55, gy - h, x + w - 2, gy - h * 0.4, x + w - 2, gy - 1);
  poly(ctx, 'rgba(120,135,175,0.45)', x + w * 0.17, gy - h + 2, x + w * 0.55, gy - h, x + w * 0.5, gy - h + 2);
}

const NEAR_GROUND = { seed: 51, spacing: 200, hMin: 4, hMax: 10, base: 248, rgb: '6,8,12', alpha: 0.95, rim: 'rgba(110,125,165,0.3)' };

function drawNearLayer(ctx, t, camX) {
  ctx.clearRect(0, 0, VW, VH);
  const off = camX * 0.7;
  drawInkRange(ctx, off, NEAR_GROUND);
  ctx.fillStyle = 'rgba(6,8,12,0.9)';
  ctx.fillRect(0, 252, VW, VH - 252);
  const S = 80;
  for (let i = Math.floor(off / S) - 1; i <= Math.floor((off + VW) / S) + 1; i++) {
    const r = hash2(i, 20);
    const wx = i * S + hash2(i, 23) * 40;
    const gy = peakY(wx, NEAR_GROUND.seed, NEAR_GROUND.spacing, NEAR_GROUND.hMin, NEAR_GROUND.hMax, NEAR_GROUND.base) + 3;
    if (r < 0.55) drawBamboo(ctx, wx - off, gy, 110 + hash2(i, 24) * 80, i, t);
    else if (r < 0.8) drawRock(ctx, wx - off, gy, i);
  }
}

// ---------- 前景：大片失焦的竹葉與墨草 ----------
function drawFgLayer(ctx, t, camX) {
  ctx.clearRect(0, 0, VW, VH);
  const off = camX * 1.35;
  const S = 150;
  const col = '#030407';
  ctx.fillStyle = col;
  for (let i = Math.floor(off / S) - 1; i <= Math.floor((off + VW) / S) + 1; i++) {
    const r = hash2(i, 50);
    const x = i * S + hash2(i, 51) * 60 - off;
    if (r < 0.45) {
      for (let k = 0; k < 8; k++) {
        const bx = x + k * 4 - 16 + hash2(i, 60 + k) * 3;
        const h = 22 + hash2(i, 70 + k) * 40;
        const lean = (hash2(i, 80 + k) - 0.5) * 18 + Math.sin(t * 0.02 + k) * 2;
        poly(ctx, col, bx, VH, bx + lean, VH - h, bx + 3, VH);
      }
    } else if (r < 0.75) {
      ctx.fillStyle = col;
      for (let k = 0; k < 6; k++) {
        ctx.save();
        ctx.translate(x + k * 9 - 20, 4 + (k % 3) * 6 + Math.sin(t * 0.02 + k) * 1.5);
        ctx.rotate(0.9 + (k % 2) * 0.5);
        ctx.beginPath();
        ctx.ellipse(10, 0, 13, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
}

// ---------- 光暈圖層：月華、塔上燈火、前景散景 ----------
// frac：主圖層的次像素偏移，固定在螢幕上的光要反向補償，避免跟著抖
function drawSceneryGlow(gctx, t, camX, frac) {
  glow(gctx, MOON.x + frac, MOON.y, 70, '150,170,230', 0.35);
  glow(gctx, MOON.x + frac, MOON.y, 26, '250,245,225', 0.75);
  const px = pagodaX(camX);
  if (px > -60 && px < VW + 60) glow(gctx, px + frac, pagodaBaseY(camX) - 14, 14, '255,170,90', 0.7);
  const off = camX * 1.35;
  const S = 170;
  for (let i = Math.floor(off / S) - 1; i <= Math.floor((off + VW) / S) + 1; i++) {
    if (hash2(i, 95) > 0.5) continue;
    const x = i * S + hash2(i, 96) * S - off + frac;
    const y = 30 + hash2(i, 97) * 200;
    glow(gctx, x, y, 8 + hash2(i, 98) * 6, '255,180,110', 0.2);
  }
}
