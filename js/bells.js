'use strict';
// ===== 斬鐘：一刀敲響銅鐘，鐘聲震落冰柱與飛鴉、震開盾牌、把飛著的凶獸震下來 =====
// 鐘可以一敲再敲，但要等它停下來：還在搖晃時敲不響，看鐘就知道，不另外顯示。
//   ice      掛在上方的冰柱，落下砸倒底下的敵人，過一陣子會再結
//   curtain  擋路的冰簾，震碎後讓出路
//   brittle  會被窮奇撞毀的鐘　　last  魔王倒下後敲響它就過關（最後一鐘）
// 資料寫法見 docs/levels.md。
const BELL = {
  w: 24, swing: 150, // swing：敲一次搖晃幾格
  reach: 9 * TILE, stagger: 0.8, bonus: 200,
};
const ICE = { gravity: 0.45, h: 22, regrow: 420, bonus: 200, crush: 2 }; // crush：砸在墨俑與厲魘身上的傷害
const BELL_NEAR = 56; // 離鐘多近算「停在旁邊」（像素）

const bellBox = (x, [y0, y1]) => ({ x: (x + 0.5) * TILE - BELL.w / 2, y: y0 * TILE, w: BELL.w, h: (y1 - y0 + 1) * TILE });
const bellX = (bell) => bell.box.x + bell.box.w / 2;

const makeIce = ({ x: [x0, x1], y }) => ({ x: x0 * TILE, w: (x1 - x0 + 1) * TILE, y0: y * TILE, y: y * TILE, vy: 0, state: 'hang', t: ICE.regrow, struck: new Set() });

function makeBell(d) {
  const open = !d.curtain || G.ropesKept.has(d.id);
  return { ...d, box: bellBox(d.x, d.y), swing: 0, dir: 1, rung: 0, broken: false, open, openT: open ? BELL.swing : 0, icicles: (d.ice || []).map(makeIce) };
}

function resetBells() {
  G.bells = level.bells.map(makeBell);
  for (const b of G.bells) if (b.curtain) layCurtain(b);
}

function layCurtain(bell) {
  const { x: [x0, x1], y: [y0, y1] } = bell.curtain;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) level.grid[y][x] = bell.open ? '.' : INK_TILE;
}

// 抵達驛站時要記住的鐘（冰簾已經震碎）
const openedBells = () => G.bells.filter((b) => b.curtain && b.open).map((b) => b.id);
// 站在還沒敲過的冰簾鐘或最後一鐘旁邊：久了要提示「斬」（ropes.js 計時）
const bellWaiting = (p) => G.bells.some((b) => (!b.open || lastBellReady(b)) && Math.abs(bellX(b) - p.x) < BELL_NEAR);
const lastBellReady = (b) => !!b.last && !b.broken && goalOpen() && !G.goalLit;

// ---------- 敲響 ----------
function checkBells(p) {
  const box = attackBox(p);
  if (!box) return;
  for (const b of G.bells) {
    if (b.broken || b.swing > 0 || !overlap(box, b.box)) continue;
    p.landed = true; // 斬到東西了，第三刀不算揮空
    ringBell(b, p.facing);
  }
}

function ringBell(b, dir) {
  Object.assign(b, { swing: BELL.swing, dir, rung: b.rung + 1 });
  const x = bellX(b);
  const y = b.box.y + b.box.h / 2;
  const final = lastBellReady(b);
  hitSpark(x, y, dir);
  for (let i = 0; i < 3; i++) spawnParticle({ kind: 'ring', x, y, life: 16 + i * 8, size: 5 + i * 3 });
  (final ? SFX.bellClear : SFX.bell)(x);
  feel(FEEL.bellRing);
  shakeIce(b);
  shakeFoes(x);
  shakeSnow(x);
  if (bossTouchable() && bossKind(G.boss).onBell) bossKind(G.boss).onBell(G.boss);
  if (final) holdStory('goal', reachGoal);
}

function shakeFoes(x) {
  for (const e of G.enemies) {
    const gap = e.x + e.w / 2 - x;
    if (!e.active || e.dead || Math.abs(gap) > BELL.reach) continue;
    if (e.type === 'bat') {
      defeatEnemy(e, true);
      registerHit();
      addScore(BELL.bonus + chainBonus(), e.x + e.w / 2, e.y);
    } else if (e.type === 'guard') {
      staggerGuard(e, Math.sign(gap) || 1, BELL.stagger);
    } else if (e.type === 'archer' && e.state === 'aim') {
      setArcherState(e, 'recover');
    }
  }
}

function shakeIce(b) {
  for (const i of b.icicles) if (i.state === 'hang' && i.t >= ICE.regrow) Object.assign(i, { state: 'fall', vy: 0, struck: new Set() });
  if (b.open) return;
  b.open = true;
  layCurtain(b);
  const { x: [x0, x1], y: [y0, y1] } = b.curtain;
  for (let y = y0; y <= y1; y++) sparkle(((x0 + x1 + 1) / 2) * TILE, (y + 0.5) * TILE, 5, '#cfe6f4', '190,225,250');
  SFX.iceBreak(x0 * TILE);
  feel(FEEL.iceFall);
}

// 被窮奇撞毀
function breakBell(b) {
  b.broken = true;
  b.swing = 0;
  sparkle(bellX(b), b.box.y + b.box.h / 2, 24, '#b08a4a', '255,200,120');
  puff(bellX(b), b.box.y + b.box.h, 12);
  SFX.bellBreak(bellX(b));
  feel(FEEL.bellBreak);
}

// ---------- 每格更新 ----------
function updateBells() {
  for (const b of G.bells) {
    if (b.swing > 0) b.swing--;
    if (b.open) b.openT++;
    b.icicles.forEach(updateIce);
  }
}

function updateIce(i) {
  i.t++;
  if (i.state !== 'fall') return;
  i.vy += ICE.gravity;
  i.y += i.vy;
  crushFoes(i);
  const tx = Math.floor((i.x + i.w / 2) / TILE);
  const bottom = i.y + ICE.h;
  if (bottom < LH * TILE + ICE.h && !solidAt(tx, Math.floor(bottom / TILE))) return;
  if (bottom < LH * TILE) {
    for (let x = i.x + 8; x < i.x + i.w; x += TILE) sparkle(x, bottom - 6, 4, '#cfe6f4', '190,225,250');
    SFX.iceBreak(i.x + i.w / 2);
    feel(FEEL.iceFall);
  }
  Object.assign(i, { state: 'hang', y: i.y0, vy: 0, t: 0 }); // 從頭慢慢結回來
}

function crushFoes(i) {
  const box = { x: i.x, y: i.y, w: i.w, h: ICE.h };
  for (const e of G.enemies) {
    if (!e.active || e.dead || i.struck.has(e) || !overlap(box, e)) continue;
    i.struck.add(e);
    registerHit();
    hitSpark(e.x + e.w / 2, e.y + 4, 0, true);
    if (SOLDIERS[e.type] && e.hp > ICE.crush) { e.hp -= ICE.crush; e.flash = 6; staggerGuard(e, 1, 0); continue; }
    defeatEnemy(e, false);
    addScore(ICE.bonus + chainBonus(), e.x + e.w / 2, e.y);
  }
}

// ---------- 關卡資料檢查 ----------
function checkBellData(where, b, grid, { inside }, report) {
  const spans = (r) => Array.isArray(r) && r.length === 2 && r[0] <= r[1];
  if (!spans(b.y) || !inside({ x: b.x, y: b.y[0] }) || !inside({ x: b.x, y: b.y[1] })) { report(where, '鐘要有關卡內的 x 與 y 範圍'); return; }
  for (const i of b.ice || []) if (!spans(i.x) || !inside({ x: i.x[0], y: i.y }) || !inside({ x: i.x[1], y: i.y })) report(where, '冰柱 ice 要有關卡內的 x 範圍與 y');
  if (!b.curtain) return;
  const { x, y } = b.curtain;
  if (!spans(x) || !spans(y) || !inside({ x: x[1], y: y[1] })) { report(where, '冰簾 curtain 要有關卡內的 x 與 y 範圍'); return; }
  for (let ty = y[0]; ty <= y[1]; ty++) for (let tx = x[0]; tx <= x[1]; tx++) if (grid[ty][tx] !== '.') report(where, `冰簾 (${tx}, ${ty}) 已經有圖塊`);
}
