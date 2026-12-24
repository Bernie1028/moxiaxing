'use strict';
// ===== 絕技：衝刺斬、彈刀反擊、墨氣大招（墨斬）。全部用「斬」觸發，沒有專屬按鍵 =====
//   衝刺斬  疾行中、前方有敵人時按斬
//   反擊    彈刀成功後按斬
//   墨斬    墨氣滿時按住斬
// 每一招和 combat.js 的三段斬同格式，另外可設定：
//   steer    出招期間由這個函式接管移動（不受方向鍵、跳躍與重力影響）
//   ghost    出招後幾格內不會受傷、不會被敵人碰到
//   around   往四面八方打，敵人朝離開主角的方向飛
//   pierce   無視盾牌（不會被彈回，但也不破盾）
const DASH = {
  speed: 7.5, exitSpeed: 2.4, cooldown: 34,
  range: 70, // 前方多近有敵人才會衝；更遠或沒有敵人時是普通斬
  parryRange: 48, guardWarn: 8, // 飛行物靠近、墨俑再幾格就出矛時改用普通斬，保留彈刀的機會
  extend: 9, // 結束時還在敵人體內就多衝這麼多格，保證穿得過去
  ghostTail: 8, // 衝完後的安全時間
  back: { vx: 5, vy: -4, ghost: 32, frames: 18 }, // 魔王貼著牆、穿不過去時借力翻回來（frames 內不受方向鍵影響）
};
const RIPOSTE = { window: 100, vx: 3.4 }; // 彈刀後幾格內的下一刀是反擊
const BURST = { reach: 175, up: 125, down: 45, slowmo: 22, hold: 18 }; // hold：按住幾格放出；按下當格照常出第一刀，普通斬不會變慢
// 墨氣：命中累積，連擊越長給得越多；彈刀另外加。失去一條命時歸零
const INK = { max: 100, hit: 8, perChain: 2, chainCap: 5, parry: 20 };

const ARTS = {
  dash: {
    total: 22, activeStart: 1, activeEnd: 11, chainAt: 14, next: 0, dmg: 1, reach: 34, height: 20, lunge: 0, knock: 0.4,
    hitstop: 3, shake: 3, sfx: 'dash', ghost: 12, pierce: true, steer: steerDash,
  },
  riposte: {
    total: 32, activeStart: 4, activeEnd: 13, relinkAt: 20, dmg: 4, reach: 58, height: 30, lunge: RIPOSTE.vx, knock: 2,
    hitstop: 15, shake: 9, sfx: 'riposte', heavy: true, ghost: 16,
  },
  burst: {
    total: 58, release: 19, activeStart: 23, activeEnd: 31, // release：刀光先掃開，隨後才命中定格
    relinkAt: 40, dmg: 5, reach: BURST.reach, height: BURST.up, lunge: 0, knock: 2.4,
    hitstop: 14, shake: 12, sfx: 'burstCharge', heavy: true, around: true, ghost: 44, steer: steerBurst,
  },
};

const steering = (p) => p.attack > 0 && p.attack <= slashOf(p).activeEnd && !!slashOf(p).steer;
const untouchable = (p) => p.inv > 0 || p.ghost > 0;
const inkFull = (p) => p.ink >= INK.max;
const hitDir = (p, e) => (slashOf(p).around ? Math.sign(e.x + e.w / 2 - p.x - p.w / 2) || p.facing : p.facing);

// ---------- 墨氣 ----------
function gainInk(n) {
  const p = G.player;
  if (inkFull(p) || (p.attack > 0 && p.slash === 'burst')) return; // 大招本身不累積
  p.ink = Math.min(INK.max, p.ink + n);
  if (inkFull(p)) SFX.inkFull();
}

const inkPerHit = () => INK.hit + INK.perChain * Math.min(G.chain.n - 1, INK.chainCap);

// ---------- 出招 ----------
const gapAhead = (p, o) => (p.facing > 0 ? o.x - p.x - p.w : p.x - o.x - o.w);
const near = (p, o, range) => gapAhead(p, o) >= 0 && gapAhead(p, o) <= range && o.y < p.y + p.h && o.y + o.h > p.y;
const foeWithin = (p, range) => (bossTouchable() && near(p, G.boss, range)) || G.enemies.some((e) => e.active && !e.dead && near(p, e, range));
const thrusting = (e) => !!SOLDIERS[e.type] && !e.dead && (e.state === 'thrust' || (e.state === 'wind' && e.t >= SOLDIERS[e.type].wind - DASH.guardWarn));
const parryChance = (p) => G.bossShots.some((s) => !s.reflected && near(p, s, DASH.parryRange)) || G.enemies.some((e) => thrusting(e) && near(p, e, DASH.parryRange));

// 疾行中、前方不遠有敵人，而且沒有可以彈開的攻擊
function dashReady(p) {
  if (p.attackBuf === 0 || p.riposte > 0 || p.attack > 0 || p.dashCd > 0 || !p.onGround) return false;
  return p.vx * p.facing >= IMPACT.rushSpeed && foeWithin(p, DASH.range) && !parryChance(p);
}

// 按下斬的當下墨氣已滿才開始計時，連打時不會誤放
function holdTime(p, c) {
  if (c.attackPressed) return inkFull(p) ? 1 : 0;
  return c.attack && p.holdT > 0 ? p.holdT + 1 : 0;
}

// 每格更新倒數；回傳這一格要出的招（沒有則為 null）
function nextArt(p, c) {
  if (p.ghost > 0) p.ghost--;
  if (p.dashCd > 0) p.dashCd--;
  if (p.riposte > 0) p.riposte--;
  p.holdT = holdTime(p, c);
  if (p.hurt > 0 || steering(p)) return null;
  if (p.holdT >= BURST.hold && inkFull(p)) return 'burst';
  return dashReady(p) ? 'dash' : null;
}

const ART_SETUP = {
  dash(p) {
    p.dashCd = DASH.cooldown;
    p.extend = DASH.extend;
    puff(p.x + p.w / 2, p.y + p.h, 5);
  },
  riposte(p) { p.riposte = 0; },
  burst(p) {
    p.holdT = 0;
    p.ink = 0;
    p.landed = true; // 放完就能行動，不算揮空
    G.slowmo = BURST.slowmo;
  },
};

function setupArt(p, name) {
  const s = ARTS[name];
  if (!s) return;
  p.ghost = Math.max(p.ghost, s.ghost);
  ART_SETUP[name](p);
}

// ---------- 衝刺斬 ----------
const bossTouchable = () => bossActive() && !['intro', 'dying', 'dead'].includes(G.boss.state);
const insideBoss = (p) => bossTouchable() && overlap(p, G.boss);
const insideFoe = (p) => insideBoss(p) || G.enemies.some((e) => e.active && !e.dead && overlap(p, e));

// 不會衝下坑，停在邊緣
function dashBlocked(p) {
  const front = p.facing > 0 ? p.x + p.w : p.x;
  return pitBelow(front + p.facing * DASH.speed, p.y + p.h);
}

function steerDash(p) {
  p.vx = dashBlocked(p) ? 0 : p.facing * DASH.speed;
  p.vy = 0;
  p.ghost = Math.max(p.ghost, DASH.ghostTail);
  dashTrail(p);
  if (p.attack < ARTS.dash.activeEnd) return;
  if (p.vx && p.extend > 0 && insideFoe(p)) { p.extend--; p.attack--; return; }
  if (insideBoss(p)) { leapBack(p); return; }
  p.vx = Math.sign(p.vx) * DASH.exitSpeed;
}

function leapBack(p) {
  p.vx = -p.facing * DASH.back.vx;
  p.vy = DASH.back.vy;
  p.ghost = DASH.back.ghost;
  p.vault = DASH.back.frames;
  p.attack = ARTS.dash.activeEnd + 1;
}

function dashTrail(p) {
  const y = p.y + p.h / 2;
  spawnParticle({ kind: 'streak', x: p.x + p.w / 2 - p.facing * 10, y: y + (Math.random() - 0.5) * 16, vx: p.facing * 5, drag: 0.86, life: 12, color: '#fff4d8', glow: '255,220,170', size: 2 });
  for (let i = 0; i < 2; i++) {
    spawnParticle({ kind: 'ink', x: p.x + p.w / 2, y: y + (Math.random() - 0.5) * 18, vx: -p.facing * Math.random(), vy: -Math.random() * 0.5, drag: 0.93, life: 20 + Math.random() * 12, color: '#0c0a0e', size: 3 + Math.floor(Math.random() * 3) });
  }
}

// ---------- 墨斬 ----------
function steerBurst(p) {
  p.vx = 0;
  p.vy = 0;
  if (p.attack < ARTS.burst.release) gatherInk(p);
  else if (p.attack === ARTS.burst.release) releaseInk(p);
}

// 蓄勢：墨從四周捲向主角
const GATHER = { drops: 4, radius: 90, life: 14 };
function gatherInk(p) {
  const x = p.x + p.w / 2;
  const y = p.y + p.h / 2;
  for (let i = 0; i < GATHER.drops; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = GATHER.radius * (0.5 + Math.random() * 0.5);
    spawnParticle({ kind: 'ink', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.7, vx: (-Math.cos(a) * r) / GATHER.life, vy: (-Math.sin(a) * r * 0.7) / GATHER.life, life: GATHER.life, color: '#0c0a0e', size: 4 + Math.floor(Math.random() * 4) });
  }
}

const RELEASE_RAYS = 28;
function releaseInk(p) {
  const x = p.x + p.w / 2;
  const y = p.y + p.h / 2;
  for (let i = 0; i < RELEASE_RAYS; i++) {
    const a = (i / RELEASE_RAYS) * Math.PI * 2;
    const v = 9 + Math.random() * 6;
    spawnParticle({ kind: 'streak', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, drag: 0.88, life: 18 + Math.random() * 8, color: '#fff8e0', glow: '255,226,150', size: 3 });
    if (i % 4 === 0) spawnParticle({ kind: 'splat', x: x + Math.cos(a) * 30, y: y + Math.sin(a) * 16, life: 34, size: 70, angle: a, seed: Math.random() });
  }
  SFX.burst();
  buzz(BUZZ.burst);
  G.punch = 1;
  G.shake = Math.max(G.shake, ARTS.burst.shake);
}

const ART_BOX = {
  // 身前身後都算：從敵人身上穿過去的整段都斬得到
  dash: (p, s) => ({ x: p.x + p.w / 2 - s.reach / 2, y: p.y - 2, w: s.reach, h: s.height + 2 }),
  burst: (p, s) => ({ x: p.x + p.w / 2 - s.reach, y: p.y + p.h - s.height, w: s.reach * 2, h: s.height + BURST.down }),
};
