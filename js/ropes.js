'use strict';
// ===== 斬索：綁著朱紅布條的繩索可以斬斷，斷了之後場景跟著改變 =====
//   bridge  放下吊橋（after：不必斬，那一場圍攻打完自動放下）
//   log     懸木落下，砸倒底下的敵人
//   boat    船纜，斬斷就開始渡船圍攻
//   lamp    吊燈，落地後燒開墨牆、燒倒敵人（lamps.js）
//   hook    圍攻途中敵船拋來的鉤索：不斬斷就一直有敵人沿索登船（寫在 ambush 的 hooks）
// 資料寫法見 docs/levels.md。抵達驛站時已斬斷的會保留，之後斬的在失手重來時還原。
const ROPE = { half: 4, bridgeFall: 18, logGravity: 0.5, logH: 14, logBonus: 200 };
const HOOK = { fly: 24, first: 70, cap: 3, y: [10, 13], bonus: 200 }; // fly：拋出後幾格才勾住；cap：同一條索最多幾隻同時在船上
const ROPE_NEAR = 56; // 離繩索多近算「停在旁邊」（像素）
const ROPE_HINT_FRAMES = 300; // 停這麼久還沒斬才提示，先讓玩家自己發現
const ROPE_TYPES = {
  bridge: { drop: updateBridge }, log: { drop: updateLog }, boat: { drop() {} }, hook: { drop() {} }, lamp: { drop: (r) => updateLamp(r) },
};

const WAITED = new Set(['bridge', 'boat', 'lamp']); // 不斬就過不去的（燈只算有墨牆的）

const ropeBox = (x, [y0, y1]) => ({ x: (x + 0.5) * TILE - ROPE.half, y: y0 * TILE, w: ROPE.half * 2, h: (y1 - y0 + 1) * TILE });

function makeRope(d) {
  const rope = { ...d, box: d.y ? ropeBox(d.x, d.y) : null, cut: ropeAlreadyCut(d), t: 0, struck: new Set() };
  if (d.type === 'lamp') return makeLampRope(rope);
  if (d.type === 'log') return { ...rope, x0: d.over[0] * TILE, w: (d.over[1] - d.over[0] + 1) * TILE, logY: d.hang * TILE, vy: 0, landed: rope.cut };
  return rope;
}

const ropeAlreadyCut = (d) => G.ropesKept.has(d.id) || G.ambushCleared.has(d.after) || G.ambushCleared.has(d.ambush);

function resetRopes() {
  G.ropes = level.ropes.map(makeRope);
  for (const r of G.ropes) {
    if (r.type === 'bridge') layBridge(r, r.cut);
    if (r.type === 'lamp') layInk(r, !r.cut);
    if (r.cut) r.t = ROPE.bridgeFall;
  }
  G.ropeWait = 0;
}

const keepCutRopes = () => { G.ropesKept = new Set([...G.ropes.filter((r) => r.cut).map((r) => r.id), ...openedBells()]); };

function layBridge(r, down) {
  for (let x = r.span[0]; x <= r.span[1]; x++) level.grid[GROUND_TOP][x] = down ? '=' : '.';
}

// ---------- 斬斷 ----------
function cutRope(r) {
  if (r.cut) return;
  r.cut = true;
  r.t = 0;
  if (r.type === 'boat') {
    r.away = true; // 船已離岸（失手重來時船回到岸邊，away 也跟著清掉）
    startAmbush(level.ambushes.find((a) => a.id === r.ambush));
  }
  if (r.type === 'hook') dropClimbers(r);
}

// 離岸後身後是江水：打完也不能走回原來的岸邊
function stayAboard(p) {
  const boat = G.ropes.find((r) => r.type === 'boat' && r.away);
  if (!boat) return;
  const stern = level.ambushes.find((a) => a.id === boat.ambush).arenaL * TILE;
  if (p.x < stern) { p.x = stern; p.vx = Math.max(0, p.vx); }
}

function checkRopes(p) {
  stayAboard(p);
  const box = attackBox(p);
  if (!box) return;
  for (const r of G.ropes) {
    if (r.cut || !r.box || (r.type === 'hook' && r.t < HOOK.fly) || !overlap(box, r.box)) continue;
    const x = r.box.x + ROPE.half;
    const y = clamp(box.y + box.h / 2, r.box.y, r.box.y + r.box.h);
    p.landed = true; // 斬到東西了，第三刀不算揮空
    hitSpark(x, y, p.facing);
    SFX.block(x);
    feel(FEEL.ropeCut);
    cutRope(r);
  }
}

function updateRopes() {
  for (const r of G.ropes) {
    r.t++;
    if (r.cut) ROPE_TYPES[r.type].drop(r);
    else if (r.type === 'hook') updateHook(r);
  }
  const pending = (r) => (r.type === 'lamp' ? inkPending(r) : !r.cut || (r.type === 'bridge' && r.t < ROPE.bridgeFall));
  const waiting = G.ropes.some((r) => WAITED.has(r.type) && r.box && pending(r) && Math.abs(r.box.x - G.player.x) < ROPE_NEAR);
  G.ropeWait = waiting || bellWaiting(G.player) ? G.ropeWait + 1 : 0;
}

function updateBridge(r) {
  if (r.t !== ROPE.bridgeFall) return;
  layBridge(r, true);
  const x = (r.span[1] + 0.5) * TILE;
  puff(x, GROUND_TOP * TILE, 8);
  SFX.stomp(x);
  feel(FEEL.ropeDrop);
}

function updateLog(r) {
  if (r.landed) return;
  r.vy += ROPE.logGravity;
  r.logY += r.vy;
  const floor = GROUND_TOP * TILE - ROPE.logH;
  const box = { x: r.x0, y: r.logY, w: r.w, h: ROPE.logH };
  for (const e of G.enemies) {
    if (!e.active || e.dead || r.struck.has(e) || !overlap(box, e)) continue;
    r.struck.add(e);
    registerHit();
    defeatEnemy(e, false);
    hitSpark(e.x + e.w / 2, e.y + 4, 0, true);
    addScore(ROPE.logBonus + chainBonus(), e.x + e.w / 2, e.y);
  }
  if (r.logY < floor) return;
  r.logY = floor;
  r.landed = true;
  puff(r.x0 + r.w / 2, GROUND_TOP * TILE, 14);
  SFX.stomp(r.x0 + r.w / 2);
  feel(FEEL.ropeDrop);
}

// ---------- 鉤索 ----------
function throwHooks(a) {
  const hooks = (a.hooks || []).filter((h) => h.wave === a.wave)
    .map((h, i) => ({ ...h, ...makeRope({ id: `${a.id}鉤${a.wave}-${i}`, type: 'hook', x: h.x, y: HOOK.y }), side: h.x * 2 < a.arenaL + a.arenaR ? -1 : 1, wait: HOOK.first }));
  G.ropes = [...G.ropes.filter((r) => r.type !== 'hook'), ...hooks];
}

const hooksHolding = () => G.ropes.some((r) => r.type === 'hook' && !r.cut);

function updateHook(r) {
  if (r.t === HOOK.fly) { SFX.block(r.box.x); feel(FEEL.hookBite); }
  if (r.t < HOOK.fly || --r.wait > 0) return;
  if (r.supply <= 0) { r.cut = true; r.t = 0; return; } // 沒有增援了，自己收索
  if (G.ambush.foes.filter((e) => e.hook === r && !e.dead).length >= HOOK.cap) return;
  r.wait = r.every;
  r.supply--;
  const e = { ...makeEnemy({ type: r.brings, tx: r.x, ty: STAIR_BASE, pack: true }), rise: RISE.frames, riseWait: RISE.wait, hook: r };
  G.ambush.foes.push(e);
  G.enemies = [...G.enemies, e];
  SFX.foeRise();
}

// 還在攀爬的跟著落水
function dropClimbers(r) {
  for (const e of G.enemies) {
    if (e.hook !== r || !e.rise || e.dead) continue;
    e.rise = 0;
    e.active = true;
    defeatEnemy(e, true, r.side);
    addScore(HOOK.bonus, e.x + e.w / 2, e.y);
  }
}

function openAfter(a) {
  G.ropes.filter((r) => r.after === a.id).forEach(cutRope);
}

// ---------- 關卡資料檢查 ----------
function checkRopeData(where, r, def, grid, { inside }, report) {
  if (!['bridge', 'log', 'boat', 'lamp'].includes(r.type)) { report(where, `不認得的繩索「${r.type}」`); return; }
  if (!r.after && !(Array.isArray(r.y) && inside({ x: r.x, y: r.y[0] }) && inside({ x: r.x, y: r.y[1] }))) report(where, `繩索 ${r.type} 要有關卡內的 x 與 y 範圍`);
  if (r.type === 'bridge') {
    for (let x = r.span[0]; x <= r.span[1]; x++) if (!grid[GROUND_TOP] || grid[GROUND_TOP][x] !== '.') report(where, `吊橋第 ${x} 格已經有地面`);
  }
  if (r.type === 'log' && !(Array.isArray(r.over) && r.hang > 0)) report(where, '懸木要有 over 與 hang');
  if (r.type === 'lamp') checkLampData(where, r, grid, { inside }, report);
  const siege = r.type === 'boat' ? r.ambush : r.after;
  if (siege && !def.sections.some((s) => s.name === siege && s.ambush)) report(where, `找不到圍攻戰「${siege}」`);
}
