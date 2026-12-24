'use strict';
// ===== 打擊感：滑斬、連擊計數、重擊擊飛（撞倒後面的敵人）、手機震動 =====
const IMPACT = {
  rushSpeed: 2.1, // 出刀瞬間速度達此值算「疾行斬」：和第三刀一樣把敵人擊飛
  rushHitstop: 9,
  slideFriction: 0.05, // 按住前進方向出刀時的減速：順著衝勢滑出去，不煞車
  slideProbe: [10, 22], // 滑斬前方這些距離（像素）都要有地面，否則照常煞住，不會滑下坑
  launchVx: 6.5, launchVy: -1.8, launchGrav: 0.12, // 擊飛：貼地平飛
  launchMin: 1.6, // 飛行速度低於此值就不再撞人
  relay: 0.85, // 被撞倒的敵人接著飛出去時保留的速度
};
// 連擊：斬中、踏頂、撞倒都算；window 格內沒有再命中，或受傷，就中斷
const CHAIN = { window: 180, bonus: 50, bonusCap: 10, showFrom: 3, pop: 10 };
const BUZZ = { light: 12, heavy: 30, parry: 22, hurt: 45, burst: 70 }; // 震動毫秒數

const freshChain = () => ({ n: 0, t: 0, pop: 0 });

function registerHit() {
  G.chain = { n: G.chain.n + 1, t: CHAIN.window, pop: CHAIN.pop };
  SFX.chain(G.chain.n);
  gainInk(inkPerHit());
}

function updateChain() {
  const { n, t, pop } = G.chain;
  G.chain = t > 1 ? { n, t: t - 1, pop: Math.max(0, pop - 1) } : freshChain();
}

const chainBonus = () => CHAIN.bonus * Math.min(Math.max(0, G.chain.n - 1), CHAIN.bonusCap);

// 手機震動（Android 支援；iPhone 的瀏覽器不提供，自動略過）
function buzz(ms) {
  if (TOUCH.active && navigator.vibrate) navigator.vibrate(ms);
}

// 滑斬：按著出刀方向、前方有地面、沒有會撞上的敵人，才保留衝勢
function canSlide(p, want) {
  if (want !== p.facing || !canLunge(p)) return false;
  const front = p.facing > 0 ? p.x + p.w : p.x;
  const below = Math.floor((p.y + p.h + 2) / TILE);
  return IMPACT.slideProbe.every((d) => solidAt(Math.floor((front + p.facing * d) / TILE), below));
}

function launchEnemy(e, dir, speed = IMPACT.launchVx) {
  e.launched = new Set(); // 記住撞過誰，同一個敵人只撞一次
  e.kx = dir * speed;
  e.vy = IMPACT.launchVy;
}

const deadGravity = (e) => (e.launched ? IMPACT.launchGrav : 0.3);

function strikeByBody(e, target) {
  const dir = Math.sign(e.kx);
  const x = target.x + target.w / 2;
  const y = target.y + target.h / 2;
  registerHit();
  hitSpark(x, y, dir);
  SFX.hit(x);
  G.hitstop = Math.max(G.hitstop, HITSTOP.stomp);
  G.shake = Math.max(G.shake, 5);
  if (target.type === 'guard') { staggerGuard(target, dir, 1.7); return; }
  defeatEnemy(target, true, dir);
  launchEnemy(target, dir, Math.abs(e.kx) * IMPACT.relay);
  addScore(COMBO_POINTS[1] + chainBonus(), x, target.y);
}

// 被擊飛的敵人撞上其他敵人：小怪跟著飛出去，墨俑被撞得踉蹌
function updateLaunched() {
  for (const e of G.enemies) {
    if (!e.launched || Math.abs(e.kx) < IMPACT.launchMin) continue;
    for (const o of G.enemies) {
      if (o === e || o.dead || !o.active || e.launched.has(o) || !overlap(e, o)) continue;
      e.launched.add(o);
      strikeByBody(e, o);
    }
  }
}
