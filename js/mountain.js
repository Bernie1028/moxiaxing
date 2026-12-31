'use strict';
// ===== 雪嶺的地勢：上升風、側風、會垮的雪簷、滾下來的雪球 =====
//   winds      up: true 把跳起來的人托上去；push 把人往旁邊吹。beat: [吹幾格, 停幾格] 是陣風，不寫就一直吹
//   platforms  加上 crumble: true 就是雪簷：踩上去一會兒就垮，過一陣子再積回來
//   snowballs  從坡頂一顆顆滾下來：斬碎、跳過，或敲鐘震碎；滾到敵人也會撞倒
// 資料寫法見 docs/levels.md。
const WIND = { lift: 0.74, caught: 1.6, rise: 3.6, grounded: 0.55, warn: 34, sound: 52 }; // caught：往下掉時被托住的力道；rise：上升速度上限；warn：陣風來之前幾格先飄起細雪
const CRUMBLE = { hold: 34, back: 150, gravity: 0.3 };
const SNOWBALL = { size: 22, speed: 1.9, gravity: 0.35, life: 420, dmg: 3, bonus: 100, first: 30, sightX: 24 * TILE, sightY: 14 * TILE, hush: 300 }; // hush：敲鐘後源頭安靜幾格
const DEEP_FALL = 14 * TILE; // 從高處摔下超過這麼多、底下又沒有落腳處，就不必等掉到最底

// ---------- 風 ----------
const windBox = ({ x: [x0, x1], y: [y0, y1] }) => ({ x: x0 * TILE, y: y0 * TILE, w: (x1 - x0 + 1) * TILE, h: (y1 - y0 + 1) * TILE });

// 風勢：1 正在吹、0 停、中間是將要吹起
function windForce(w) {
  if (!w.beat) return 1;
  const [on, off] = w.beat;
  const at = (G.runFrames + w.phase) % (on + off);
  if (at < on) return 1;
  return on + off - at < WIND.warn ? 0.25 : 0;
}

function updateWinds(p) {
  for (const w of level.winds) {
    const box = windBox(w);
    if (box.x > G.camX + VW || box.x + box.w < G.camX) continue;
    const riding = p.lifted === w && !p.onGround && overlap(p, box);
    const force = riding ? 1 : windForce(w); // 正托著人時不會停，不讓人升到一半摔下去
    if (!force) continue;
    windSnow(w, box, force, p);
    if ((force < 1 && !w.up) || !overlap(p, box)) continue; // 上升風剛起時就接得住人
    if (G.runFrames % WIND.sound === 0) SFX.gust(p.x);
    if (w.up) { p.lifted = p.onGround ? null : w; liftPlayer(p); }
    else blowPlayer(p, w.push * (p.onGround ? WIND.grounded : 1));
  }
}

function liftPlayer(p) {
  if (p.onGround || steering(p)) return;
  p.jumpCuttable = false; // 放開跳鍵也照樣上升
  p.vy = Math.max(p.vy - (p.vy > 0 ? WIND.caught : WIND.lift), -WIND.rise);
}

function blowPlayer(p, dx) {
  const edge = dx > 0 ? p.x + p.w + dx : p.x + dx;
  if (!solidInColumn(Math.floor(edge / TILE), p.y, p.y + p.h - 0.01)) p.x += dx;
}

// 被風捲動的雪：看得出往哪裡吹、吹到多高
function windSnow(w, box, force, p) {
  const count = Math.ceil((w.up ? 2 : 3) * force);
  for (let i = 0; i < count; i++) {
    const y = clamp(p.y + (Math.random() - 0.5) * VH, box.y, box.y + box.h);
    spawnParticle({
      kind: 'streak', x: box.x + Math.random() * box.w, y, vx: w.up ? 0 : w.push * 6 * (0.7 + Math.random() * 0.6), vy: w.up ? -4.5 - Math.random() * 2 : 0,
      drag: 0.98, life: 20 * force + 6, color: '#eaf3fa', glow: '205,228,248', size: force < 1 ? 1 : 2,
    });
  }
}

// ---------- 雪簷 ----------
function updateCrumbles() {
  for (const pl of G.platforms) {
    if (!pl.crumble) continue;
    if (pl.gone) { sinkCrumble(pl); continue; }
    if (G.player.ride !== pl && !pl.worn) continue;
    pl.worn++;
    if (pl.worn % 8 === 1) puff(pl.x + Math.random() * pl.w, pl.y + 6, 2);
    if (pl.worn < CRUMBLE.hold) continue;
    pl.gone = 1;
    pl.vy = 0;
    SFX.crumble(pl.x);
    puff(pl.x + pl.w / 2, pl.y + 4, 10);
  }
}

function sinkCrumble(pl) {
  pl.gone++;
  pl.vy += CRUMBLE.gravity;
  pl.y += pl.vy;
  if (pl.gone >= CRUMBLE.back) Object.assign(pl, { gone: 0, worn: 0, y: pl.y0 });
}

// ---------- 雪球 ----------
function resetSnow() {
  G.snow = { balls: [], waits: level.snowballs.map(() => SNOWBALL.first) };
}

function updateSnowballs() {
  level.snowballs.forEach(rollFrom);
  for (const b of G.snow.balls) moveSnowball(b);
  G.snow.balls = G.snow.balls.filter((b) => !b.dead && b.life > 0 && b.y < LH * TILE + 32);
}

// 主角在坡下、看得到的距離內才會滾
function rollFrom(s, i) {
  const gapX = (s.x + 0.5) * TILE - G.player.x;
  const { waits } = G.snow;
  if (G.arenaLock || Math.sign(gapX) !== -s.dir || Math.abs(gapX) > SNOWBALL.sightX || Math.abs(s.y * TILE - G.player.y) > SNOWBALL.sightY) return;
  if (--waits[i] > 0) return;
  waits[i] = s.every;
  const { size } = SNOWBALL;
  G.snow.balls.push({ x: (s.x + 0.5) * TILE - size / 2, y: (s.y + 1) * TILE - size, w: size, h: size, vx: 0, vy: 0, dir: s.dir, spin: 0, life: SNOWBALL.life, dead: false, struck: new Set() });
}

function moveSnowball(b) {
  b.life--;
  b.vx = b.dir * SNOWBALL.speed;
  b.vy = Math.min(b.vy + SNOWBALL.gravity, 6);
  b.spin += b.vx / (b.w / 2);
  const falling = b.vy > 2.5;
  moveBody(b);
  if (falling && b.onGround) puff(b.x + b.w / 2, b.y + b.h, 3);
  if (b.hitWall) { smashSnowball(b); return; }
  for (const e of G.enemies) {
    if (!e.active || e.dead || b.struck.has(e) || !overlap(b, e)) continue;
    b.struck.add(e);
    if (SOLDIERS[e.type]) { staggerGuard(e, b.dir, 1.4); continue; }
    defeatEnemy(e, true, b.dir);
  }
}

function smashSnowball(b) {
  b.dead = true;
  const x = b.x + b.w / 2;
  const y = b.y + b.h / 2;
  sparkle(x, y, 14, '#eef5fb', '205,228,248');
  puff(x, b.y + b.h, 6);
  SFX.snowBreak(x);
}

// 回傳 false 表示主角被擊倒
function checkSnowballs(p) {
  const box = attackBox(p);
  for (const b of G.snow.balls) {
    if (b.dead) continue;
    const stomped = overlap(p, b) && p.vy > 0 && p.prevBottom <= b.y + 8;
    if (stomped || (box && overlap(box, b))) {
      p.landed = true;
      smashSnowball(b);
      feel(FEEL.snowBreak);
      addScore(SNOWBALL.bonus, b.x + b.w / 2, b.y);
      if (stomped) { p.vy = readControls().jump ? -PHYS.stompHold : -PHYS.stomp; p.stretch = 1; }
      continue;
    }
    if (!overlap(p, b) || untouchable(p)) continue;
    smashSnowball(b);
    if (!damagePlayer(SNOWBALL.dmg, b.x + b.w / 2)) return false;
  }
  return true;
}

// 鐘聲震碎附近的雪球，源頭也安靜一陣子
function shakeSnow(x) {
  G.snow.balls.filter((b) => Math.abs(b.x - x) < BELL.reach * 1.5).forEach(smashSnowball);
  level.snowballs.forEach((s, i) => { if (Math.abs(s.x * TILE - x) < BELL.reach * 2) G.snow.waits[i] = SNOWBALL.hush; });
}

const fellFromHeight = (p) => level.top < 0 && p.y - p.safeY > DEEP_FALL && pitBelow(p.x + p.w / 2, p.y + p.h);

// ---------- 關卡資料檢查 ----------
function checkMountainData(section, { inside, ground }, report) {
  const spans = (r) => Array.isArray(r) && r.length === 2 && r[0] <= r[1];
  for (const w of section.winds || []) {
    if (!spans(w.x) || !spans(w.y) || !inside({ x: w.x[0], y: w.y[0] }) || !inside({ x: w.x[1], y: w.y[1] })) report(section.name, '風 winds 要有關卡內的 x 與 y 範圍');
    if (!w.up === !w.push) report(section.name, '風 winds 要寫 up 或 push 其中一個');
    if (w.beat && !(w.beat[0] > 0 && w.beat[1] > 0)) report(section.name, '陣風 beat 要寫 [吹幾格, 停幾格]');
  }
  for (const s of section.snowballs || []) {
    ground(section.name, '雪球源頭', s);
    if (Math.abs(s.dir) !== 1 || !(s.every > 0)) report(section.name, '雪球要寫 dir（1 或 -1）與 every');
  }
}
