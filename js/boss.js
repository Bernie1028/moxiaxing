'use strict';
// ===== 魔王戰：劍塚前的凶獸「饕餮」 =====
// 《山海經》：羊身人面，其目在腋下，虎齒人爪。造型取青銅器饕餮紋。
// 招式：蠻牛衝撞、鯨吞（吸入＋咬合）、躍擊（落地衝擊波）；半血後狂暴，追加吐焰。
const BOSS = { hp: 26, hitInv: 8, w: 52, h: 44, grav: 0.35, introFrames: 170, points: 5000 };
// [一般, 狂暴]
const BOSS_TIMING = {
  idle: [50, 28],
  windCharge: [44, 30],
  chargeSpeed: [5.2, 6.4],
  stunned: [56, 38],
  inhale: [96, 112],
  pull: [1.0, 1.3],
  bite: [14, 14],
  biteRecover: [56, 40],
  windLeap: [28, 20],
  land: [42, 26],
  windSpit: [28, 26],
};
const BOSS_PATTERNS = [['charge', 'inhale', 'leap'], ['charge', 'spit', 'inhale', 'leap', 'spit']];
const EMPTY_CTRL = { left: false, right: false, jump: false, jumpPressed: false, run: false, attackPressed: false };

const bossEnraged = (b) => b.hp <= BOSS.hp / 2;
const timing = (b, key) => BOSS_TIMING[key][bossEnraged(b) ? 1 : 0];
const INHALE_STREAKS = 2; // 吸氣時每格產生的氣流線數
const arenaLeft = () => level.boss.arenaL * TILE;
const arenaRight = () => level.boss.arenaR * TILE;
const arenaGround = () => (level.boss.ty + 1) * TILE;
// 關卡可以沒有魔王（level.boss 為 null）：這時 G.boss 也是 null，終點一開始就開放
const bossActive = () => G.bossStarted && !G.bossDefeated;
const goalOpen = () => !level.boss || G.bossDefeated;
const bossIntroLock = () => !!G.boss && G.boss.state === 'intro';

function makeBoss(def) {
  return {
    x: def.tx * TILE, y: (def.ty + 1) * TILE - BOSS.h, w: BOSS.w, h: BOSS.h,
    vx: 0, vy: 0, hp: BOSS.hp, hpTrail: BOSS.hp, trailDelay: 0,
    state: 'dormant', t: 0, anim: 0, facing: -1, flash: 0, inv: 0, step: 0,
    onGround: true, targetX: 0, shots: 0, afterimages: [], enraged: false,
  };
}

function setBossState(b, s) {
  b.state = s;
  b.t = 0;
}

function faceToward(b, x) {
  b.facing = x > b.x + b.w / 2 ? 1 : -1;
}

function mouthPoint(b) {
  return { x: b.facing > 0 ? b.x + b.w + 6 : b.x - 6, y: b.y + 18 };
}

// ---------- 登場 ----------
// 重試時（已看過登場演出）只保留最後一小段，名號不再顯示
const INTRO_RETRY_FRAMES = 40;
function startBossFight() {
  G.bossStarted = true;
  G.arenaLock = true;
  G.bossCheckpoint = true;
  setBossState(G.boss, 'intro');
  if (G.bossSeen) {
    G.boss.t = BOSS.introFrames - INTRO_RETRY_FRAMES;
    G.bossTitle = 0;
  } else {
    G.bossSeen = true;
    G.bossTitle = 230;
  }
  SFX.bossRumble();
}

// 第一次放出震波或火球時提示可以斬破
function hintParry() {
  if (G.parryHinted) return;
  G.parryHinted = true;
  G.toast = { text: '拔刀可斬破震波與火球！', life: 170 };
}

// ---------- 各狀態行為 ----------
const BOSS_STATES = {
  intro(b) {
    if (b.t === 70) { SFX.bossRoar(b.x + b.w / 2); G.shake = 8; }
    if (b.t >= BOSS.introFrames) setBossState(b, 'idle');
  },
  idle(b, p) {
    faceToward(b, p.x + p.w / 2);
    const dist = Math.abs(p.x + p.w / 2 - (b.x + b.w / 2));
    b.vx = dist > 60 ? b.facing * (bossEnraged(b) ? 0.8 : 0.5) : 0;
    if (b.vx !== 0 && b.anim % 28 === 0) {
      G.shake = Math.max(G.shake, 1.5);
      puff(b.x + b.w / 2 + b.facing * 14, b.y + b.h, 4);
      SFX.bossStep(b.x + b.w / 2);
    }
    if (b.t < timing(b, 'idle')) return;
    const pattern = BOSS_PATTERNS[bossEnraged(b) ? 1 : 0];
    const next = pattern[b.step % pattern.length];
    b.step++;
    setBossState(b, { charge: 'windCharge', inhale: 'inhale', leap: 'windLeap', spit: 'windSpit' }[next]);
  },
  windCharge(b, p) {
    b.vx = 0;
    if (b.t === 1) { faceToward(b, p.x + p.w / 2); SFX.bossCharge(b.x + b.w / 2); }
    if (b.t % 8 === 0) puff(b.facing > 0 ? b.x + 4 : b.x + b.w - 4, b.y + b.h, 3);
    if (b.t >= timing(b, 'windCharge')) { setBossState(b, 'charge'); SFX.bossDash(b.x + b.w / 2); }
  },
  charge(b) {
    b.vx = b.facing * timing(b, 'chargeSpeed');
    if (b.t % 2 === 0) b.afterimages.push({ x: b.x, y: b.y, life: 10 });
    const hitWall = (b.facing > 0 && b.x + b.w >= arenaRight() - 1) || (b.facing < 0 && b.x <= arenaLeft() + 1);
    if (hitWall || b.t > 90) {
      G.shake = 9;
      G.hitstop = 4;
      SFX.bossSlam(b.x + b.w / 2);
      for (let i = 0; i < 14; i++) sparkle(b.facing > 0 ? b.x + b.w : b.x, b.y + Math.random() * b.h, 1, '#8a7e6c', null);
      setBossState(b, 'stunned');
    }
  },
  stunned(b) {
    b.vx *= 0.8;
    if (b.t >= timing(b, 'stunned')) setBossState(b, 'idle');
  },
  inhale(b, p) {
    b.vx = 0;
    if (b.t === 1) { faceToward(b, p.x + p.w / 2); SFX.bossInhale(b.x + b.w / 2); }
    const m = mouthPoint(b);
    // 吸入：把前方的主角往嘴裡拉（走路能勉強抵抗，跑步或跳開較安全）
    const dx = m.x - (p.x + p.w / 2);
    if (Math.sign(dx) === -b.facing && Math.abs(dx) < 260 && b.t > 12) {
      pullPlayer(p, Math.sign(dx) * timing(b, 'pull'));
    }
    // 吸氣氣流：米白的長條速度線往嘴部收束，在秋色背景上清楚可見，玩家看得出「正在被吸」
    const side = b.facing;
    for (let i = 0; i < INHALE_STREAKS; i++) {
      const sx = m.x + side * (50 + Math.random() * 140);
      const sy = m.y + (Math.random() - 0.5) * 80;
      const life = 20;
      spawnParticle({
        kind: 'streak', x: sx, y: sy, vx: (m.x - sx) / life, vy: (m.y - sy) / life, life,
        color: '#f1e8d2', glow: '241,232,210', size: 3,
      });
    }
    if (b.t >= timing(b, 'inhale')) { setBossState(b, 'bite'); SFX.bossBite(b.x + b.w / 2); G.shake = 6; }
  },
  bite(b) {
    if (b.t >= timing(b, 'bite')) setBossState(b, 'biteRecover');
  },
  biteRecover(b) {
    if (b.t >= timing(b, 'biteRecover')) setBossState(b, 'idle');
  },
  windLeap(b, p) {
    b.vx = 0;
    if (b.t === 1) SFX.bossCharge(b.x + b.w / 2);
    b.targetX = p.x + p.w / 2;
    if (b.t >= timing(b, 'windLeap')) {
      faceToward(b, b.targetX);
      b.vy = -7.4;
      b.vx = clamp((b.targetX - (b.x + b.w / 2)) / 42, -4.5, 4.5);
      b.onGround = false;
      setBossState(b, 'leap');
    }
  },
  leap(b) {
    if (b.t > 4 && b.onGround) {
      b.vx = 0;
      G.shake = 10;
      G.hitstop = 3;
      SFX.bossSlam(b.x + b.w / 2);
      spawnShock(b, -1);
      spawnShock(b, 1);
      puff(b.x + b.w / 2, b.y + b.h, 10);
      setBossState(b, 'land');
    }
  },
  land(b) {
    if (b.t >= timing(b, 'land')) setBossState(b, 'idle');
  },
  windSpit(b, p) {
    b.vx = 0;
    if (b.t === 1) faceToward(b, p.x + p.w / 2);
    if (b.t >= timing(b, 'windSpit')) { b.shots = 0; setBossState(b, 'spit'); }
  },
  spit(b) {
    if (b.t % 14 === 1 && b.shots < 3) {
      const m = mouthPoint(b);
      hintParry();
      G.bossShots.push({ kind: 'flame', x: m.x - 5, y: m.y - 5, w: 10, h: 10, vx: b.facing * (1.6 + b.shots * 0.7), vy: -3.2, bounces: 0, life: 260 });
      b.shots++;
      SFX.bossSpit(b.x + b.w / 2);
    }
    if (b.t > 50) setBossState(b, 'idle');
  },
  dying(b) {
    b.vx = 0;
    // 墨散：身體化為大小不一的墨點，向上飄散成灰燼（夾雜少量青銅碎屑）
    if (b.t % 2 === 0) {
      for (let i = 0; i < 4; i++) {
        spawnParticle({
          x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h, vx: (Math.random() - 0.5) * 1.4, vy: -0.5 - Math.random() * 1.8,
          drag: 0.975, life: 60 + Math.random() * 40, color: Math.random() < 0.2 ? '#9aa86a' : '#141218', size: 2 + Math.floor(Math.random() * 3),
        });
      }
    }
    if (b.t % 30 === 0) { G.shake = 4; SFX.stomp(b.x + b.w / 2); }
    if (b.t >= 160) finishBoss(b);
  },
  dead() {},
};

function spawnShock(b, dir) {
  const x = dir > 0 ? b.x + b.w : b.x - 12;
  hintParry();
  G.bossShots.push({ kind: 'shock', x, y: arenaGround() - 10, w: 12, h: 10, vx: dir * (bossEnraged(b) ? 3.4 : 2.8), vy: 0, life: 200 });
}

// ---------- 每幀更新 ----------
function bossPhysics(b) {
  if (b.state === 'intro' || b.state === 'dying' || b.state === 'dead') return;
  b.vy = Math.min(b.vy + BOSS.grav, 8);
  moveBody(b);
  const left = arenaLeft();
  const right = arenaRight();
  if (b.x < left) { b.x = left; b.vx = 0; }
  if (b.x + b.w > right) { b.x = right - b.w; b.vx = 0; }
}

function updateBossHp(b) {
  if (b.flash > 0) b.flash--;
  if (b.inv > 0) b.inv--;
  if (b.trailDelay > 0) b.trailDelay--;
  else if (b.hpTrail > b.hp) b.hpTrail = Math.max(b.hp, b.hpTrail - 0.12);
  b.afterimages = b.afterimages.filter((a) => --a.life > 0);
}

function updateBoss() {
  const b = G.boss;
  if (!b || b.state === 'dead') return;
  const p = G.player;
  if (b.state === 'dormant') {
    if (p.x > arenaLeft() + 40) startBossFight();
    return;
  }
  b.t++;
  b.anim++;
  updateBossHp(b);
  BOSS_STATES[b.state](b, p);
  bossPhysics(b);
  if (!b.enraged && bossEnraged(b) && b.state !== 'dying') {
    b.enraged = true;
    SFX.bossRoar(b.x + b.w / 2);
    G.shake = 8;
    G.toast = { text: '饕餮狂怒！', life: 100 };
  }
}

function updateBossShots() {
  if (!G.boss) return;
  const ground = arenaGround();
  for (const s of G.bossShots) {
    if (s.kind === 'flame' && !s.reflected) {
      s.vy += 0.16;
      if (s.y + s.h >= ground && s.vy > 0) {
        s.y = ground - s.h;
        s.vy = s.bounces < 2 ? -s.vy * 0.62 : 0;
        s.bounces++;
      }
      if (G.frame % 3 === 0) spawnParticle({ x: s.x + 5, y: s.y + 5, vy: -0.4, life: 16, color: '#7ee0a0', size: 1, glow: '120,230,160' });
    }
    s.x += s.vx;
    s.y += s.vy;
    s.life--;
  }
  G.bossShots = G.bossShots.filter((s) => !s.dead && s.life > 0 && s.x > arenaLeft() - 20 && s.x < arenaRight() + 20);
}

// 吸力推移主角：不穿過地形，也不離開魔王場地
function pullPlayer(p, dx) {
  const nx = clamp(p.x + dx, arenaLeft(), arenaRight() - p.w);
  const edge = dx > 0 ? nx + p.w - 0.01 : nx;
  if (!solidInColumn(Math.floor(edge / TILE), p.y, p.y + p.h - 0.01)) p.x = nx;
}

// ---------- 碰撞：斬擊、踩背、接觸、飛行物 ----------
function damageBoss(b, dmg, dir) {
  if (b.inv > 0 || b.state === 'dying' || b.state === 'intro') return;
  b.hp = Math.max(0, b.hp - dmg);
  b.flash = 8;
  b.inv = BOSS.hitInv;
  b.trailDelay = 30;
  hitSpark(b.x + b.w / 2 + dir * 8, b.y + 10, dir || 1, dmg > 1);
  registerHit();
  buzz(dmg > 1 ? BUZZ.heavy : BUZZ.light);
  if (dmg > 1) G.punch = 1;
  G.hitstop = Math.max(G.hitstop, (dmg > 1 ? SLASHES[2] : SLASHES[0]).hitstop + HITSTOP.boss);
  G.shake = Math.max(G.shake, 5);
  SFX.bossHit(b.x + b.w / 2);
  addScore(100 + chainBonus(), b.x + b.w / 2, b.y - 4);
  if (b.hp <= 0) defeatBoss(b);
}

function defeatBoss(b) {
  setBossState(b, 'dying');
  G.bossShots = [];
  G.hitstop = 30;
  G.shake = 12;
  SFX.bossDie();
  addScore(BOSS.points, b.x + b.w / 2, b.y - 16);
}

function finishBoss(b) {
  setBossState(b, 'dead');
  G.bossDefeated = true;
  G.arenaLock = false;
  G.toast = { text: level.boss.defeatText, life: 180 };
  SFX.checkpoint();
}

function biteBox(b) {
  if (b.state !== 'bite' || b.t > 8) return null;
  return { x: b.facing > 0 ? b.x + b.w - 8 : b.x - 40, y: b.y - 6, w: 48, h: b.h + 6 };
}

// 彈開的火球直線飛回魔王身上
function reflectShot(s) {
  const b = G.boss;
  const dx = b.x + b.w / 2 - (s.x + s.w / 2);
  const dy = b.y + b.h / 2 - (s.y + s.h / 2);
  const d = Math.max(1, Math.hypot(dx, dy));
  s.reflected = true;
  s.vx = (dx / d) * PARRY.reflectSpeed;
  s.vy = (dy / d) * PARRY.reflectSpeed;
}

function checkBossShots(p, box) {
  for (const s of G.bossShots) {
    if (s.reflected) {
      if (!overlap(s, G.boss)) continue;
      s.dead = true;
      damageBoss(G.boss, PARRY.reflectDmg, Math.sign(s.vx));
      continue;
    }
    if (box && overlap(box, s) && inParryWindow(p)) {
      parryEffect(s.x + s.w / 2, s.y + s.h / 2, p.facing);
      if (s.kind === 'flame') reflectShot(s);
      else s.dead = true;
      continue;
    }
    if (box && overlap(box, s)) {
      s.dead = true;
      hitSpark(s.x + s.w / 2, s.y + s.h / 2, p.facing);
      SFX.parry(s.x);
      G.hitstop = Math.max(G.hitstop, 3);
      continue;
    }
    if (!overlap(p, s) || p.inv > 0) continue;
    s.dead = true;
    if (!damagePlayer(DAMAGE[s.kind] || DAMAGE.shock, s.x + s.w / 2)) return false;
  }
  return true;
}

// 衝撞時低頭前壓：身體判定的上緣壓低，長按跳躍就能越過
const CHARGE_DUCK = 12;
function bossBodyBox(b) {
  return b.state === 'charge' ? { x: b.x, y: b.y + CHARGE_DUCK, w: b.w, h: b.h - CHARGE_DUCK } : b;
}

function checkBossBody(p, box) {
  const b = G.boss;
  const body = bossBodyBox(b);
  if (b.state === 'intro' || b.state === 'dying' || b.state === 'dead') return true;
  const bite = biteBox(b);
  if (bite && overlap(p, bite) && !damagePlayer(DAMAGE.bite, b.x + b.w / 2)) return false;
  if (box && !p.hitIds.has('boss') && overlap(box, b)) {
    p.hitIds.add('boss');
    p.landed = true;
    damageBoss(b, slashOf(p).dmg, p.facing);
    return true;
  }
  if (!overlap(p, body)) return true;
  if (p.vy > 0 && p.prevBottom <= body.y + 8) {
    damageBoss(b, 1, 0);
    p.vy = -6.6;
    p.vx = (p.x + p.w / 2 < b.x + b.w / 2 ? -1 : 1) * 1.6;
    p.stretch = 1;
    SFX.stomp(b.x + b.w / 2);
    return true;
  }
  return damagePlayer(DAMAGE.bossBody, b.x + b.w / 2);
}

// 回傳 false 表示主角被擊倒
function checkBossInteractions(p) {
  if (!bossActive()) return true;
  // 場地兩側都封住：避免踩魔王頭彈起後跳上左側石柱、躲到畫面外
  if (p.x + p.w > arenaRight()) { p.x = arenaRight() - p.w; p.vx = Math.min(0, p.vx); }
  if (p.x < arenaLeft()) { p.x = arenaLeft(); p.vx = Math.max(0, p.vx); }
  const box = attackBox(p);
  if (!checkBossShots(p, box) || !checkBossBody(p, box)) {
    killPlayer(false);
    return false;
  }
  return true;
}

function resetBoss() {
  G.boss = level.boss ? makeBoss(level.boss) : null;
  if (G.boss && G.bossDefeated) G.boss.state = 'dead';
  G.bossStarted = G.bossDefeated;
  G.bossShots = [];
  G.arenaLock = false;
  G.bossTitle = 0;
}
