// ===== 自動操作的機器人（在遊戲的全域範圍執行）：往右前進、跳坑、搭浮石、斬敵、打魔王 =====
const Bot = { target: null, jumpHold: 0, tick: 0 };
const BOT_LOOK = 7; // 往前找幾格內的落腳點
const BOT_RISE = 3; // 往上爬的關卡：只看比自己高幾格以內的落腳點
const BOT_SPEED = 2.2; // 估算水平移動的速度（略保守）

function botKeys({ left = false, right = false, jump = false, jumpPress = false, attack = false }) {
  Input.down.ArrowLeft = left;
  Input.down.ArrowRight = right;
  Input.down.Space = jump;
  if (jumpPress) Input.pressed.Space = true;
  if (attack) Input.pressed.KeyX = true;
}

// 某一欄可站立的最高處（像素 y；沒有則為 null）
function botColumnTop(tx) {
  const highest = level.top < 0 ? Math.floor(G.player.y / TILE) - BOT_RISE : 7; // 太高的不算
  for (let ty = highest; ty < LH; ty++) if (solidAt(tx, ty) && !solidAt(tx, ty - 1)) return ty * TILE;
  for (let ty = Math.min(0, highest); ty < LH; ty++) if (tileAt(tx, ty) === '=') return ty * TILE;
  return null;
}

// 從目前高度起跳（或照目前速度飛）落到 top 這個高度前，水平能移動多遠；到不了那麼高則為 0
function botRange(p, top) {
  let y = p.y + p.h;
  let vy = p.onGround ? -PHYS.jump : p.vy;
  for (let n = 1; n < 90; n++) {
    vy = Math.min(vy + (vy < 0 ? PHYS.gravHold : PHYS.grav), 6.5);
    if (vy > 0 && y <= top && y + vy > top) return n * BOT_SPEED;
    y += vy;
  }
  return 0;
}

// 前方跳得到的最遠落腳點：地面與棧板優先，其次是浮石
function botLanding(p) {
  const right = p.x + p.w;
  const first = Math.floor(right / TILE) + 1;
  for (let tx = first + BOT_LOOK; tx >= first; tx--) {
    const top = botColumnTop(tx);
    if (top !== null && tx * TILE + 6 - right < botRange(p, top)) return { x: tx * TILE + 8 };
  }
  const near = G.platforms.find((pl) => !pl.gone && pl.x + pl.w / 2 > right + 8 && pl.x + 16 - right < botRange(p, pl.y));
  return near ? { plat: near } : null;
}

const botSupport = (p, dx) => {
  const x = p.x + p.w / 2 + dx;
  if (G.platforms.some((pl) => x > pl.x + 2 && x < pl.x + pl.w - 2 && Math.abs(pl.y - p.y - p.h) < 4)) return true;
  for (let ty = Math.floor((p.y + p.h) / TILE); ty < LH; ty++) if (solidAt(Math.floor(x / TILE), ty) || tileAt(Math.floor(x / TILE), ty) === '=') return true;
  return false;
};

// 有墨牆的燈：斬斷，等墨牆燒開再走；掛得高的要跳起來斬
function botCutLamp(p, lamp) {
  if (lamp.cut) return {};
  const high = !p.onGround || lamp.box.y + lamp.box.h < p.y + 6;
  if (!high) return { attack: Bot.tick % 5 === 0 };
  return { attack: !p.onGround && p.vy > -2 && p.attack === 0, jump: p.onGround || p.vy < 0, jumpPress: p.onGround };
}

// 上升風：跳進去，升到比崖頂高再往前
function botUpdraft(p) {
  const w = level.winds.find((o) => o.up && p.x + p.w > o.x[0] * TILE - 26 && p.x < (o.x[1] + 1) * TILE + 4);
  if (!w) return null;
  const cliff = (w.x[1] + 1) * TILE;
  let top = level.top;
  while (!solidAt(w.x[1] + 1, top)) top++;
  if (p.y + p.h <= top * TILE + 2 && p.x + p.w > cliff - 40) return { right: true, jump: true };
  if (p.onGround) return windForce(w) === 1 ? { right: true, jump: true, jumpPress: true } : {};
  const gap = (w.x[0] + 1.5) * TILE - p.x - p.w / 2;
  const above = p.y + p.h < top * TILE - 4;
  return { right: above || gap > 6, left: !above && gap < -6, jump: true };
}

function botTravel(p) {
  const lifted = botUpdraft(p);
  if (lifted) return lifted;
  const foot = Math.floor((p.y + p.h - 4) / TILE);
  const front = Math.floor((p.x + p.w + 12) / TILE);
  const blocked = solidAt(front, foot) || tileAt(front, foot) === '^';
  const foe = G.snow.balls.some((b) => b.x - p.x < 52 && b.x > p.x && Math.abs(b.y - p.y) < 34) || G.enemies.some((e) => e.active && !e.dead && e.x - p.x > -6 && e.x - p.x < 44 && Math.abs(e.y - p.y) < 34);
  const keys = { right: true, attack: foe && Bot.tick % 5 === 0 };
  const rope = p.onGround && G.ropes.find((r) => (r.type === 'bridge' || r.type === 'boat') && !r.cut && r.box && r.box.x - p.x < 30 && r.box.x > p.x - 6);
  if (rope) return { attack: Bot.tick % 5 === 0 };
  const lamp = G.ropes.find((r) => inkPending(r) && r.box.x - p.x < 30 && r.box.x > p.x - 6);
  if (lamp) return botCutLamp(p, lamp);
  const bell = G.bells.find((b) => (!b.open && bellX(b) - p.x < 30) || lastBellReady(b));
  if (bell) return botRing(p, bell);
  if (p.onGround && G.ropes.some((r) => r.type === 'bridge' && r.cut && r.t < 30)) return {}; // 等橋板落下
  if (p.onGround) {
    Bot.target = null;
    if (blocked) return { ...keys, jump: true, jumpPress: true };
    if (botSupport(p, 14)) return keys;
    Bot.target = botLanding(p);
    return Bot.target ? { right: true, jump: true, jumpPress: true } : {}; // 等浮石靠近
  }
  // 踏敵彈起後可能飛到坑上：找落腳點，沒有就退回來
  if (!Bot.target && !botSupport(p, 10)) Bot.target = botLanding(p) || { x: p.x - 40 };
  if (!Bot.target) return { ...keys, jump: p.vy < 0 };
  const goal = Bot.target.plat ? Bot.target.plat.x + Bot.target.plat.w / 2 : Bot.target.x;
  const ahead = goal - (p.x + p.w / 2);
  return { right: ahead > 4, left: ahead < -6, jump: p.vy < 0 };
}

// 走到鐘旁敲響它；還在搖晃就等
function botRing(p, bell) {
  const d = bellX(bell) - p.x - p.w / 2;
  const near = Math.abs(d) < 22 && p.facing === (Math.sign(d) || 1);
  return { right: !near && d > 0, left: !near && d <= 0, attack: near && bell.swing === 0 && Bot.tick % 4 === 0 };
}

const botBells = (p) => G.bells.filter((b) => !b.broken).sort((a, b) => Math.abs(bellX(a) - p.x) - Math.abs(bellX(b) - p.x));

function botFight(p, b) {
  const airborne = bossKind(b).flying && bossKind(b).flying(b);
  if (airborne && b.y + b.h < p.y - 24 && botBells(p).length) return botRing(p, botBells(p)[0]);
  const d = b.x + b.w / 2 - p.x - p.w / 2;
  const gap = Math.abs(d) - 31;
  return { right: d > 0 && gap > 8, left: d < 0 && gap > 8, attack: gap < 16 && Bot.tick % 4 === 0 };
}

// 圍攻戰：走向最近的敵人出刀；碰到高台跳上去，敵人在頭上時跳起來斬
function botSiege(p) {
  const hook = G.ropes.find((r) => r.type === 'hook' && !r.cut && r.t > HOOK.fly);
  if (hook) {
    const gap = hook.box.x - p.x - p.w / 2;
    return { right: gap > 12, left: gap < -12, attack: Math.abs(gap) < 30 && Bot.tick % 5 === 0 };
  }
  const foes = G.enemies.filter((e) => e.active && !e.dead);
  if (!foes.length) return {};
  const gapTo = (e) => Math.abs(e.x + e.w / 2 - p.x - p.w / 2);
  const e = foes.reduce((a, b) => (gapTo(b) < gapTo(a) ? b : a));
  const d = e.x + e.w / 2 - p.x - p.w / 2;
  const dir = Math.sign(d) || 1;
  const wall = solidAt(Math.floor((p.x + p.w / 2 + dir * 16) / TILE), Math.floor((p.y + p.h - 4) / TILE));
  const above = Math.abs(d) < 24 && e.y + e.h < p.y;
  const start = p.onGround && (wall || above);
  const keys = { jump: start || p.vy < 0, jumpPress: start, attack: Math.abs(d) < 40 && Bot.tick % 5 === 0 };
  const close = Math.abs(d) < 20 && p.facing === dir;
  return close ? keys : { ...keys, right: d > 0, left: d < 0 };
}

function botStep() {
  const p = G.player;
  Bot.tick++;
  const fighting = typeof bossActive === 'function' && bossActive() && G.boss;
  botKeys(G.state !== 'play' ? {} : fighting ? botFight(p, G.boss) : G.ambush ? botSiege(p) : botTravel(p));
}

// 每格記下所有會影響玩法的數值（不含只影響畫面的粒子）
function botSnapshot() {
  const r = (v) => Math.round(v * 1000) / 1000;
  const p = G.player;
  const b = G.boss;
  return JSON.stringify([
    G.state, G.score, G.lives, G.emberCount, r(G.time), r(G.camX), G.checkpointReached, G.bossDefeated, G.arenaLock,
    [p.x, p.y, p.vx, p.vy, p.facing, p.attack, p.hurt, p.hp].map((v) => (typeof v === 'number' ? r(v) : v)),
    G.enemies.map((e) => [e.type, r(e.x), r(e.y), e.dead, e.active]),
    G.platforms.map((pl) => r(pl.x)), G.embers.length, G.pickups.length,
    b && [b.state, b.t, r(b.x), r(b.y), b.hp], G.bossShots.map((s) => [s.kind, r(s.x), r(s.y)]),
    G.ambush && [G.ambush.wave, G.ambush.foes.length], G.toast && G.toast.text, G.result && [G.result.grade, r(G.result.sec), G.result.hint, G.result.saved],
  ]);
}
