'use strict';
// ===== 窮奇各招式的粒子與震動。只管畫面，不影響判定；招式在 qiongqi.js，震動大小在 js/feel.js =====
// QIONGQI_FX[狀態](b) 每格呼叫一次，b.t 是這個狀態的第幾格（從 1 開始）。
const FX_COLOR = {
  ember: ['#ff8a2a', '255,120,40'], spark: ['#ffd890', '255,190,90'], snow: ['#eef5fb', '205,228,248'], wind: ['#e4f0fa', '205,228,248'],
  smoke: '#2a2226', feather: '#2c1610',
};
const spread = (n) => (Math.random() - 0.5) * n;
// 部位的位置：口、尾、爪、胸
const mouthOf = (b) => ({ x: midX(b) + b.facing * 28, y: b.y + b.h - 36 });
const tailOf = (b) => ({ x: midX(b) - b.facing * 40, y: b.y + b.h - 48 });
const clawOf = (b) => ({ x: midX(b) + b.facing * 20, y: b.y + b.h - 2 });
const heartOf = (b) => ({ x: midX(b), y: b.y + b.h / 2 });

function glowDot([color, glow], x, y, over) {
  spawnParticle({ x, y, color, glow, life: 24 + Math.random() * 18, drag: 0.95, ...over });
}

// 餘燼：往上飄、慢慢熄
function embers(x, y, n, wide, over = {}) {
  for (let i = 0; i < n; i++) glowDot(FX_COLOR.ember, x + spread(wide), y + spread(wide * 0.6), { vx: spread(1.6), vy: -0.4 - Math.random() * 1.2, size: 2 + Math.random() * 2, ...over });
}

function smoke(x, y, n, wide, over = {}) {
  for (let i = 0; i < n; i++) spawnParticle({ x: x + spread(wide), y: y + spread(wide * 0.4), vx: spread(0.8), vy: -0.3 - Math.random() * 0.6, drag: 0.96, life: 30 + Math.random() * 20, color: FX_COLOR.smoke, size: 5 + Math.random() * 5, ...over });
}

// 光線：從一點朝某個角度噴出
function rays(from, angle, fan, n, speed, [color, glow], life = 14) {
  for (let i = 0; i < n; i++) {
    const a = angle + spread(fan);
    const s = speed * (0.6 + Math.random() * 0.7);
    spawnParticle({ kind: 'streak', x: from.x, y: from.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 0.88, life: life + Math.random() * 6, color, glow, size: 2 + Math.random() * 2 });
  }
}

// 蓄力：四周的東西被吸向一點
function gather(to, radius, n, [color, glow]) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = radius * (0.7 + Math.random() * 0.5);
    spawnParticle({ kind: 'streak', x: to.x + Math.cos(a) * r, y: to.y + Math.sin(a) * r, vx: -Math.cos(a) * r * 0.09, vy: -Math.sin(a) * r * 0.09, drag: 0.99, life: 11, color, glow, size: 2 });
  }
}

const rings = (at, n) => { for (let i = 0; i < n; i++) spawnParticle({ kind: 'ring', x: at.x, y: at.y, life: 16 + i * 8, size: 5 + i * 3 }); };

// 重物落地：雪浪往兩側捲開，夾著碎冰
function snowWave(x, n, force) {
  const y = arenaGround();
  for (let i = 0; i < n; i++) {
    const dir = i % 2 ? 1 : -1;
    const k = Math.random();
    glowDot(FX_COLOR.snow, x + dir * k * 24, y - 2, { glow: i % 3 ? null : FX_COLOR.snow[1], vx: dir * force * (0.4 + k), vy: -force * (0.25 + Math.random() * 0.7), g: 0.14, size: 3 + Math.random() * 4, life: 26 + Math.random() * 22 });
  }
  rays({ x, y: y - 4 }, 0, 0.5, 6, force * 1.8, FX_COLOR.snow);
  rays({ x, y: y - 4 }, Math.PI, 0.5, 6, force * 1.8, FX_COLOR.snow);
}

// 飄落的羽毛
function feathers(b, n) {
  for (let i = 0; i < n; i++) spawnParticle({ x: b.x + Math.random() * b.w, y: b.y + spread(30), vx: spread(4), vy: -1 - Math.random() * 1.6, g: 0.05, drag: 0.95, life: 50 + Math.random() * 40, color: i % 3 ? FX_COLOR.feather : '#a8481a', size: 4 + Math.random() * 3 });
}

// 振翅往下壓的風，地上的雪跟著掀開
function downdraft(b) {
  rays({ x: midX(b) - 18, y: b.y + b.h - 10 }, Math.PI * 0.62, 0.5, 5, 6, FX_COLOR.wind, 10);
  rays({ x: midX(b) + 18, y: b.y + b.h - 10 }, Math.PI * 0.38, 0.5, 5, 6, FX_COLOR.wind, 10);
  for (let i = 0; i < 8; i++) glowDot(FX_COLOR.snow, midX(b) + spread(40), arenaGround() - 2, { glow: null, vx: (i % 2 ? 1 : -1) * (1.5 + Math.random() * 2.5), vy: -Math.random(), size: 3 + Math.random() * 3 });
  feel(FEEL.bossWing);
}

// 怒吼：一圈圈音浪與噴出的火星
function roar(b, every) {
  if (b.t % every) return;
  const at = mouthOf(b);
  spawnParticle({ kind: 'ring', ...at, life: 22, size: 8 });
  rays(at, b.facing > 0 ? -0.25 : Math.PI + 0.25, 0.9, 7, 7, FX_COLOR.spark);
  smoke(at.x, at.y, 2, 6, { vx: b.facing * 1.6 });
  feel(FEEL.bossTremble);
}

// 尾火拖出的火星
function fireTrail(b, n) {
  const at = tailOf(b);
  embers(at.x, at.y, n, 18, { vx: -b.vx * 0.15 + spread(1), vy: -0.6 - Math.random() });
}

// 利爪刮地：火星往後噴，雪往上捲
function clawScrape(b, dir) {
  const at = clawOf(b);
  rays({ x: at.x, y: arenaGround() - 2 }, dir > 0 ? Math.PI + 0.35 : -0.35, 0.5, 3, 7, FX_COLOR.spark, 10);
  for (let i = 0; i < 3; i++) glowDot(FX_COLOR.snow, at.x + spread(20), arenaGround() - 2, { glow: null, vx: -dir * (0.8 + Math.random() * 2), vy: -1.5 - Math.random() * 2.5, g: 0.12, size: 3 + Math.random() * 4 });
}

const QIONGQI_FX = {
  intro(b) {
    if (b.t > 24 && b.t < 104) {
      const at = heartOf(b);
      rays({ x: at.x + spread(60), y: at.y }, -Math.PI / 2, 0.1, 2, 6, FX_COLOR.wind);
      fireTrail(b, 2);
    }
    if (b.t === 104) { snowWave(midX(b), 60, 5); rings(clawOf(b), 3); embers(midX(b), b.y + b.h - 10, 24, 50); feel(FEEL.bossQuake); }
    if (b.t >= 118 && b.t < 154) { roar(b, 7); embers(midX(b), b.y + 8, 2, 60); }
  },
  idle(b) {
    if (b.t % 12 === 1) smoke(mouthOf(b).x, mouthOf(b).y, 2, 5, { vx: b.facing * 0.8 }); // 粗重的鼻息
    if (b.t % 4 === 0) fireTrail(b, 1);
  },
  rise(b) {
    if (b.t % 16 === 1) downdraft(b);
    if (b.t === 1) snowWave(midX(b), 22, 3);
    fireTrail(b, 1);
  },
  windSwoop(b) {
    gather(heartOf(b), 60, 3, FX_COLOR.ember);
    if (b.t % 6 === 0) feel(FEEL.bossTremble);
    if (b.t === timing(b, 'windSwoop') - 12) { rings(mouthOf(b), 2); rays(mouthOf(b), 0, Math.PI * 2, 14, 5, FX_COLOR.spark); }
  },
  swoop(b) {
    fireTrail(b, 5);
    rays({ x: midX(b) - b.facing * 20, y: b.y + Math.random() * b.h }, b.facing > 0 ? Math.PI : 0, 0.1, 2, 9, FX_COLOR.wind, 10);
    if (b.y + b.h > arenaGround() - 14) { clawScrape(b, b.facing); feel(FEEL.bossTremble); }
  },
  skid(b) {
    if (b.t === 1) {
      snowWave(midX(b) + b.facing * 20, 40, 4.5);
      rays(clawOf(b), b.facing > 0 ? Math.PI * 1.2 : -Math.PI * 0.2, 1, 16, 8, FX_COLOR.spark);
      feathers(b, 6);
    }
    if (b.t < 16) clawScrape(b, b.facing);
  },
  windBlade(b) {
    gather(heartOf(b), 70, 3, FX_COLOR.wind);
    if (b.t === 10) downdraft(b);
  },
  blade(b) {
    fireTrail(b, 1);
    if (b.t % timing(b, 'bladeGap') !== 1 || b.t > timing(b, 'bladeGap') * timing(b, 'blades')) return;
    const at = { x: midX(b) + b.facing * 24, y: b.y + b.h * 0.6 };
    const shot = G.bossShots[G.bossShots.length - 1];
    rays(at, shot ? Math.atan2(shot.vy, shot.vx) : 0, 0.7, 16, 9, FX_COLOR.wind);
    rings(at, 2);
    feathers(b, 3);
    feel(FEEL.bossGale);
  },
  // 召風：餘燼與雪繞著牠轉成一圈
  whirl(b) {
    const at = heartOf(b);
    for (let i = 0; i < 3; i++) {
      const a = b.t * 0.16 + (i / 3) * Math.PI * 2;
      const r = 46 + Math.sin(b.t * 0.05 + i) * 10;
      const tint = i ? FX_COLOR.snow : FX_COLOR.ember;
      glowDot(tint, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r * 0.45, { vx: -Math.sin(a) * 2.2, vy: Math.cos(a) - 0.3, size: 3 + Math.random() * 2, life: 26 });
    }
    if (b.t < 36) roar(b, 7);
    if (b.t % 40 === 0) { downdraft(b); rings(at, 2); }
  },
  windWreck(b) {
    gather(heartOf(b), 70, 4, FX_COLOR.ember);
    roar(b, 9);
  },
  wreck(b) {
    fireTrail(b, 6);
    smoke(midX(b), b.y + b.h / 2, 1, 20);
  },
  glide(b) { if (b.t % 3 === 0) fireTrail(b, 1); },
  rest(b) {
    if (b.t === 1) snowWave(midX(b), 18, 2.5);
    if (b.t % 14 === 1) smoke(mouthOf(b).x, mouthOf(b).y + 8, 3, 6, { vx: b.facing * 0.9 });
  },
  fall(b) {
    if (b.t === 1) { feathers(b, 18); rings(heartOf(b), 3); }
    smoke(midX(b), b.y + 10, 1, 26);
    embers(midX(b), b.y + 10, 1, 30);
  },
  stunned(b) {
    if (b.t === 1) { snowWave(midX(b), 60, 5); feathers(b, 10); embers(midX(b), b.y + b.h - 10, 16, 50); feel(FEEL.bossQuake); }
    if (b.t % 10 === 0) smoke(midX(b), b.y + b.h - 14, 2, 40);
  },
  dying(b) {
    if (b.t % 3 === 0) embers(midX(b), b.y + b.h - 16, 3, 60, { vy: -1 - Math.random() * 1.6 });
    if (b.t % 24 === 0) { feathers(b, 6); rings(heartOf(b), 1); }
  },
};

// 風刃：拖著一條細雪；落地時炸開
function galeTrail(s) {
  if (s.life % 2) return;
  spawnParticle({ kind: 'streak', x: s.x + s.w / 2 + spread(8), y: s.y + s.h / 2 + spread(8), vx: -s.vx * 0.5, vy: -s.vy * 0.5, drag: 0.94, life: 12, color: FX_COLOR.wind[0], glow: FX_COLOR.wind[1], size: 2 });
}

function galeBurst(s, ground) {
  const at = { x: s.x + s.w / 2, y: ground - 3 };
  rays(at, -Math.PI / 2, 2.4, 9, 5, FX_COLOR.wind);
  for (let i = 0; i < 6; i++) glowDot(FX_COLOR.snow, at.x, at.y, { glow: null, vx: spread(4), vy: -1 - Math.random() * 2, g: 0.12, size: 3 });
  feel(FEEL.bossWing);
}
