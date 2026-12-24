'use strict';
// ===== 持盾墨俑：正面舉盾擋下前兩刀，逼玩家用「第三刀破盾、彈刀、繞到背後」應對 =====
// thrustHit：矛刺出後第幾格才會傷人（之前只能被彈開，彈刀時機因此較寬鬆）
// blockStall：舉矛時每擋一刀，出矛延後這麼多格，讓連斬來得及打出第三刀
const GUARD = {
  w: 14, h: 20, hp: 3, speed: 0.35, sight: 130, stopGap: 20, edge: 2,
  wind: 30, thrust: 10, thrustHit: 5, recover: 34, rest: 40, stagger: 60, flinch: 16, turnDelay: 32,
  reach: 24, thrustH: 8, dmg: 4, bonus: 300, blockPush: 1.3, blockHitstop: 3, blockStall: 10,
};

function makeGuard(s) {
  return {
    type: 'guard', x: s.tx * TILE + 1, y: (s.ty + 1) * TILE - GUARD.h, w: GUARD.w, h: GUARD.h, vx: 0, vy: 0, kx: 0,
    hp: GUARD.hp, dir: -1, state: 'walk', t: 0, rest: 0, turnT: 0, blockT: 0, moving: false,
    active: false, dead: 0, flip: false, flash: 0, anim: 0,
  };
}

function setGuardState(e, state) {
  e.state = state;
  e.t = 0;
}

function guardHasFooting(e, dir) {
  const x = dir > 0 ? e.x + e.w + GUARD.edge : e.x - GUARD.edge;
  const below = tileAt(Math.floor(x / TILE), Math.floor((e.y + e.h + 1) / TILE));
  return isSolid(below) || below === '=';
}

// 主角繞到背後時不會立刻轉身，留出斬背的空檔
function guardFacePlayer(e, dx) {
  if (Math.sign(dx) === e.dir || Math.abs(dx) < 4) { e.turnT = 0; return; }
  if (++e.turnT < GUARD.turnDelay) return;
  e.dir = -e.dir;
  e.turnT = 0;
}

const GUARD_STATES = {
  walk(e, p) {
    const dx = p.x + p.w / 2 - (e.x + e.w / 2);
    const near = Math.abs(dx) < GUARD.sight && Math.abs(p.y + p.h - (e.y + e.h)) < 40;
    if (!near) return 0;
    guardFacePlayer(e, dx);
    if (Math.sign(dx) !== e.dir) return 0;
    const gap = Math.abs(dx) - (e.w + p.w) / 2;
    if (gap > GUARD.stopGap) return e.dir * GUARD.speed;
    if (e.rest === 0) { setGuardState(e, 'wind'); SFX.guardWind(e.x); }
    return 0;
  },
  wind(e) {
    if (e.t >= GUARD.wind) { setGuardState(e, 'thrust'); SFX.guardThrust(e.x); }
    return 0;
  },
  thrust(e) {
    if (e.t >= GUARD.thrust) setGuardState(e, 'recover');
    return 0;
  },
  recover(e) { return endGuardState(e, GUARD.recover); },
  stagger(e) { return endGuardState(e, GUARD.stagger); },
  flinch(e) { return endGuardState(e, GUARD.flinch); },
};

function endGuardState(e, frames) {
  if (e.t >= frames) {
    e.rest = GUARD.rest;
    setGuardState(e, 'walk');
  }
  return 0;
}

function updateGuard(e) {
  if (e.flash > 0) e.flash--;
  if (e.blockT > 0) e.blockT--;
  if (e.rest > 0) e.rest--;
  if (e.dead) e.dead++;
  else e.t++;
  const walk = e.dead ? 0 : GUARD_STATES[e.state](e, G.player);
  e.kx = Math.abs(e.kx) < 0.05 ? 0 : e.kx * 0.86;
  const vx = walk + e.kx;
  // 不走下懸崖，也不會被打落
  e.vx = vx && guardHasFooting(e, Math.sign(vx)) ? vx : 0;
  e.moving = walk !== 0 && e.vx !== 0;
  if (e.moving) e.anim++;
  e.vy = Math.min(e.vy + 0.35, 6);
  moveBody(e);
}

function guardThrustBox(e) {
  if (e.state !== 'thrust' || e.dead) return null;
  return { x: e.dir > 0 ? e.x + e.w : e.x - GUARD.reach, y: e.y + 7, w: GUARD.reach, h: GUARD.thrustH };
}

function staggerGuard(e, dir, knock) {
  setGuardState(e, 'stagger');
  e.kx = dir * knock;
}

function hurtGuard(p, e, s) {
  e.hp -= s.dmg;
  const dir = hitDir(p, e);
  e.kx = dir * s.knock;
  e.turnT = 0;
  hitFeedback(p, e.x + e.w / 2, e.y + e.h / 2, dir);
  if (e.hp <= 0) {
    defeatEnemy(e, false, dir);
    scoreSlashKill(p, e, GUARD.bonus);
    SFX.guardShatter(e.x);
    return;
  }
  e.flash = 6;
  if (e.state !== 'stagger') setGuardState(e, 'flinch');
}

function slashGuard(p, e) {
  const s = slashOf(p);
  const dir = hitDir(p, e);
  const shielded = dir === -e.dir && e.state !== 'stagger' && !s.pierce;
  if (shielded && !s.heavy) { blockSlash(p, e); return; }
  if (shielded) {
    SFX.guardBreak(e.x);
    sparkle(e.x + e.w / 2 + e.dir * 8, e.y + 10, 10, '#c9b48a', null);
    staggerGuard(e, dir, s.knock);
  }
  hurtGuard(p, e, s);
}

function blockSlash(p, e) {
  const x = e.x + e.w / 2 + e.dir * 9;
  e.blockT = 8;
  if (e.state === 'wind') e.t = Math.max(0, e.t - GUARD.blockStall);
  p.vx = -p.facing * GUARD.blockPush;
  spawnParticle({ kind: 'ring', x, y: e.y + 9, life: 8, size: 3 });
  sparkle(x, e.y + 9, 5, '#fff1c8', '255,220,150');
  SFX.block(e.x);
  G.hitstop = Math.max(G.hitstop, GUARD.blockHitstop);
  if (G.guardHinted) return;
  G.guardHinted = true;
  G.toast = { text: '第三刀破盾', life: 200 };
}

function stompGuard(p, e) {
  // 頭盔擋住踩踏：不受傷，但主角會彈起，可藉此躍到背後
  e.blockT = 8;
  p.vy = readControls().jump ? -PHYS.stompHold : -PHYS.stomp;
  p.stretch = 1;
  SFX.block(e.x);
}

// 回傳 false 表示主角被擊倒
function checkGuard(p, e, box) {
  const thrust = guardThrustBox(e);
  const facingOff = p.facing === -e.dir;
  if (thrust && box && facingOff && inParryWindow(p) && overlap(box, thrust)) {
    p.hitIds.add(e); // 這一刀用來彈開攻擊，不另外造成傷害
    staggerGuard(e, p.facing, 1);
    parryEffect((p.x + p.w / 2 + e.x + e.w / 2) / 2, e.y + 9, p.facing);
    return true;
  }
  if (box && overlap(box, e)) slash(p, e);
  if (e.dead) return true;
  if (thrust && e.t >= GUARD.thrustHit && overlap(thrust, p)) return damagePlayer(GUARD.dmg, e.x + e.w / 2);
  if (!overlap(p, e) || e.state === 'stagger') return true;
  if (p.vy > 0 && p.prevBottom <= e.y + 7) { stompGuard(p, e); return true; }
  return damagePlayer(DAMAGE.enemy, e.x + e.w / 2);
}
