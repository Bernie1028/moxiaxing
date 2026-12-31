'use strict';
// ===== 第一章的凶獸「饕餮」：數值、招式與飛行物。共用規則在 js/boss.js =====
// 《山海經》：羊身人面，其目在腋下，虎齒人爪。造型取青銅器饕餮紋。
// 招式：蠻牛衝撞、鯨吞（吸入＋咬合）、躍擊（落地衝擊波）；半血後狂暴，追加吐焰。
// [一般, 狂暴]
const TAOTIE_TIMING = {
  idle: [50, 28],
  windCharge: [44, 30],
  chargeSpeed: [5.2, 6.4],
  stunned: [56, 38],
  inhale: [96, 112],
  pull: [1.0, 1.3],
  bite: [14, 14],
  biteRecover: [56, 40],
  windLeap: [28, 20],
  land: [42, 26],
  windSpit: [28, 26],
};
const INHALE_STREAKS = 2; // 吸氣時每格產生的氣流線數

function mouthPoint(b) {
  return { x: b.facing > 0 ? b.x + b.w + 6 : b.x - 6, y: b.y + 18 };
}

const TAOTIE_STATES = {
  idle(b, p) {
    faceToward(b, p.x + p.w / 2);
    const dist = Math.abs(p.x + p.w / 2 - (b.x + b.w / 2));
    b.vx = dist > 60 ? b.facing * (bossEnraged(b) ? 0.8 : 0.5) : 0;
    if (b.vx !== 0 && b.anim % 28 === 0) {
      feel(FEEL.bossStep);
      puff(b.x + b.w / 2 + b.facing * 14, b.y + b.h, 4);
      SFX.bossStep(b.x + b.w / 2);
    }
    if (b.t < timing(b, 'idle')) return;
    setBossState(b, nextMove(b));
  },
  windCharge(b, p) {
    b.vx = 0;
    if (b.t === 1) { faceToward(b, p.x + p.w / 2); SFX.bossCharge(b.x + b.w / 2); }
    if (b.t % 8 === 0) puff(b.facing > 0 ? b.x + 4 : b.x + b.w - 4, b.y + b.h, 3);
    if (b.t >= timing(b, 'windCharge')) { setBossState(b, 'charge'); SFX.bossDash(b.x + b.w / 2); }
  },
  charge(b) {
    b.vx = b.facing * timing(b, 'chargeSpeed');
    if (b.t % 2 === 0) b.afterimages.push({ x: b.x, y: b.y, life: 10 });
    const hitWall = (b.facing > 0 && b.x + b.w >= arenaRight() - 1) || (b.facing < 0 && b.x <= arenaLeft() + 1);
    if (hitWall || b.t > 90) {
      feel(FEEL.bossCrash);
      SFX.bossSlam(b.x + b.w / 2);
      for (let i = 0; i < 14; i++) sparkle(b.facing > 0 ? b.x + b.w : b.x, b.y + Math.random() * b.h, 1, '#8a7e6c', null);
      setBossState(b, 'stunned');
    }
  },
  stunned(b) {
    b.vx *= 0.8;
    if (b.t >= timing(b, 'stunned')) setBossState(b, 'idle');
  },
  inhale(b, p) {
    b.vx = 0;
    if (b.t === 1) { faceToward(b, p.x + p.w / 2); SFX.bossInhale(b.x + b.w / 2); }
    const m = mouthPoint(b);
    // 吸入：把前方的主角往嘴裡拉（走路能勉強抵抗，跑步或跳開較安全）
    const dx = m.x - (p.x + p.w / 2);
    if (Math.sign(dx) === -b.facing && Math.abs(dx) < 260 && b.t > 12) {
      pullPlayer(p, Math.sign(dx) * timing(b, 'pull'));
    }
    // 吸氣氣流：米白的長條速度線往嘴部收束，在秋色背景上清楚可見，玩家看得出「正在被吸」
    const side = b.facing;
    for (let i = 0; i < INHALE_STREAKS; i++) {
      const sx = m.x + side * (50 + Math.random() * 140);
      const sy = m.y + (Math.random() - 0.5) * 80;
      const life = 20;
      spawnParticle({
        kind: 'streak', x: sx, y: sy, vx: (m.x - sx) / life, vy: (m.y - sy) / life, life,
        color: '#f1e8d2', glow: '241,232,210', size: 3,
      });
    }
    if (b.t >= timing(b, 'inhale')) { setBossState(b, 'bite'); SFX.bossBite(b.x + b.w / 2); feel(FEEL.bossBite); }
  },
  bite(b) {
    if (b.t >= timing(b, 'bite')) setBossState(b, 'biteRecover');
  },
  biteRecover(b) {
    if (b.t >= timing(b, 'biteRecover')) setBossState(b, 'idle');
  },
  windLeap(b, p) {
    b.vx = 0;
    if (b.t === 1) SFX.bossCharge(b.x + b.w / 2);
    b.targetX = p.x + p.w / 2;
    if (b.t >= timing(b, 'windLeap')) {
      faceToward(b, b.targetX);
      b.vy = -7.4;
      b.vx = clamp((b.targetX - (b.x + b.w / 2)) / 42, -4.5, 4.5);
      b.onGround = false;
      setBossState(b, 'leap');
    }
  },
  leap(b) {
    if (b.t > 4 && b.onGround) {
      b.vx = 0;
      feel(FEEL.bossLand);
      SFX.bossSlam(b.x + b.w / 2);
      spawnShock(b, -1);
      spawnShock(b, 1);
      puff(b.x + b.w / 2, b.y + b.h, 10);
      setBossState(b, 'land');
    }
  },
  land(b) {
    if (b.t >= timing(b, 'land')) setBossState(b, 'idle');
  },
  windSpit(b, p) {
    b.vx = 0;
    if (b.t === 1) faceToward(b, p.x + p.w / 2);
    if (b.t >= timing(b, 'windSpit')) { b.shots = 0; setBossState(b, 'spit'); }
  },
  spit(b) {
    if (b.t % 14 === 1 && b.shots < 3) {
      const m = mouthPoint(b);
      addBossShot({ kind: 'flame', x: m.x - 5, y: m.y - 5, w: 10, h: 10, vx: b.facing * (1.6 + b.shots * 0.7), vy: -3.2, bounces: 0, life: 260 });
      b.shots++;
      SFX.bossSpit(b.x + b.w / 2);
    }
    if (b.t > 50) setBossState(b, 'idle');
  },
};

function spawnShock(b, dir) {
  const x = dir > 0 ? b.x + b.w : b.x - 12;
  addBossShot({ kind: 'shock', x, y: arenaGround() - 10, w: 12, h: 10, vx: dir * (bossEnraged(b) ? 3.4 : 2.8), vy: 0, life: 200 });
}

function biteBox(b) {
  if (b.state !== 'bite' || b.t > 8) return null;
  return { x: b.facing > 0 ? b.x + b.w - 8 : b.x - 40, y: b.y - 6, w: 48, h: b.h + 6 };
}

// 衝撞時低頭前壓：身體判定的上緣壓低，長按跳躍就能越過
const CHARGE_DUCK = 12;
function bossBodyBox(b) {
  return b.state === 'charge' ? { x: b.x, y: b.y + CHARGE_DUCK, w: b.w, h: b.h - CHARGE_DUCK } : b;
}

// 吐出的火球會在地上彈跳兩次
function bounceFlame(s, ground) {
  s.vy += 0.16;
  if (s.y + s.h >= ground && s.vy > 0) {
    s.y = ground - s.h;
    s.vy = s.bounces < 2 ? -s.vy * 0.62 : 0;
    s.bounces++;
  }
  if (G.frame % 3 === 0) spawnParticle({ x: s.x + 5, y: s.y + 5, vy: -0.4, life: 16, color: '#7ee0a0', size: 1, glow: '120,230,160' });
}

BOSSES.taotie = {
  name: '饕餮',
  hp: 26, w: 52, h: 44,
  timing: TAOTIE_TIMING,
  states: TAOTIE_STATES,
  patterns: [['windCharge', 'inhale', 'windLeap'], ['windCharge', 'windSpit', 'inhale', 'windLeap', 'windSpit']],
  shots: { flame: { move: bounceFlame, reflects: true, dmg: 4 }, shock: { dmg: 4 } },
  shotHint: '揮刀可斬飛火',
  strike: (b) => { const box = biteBox(b); return box && { box, dmg: DAMAGE.bite }; },
  body: bossBodyBox,
  ash: '#9aa86a', // 倒下時夾雜的碎屑：青銅
};
