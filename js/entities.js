'use strict';
// ===== 物理、角色、敵人、道具與粒子 =====
const PHYS = {
  accelGround: 0.15,
  accelAir: 0.12,
  walk: 1.5,
  run: 2.4,
  friction: 0.2,
  airDrag: 0.09, // 空中放開方向鍵時的減速：不會像在冰上一樣滑過落腳點
  jump: 5.2,
  jumpRunBonus: 0.3,
  gravHold: 0.23,
  grav: 0.42,
  apexGrav: 0.25, // 按住跳鍵經過最高點時的重力：略為滯空，落點更好瞄
  apexBand: 0.8, // |垂直速度| 小於此值視為最高點附近
  jumpCut: 0.55, // 上升中放開跳鍵：上升速度乘上此值（小跳）
  jumpCutMinVy: -2, // 上升速度比這還快時才截斷
  turnGround: 2.2, // 轉向時的加速倍率
  turnAir: 2.6,
  maxFall: 6.5,
  coyote: 6,
  buffer: 7,
  stomp: 4.4,
  stompHold: 6.4,
};
// 斬擊：前搖 → 判定 → 收招，收招期間無法再出招（Capcom 式的出招承諾感）
// buffer：收招或冷卻中提早按的斬會記住這麼多格，一可以出招就自動出（連斬不會被吃掉）
const ATTACK = { total: 20, activeStart: 4, activeEnd: 10, cooldown: 4, buffer: 12, reach: 24, height: 18 };
// 命中停頓（hitstop）幀數
const HITSTOP = { slash: 7, stomp: 5, bump: 4 };
const BLOB_SPEED = 0.4;
const PLAYER_H = 20;
const EXTRA_LIFE_EVERY = 30;
const COMBO_POINTS = [200, 400, 800, 1000, 2000, 4000];

// ---------- 圖塊碰撞 ----------
function solidInColumn(tx, y0, y1) {
  for (let ty = Math.floor(y0 / TILE); ty <= Math.floor(y1 / TILE); ty++) {
    if (solidAt(tx, ty)) return true;
  }
  return false;
}

// 只與單一方塊重疊 CORNER_SLIP 像素以內、旁邊有空位時，回傳把角色推開的位移量；否則回傳 0
const CORNER_SLIP = 4;
function cornerNudge(b, hit, ty, c0, c1) {
  for (let tx = c0; tx <= c1; tx++) if (tx !== hit && solidAt(tx, ty)) return 0;
  const left = hit * TILE;
  const right = left + TILE;
  const fromLeft = b.x + b.w - left;
  const fromRight = right - b.x;
  if (fromLeft <= CORNER_SLIP && !solidAt(Math.floor((left - b.w) / TILE), ty)) return -fromLeft;
  if (fromRight <= CORNER_SLIP && !solidAt(Math.floor((right + b.w - 0.01) / TILE), ty)) return fromRight;
  return 0;
}

function moveBody(b, onCeil) {
  b.hitWall = 0;
  b.x += b.vx;
  const top = b.y;
  const bot = b.y + b.h - 0.01;
  if (b.vx > 0) {
    const tx = Math.floor((b.x + b.w - 0.01) / TILE);
    if (solidInColumn(tx, top, bot)) { b.x = tx * TILE - b.w; b.vx = 0; b.hitWall = 1; }
  } else if (b.vx < 0) {
    const tx = Math.floor(b.x / TILE);
    if (solidInColumn(tx, top, bot)) { b.x = (tx + 1) * TILE; b.vx = 0; b.hitWall = -1; }
  }

  const prevBottom = b.y + b.h;
  b.y += b.vy;
  b.onGround = false;
  const c0 = Math.floor(b.x / TILE);
  const c1 = Math.floor((b.x + b.w - 0.01) / TILE);
  if (b.vy >= 0) {
    const ty = Math.floor((b.y + b.h) / TILE);
    for (let tx = c0; tx <= c1; tx++) {
      const t = tileAt(tx, ty);
      if (isSolid(t) || (t === '=' && prevBottom <= ty * TILE + 0.01)) {
        b.y = ty * TILE - b.h;
        b.vy = 0;
        b.onGround = true;
        break;
      }
    }
  } else {
    const ty = Math.floor(b.y / TILE);
    const center = b.x + b.w / 2;
    let hit = -1;
    for (let tx = c0; tx <= c1; tx++) {
      if (!solidAt(tx, ty)) continue;
      if (hit < 0 || Math.abs(tx * TILE + 8 - center) < Math.abs(hit * TILE + 8 - center)) hit = tx;
    }
    const nudge = hit >= 0 ? cornerNudge(b, hit, ty, c0, c1) : 0;
    if (nudge) {
      b.x += nudge;
    } else if (hit >= 0) {
      b.y = (ty + 1) * TILE;
      b.vy = 0;
      if (onCeil) onCeil(hit, ty);
    }
  }
}

// ---------- 建立物件 ----------
function makePlayer(x, y) {
  return {
    x, y, w: 10, h: PLAYER_H, vx: 0, vy: 0, onGround: false, facing: 1, prevX: x, prevY: y,
    coyote: 0, jumpBuf: 0, ride: null, anim: 0, combo: 0, inv: 0, hp: HEALTH.max, hurt: 0, safeX: x, safeY: y, prevBottom: y + PLAYER_H, fell: false,
    attack: 0, attackCd: 0, attackBuf: 0, jumpCuttable: false, squash: 0, stretch: 0,
  };
}

function makeEnemy(s) {
  if (s.type === 'bat') {
    const x0 = s.tx * TILE;
    const y0 = s.ty * TILE;
    return { type: 'bat', x0, y0, x: x0, y: y0, w: 12, h: 9, t: hash2(s.tx, 2) * 200, active: false, dead: 0, vy: 0, kx: 0, facing: 1, flash: 0 };
  }
  return {
    type: 'blob', x: s.tx * TILE + 2, y: (s.ty + 1) * TILE - 15, w: 12, h: 15,
    vx: 0, vy: 0, kx: 0, dir: -1, active: false, dead: 0, flip: false, flash: 0, anim: hash2(s.tx, 1) * 60,
  };
}

function makePlatform(d) {
  const x0 = d.tx * TILE;
  const x = x0 + (Math.sin(d.phase) * 0.5 + 0.5) * d.range;
  return { x0, x, prevX: x, y: d.ty * TILE, w: 48, h: 8, range: d.range, speed: d.speed, phase: d.phase, t: 0, dx: 0 };
}

function makeEmber(d) {
  return { x: d.tx * TILE + 4, y: d.ty * TILE + 3, w: 8, h: 10, phase: hash2(d.tx, d.ty) * 6.28 };
}

// ---------- 粒子 ----------
function spawnParticle(o) {
  G.particles.push({ vx: 0, vy: 0, g: 0, drag: 1, size: 1, glow: null, kind: 'dot', ...o, max: o.life });
}

function puff(x, y, n) {
  for (let i = 0; i < n; i++) {
    spawnParticle({
      x: x + (Math.random() - 0.5) * 8, y: y - 1, vx: (Math.random() - 0.5) * 1.2, vy: -Math.random() * 0.6,
      life: 18 + Math.random() * 10, color: '#6e665c', size: 2, drag: 0.92,
    });
  }
}

function sparkle(x, y, n, color = '#f7dc9a', glowRgb = '240,190,110') {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 0.6 + Math.random() * 1.8;
    spawnParticle({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.6, g: 0.04, drag: 0.95,
      life: 26 + Math.random() * 18, color, glow: glowRgb,
    });
  }
}

// 命中火花：放射狀光條＋衝擊環＋潑墨
function hitSpark(x, y, dir) {
  spawnParticle({ kind: 'ring', x, y, life: 10, size: 4 });
  for (let i = 0; i < 7; i++) {
    const a = (dir > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.8;
    const s = 3 + Math.random() * 3;
    spawnParticle({ kind: 'streak', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 0.8, life: 9 + Math.random() * 5, color: '#fff4d8', glow: '255,220,170' });
  }
  // 潑墨：命中瞬間向刀勢方向放射的大小墨點（dir 為 0 時四散，例如踏頂）
  const spread = dir === 0 ? Math.PI * 2 : 2.4;
  for (let i = 0; i < INK_SPLAT.count; i++) {
    const a = (dir >= 0 ? 0 : Math.PI) + (Math.random() - 0.5) * spread;
    const s = 1.5 + Math.random() * 3.5;
    spawnParticle({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, g: 0.18, drag: 0.92, life: 26 + Math.random() * 18,
      color: '#0c0a0e', size: INK_SPLAT.minSize + Math.floor(Math.random() * (INK_SPLAT.maxSize - INK_SPLAT.minSize + 1)),
    });
  }
}
const INK_SPLAT = { count: 12, minSize: 3, maxSize: 6 };

// 小兵墨散：和魔王擊破同一套語彙，規模縮小——墨點向上飄散，夾一點暗紅妖氣
function inkScatter(e) {
  for (let i = 0; i < 14; i++) {
    spawnParticle({
      x: e.x + Math.random() * e.w, y: e.y + Math.random() * e.h, vx: (Math.random() - 0.5) * 1.2, vy: -0.4 - Math.random() * 1.4,
      drag: 0.97, life: 40 + Math.random() * 30, color: Math.random() < 0.25 ? '#8a1e1e' : '#141218', size: 2 + Math.floor(Math.random() * 3),
    });
  }
}

function updateParticles() {
  for (const p of G.particles) {
    p.vx *= p.drag;
    p.vy = p.vy * p.drag + p.g;
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const t of G.popups) { t.y -= 0.5; t.life--; }
  G.popups = G.popups.filter((t) => t.life > 0);
}

// ---------- 計分 ----------
function addScore(n, x, y) {
  G.score += n;
  G.popups.push({ x, y, text: String(n), life: 50 });
}

function collectEmber(x, y) {
  G.emberCount++;
  addScore(100, x, y - 6);
  SFX.ember();
  sparkle(x, y, 8);
  if (G.emberCount % EXTRA_LIFE_EVERY === 0) {
    G.lives++;
    SFX.oneUp();
    G.popups.push({ x, y: y - 16, text: '1UP', life: 70 });
  }
}

// ---------- 平台 ----------
function updatePlatforms() {
  for (const pl of G.platforms) {
    pl.t++;
    pl.prevX = pl.x;
    const nx = pl.x0 + (Math.sin(pl.t * pl.speed + pl.phase) * 0.5 + 0.5) * pl.range;
    pl.dx = nx - pl.x;
    pl.x = nx;
  }
}

function landOnPlatforms(p, prevBottom) {
  p.ride = null;
  if (p.vy < 0) return;
  for (const pl of G.platforms) {
    const overX = p.x + p.w > pl.x + 1 && p.x < pl.x + pl.w - 1;
    if (overX && prevBottom <= pl.y + 3 && p.y + p.h >= pl.y) {
      p.y = pl.y - p.h;
      p.vy = 0;
      p.onGround = true;
      p.ride = pl;
      return;
    }
  }
}

// ---------- 玩家 ----------
const RECOVER_MOVE = 0.4; // 收招段可用走速的 40% 移動
function applyRunInput(p, c) {
  const want = (c.right ? 1 : 0) - (c.left ? 1 : 0);
  const recovering = p.attack > ATTACK.activeEnd && p.onGround;
  const max = recovering ? PHYS.walk * RECOVER_MOVE : c.run ? PHYS.run : PHYS.walk;
  const groundAttack = p.attack > 0 && p.attack <= ATTACK.activeEnd && p.onGround;
  const accel = p.onGround ? PHYS.accelGround : PHYS.accelAir;
  if (want && !groundAttack) {
    const turning = Math.sign(p.vx) === -want;
    if (p.attack === 0) p.facing = want;
    // 以「朝輸入方向的速度」計算，加速最多到上限為止（不會無限加速）
    const speed = p.vx * want;
    const turnBoost = p.onGround ? PHYS.turnGround : PHYS.turnAir;
    if (speed < max) p.vx = want * Math.min(max, speed + accel * (turning ? turnBoost : 1));
    if (turning && p.onGround && Math.abs(p.vx) > 1 && G.frame % 4 === 0) puff(p.x + p.w / 2, p.y + p.h, 1);
  } else {
    const f = groundAttack ? PHYS.friction * 1.5 : p.onGround ? PHYS.friction : PHYS.airDrag;
    p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f;
  }
  if (Math.abs(p.vx) > max) p.vx = Math.sign(p.vx) * Math.max(max, Math.abs(p.vx) - 0.08);
}

function applyJump(p, c) {
  p.coyote = p.onGround ? PHYS.coyote : p.coyote - 1;
  p.jumpBuf = c.jumpPressed ? PHYS.buffer : p.jumpBuf - 1;
  if (p.jumpBuf > 0 && p.coyote > 0) {
    p.vy = -(PHYS.jump + Math.abs(p.vx) * PHYS.jumpRunBonus);
    p.coyote = 0;
    p.jumpBuf = 0;
    p.ride = null;
    p.stretch = 1;
    p.jumpCuttable = true;
    SFX.jump();
    puff(p.x + p.w / 2, p.y + p.h, 4);
  }
  // 小跳：自己起跳後、還在快速上升時放開跳鍵，截斷上升速度（踏頂反彈與受傷擊退不受影響）
  if (p.vy >= 0 || c === HURT_CTRL) p.jumpCuttable = false;
  if (p.jumpCuttable && !c.jump && p.vy < PHYS.jumpCutMinVy) {
    p.vy *= PHYS.jumpCut;
    p.jumpCuttable = false;
  }
  p.vy = Math.min(p.vy + jumpGravity(p, c), PHYS.maxFall);
}

function jumpGravity(p, c) {
  if (!c.jump || p.onGround) return PHYS.grav;
  if (Math.abs(p.vy) < PHYS.apexBand) return PHYS.apexGrav;
  return p.vy < 0 ? PHYS.gravHold : PHYS.grav;
}

function applyAttack(p, c) {
  if (p.attackCd > 0) p.attackCd--;
  p.attackBuf = c.attackPressed ? ATTACK.buffer : Math.max(0, p.attackBuf - 1);
  if (p.attackBuf > 0 && p.attack === 0 && p.attackCd === 0) {
    p.attackBuf = 0;
    p.attack = 1;
    p.hitIds = new Set();
    SFX.slash();
    // 地面出招時微微前踏
    if (p.onGround) p.vx += p.facing * 0.8;
    return;
  }
  if (p.attack === 0) return;
  p.attack++;
  if (p.attack > ATTACK.total) {
    p.attack = 0;
    p.attackCd = ATTACK.cooldown;
  }
}

function attackBox(p) {
  const active = p.attack >= ATTACK.activeStart && p.attack <= ATTACK.activeEnd;
  if (!active) return null;
  const x = p.facing > 0 ? p.x + p.w - 4 : p.x - ATTACK.reach + 4;
  return { x, y: p.y - 2, w: ATTACK.reach, h: ATTACK.height };
}

function updatePlayer(p, c) {
  // 受傷硬直：短時間無法操作，只剩擊退
  if (p.hurt > 0) { p.hurt--; c = HURT_CTRL; }
  if (p.ride) p.x += p.ride.dx;
  if (p.inv > 0) p.inv--;
  p.squash = Math.max(0, p.squash - 0.12);
  p.stretch = Math.max(0, p.stretch - 0.08);
  applyAttack(p, c);
  applyRunInput(p, c);
  applyJump(p, c);
  const wasGround = p.onGround;
  const fallSpeed = p.vy;
  p.prevBottom = p.y + p.h;
  moveBody(p, bumpTile);
  landOnPlatforms(p, p.prevBottom);
  if (p.onGround && !wasGround) {
    p.squash = Math.min(1, fallSpeed / 5);
    if (fallSpeed > 3) puff(p.x + p.w / 2, p.y + p.h, 5);
  }
  if (p.onGround) p.combo = 0;
  p.anim += p.onGround ? Math.abs(p.vx) : 0;
  if (p.x < G.camX) { p.x = G.camX; p.vx = Math.max(0, p.vx); }
}

// ---------- 敵人 ----------
function updateBlob(e) {
  if (e.flash > 0) e.flash--;
  if (e.dead) {
    e.dead++;
    if (e.flip) { e.vy += 0.3; e.y += e.vy; e.x += e.kx; e.kx *= 0.95; }
    return;
  }
  e.anim++;
  e.vx = e.dir * BLOB_SPEED;
  e.vy = Math.min(e.vy + 0.35, 6);
  moveBody(e);
  if (e.hitWall) {
    e.dir = -e.dir;
  } else if (e.onGround) {
    const ax = e.dir > 0 ? e.x + e.w + 1 : e.x - 1;
    const below = tileAt(Math.floor(ax / TILE), Math.floor((e.y + e.h + 1) / TILE));
    if (!isSolid(below) && below !== '=') e.dir = -e.dir;
  }
}

function updateBat(e) {
  if (e.flash > 0) e.flash--;
  if (e.dead) {
    e.dead++;
    e.vy += 0.3;
    e.y += e.vy;
    e.x += e.kx;
    return;
  }
  e.t++;
  e.x = e.x0 + Math.sin(e.t * 0.018) * 44;
  e.y = e.y0 + Math.sin(e.t * 0.07) * 10;
  e.facing = Math.cos(e.t * 0.018) >= 0 ? 1 : -1;
  if (G.frame % 5 === 0) spawnParticle({ x: e.x + 6, y: e.y + 4, vx: -e.facing * 0.3, vy: -0.2, life: 24, color: 'rgba(10,8,14,0.7)', size: 2, drag: 0.97 });
}

function updateEnemies() {
  for (const e of G.enemies) {
    if (!e.active) {
      if (e.x > G.camX + VW + 32) continue;
      e.active = true;
    }
    if (e.type === 'blob') updateBlob(e);
    else updateBat(e);
  }
  G.enemies = G.enemies.filter((e) => !(e.dead > 40 && !e.flip) && e.y < LH * TILE + 64);
}

function defeatEnemy(e, flip, dir = 0) {
  dropPickup(e.x + e.w / 2, e.y + e.h / 2);
  e.dead = 1;
  e.flip = flip || e.type === 'bat';
  e.vy = e.flip ? -3.5 : 0;
  e.kx = dir * 2.4;
  e.flash = 8;
  inkScatter(e);
  SFX.demonDie();
}

function stomp(p, e) {
  defeatEnemy(e, false);
  const pts = COMBO_POINTS[Math.min(p.combo, COMBO_POINTS.length - 1)];
  p.combo++;
  addScore(pts, e.x + e.w / 2, e.y);
  p.vy = readControls().jump ? -PHYS.stompHold : -PHYS.stomp;
  p.stretch = 1;
  hitSpark(e.x + e.w / 2, e.y + 2, 0);
  SFX.stomp();
  G.hitstop = HITSTOP.stomp;
  G.shake = Math.max(G.shake, 3);
}

function slash(p, e) {
  defeatEnemy(e, true, p.facing);
  const pts = COMBO_POINTS[Math.min(p.combo, COMBO_POINTS.length - 1)];
  p.combo = p.onGround ? 0 : p.combo + 1;
  addScore(pts, e.x + e.w / 2, e.y);
  hitSpark(e.x + e.w / 2, e.y + e.h / 2, p.facing);
  SFX.hit();
  G.hitstop = HITSTOP.slash;
  G.shake = Math.max(G.shake, 4);
  if (!p.onGround && p.vy > -1) p.vy = -1.8; // 空中命中短暫滯空，方便連斬
}

// ---------- 方塊互動 ----------
function bumpTile(tx, ty) {
  const t = tileAt(tx, ty);
  if (t === '?') {
    level.grid[ty][tx] = 'U';
    SFX.rune();
    spawnParticle({ kind: 'ember', x: tx * TILE + 8, y: ty * TILE - 4, vy: -3.6, g: 0.2, life: 30, glow: '255,180,90' });
    collectEmber(tx * TILE + 8, ty * TILE - 10);
    G.hitstop = Math.max(G.hitstop, HITSTOP.bump);
  } else {
    SFX.bump();
  }
  if (t === '?' || t === 'B') G.bumps.set(tx + ',' + ty, 10);
  G.shake = Math.max(G.shake, 1.5);
  const zone = { x: tx * TILE, y: ty * TILE - 16, w: TILE, h: 16 };
  for (const e of G.enemies) {
    if (e.active && !e.dead && overlap(e, zone)) {
      defeatEnemy(e, true);
      addScore(200, e.x + e.w / 2, e.y);
    }
  }
}

function updateBumps() {
  for (const [k, v] of G.bumps) {
    if (v <= 1) G.bumps.delete(k);
    else G.bumps.set(k, v - 1);
  }
}

// ---------- 碰撞判定：斬擊、敵人、銅錢、尖刺、中繼點、終點 ----------
function touchingSpikes(p) {
  const tx0 = Math.floor(p.x / TILE);
  const tx1 = Math.floor((p.x + p.w - 0.01) / TILE);
  const ty0 = Math.floor(p.y / TILE);
  const ty1 = Math.floor((p.y + p.h - 0.01) / TILE);
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (tileAt(tx, ty) === '^' && overlap(p, { x: tx * TILE + 2, y: ty * TILE + 8, w: 12, h: 8 })) return true;
    }
  }
  return false;
}

function checkEnemies(p) {
  const box = attackBox(p);
  for (const e of G.enemies) {
    if (!e.active || e.dead) continue;
    if (box && overlap(box, e)) { slash(p, e); continue; }
    if (!overlap(p, e)) continue;
    if (p.vy > 0 && p.prevBottom <= e.y + 7) stomp(p, e);
    else if (!damagePlayer(DAMAGE.enemy, e.x + e.w / 2)) return false;
  }
  return true;
}

function checkInteractions() {
  const p = G.player;
  if (!checkEnemies(p)) return;
  if (!checkBossInteractions(p)) return;
  G.embers = G.embers.filter((em) => {
    if (!overlap(p, em)) return true;
    collectEmber(em.x + 4, em.y + 5);
    return false;
  });
  trackSafeGround(p);
  if (touchingSpikes(p) && !hitSpikes(p)) return;
  if (p.y > LH * TILE + 8) { killPlayer(true); return; }
  const cp = level.checkpoint;
  if (!G.checkpointReached && p.x > cp.tx * TILE) {
    G.checkpointReached = true;
    SFX.checkpoint();
    sparkle(cp.tx * TILE + 8, (cp.ty + 1) * TILE - 40, 16, '#b8432f', null);
    G.toast = { text: '抵達驛站', life: 120 };
  }
  if (G.bossDefeated && p.x + p.w >= level.goal.tx * TILE - 6) reachGoal();
}

function killPlayer(fell) {
  if (G.state !== 'play') return;
  const p = G.player;
  p.vx = 0;
  p.vy = fell ? 0 : -5.5;
  p.fell = fell;
  p.attack = 0;
  G.lives--;
  G.deathCount++;
  G.shake = 8;
  SFX.die();
  setState('dying');
}

function reachGoal() {
  const g = level.goal;
  rateRun();
  // 剩餘時辰換分改以整場用時計算：時辰每條命重算，若直接用 G.time，失手一次反而加分更多
  G.time = Math.min(G.time, Math.max(0, LEVEL_TIME - G.runFrames / 60));
  G.goalLit = true;
  G.player.vx = 0;
  G.player.attack = 0;
  G.shake = 6;
  SFX.clear();
  sparkle(g.tx * TILE + 21, (g.ty + 1) * TILE - 40, 40, '#f7dc9a', '255,220,160');
  setState('clear');
}
