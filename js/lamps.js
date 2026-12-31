'use strict';
// ===== 斬燈：斬斷吊索，燈火落地燒起來，燒開墨牆、燒倒附近的敵人，也能擋住墨潮一陣子 =====
// 是繩索的一種（ropes.js 的 type: 'lamp'），資料寫法見 docs/levels.md。火不會傷到主角。
const LAMP = {
  gravity: 0.5, h: 14, half: 8,
  burn: 300, // 落地後燒幾格
  reach: 40, reachBig: 96, height: 40, // 火燒到左右多遠、多高（像素）；大火盆燒得更遠
  tick: 40, dmg: 1, // 待在火裡每隔幾格受傷一次、每次扣多少
  meltDelay: 10, // 落地後幾格墨牆才燒開
  bonus: 100,
};
const INK_TILE = 'I'; // 墨牆：擋路，只有燈火燒得開

const lampBurning = (r) => r.type === 'lamp' && r.landed && r.fire < LAMP.burn;
const inkPending = (r) => r.type === 'lamp' && !!r.burns && !r.melted;

function makeLampRope(rope) {
  const x = (rope.at + 0.5) * TILE;
  // 斬過才抵達驛站的，重來時已經燒完
  return { ...rope, lampX: x, lampY: rope.hang * TILE, vy: 0, landed: rope.cut, melted: rope.cut, fire: rope.cut ? LAMP.burn : 0, nextBurn: new Map() };
}

// 燈落到哪裡：正下方第一個踩得到的地方
function lampFloor(r) {
  for (let ty = r.hang; ty < LH; ty++) if (solidAt(r.at, ty) || tileAt(r.at, ty) === '=') return ty * TILE;
  return LH * TILE;
}

function layInk(r, on) {
  if (!r.burns) return;
  const { x: [x0, x1], y: [y0, y1] } = r.burns;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) level.grid[y][x] = on ? INK_TILE : '.';
}

// 斬斷之後每格呼叫
function updateLamp(r) {
  if (!r.landed) { fallLamp(r); return; }
  if (r.fire >= LAMP.burn) return;
  r.fire++;
  if (inkPending(r) && r.fire >= LAMP.meltDelay) meltInk(r);
  burnFoes(r);
}

function fallLamp(r) {
  r.vy += LAMP.gravity;
  r.lampY += r.vy;
  const floor = lampFloor(r) - LAMP.h;
  if (r.lampY < floor) return;
  r.lampY = floor;
  r.landed = true;
  sparkle(r.lampX, floor + LAMP.h / 2, r.big ? 40 : 18, '#ffd27a', '255,150,60');
  SFX.lampFall(r.lampX);
  feel(r.big ? FEEL.brazierFall : FEEL.lampFall);
  if (r.endsTide) endTide();
}

function meltInk(r) {
  r.melted = true;
  layInk(r, false);
  const { x: [x0, x1], y: [y0, y1] } = r.burns;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) puff((x + 0.5) * TILE, (y + 1) * TILE, 3);
  SFX.inkBurn((x0 + 0.5) * TILE);
}

const fireBox = (r) => {
  const reach = r.big ? LAMP.reachBig : LAMP.reach;
  return { x: r.lampX - reach, y: r.lampY + LAMP.h - LAMP.height, w: reach * 2, h: LAMP.height };
};

// 小怪與弩手碰到就倒下；墨俑與厲魘先被逼退、露出破綻，之後只要還在火裡就持續受傷
function burnFoes(r) {
  const box = fireBox(r);
  for (const e of G.enemies) {
    if (!e.active || e.dead || r.fire < (r.nextBurn.get(e) || 0) || !overlap(box, e)) continue;
    const first = !r.nextBurn.has(e);
    r.nextBurn.set(e, r.fire + LAMP.tick);
    const c = middle(e);
    const dir = c.x < r.lampX ? -1 : 1;
    hitSpark(c.x, c.y, dir);
    SFX.hit(c.x);
    if (first) registerHit(); // 持續灼傷不灌連擊數
    if (SOLDIERS[e.type]) { burnSoldier(e, dir, first); continue; }
    defeatEnemy(e, true, dir);
    addScore(LAMP.bonus + chainBonus(), c.x, e.y);
  }
}

function burnSoldier(e, dir, first) {
  const k = SOLDIERS[e.type];
  e.hp -= LAMP.dmg;
  if (e.hp <= 0) {
    defeatEnemy(e, !!k.launch, dir);
    addScore(k.bonus + chainBonus(), e.x + e.w / 2, e.y);
    if (k.shield) SFX.guardShatter(e.x);
    return;
  }
  e.flash = 6;
  if (first) staggerGuard(e, dir, 1.7);
  else if (e.state !== 'stagger') setGuardState(e, 'flinch');
}

// ---------- 關卡資料檢查 ----------
function checkLampData(where, r, grid, { inside }, report) {
  if (!Number.isInteger(r.at) || !inside({ x: r.at, y: r.hang })) { report(where, '燈 lamp 要有關卡內的 at 與 hang'); return; }
  if (!r.burns) return;
  const { x = [], y = [] } = r.burns;
  if (!(x[0] <= x[1] && y[0] <= y[1] && inside({ x: x[0], y: y[0] }) && inside({ x: x[1], y: y[1] }))) { report(where, '墨牆 burns 要有關卡內由小到大的 x 與 y'); return; }
  for (let ty = y[0]; ty <= y[1]; ty++) for (let tx = x[0]; tx <= x[1]; tx++) if (grid[ty][tx] !== '.') report(where, `墨牆 (${tx}, ${ty}) 和其他圖塊重疊`);
}
