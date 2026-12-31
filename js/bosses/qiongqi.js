'use strict';
// ===== 第四章的凶獸「窮奇」：數值、招式與飛行物。共用規則在 js/boss.js =====
// 《山海經》：狀如虎，有翼。傳說牠吃忠信的人，卻把獵物送給惡人。
// 招式：俯衝掠地、風刃（可以彈回）、盤旋召風。飛著的時候敲鐘能把牠震落；不敲，盤旋累了也會自己落地。
// 半血時撞毀場上較脆的那口鐘（關卡資料寫 brittle），之後只剩一口。
const QIONGQI_TIMING = {
  idle: [34, 18],
  windSwoop: [48, 34],
  swoopSpeed: [5.2, 6.4],
  skid: [62, 44],
  windBlade: [36, 26],
  blades: [3, 4],
  bladeGap: [30, 22],
  whirl: [330, 380],
  whirlGap: [58, 42],
  push: [0.6, 0.85],
  rest: [50, 34],
  stunned: [116, 90],
  windWreck: [50, 50],
};
const FLIGHT = {
  hover: 82, // 盤旋時腳離地多高：跳起來也斬不到
  margin: 10, ease: 0.09, vx: 5.4, vy: 4, near: 6, giveUp: 110,
  dive: 6.5, // 俯衝往下的速度
  duck: 14, // 掠地時壓低身體，跳得過去
  wreck: 6.5, sink: 3,
};
const GALE = { size: 14, speed: 3.1, fall: 2.9, life: 170 };
const CRASH_SWING = 560; // 牠墜地時把場上的鐘都震得搖晃這麼多格：要等鐘停下才能再敲，不能一直壓著牠打
const GUST_TURN = 100; // 召風時幾格換一次風向
const AIRBORNE = new Set(['rise', 'windSwoop', 'swoop', 'windBlade', 'blade', 'whirl', 'windWreck', 'wreck']);
const UNSTOPPABLE = new Set(['windWreck', 'wreck']);
const HARMLESS = new Set(['fall', 'stunned']); // 被鐘聲震落時碰到不會受傷，放心上前

const hoverY = (b) => arenaGround() - FLIGHT.hover - b.h;
const footY = (b) => arenaGround() - b.h;
const midX = (o) => o.x + o.w / 2;
const brittleBell = () => G.bells.find((bell) => bell.brittle && !bell.broken);

// 飛向某處：越近越慢；到了就回傳 true
function flyTo(b, x, y) {
  b.vx = clamp((x - b.x) * FLIGHT.ease, -FLIGHT.vx, FLIGHT.vx);
  b.vy = clamp((y - b.y) * FLIGHT.ease, -FLIGHT.vy, FLIGHT.vy);
  return Math.abs(x - b.x) < FLIGHT.near && Math.abs(y - b.y) < FLIGHT.near;
}

// 出招前要飛到哪裡：召風在正中央，其他在離主角較遠的那一側
function perchX(b, move, p) {
  const center = (arenaLeft() + arenaRight()) / 2;
  if (move === 'whirl') return center - b.w / 2;
  const away = move === 'windWreck' ? bellX(brittleBell()) : midX(p);
  return away < center ? arenaRight() - b.w - FLIGHT.margin : arenaLeft() + FLIGHT.margin;
}

const hovering = (b) => flyTo(b, b.targetX, hoverY(b) + Math.sin(b.anim * 0.08) * 6);

function shootGale(from, vx, vy) {
  addBossShot({ kind: 'gale', x: from.x - GALE.size / 2, y: from.y - GALE.size / 2, w: GALE.size, h: GALE.size, vx, vy, life: GALE.life });
}

function shootBladeAt(b, p) {
  const from = { x: midX(b) + b.facing * 24, y: b.y + b.h * 0.6 };
  const dx = midX(p) - from.x;
  const dy = p.y + p.h / 2 - from.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  shootGale(from, (dx / d) * GALE.speed, (dy / d) * GALE.speed);
  SFX.gale(from.x);
}

// 風：米白的長條橫掃過去，看得出往哪邊吹
function windStreaks(dir) {
  for (let i = 0; i < 2; i++) {
    spawnParticle({
      kind: 'streak', x: arenaLeft() + Math.random() * (arenaRight() - arenaLeft()), y: arenaGround() - 6 - Math.random() * 90, vx: dir * (4 + Math.random() * 3), vy: 0,
      drag: 0.98, life: 22, color: '#e4edf4', glow: '215,230,245', size: 2,
    });
  }
}

const QIONGQI_STATES = {
  // 從天而降；重試時直接從落地後開始
  intro(b) {
    const k = clamp((b.t - 24) / 80, 0, 1);
    b.y = lerp(footY(b) - 210, footY(b), 1 - (1 - k) * (1 - k));
    if (b.t === 104) { SFX.bossSlam(midX(b)); feel(FEEL.bossLand); puff(midX(b), b.y + b.h, 12); }
    if (b.t === 118) { SFX.bossRoar(midX(b)); feel(FEEL.bossRoar); }
    if (b.t >= BOSS.introFrames) setBossState(b, 'idle');
  },
  idle(b, p) {
    b.vx = 0;
    faceToward(b, midX(p));
    if (b.t < timing(b, 'idle')) return;
    b.next = bossEnraged(b) && brittleBell() ? 'windWreck' : nextMove(b);
    b.targetX = perchX(b, b.next, p);
    setBossState(b, 'rise');
    SFX.wingBeat(midX(b));
    puff(midX(b), b.y + b.h, 8);
  },
  rise(b, p) {
    faceToward(b, midX(p));
    if (hovering(b) || b.t > FLIGHT.giveUp) setBossState(b, b.next);
  },
  windSwoop(b) {
    hovering(b);
    if (b.t === 1) { b.facing = midX(b) < (arenaLeft() + arenaRight()) / 2 ? 1 : -1; SFX.bossCharge(midX(b)); }
    if (b.t >= timing(b, 'windSwoop')) { setBossState(b, 'swoop'); SFX.bossDash(midX(b)); }
  },
  swoop(b) {
    b.vx = b.facing * timing(b, 'swoopSpeed');
    b.vy = Math.min(FLIGHT.dive, footY(b) - b.y);
    if (b.t % 2 === 0) b.afterimages.push({ x: b.x, y: b.y, life: 10 });
    if (b.vy < 1 && b.t % 3 === 0) puff(midX(b), arenaGround(), 2);
    const atWall = b.facing > 0 ? b.x + b.w >= arenaRight() - 1 : b.x <= arenaLeft() + 1;
    if (!atWall && b.t < 100) return;
    feel(FEEL.bossCrash);
    SFX.bossSlam(midX(b));
    setBossState(b, 'skid');
  },
  windBlade(b, p) {
    hovering(b);
    faceToward(b, midX(p));
    if (b.t === 1) SFX.bossInhale(midX(b));
    if (b.t >= timing(b, 'windBlade')) { b.shots = 0; setBossState(b, 'blade'); }
  },
  blade(b, p) {
    hovering(b);
    faceToward(b, midX(p));
    if (b.t % timing(b, 'bladeGap') === 1 && b.shots < timing(b, 'blades')) { b.shots++; shootBladeAt(b, p); }
    if (b.t > timing(b, 'bladeGap') * timing(b, 'blades') + 20) setBossState(b, 'glide');
  },
  // 盤旋召風：吹著主角走，風刃一道道從頭上落下。敲鐘震落牠，或撐到牠累
  whirl(b, p) {
    hovering(b);
    if (b.t === 1) { SFX.bossRoar(midX(b)); feel(FEEL.bossRoar); }
    const dir = Math.floor(b.t / GUST_TURN) % 2 ? -1 : 1;
    b.facing = dir;
    windStreaks(dir);
    if (b.t > 30) pullPlayer(p, dir * timing(b, 'push'));
    if (b.t % 40 === 0) SFX.wingBeat(midX(b));
    if (b.t % timing(b, 'whirlGap') === 0) { shootGale({ x: midX(p), y: arenaGround() - 170 }, 0, GALE.fall); SFX.gale(midX(p)); }
    if (b.t >= timing(b, 'whirl')) setBossState(b, 'glide');
  },
  windWreck(b) {
    hovering(b);
    const bell = brittleBell();
    faceToward(b, bellX(bell));
    if (b.t === 1) { SFX.bossRoar(midX(b)); feel(FEEL.bossRoar); }
    if (b.t >= timing(b, 'windWreck')) { setBossState(b, 'wreck'); SFX.bossDash(midX(b)); }
  },
  wreck(b) {
    const bell = brittleBell();
    const dx = bellX(bell) - midX(b);
    const dy = bell.box.y + bell.box.h / 2 - b.y - b.h / 2;
    const d = Math.max(1, Math.hypot(dx, dy));
    b.vx = (dx / d) * FLIGHT.wreck;
    b.vy = (dy / d) * FLIGHT.wreck;
    if (d > b.w / 2 && b.t < FLIGHT.giveUp) return;
    breakBell(bell);
    setBossState(b, 'skid');
  },
  // 收翅落地：glide 自己下來，fall 被鐘聲震下來
  glide(b) {
    b.vx *= 0.9;
    if (b.t > 4 && b.onGround) { puff(midX(b), b.y + b.h, 6); setBossState(b, 'rest'); }
  },
  fall(b) {
    b.vx = 0;
    if (b.t <= 4 || !b.onGround) return;
    feel(FEEL.bossLand);
    SFX.bossSlam(midX(b));
    puff(midX(b), b.y + b.h, 12);
    G.bells.forEach((bell) => { if (!bell.broken) bell.swing = CRASH_SWING; });
    setBossState(b, 'stunned');
  },
  skid: (b) => recoverOnGround(b, 'skid'),
  rest: (b) => recoverOnGround(b, 'rest'),
  stunned: (b) => recoverOnGround(b, 'stunned'),
  dying(b) {
    if (b.t === 1) G.bells.forEach((bell) => { bell.swing = Math.min(bell.swing, BELL.swing); }); // 最後一鐘不必等太久
    b.y = Math.min(b.y + FLIGHT.sink, footY(b)); // 在空中被打倒就墜下來
    BOSS_STATES.dying(b);
  },
};

function recoverOnGround(b, state) {
  b.vx *= 0.8;
  if (b.t >= timing(b, state)) setBossState(b, 'idle');
}

// 鐘聲：正要撞鐘的時候停不下來
function knockFromSky(b) {
  if (!AIRBORNE.has(b.state) || UNSTOPPABLE.has(b.state)) return;
  G.bossShots = G.bossShots.filter((s) => s.reflected);
  Object.assign(b, { vx: 0, vy: 1, flash: 8 });
  SFX.demonDie(midX(b));
  setBossState(b, 'fall');
}

function qiongqiBody(b) {
  if (HARMLESS.has(b.state)) return { x: b.x, y: b.y, w: 0, h: 0 };
  return b.state === 'swoop' ? { x: b.x, y: b.y + FLIGHT.duck, w: b.w, h: b.h - FLIGHT.duck } : b;
}

BOSSES.qiongqi = {
  name: '窮奇',
  hp: 30, w: 54, h: 40,
  timing: QIONGQI_TIMING,
  states: QIONGQI_STATES,
  fx: QIONGQI_FX,
  patterns: [['windSwoop', 'windBlade', 'whirl'], ['windSwoop', 'windBlade', 'windSwoop', 'whirl', 'windBlade']],
  shots: { gale: { move: galeMove, reflects: true, dmg: 4 } },
  shotHint: '揮刀可斬風刃',
  flying: (b) => AIRBORNE.has(b.state),
  body: qiongqiBody,
  viewUp: 2.6,
  onBell: knockFromSky,
  ash: '#c8772e', // 倒下時夾雜的碎屑：餘燼
};

function galeMove(s, ground) {
  galeTrail(s);
  if (s.y + s.h < ground) return;
  s.dead = true;
  galeBurst(s, ground);
}
