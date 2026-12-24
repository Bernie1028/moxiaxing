'use strict';
// ===== 成群的敵人：追著主角、散開包夾、輪流撲擊 =====
// 關卡資料用 count 擺出一群（或出現在圍攻戰裡）時 e.pack 為 true，墨魘改用這裡的行為；落單的照舊來回飄。
// 同一時間只有 attackers 隻可以出手，出手前一定先舉爪蓄勢，玩家才看得懂、來得及反應。
const PACK = {
  attackers: 1, crowd: 220, // crowd：這個距離內的同伴才算一起輪流
  sight: 180, sightY: 60,
  speed: 0.8, backSpeed: 0.45, spacing: 15,
  gap: [26, 56], slack: 8, // 等待出手時與主角保持的距離（每隻不同）
  level: 12, // 高低差在這個範圍內才撲得到
  range: 54, wind: 26, leapVx: 2.7, leapVy: -2.6, recover: 36,
  rest: [40, 100], // 出手後多久才能再出手（每隻不同）
  under: [24, 36], // 主角在正上方時退到這個距離之間
  hop: -5.2, // 被兩格高的地形擋住時跳上去
  grav: 0.35, maxFall: 6,
};
const ATTACK_STATES = new Set(['wind', 'thrust', 'pounce']);

const spreadOf = (e, [min, max]) => min + e.trait * (max - min);
const centerGap = (a, b) => b.x + b.w / 2 - a.x - a.w / 2;

// 附近還有沒有出手的名額；墨俑、厲魘也遵守
function mayAttack(e) {
  const busy = G.enemies.filter((o) => o !== e && o.active && !o.dead && ATTACK_STATES.has(o.state) && Math.abs(o.x - e.x) < PACK.crowd);
  return busy.length < ((G.ambush && G.ambush.attackers) || PACK.attackers);
}

function setHunt(e, state) {
  e.state = state;
  e.t = 0;
}

const seesPlayer = (e, p) => Math.abs(centerGap(e, p)) < PACK.sight && Math.abs(p.y + p.h - e.y - e.h) < PACK.sightY;
// 移動方向上貼得太近的同伴：停下來等，不疊成一團
const crowded = (e, dir) => G.enemies.some((o) => {
  const d = centerGap(e, o) * dir;
  return o !== e && o.active && !o.dead && d > 0 && d < PACK.spacing && Math.abs(o.y - e.y) < TILE;
});

const canStrike = (e) => e.rest === 0 && mayAttack(e);
function startStrike(e) {
  if (!canStrike(e)) return 0;
  setHunt(e, 'wind');
  SFX.foeWind(e.x);
  return 0;
}

// 主角在不同高度：從上面走下來，或從下面靠過去再跳上台子；正下方碰不到人，退開一點等
function changeLevel(e, p, distance) {
  const below = e.y > p.y;
  if (below && distance < PACK.under[0]) return -e.dir * PACK.backSpeed;
  if (below && distance < PACK.under[1]) return startStrike(e); // 蓄勢後直接撲上台子
  if (distance < 4) return 0;
  return e.dir * PACK.speed;
}

const HUNT_STATES = {
  stalk(e, p) {
    if (!seesPlayer(e, p)) return patrolSpeed(e);
    const dx = centerGap(e, p);
    const gap = Math.abs(dx) - (e.w + p.w) / 2;
    const want = spreadOf(e, PACK.gap);
    e.dir = dx > 0 ? 1 : -1;
    if (!e.onGround) return e.dir * PACK.speed; // 正在跳上台子或落下
    if (Math.abs(p.y + p.h - e.y - e.h) > PACK.level && p.onGround) return changeLevel(e, p, Math.abs(dx));
    const ready = canStrike(e);
    if (ready && gap < PACK.range) return startStrike(e);
    if (gap < want - PACK.slack) return -e.dir * PACK.backSpeed;
    // 輪到自己時逼近到撲得到的距離
    if ((!ready && gap < want + PACK.slack) || crowded(e, e.dir)) return 0;
    return e.dir * PACK.speed;
  },
  wind(e, p) {
    if (e.t < PACK.wind) return 0;
    setHunt(e, 'pounce');
    e.vy = e.y - p.y > PACK.level ? PACK.hop : PACK.leapVy;
    SFX.foeStrike(e.x);
    return e.dir * PACK.leapVx;
  },
  pounce(e) {
    if (!e.onGround || e.t < 2) return e.dir * PACK.leapVx;
    setHunt(e, 'recover');
    e.rest = PACK.recover + spreadOf(e, PACK.rest);
    return 0;
  },
  recover(e) {
    if (e.t >= PACK.recover) setHunt(e, 'stalk');
    return 0;
  },
};

// 沒看到主角時照落單墨魘的走法
function patrolSpeed(e) {
  if (e.hitWall || (e.onGround && pitBelow(e.dir > 0 ? e.x + e.w + 2 : e.x - 2, e.y + e.h))) e.dir = -e.dir;
  return e.dir * BLOB_SPEED;
}

function updateHunter(e) {
  e.anim++;
  e.t++;
  e.rest = Math.max(0, e.rest - 1);
  const want = HUNT_STATES[e.state](e, G.player);
  const blocked = e.hitWall === Math.sign(want) && want !== 0;
  if (blocked && e.onGround && e.state === 'stalk') e.vy = PACK.hop;
  const front = want > 0 ? e.x + e.w + 2 : e.x - 2;
  e.vx = pitBelow(front + want, e.y + e.h) ? 0 : want; // 不會自己跳下坑
  e.vy = Math.min(e.vy + PACK.grav, PACK.maxFall);
  moveBody(e);
}
