'use strict';
// ===== 角色繪製：暗色系刀客大叔、斬擊刀光、墨魘、骷髏鴉 =====

// ---------- 刀客大叔（16×24，低飽和暗色系） ----------
const HERO = {
  hat: '#5e5648', hatDark: '#3a342c', hatLight: '#7c7262',
  hair: '#141216',
  skin: '#b8987e', skinDark: '#8a705c',
  robe: '#33353b', robeDark: '#222328', robeLight: '#4c4f58',
  cloak: '#3d3834', sash: '#5e2a26', inner: '#8e897e',
  pants: '#2a2b30', boot: '#111013', wrap: '#55504a',
  stubble: '#463c34', blade: '#c9ced4',
};

function heroLegs(p, running, frame) {
  if (G.state === 'dying') return [[5, 19, 3, 4], [9, 19, 3, 4]];
  if (p.attack > 0 && p.onGround) return [[3, 19, 3, 5], [10, 19, 3, 5]]; // 弓步
  if (!p.onGround) return p.vy < 0 ? [[5, 19, 3, 4], [9, 18, 3, 4]] : [[4, 19, 3, 5], [9, 19, 3, 4]];
  if (!running) return [[5, 19, 3, 5], [9, 19, 3, 5]];
  return [
    [[5, 19, 3, 5], [9, 19, 3, 5]],
    [[4, 19, 3, 4], [10, 19, 3, 5]],
    [[6, 19, 3, 5], [8, 19, 3, 5]],
    [[3, 19, 3, 4], [10, 19, 3, 4]],
  ][frame];
}

function attackPhase(p) {
  if (p.attack === 0) return 'none';
  if (p.attack < ATTACK.activeStart) return 'windup';
  if (p.attack <= ATTACK.activeEnd) return 'active';
  return 'recover';
}

function heroPose(p, t) {
  const running = p.onGround && Math.abs(p.vx) > 0.2 && p.attack === 0;
  const frame = running ? Math.floor(p.anim / 7) % 4 : 0;
  return {
    running,
    frame,
    phase: attackPhase(p),
    by: (!running && p.onGround && p.attack === 0 ? Math.floor(t / 40) % 2 : 0) + (running && frame % 2 ? -1 : 0),
    wave: Math.floor(t / 7) % 2,
    tail: 3 + Math.min(4, Math.floor(Math.abs(p.vx) * 1.6)) + (p.onGround ? 0 : 1),
    swing: running ? (frame % 2 ? 1 : -1) : 0,
  };
}

function heroArm(pose) {
  const { by, swing, phase } = pose;
  if (phase === 'windup') return [[9, 9 + by, 4, 3, HERO.robe], [11, 8 + by, 2, 2, HERO.skin]];
  if (phase === 'active') return [[10, 13 + by, 5, 3, HERO.robe], [15, 13 + by, 2, 2, HERO.skin]];
  if (phase === 'recover') return [[10, 14 + by, 4, 3, HERO.robe], [13, 16 + by, 2, 2, HERO.skin]];
  return [[10, 13 + by, 3, 4, HERO.robe], [11 + swing, 16 + by, 2, 2, HERO.skin]];
}

function heroShapes(p, pose) {
  const { by, wave, tail } = pose;
  const legs = heroLegs(p, pose.running, pose.frame).map((l) => [...l, HERO.pants]);
  const sheathed = pose.phase === 'none';
  return [
    ...legs,
    [4 - tail, 11 + by + wave, tail + 2, 3, HERO.cloak],       // 披風下擺
    [1, 5 + by + wave, 3, 7, HERO.hair],                       // 散髮
    [2, 7 + by, 2, 11, '#1a1816'],                             // 刀鞘
    ...(sheathed ? [[1, by - 2, 2, 5, '#4a3a2a']] : []),       // 刀柄（出鞘時消失）
    [4, 12 + by, 9, 7, HERO.robe],                             // 長袍
    [3, 12 + by, 3, 6, HERO.cloak],                            // 肩披
    ...heroArm(pose),
    [5, 5 + by, 8, 7, HERO.skin],                              // 臉
    [0, 3 + by, 16, 2, HERO.hat],                              // 斗笠帽簷
    [3, 1 + by, 10, 2, HERO.hat],
    [5, by, 6, 1, HERO.hat],
  ];
}

function heroDetails(p, pose) {
  const { by } = pose;
  const legs = heroLegs(p, pose.running, pose.frame);
  return [
    // 斗笠：破損帽簷、黑繩、陰影
    [0, 4 + by, 16, 1, HERO.hatDark], [2, 3 + by, 1, 1, HERO.hatDark], [13, 3 + by, 2, 1, HERO.hatDark],
    [3, 2 + by, 10, 1, '#1e1a18'], [6, by, 3, 1, HERO.hatLight], [4, 1 + by, 1, 1, HERO.hatLight],
    // 臉：帽簷陰影、散髮、劍眉、細長眼、刀疤、鬍渣
    [5, 5 + by, 8, 1, HERO.skinDark], [5, 5 + by, 2, 6, HERO.hair], [12, 5 + by, 1, 4, HERO.hair],
    [8, 6 + by, 4, 1, HERO.hair], [9, 7 + by, 2, 1, '#0c0a0c'], [12, 7 + by, 1, 1, '#0c0a0c'],
    [10, 7 + by, 1, 1, '#d8d0bc'], [8, 7 + by, 1, 3, '#7a4c40'], [11, 8 + by, 1, 1, HERO.skinDark],
    [9, 9 + by, 4, 1, '#3a302a'], [8, 10 + by, 5, 1, HERO.stubble], [9, 11 + by, 3, 1, HERO.stubble],
    // 衣著：交領、陰影、暗紅腰帶、護腕、腰間小燈
    [8, 12 + by, 3, 2, HERO.inner], [9, 14 + by, 1, 1, HERO.inner],
    [4, 12 + by, 2, 7, HERO.robeDark], [12, 13 + by, 1, 6, HERO.robeLight],
    [4, 15 + by, 9, 2, HERO.sash], [6, 17 + by, 1, 2, HERO.sash],
    [11, 17 + by, 2, 2, '#a8682e'],
    // 綁腿與靴
    ...legs.map((l) => [l[0], l[1] + 1, l[2], 1, HERO.wrap]),
    ...legs.map((l) => [l[0], l[1] + l[3] - 2, l[2], 2, HERO.boot]),
  ];
}

// 刀身：依出招階段畫出不同角度的刀
function heroBlade(pose) {
  const { by, phase } = pose;
  if (phase === 'windup') return [12, 8 + by, 3, -6 + by];
  if (phase === 'active') return [16, 14 + by, 30, 13 + by];
  if (phase === 'recover') return [14, 17 + by, 24, 22 + by];
  return null;
}

function drawBladeLine(ctx, sx, sy, mirror, seg) {
  const mx = (x) => (mirror ? sx + 16 - x : sx + x);
  ctx.lineCap = 'square';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mx(seg[0]), sy + seg[1]);
  ctx.lineTo(mx(seg[2]), sy + seg[3]);
  ctx.stroke();
  ctx.strokeStyle = HERO.blade;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawHero(ctx, gctx, p, camX, camY, t) {
  const pose = heroPose(p, t);
  const sx = Math.round(p.x - camX) - 3;
  const sy = Math.round(p.y - camY) - 4 - LIFT;
  const mirror = p.facing < 0;
  // 角色周圍的微弱補光，暗處也看得清楚
  light(sx + 8, sy + 12, 34, '190,195,220', 0.35);
  const lanternX = sx + (mirror ? 16 - 13 : 12);
  emit(gctx, lanternX, sy + 18 + pose.by, 6, WARM, 0.6, 5);
  if (p.inv > 0 && Math.floor(p.inv / 4) % 2) return;
  const sqx = 1 + 0.16 * p.squash - 0.1 * p.stretch;
  const sqy = 1 - 0.16 * p.squash + 0.12 * p.stretch;
  ctx.save();
  ctx.translate(sx + 8, sy + 24);
  ctx.scale(sqx, sqy);
  ctx.translate(-(sx + 8), -(sy + 24));
  const flipY = G.state === 'dying' && G.stateTimer > 20;
  drawSprite(ctx, sx, sy, 16, 24, heroShapes(p, pose), heroDetails(p, pose), mirror, flipY);
  const blade = heroBlade(pose);
  if (blade && !flipY) drawBladeLine(ctx, sx, sy, mirror, blade);
  ctx.restore();
  drawSlashArc(ctx, gctx, p, camX, camY);
}

// 刀光：半月形弧線，由上而下掃過
function drawSlashArc(ctx, gctx, p, camX, camY) {
  if (p.attack < ATTACK.activeStart - 1 || p.attack > ATTACK.activeEnd + 3) return;
  const prog = clamp((p.attack - (ATTACK.activeStart - 1)) / (ATTACK.activeEnd - ATTACK.activeStart + 2), 0, 1);
  const fade = p.attack > ATTACK.activeEnd ? 1 - (p.attack - ATTACK.activeEnd) / 4 : 1;
  const cx = Math.round(p.x + p.w / 2 - camX) + p.facing * 4;
  const cy = Math.round(p.y + 9 - camY) - LIFT;
  const r = 20;
  const a0 = -1.9;
  const a1 = 1.1;
  const head = a0 + (a1 - a0) * prog;
  const tailA = Math.max(a0, head - 1.6);
  const ang = (a) => (p.facing > 0 ? a : Math.PI - a);
  const arc = (rad, width, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, ang(tailA), ang(head), p.facing < 0);
    ctx.stroke();
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.85 * fade;
  arc(r, 5, 'rgba(12,10,16,0.9)');
  arc(r, 3, '#e8f0ff');
  arc(r - 1.5, 1, '#ffffff');
  ctx.restore();
  emit(gctx, cx + Math.cos(ang(head)) * r, cy + Math.sin(ang(head)) * r, 9, '200,220,255', 0.7 * fade, 2);
}

// ---------- 墨魘：披著殘破墨袍、戴白面具的鬼影 ----------
const SHROUD = '#0e0c12';

function drawWraith(ctx, gctx, e, camX, camY, t) {
  const sx = Math.round(e.x - camX) - 2;
  const bob = e.dead ? 0 : Math.round(Math.sin(e.anim * 0.12));
  const sy = Math.round(e.y - camY) - LIFT - 2 + bob;
  if (e.dead && !e.flip) {
    const spread = Math.min(6, e.dead / 3);
    drawSprite(ctx, sx - spread / 2, sy + 15, 14 + spread, 2, [[0, 0, 14 + spread, 2, SHROUD]], [[3, 0, 3, 1, '#d8d0c0']]);
    return;
  }
  const step = Math.floor(e.anim / 6) % 2;
  const reach = Math.floor(e.anim / 20) % 2;
  const shapes = [
    [4, 0, 6, 1, SHROUD], [3, 1, 8, 5, SHROUD],
    [2, 6, 10, 6, SHROUD], [1, 12, 12, 3, SHROUD],
    [1 + step, 15, 2, 2, SHROUD], [5 - step, 15, 2, 2, SHROUD], [9 + step, 15, 2, 2, SHROUD],
    [11, 7 + reach, 3, 1, '#cfc8bc'], [13, 8 + reach, 2, 2, '#cfc8bc'],
  ];
  const details = [
    [4, 0, 4, 1, '#363044'], [3, 1, 1, 4, '#2a2436'],
    [5, 2, 5, 5, '#d8d0c0'], [6, 6, 3, 1, '#d8d0c0'],
    [5, 3, 2, 2, '#050407'], [8, 3, 2, 2, '#050407'],
    [6, 4, 1, 1, '#ff2a1a'], [9, 4, 1, 1, '#ff2a1a'],
    [6, 6, 3, 1, '#050407'], [6, 6, 1, 1, '#d8d0c0'], [8, 6, 1, 1, '#d8d0c0'],
    [9, 2, 1, 2, '#8a8276'],
    [3, 11, 1, 4, '#2a2232'], [10, 10, 1, 5, '#2a2232'], [14, 10, 1, 1, '#8a8276'], [15, 9, 1, 1, '#8a8276'],
  ];
  const mirror = e.dir < 0;
  const tint = e.flash > 0 ? '#ffffff' : null;
  drawSprite(ctx, sx, sy, 16, 17, shapes, details, mirror, e.flip, tint);
  if (e.dead) return;
  const ex = (x) => sx + (mirror ? 16 - x - 1 : x) + 0.5;
  emit(gctx, ex(6), sy + 4.5, 4, '255,40,30', 0.9, 2);
  emit(gctx, ex(9), sy + 4.5, 4, '255,40,30', 0.9, 2);
  light(sx + 8, sy + 10, 26, '120,255,170', 0.18 + 0.06 * Math.sin(t * 0.1 + e.x));
}

// ---------- 骷髏鴉：白骨鳥首、殘羽拖著黑煙 ----------
function drawSkullCrow(ctx, gctx, e, camX, camY) {
  const sx = Math.round(e.x - camX) - 2;
  const sy = Math.round(e.y - camY) - 1;
  const up = Math.floor(e.t / 6) % 2 === 0;
  const shapes = [
    up ? [3, 0, 7, 3, SHROUD] : [3, 6, 7, 3, SHROUD],
    up ? [1, 1, 3, 2, SHROUD] : [1, 7, 3, 2, SHROUD],
    [4, 3, 7, 4, SHROUD], [0, 4, 4, 2, SHROUD],
    [10, 1, 4, 4, '#d8d0c0'], [14, 3, 2, 1, '#b8ae9c'],
  ];
  const details = [
    [11, 2, 2, 2, '#050407'], [12, 2, 1, 1, '#ff2a1a'], [11, 4, 2, 1, '#8a8070'],
    [5, 4, 3, 1, '#2a2436'], [0, 5, 1, 1, '#2a2436'], up ? [4, 0, 1, 1, '#2a2436'] : [4, 8, 1, 1, '#2a2436'],
  ];
  const mirror = e.facing < 0;
  const tint = e.flash > 0 ? '#ffffff' : null;
  drawSprite(ctx, sx, sy, 16, 10, shapes, details, mirror, !!e.dead, tint);
  if (!e.dead) emit(gctx, sx + (mirror ? 3.5 : 12.5), sy + 2.5, 4, '255,40,30', 0.9, 2);
}
