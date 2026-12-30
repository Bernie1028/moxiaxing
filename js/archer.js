'use strict';
// ===== 墨弩手與箭：遠遠站著，瞄準後放箭。箭可以劈斷；抓準時機斬中會彈回去射倒他 =====
// 只瞄準站在地上的主角，跳躍途中不會被新的一箭打斷；同時只有一名弩手瞄準，也不佔 pack.js 的出手名額。
// 關卡資料加上 steady: true 時改成固定節奏、固定高度的水平箭，給跳躍段使用（玩家能看準再跳）。
const ARCHER = {
  w: 12, h: 24, dmg: 3, bonus: 100,
  sight: 185, sightY: 100, steadySight: 330, // 一般射程不超過畫面看得到的範圍
  aim: 44, lock: 30, // 瞄準幾格後放箭；到第 lock 格就不再跟著主角轉，看到箭頭發亮再閃也來得及
  recover: 18, rest: 90, steadyRest: 70,
  hand: 11, // 弩離頭頂多高
};
const ARROW = { size: 6, speed: 3.4, back: 6.5, life: 130 };

function makeArcher(s) {
  return {
    type: 'archer', x: s.tx * TILE + (TILE - ARCHER.w) / 2, y: (s.ty + 1) * TILE - ARCHER.h, w: ARCHER.w, h: ARCHER.h, vx: 0, vy: 0, kx: 0,
    dir: -1, state: 'watch', t: 0, rest: ARCHER.recover, aimAt: null, steady: !!s.steady, active: false, dead: 0, flip: false, flash: 0,
  };
}

const middle = (o) => ({ x: o.x + o.w / 2, y: o.y + o.h / 2 });
const someoneAiming = (e) => G.enemies.some((o) => o !== e && o.type === 'archer' && !o.dead && o.state === 'aim');

function archerSees(e, p) {
  const range = e.steady ? ARCHER.steadySight : ARCHER.sight;
  return Math.abs(centerGap(e, p)) < range && Math.abs(p.y + p.h - e.y - e.h) < ARCHER.sightY;
}

function setArcherState(e, state) {
  e.state = state;
  e.t = 0;
}

const ARCHER_STATES = {
  watch(e, p) {
    e.dir = centerGap(e, p) > 0 ? 1 : -1;
    if (e.rest > 0 || !archerSees(e, p) || someoneAiming(e)) return;
    if (!e.steady && !p.onGround) return;
    setArcherState(e, 'aim');
    SFX.guardWind(e.x);
  },
  aim(e, p) {
    if (e.t <= ARCHER.lock) {
      e.dir = centerGap(e, p) > 0 ? 1 : -1;
      e.aimAt = middle(p);
    }
    if (e.t < ARCHER.aim) return;
    shootArrow(e);
    setArcherState(e, 'recover');
  },
  recover(e) {
    if (e.t < ARCHER.recover) return;
    e.rest = e.steady ? ARCHER.steadyRest : ARCHER.rest;
    setArcherState(e, 'watch');
  },
};

function updateArcher(e) {
  if (e.flash > 0) e.flash--;
  if (e.dead) {
    if (e.flip) flyDead(e);
    else e.dead++;
    return;
  }
  e.t++;
  if (e.rest > 0) e.rest--;
  ARCHER_STATES[e.state](e, G.player);
  e.vy = Math.min(e.vy + 0.35, 6);
  moveBody(e);
}

// ---------- 箭 ----------
const muzzle = (e) => ({ x: e.x + e.w / 2 + e.dir * 12, y: e.y + ARCHER.hand });

function shootArrow(e) {
  const from = muzzle(e);
  const to = e.steady || !e.aimAt ? { x: from.x + e.dir, y: from.y } : e.aimAt;
  const d = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
  G.arrows.push({
    x: from.x - ARROW.size / 2, y: from.y - ARROW.size / 2, w: ARROW.size, h: ARROW.size,
    vx: ((to.x - from.x) / d) * ARROW.speed, vy: ((to.y - from.y) / d) * ARROW.speed,
    shooter: e, reflected: false, struck: new Set(), life: ARROW.life, dead: false,
  });
  SFX.guardThrust(e.x);
}

function updateArrows() {
  for (const s of G.arrows) {
    s.x += s.vx;
    s.y += s.vy;
    s.life--;
    const c = middle(s);
    // 彈回去的箭沿原路飛，不再檢查地形
    if (!s.reflected && solidAt(Math.floor(c.x / TILE), Math.floor(c.y / TILE))) {
      s.dead = true;
      puff(c.x, c.y, 2);
    }
  }
  G.arrows = G.arrows.filter((s) => !s.dead && s.life > 0);
}

// 彈回去：弩手還在就直直飛向他，已經倒下就沿原方向飛回
function reflectArrow(s) {
  const from = middle(s);
  const alive = !s.shooter.dead && G.enemies.includes(s.shooter);
  const to = alive ? middle(s.shooter) : { x: from.x - s.vx, y: from.y - s.vy };
  const d = Math.max(0.01, Math.hypot(to.x - from.x, to.y - from.y));
  s.vx = ((to.x - from.x) / d) * ARROW.back;
  s.vy = ((to.y - from.y) / d) * ARROW.back;
  s.reflected = true;
  s.life = ARROW.life;
}

// 彈回去的箭會貫穿路上的敵人：小怪直接倒下，墨俑與厲魘被射得踉蹌
function strikeWithArrow(s) {
  for (const e of G.enemies) {
    if (!e.active || e.dead || s.struck.has(e) || !overlap(s, e)) continue;
    s.struck.add(e);
    const dir = Math.sign(s.vx) || 1;
    const c = middle(e);
    registerHit();
    hitSpark(c.x, c.y, dir);
    SFX.hit(c.x);
    feel(FEEL.relay);
    if (SOLDIERS[e.type]) { staggerGuard(e, dir, 1.7); continue; }
    defeatEnemy(e, true, dir);
    launchEnemy(e, dir);
    addScore(COMBO_POINTS[1] + ARCHER.bonus + chainBonus(), c.x, e.y);
    if (e === s.shooter) s.dead = true;
  }
}

// 回傳 false 表示主角被擊倒
function checkArrows(p) {
  const box = attackBox(p);
  for (const s of G.arrows) {
    if (s.reflected) { strikeWithArrow(s); continue; }
    if (box && overlap(box, s)) { meetArrow(p, s); continue; }
    if (!overlap(p, s) || untouchable(p)) continue;
    s.dead = true;
    // 跳躍途中中箭只扣血：擊退會讓人直接掉進坑裡
    if (!damagePlayer(ARCHER.dmg, s.x - s.vx * 4, p.onGround)) return false;
  }
  return true;
}

function meetArrow(p, s) {
  const c = middle(s);
  if (inParryWindow(p)) {
    parryEffect(c.x, c.y, p.facing);
    reflectArrow(s);
    return;
  }
  s.dead = true;
  hitSpark(c.x, c.y, p.facing);
  SFX.parry(c.x);
  feel(FEEL.cutShot);
}
