'use strict';
// ===== 血量（參考元祖洛克人）：28 格血條、受傷擊退＋短暫無敵、回氣丹 =====
// 掉坑、尖刺仍是一擊斃命；其餘傷害扣血，血量歸零才失去一條命。重生時血量回滿。

const HEALTH = { max: 28, invFrames: 90, stunFrames: 16, knockVx: 1.8, knockVy: -3.2 };
const DAMAGE = { enemy: 3, bossBody: 6, bite: 8, shock: 4, flame: 4, spike: 8 };
// 回氣丹：小兵被擊倒時機率掉落；小顆 +4、大顆 +10
const PICKUP = { smallChance: 0.3, largeChance: 0.08, small: 4, large: 10, life: 420, grav: 0.25, maxFall: 4, size: 8 };
const HURT_CTRL = { left: false, right: false, jump: false, jumpPressed: false, run: false, attackPressed: false, attack: false };
const LOW_HP = 8; // 低於此值血條閃爍警示

// 回傳 true 表示主角仍存活（含無敵中未受傷）。knock 為 false 時只扣血，不擊退也不打斷動作
function damagePlayer(amount, sourceX, knock = true) {
  const p = G.player;
  if (G.state !== 'play' || untouchable(p)) return true;
  p.hp = Math.max(0, p.hp - amount);
  G.hurtCount++;
  G.chain = freshChain();
  feel(FEEL.touched);
  if (p.hp <= 0) {
    killPlayer(false);
    return false;
  }
  p.inv = HEALTH.invFrames;
  feel(FEEL.hurt);
  SFX.hurt();
  if (knock) knockBack(p, sourceX);
  return true;
}

function knockBack(p, sourceX) {
  const dir = knockDirection(p, sourceX);
  p.vx = dir * HEALTH.knockVx;
  p.jumpBuf = 0;
  p.coyote = 0;
  p.vy = HEALTH.knockVy;
  p.hurt = HEALTH.stunFrames;
  p.attack = 0;
  p.riposte = 0;
}

// 擊退方向：遠離傷害來源；若那一側被牆或魔王場地邊界擋住，改往反方向（無敵中穿過敵人脫困）
function knockDirection(p, sourceX) {
  const dir = p.x + p.w / 2 < sourceX ? -1 : 1;
  const ahead = dir > 0 ? p.x + p.w + 4 : p.x - 4;
  const wall = solidInColumn(Math.floor(ahead / TILE), p.y, p.y + p.h - 0.01);
  const arenaEdge = G.arenaLock && (ahead > arenaRight() || ahead < arenaLeft());
  const go = wall || arenaEdge ? -dir : dir;
  const start = go > 0 ? p.x + p.w + 4 : p.x - 4;
  return pitAlongKnock(start, go, p.y + p.h) ? 0 : go; // 擊退路線上有坑：只往上彈，不把人推下去
}

// 擊退約飛 22～28px（含落地滑行），沿路每 8px 檢查一次下方是不是坑
const KNOCK_REACH = 32;
const KNOCK_PROBE_STEP = 8;
function pitAlongKnock(startX, dir, feetY) {
  for (let d = 0; d <= KNOCK_REACH; d += KNOCK_PROBE_STEP) {
    if (pitBelow(startX + dir * d, feetY)) return true;
  }
  return false;
}

// 某一欄從腳下往下到關卡底部都沒有落腳處，視為坑
function pitBelow(x, feetY) {
  const tx = Math.floor(x / TILE);
  for (let ty = Math.floor(feetY / TILE); ty < LH; ty++) {
    const t = tileAt(tx, ty);
    if (isSolid(t) || t === '=') return false;
  }
  return true;
}

// 記錄最近一次「兩腳都踩在實心地面、附近沒有竹樁」的位置，作為踩到竹樁時的傳回點
function trackSafeGround(p) {
  if (!p.onGround || p.ride) return;
  const below = Math.floor((p.y + p.h + 1) / TILE);
  const c0 = Math.floor(p.x / TILE);
  const c1 = Math.floor((p.x + p.w - 0.01) / TILE);
  if (!solidAt(c0, below) || !solidAt(c1, below)) return;
  for (let tx = c0 - 1; tx <= c1 + 1; tx++) if (tileAt(tx, below - 1) === '^') return;
  p.safeX = p.x;
  p.safeY = p.y;
}

// 踩到竹樁：扣血並傳回安全地面（無敵中只傳回不扣血）；血量歸零回傳 false
function hitSpikes(p) {
  if (!damagePlayer(DAMAGE.spike, p.x + p.w / 2)) return false;
  p.x = p.safeX;
  p.y = p.safeY;
  p.prevX = p.x;
  p.prevY = p.y;
  p.vx = 0;
  p.vy = 0;
  p.inv = Math.max(p.inv, HEALTH.invFrames);
  return true;
}

function healPlayer(amount) {
  const p = G.player;
  p.hp = Math.min(HEALTH.max, p.hp + amount);
  SFX.heal();
}

function dropPickup(x, y) {
  const r = Math.random();
  const big = r < PICKUP.largeChance;
  if (big || r < PICKUP.largeChance + PICKUP.smallChance) spawnPickup(x, y, big);
}

function spawnPickup(x, y, big) {
  const s = PICKUP.size;
  G.pickups.push({ x: x - s / 2, y: y - s, w: s, h: s, vy: -2.4, big, life: PICKUP.life });
}

function settlePickup(k) {
  if (k.ride) {
    k.x += k.ride.dx;
    const onTop = k.x + k.w > k.ride.x && k.x < k.ride.x + k.ride.w;
    if (onTop) { k.y = k.ride.y - k.h; return; }
    k.ride = null;
  }
  const prevBottom = k.y + k.h;
  k.vy = Math.min(k.vy + PICKUP.grav, PICKUP.maxFall);
  k.y += k.vy;
  if (k.vy <= 0) return;
  const tx = Math.floor((k.x + k.w / 2) / TILE);
  const ty = Math.floor((k.y + k.h) / TILE);
  const t = tileAt(tx, ty);
  if (isSolid(t) || (t === '=' && prevBottom <= ty * TILE + 0.01)) {
    k.y = ty * TILE - k.h;
    k.vy = 0;
    return;
  }
  const pl = G.platforms.find((q) => k.x + k.w > q.x && k.x < q.x + q.w && prevBottom <= q.y + 0.01 && k.y + k.h >= q.y);
  if (pl) {
    k.y = pl.y - k.h;
    k.vy = 0;
    k.ride = pl;
  }
}

// 每個邏輯格：回氣丹落地、被撿起或逾時消失
function updatePickups() {
  const p = G.player;
  G.pickups = G.pickups.filter((k) => {
    settlePickup(k);
    if (overlap(p, k)) {
      healPlayer(k.big ? PICKUP.large : PICKUP.small);
      return false;
    }
    return --k.life > 0 && k.y < LH * TILE + 32;
  });
}
