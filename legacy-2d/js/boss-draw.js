'use strict';
// ===== 饕餮繪製：青銅饕餮紋面具、羊角、虎齒、腋下之目；招式預兆、封印、血條、登場名號 =====
const TAOTIE = {
  fur: '#1a1816', furLight: '#36312a', furDark: '#0b0a09',
  bronze: '#4e5c42', bronzeLight: '#7f9060', bronzeDark: '#232b1b',
  horn: '#8a7a5a', hornDark: '#55482f',
  eye: '#ffcc40', pupil: '#c81e10', fang: '#e8e0c8', maw: '#3a0808', tongue: '#8a2020', claw: '#b8a888',
};
const BOSS_SPRITE = { w: 46, h: 36, offX: 4, offY: 8 };

function taotiePose(b) {
  const s = b.state;
  return {
    open: s === 'inhale' || s === 'bite' || s === 'spit' || s === 'windSpit',
    lowered: s === 'windCharge' || s === 'charge',
    stunned: s === 'stunned',
    airborne: s === 'leap',
    step: s === 'charge' ? Math.floor(b.anim / 3) % 2 : s === 'idle' && Math.abs(b.vx) > 0 ? Math.floor(b.anim / 10) % 2 : 0,
    breathe: s === 'idle' || s === 'stunned' || s === 'biteRecover' ? Math.floor(b.anim / 24) % 2 : 0,
  };
}

function taotieShapes(pose) {
  const { step, breathe, airborne } = pose;
  const hy = pose.lowered ? 2 : 0;
  const legH = airborne ? 6 : 10;
  const T = TAOTIE;
  return [
    [6, 24 + (step ? 1 : 0), 5, legH - (step ? 1 : 0), T.fur], [13, 24, 5, legH, T.fur],
    [26, 24, 5, legH, T.fur], [32, 24 + (step ? 0 : 1), 5, legH - (step ? 0 : 1), T.fur],
    [0, 10 + breathe, 5, 6, T.fur],
    [3, 8 + breathe, 28, 17 - breathe, T.fur], [8, 5 + breathe, 16, 4, T.fur],
    [4, 6 + breathe, 6, 3, T.fur], [12, 3 + breathe, 8, 3, T.fur], [21, 4 + breathe, 7, 3, T.fur],
    // 羊角：由頭頂向外捲曲成螺旋
    [25, -2 + hy, 6, 2, T.horn], [23, -1 + hy, 3, 5, T.horn], [24, 4 + hy, 4, 2, T.horn],
    [42, -2 + hy, 6, 2, T.horn], [47, -1 + hy, 3, 5, T.horn], [45, 4 + hy, 4, 2, T.horn],
    [28, 2 + hy, 17, 19, T.bronze],
    pose.open ? [30, 13 + hy, 14, 10, T.maw] : [31, 15 + hy, 12, 5, T.maw],
  ];
}

function taotieDetails(pose, b) {
  const hy = pose.lowered ? 2 : 0;
  const T = TAOTIE;
  const look = 1;
  const eyes = pose.stunned
    ? [[31, 7 + hy, 4, 1, T.bronzeDark], [39, 7 + hy, 4, 1, T.bronzeDark]]
    : [[31, 6 + hy, 4, 3, T.eye], [39, 6 + hy, 4, 3, T.eye], [32 + look, 7 + hy, 2, 1, T.pupil], [40 + look, 7 + hy, 2, 1, T.pupil]];
  const fangs = pose.open
    ? [[31, 13 + hy, 2, 3, T.fang], [41, 13 + hy, 2, 3, T.fang], [33, 20 + hy, 1, 3, T.fang], [40, 20 + hy, 1, 3, T.fang], [34, 19 + hy, 6, 2, T.tongue]]
    : [[32, 14 + hy, 1, 3, T.fang], [34, 15 + hy, 1, 2, T.fang], [39, 15 + hy, 1, 2, T.fang], [41, 14 + hy, 1, 3, T.fang]];
  return [
    // 羊毛
    [6, 9, 3, 2, T.furLight], [13, 7, 3, 2, T.furLight], [20, 9, 3, 2, T.furLight], [9, 15, 3, 2, T.furLight],
    [17, 13, 3, 2, T.furLight], [24, 16, 2, 2, T.furLight], [2, 11, 2, 2, T.furLight], [4, 22, 26, 3, T.furDark],
    // 目在腋下
    [23, 20, 3, 2, T.eye], [24, 20, 1, 2, T.pupil],
    // 角紋
    [26, -2 + hy, 1, 2, T.hornDark], [28, -2 + hy, 1, 2, T.hornDark], [23, 1 + hy, 3, 1, T.hornDark], [25, 4 + hy, 1, 1, T.hornDark],
    [44, -2 + hy, 1, 2, T.hornDark], [46, -2 + hy, 1, 2, T.hornDark], [47, 1 + hy, 3, 1, T.hornDark], [47, 4 + hy, 1, 1, T.hornDark],
    [13, 3, 3, 1, T.furLight], [22, 4, 3, 1, T.furLight], [5, 6, 2, 1, T.furLight],
    // 青銅饕餮紋
    [28, 2 + hy, 17, 1, T.bronzeLight], [29, 5 + hy, 15, 1, T.bronzeDark], [30, 3 + hy, 3, 1, T.bronzeLight],
    [40, 3 + hy, 3, 1, T.bronzeLight], [36, 4 + hy, 2, 9, T.bronzeDark], [29, 10 + hy, 4, 1, T.bronzeDark],
    [29, 11 + hy, 1, 2, T.bronzeDark], [41, 10 + hy, 4, 1, T.bronzeDark], [44, 11 + hy, 1, 2, T.bronzeDark],
    [30, 18 + hy, 2, 2, T.bronzeLight], [42, 18 + hy, 2, 2, T.bronzeLight],
    ...eyes,
    ...fangs,
    // 人爪
    [26, 32, 5, 2, T.claw], [32, 32, 5, 2, T.claw], [26, 34, 1, 1, T.claw], [29, 34, 1, 1, T.claw], [33, 34, 1, 1, T.claw], [36, 34, 1, 1, T.claw],
  ];
}

function drawTaotieSprite(ctx, b, sx, sy, tint) {
  const pose = taotiePose(b);
  const mirror = b.facing < 0;
  const details = taotieDetails(pose, b);
  drawSprite(ctx, sx, sy, BOSS_SPRITE.w, BOSS_SPRITE.h, taotieShapes(pose), details, mirror, false, tint);
  return { pose, mirror };
}

// 以面向計算精靈圖內座標的實際螢幕位置
function spriteX(sx, mirror, x) {
  return mirror ? sx + BOSS_SPRITE.w - x : sx + x;
}

function drawTelegraphs(ctx, gctx, b, camX, camY, t) {
  const ground = arenaGround() - camY - LIFT;
  const pulse = 0.5 + 0.5 * Math.sin(t * 0.5);
  if (b.state === 'windCharge') {
    const x0 = b.facing > 0 ? b.x + b.w - camX : b.x - camX;
    const x1 = (b.facing > 0 ? arenaRight() : arenaLeft()) - camX;
    ctx.fillStyle = `rgba(220,40,30,${(0.35 + pulse * 0.4).toFixed(2)})`;
    ctx.fillRect(Math.min(x0, x1), ground - 1, Math.abs(x1 - x0), 2);
    glow(gctx, x0 + b.facing * 20, ground, 14, '255,60,40', 0.5 * pulse);
  }
  if (b.state === 'windLeap' || b.state === 'leap') {
    const tx = b.targetX - camX;
    ctx.strokeStyle = `rgba(220,40,30,${(0.5 + pulse * 0.4).toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(tx, ground, 18, 3, 0, 0, Math.PI * 2);
    ctx.stroke();
    glow(gctx, tx, ground, 12, '255,60,40', 0.4);
  }
}

function drawBarrier(ctx, gctx, camX, camY, t) {
  if (!G.arenaLock) return;
  const x = arenaRight() - camX;
  const ground = arenaGround() - camY - LIFT;
  const flick = 0.7 + 0.3 * Math.sin(t * 0.2);
  ctx.fillStyle = `rgba(200,40,30,${(0.25 * flick).toFixed(2)})`;
  ctx.fillRect(x - 2, 0, 4, ground);
  for (let k = 0; k < 4; k++) {
    const y = 60 + k * 40 + Math.sin(t * 0.03 + k) * 2;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x - 4, y - 1, 8, 16);
    ctx.fillStyle = '#e8d48a';
    ctx.fillRect(x - 3, y, 6, 14);
    ctx.fillStyle = '#b8201a';
    ctx.fillRect(x - 1, y + 2, 2, 9);
    ctx.fillRect(x - 2, y + 4, 4, 1);
  }
  emit(gctx, x, ground - 60, 18, '255,60,40', 0.35 * flick, 3);
}

function drawBoss(ctx, gctx, camX, camY, t) {
  const b = G.boss;
  if (!b || b.state === 'dormant' || b.state === 'dead') {
    drawBarrier(ctx, gctx, camX, camY, t);
    return;
  }
  const sx = Math.round(b.x - camX) - BOSS_SPRITE.offX;
  let sy = Math.round(b.y - camY) - BOSS_SPRITE.offY - LIFT;
  drawTelegraphs(ctx, gctx, b, camX, camY, t);
  for (const a of b.afterimages) {
    ctx.globalAlpha = a.life / 25;
    drawTaotieSprite(ctx, b, Math.round(a.x - camX) - BOSS_SPRITE.offX, Math.round(a.y - camY) - BOSS_SPRITE.offY - LIFT, '#5a1a1a');
  }
  ctx.globalAlpha = 1;
  ctx.save();
  if (b.state === 'intro') {
    const ground = arenaGround() - camY - LIFT;
    const rise = clamp((b.t - 20) / 110, 0, 1);
    ctx.fillStyle = 'rgba(8,6,10,0.9)';
    ctx.beginPath();
    ctx.ellipse(sx + 23, ground, 10 + clamp(b.t / 40, 0, 1) * 26, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.rect(sx - 20, 0, 90, ground);
    ctx.clip();
    sy += Math.round((1 - rise) * 44);
  }
  if (b.state === 'dying') {
    ctx.globalAlpha = clamp(1 - b.t / 160, 0, 1);
    sy += Math.round(b.t * 0.08);
  }
  const tint = b.flash > 0 || (b.state === 'dying' && b.t < 40 && b.t % 8 < 4) ? '#ffffff' : null;
  const { pose, mirror } = drawTaotieSprite(ctx, b, sx, sy, tint);
  ctx.restore();
  drawBossFx(ctx, gctx, b, sx, sy, pose, mirror, t);
  drawBarrier(ctx, gctx, camX, camY, t);
}

function drawBossFx(ctx, gctx, b, sx, sy, pose, mirror, t) {
  if (b.state === 'dying') return;
  const hy = pose.lowered ? 2 : 0;
  if (!pose.stunned) {
    emit(gctx, spriteX(sx, mirror, 33), sy + 7.5 + hy, 5, '255,190,60', 0.8, 2.5);
    emit(gctx, spriteX(sx, mirror, 41), sy + 7.5 + hy, 5, '255,190,60', 0.8, 2.5);
  }
  emit(gctx, spriteX(sx, mirror, 24.5), sy + 21, 4, '255,190,60', 0.6, 2);
  light(sx + 23, sy + 18, 60, '170,40,30', 0.3);
  if (pose.open) emit(gctx, spriteX(sx, mirror, 37), sy + 18 + hy, 10, '120,230,160', 0.6, 3);
  if (pose.stunned) {
    for (let k = 0; k < 3; k++) {
      const a = t * 0.12 + k * 2.1;
      ctx.fillStyle = '#f1e8d2';
      ctx.fillRect(Math.round(spriteX(sx, mirror, 37) + Math.cos(a) * 9), Math.round(sy - 6 + Math.sin(a) * 3), 2, 2);
    }
  }
}

function drawBossShots(ctx, gctx, camX, camY, t) {
  for (const s of G.bossShots) {
    const x = s.x - camX;
    const y = s.y - camY - LIFT;
    if (s.kind === 'flame') {
      const r = 5 + Math.sin(t * 0.5) * 0.6;
      disc(ctx, x + 5, y + 5, r + 1, OUTLINE);
      disc(ctx, x + 5, y + 5, r, '#2f7a56');
      disc(ctx, x + 5, y + 4.5, r * 0.6, '#8ef0b0');
      disc(ctx, x + 5, y + 4, r * 0.25, '#f0fff4');
      emit(gctx, x + 5, y + 5, 9, '120,230,160', 0.8, 2.5);
    } else {
      const dir = Math.sign(s.vx);
      for (let k = 0; k < 3; k++) {
        const bx = x + k * 4;
        const h = 6 + ((k + Math.floor(t / 3)) % 2) * 4;
        poly(ctx, OUTLINE, bx - 1, y + s.h + 1, bx + 2 + dir, y + s.h - h - 1, bx + 5, y + s.h + 1);
        poly(ctx, '#2a2430', bx, y + s.h, bx + 2 + dir, y + s.h - h, bx + 4, y + s.h);
        ctx.fillStyle = '#d83a2a';
        ctx.fillRect(Math.round(bx + 1.5 + dir), Math.round(y + s.h - h), 1, 2);
      }
      emit(gctx, x + 6, y + s.h - 4, 6, '255,60,40', 0.4, 2);
    }
  }
}

// ---------- HUD：血條、登場名號 ----------
function drawBossBar() {
  const b = G.boss;
  if (!b || !G.bossStarted || b.state === 'dead' || b.state === 'dormant') return;
  const u = U();
  const x = 140;
  const y = 250;
  const w = 200;
  text('凶獸・饕餮', x, y - 9, 12, MOONLIT, 'left', 700, 'rgba(8,10,18,0.85)', TITLE_FONT);
  sctx.fillStyle = OUTLINE;
  sctx.fillRect((x - 2) * u, (y - 2) * u, (w + 4) * u, 9 * u);
  sctx.fillStyle = '#2a2026';
  sctx.fillRect(x * u, y * u, w * u, 5 * u);
  sctx.fillStyle = '#f1e8d2';
  sctx.fillRect(x * u, y * u, (w * b.hpTrail / BOSS.hp) * u, 5 * u);
  const enraged = bossEnraged(b) && b.state !== 'dying';
  const pulse = enraged ? 0.75 + 0.25 * Math.sin(G.frame * 0.25) : 1;
  sctx.fillStyle = enraged ? `rgba(230,60,40,${pulse.toFixed(2)})` : '#b8432f';
  sctx.fillRect(x * u, y * u, (w * b.hp / BOSS.hp) * u, 5 * u);
  sctx.fillStyle = 'rgba(255,255,255,0.25)';
  sctx.fillRect(x * u, y * u, (w * b.hp / BOSS.hp) * u, u);
}

function drawBossTitle() {
  if (G.bossTitle <= 0) return;
  const elapsed = 230 - G.bossTitle;
  if (elapsed < 60) return;
  const a = clamp(Math.min((elapsed - 60) / 25, G.bossTitle / 40), 0, 1);
  sctx.globalAlpha = a;
  text('饕　餮', VW / 2, 98, 52, MOONLIT, 'center', 700, 'rgba(8,10,18,0.9)', TITLE_FONT);
  seal('凶', VW / 2 + 74, 112, 18);
  text('山海經・羊身人面　其目在腋下　虎齒人爪', VW / 2, 132, 8.5, DIM, 'center', 600);
  sctx.globalAlpha = 1;
}
