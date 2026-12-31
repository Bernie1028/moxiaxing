'use strict';
// ===== 魔王戰的共用規則：登場、血量、狂暴、場地、飛行物、碰撞與擊破 =====
// 每隻凶獸的數值與招式各自一檔（js/bosses/），登記在 BOSSES；關卡資料的 boss.type 就是這裡的名稱。
//   hp、w、h　血量與碰撞範圍　　timing　各招式的格數或速度 [一般, 狂暴]　　states　狀態 → 每格做什麼（必須有 idle）
//   patterns　出招順序 [一般, 狂暴]，內容是狀態名稱
//   shots　飛行物：move 每格怎麼飛、reflects 彈刀後會不會飛回去、dmg 傷害　　shotHint　第一次放出時的提示
// 以下可省略：strike(b) 招式的攻擊範圍與傷害　body(b) 身體的碰撞範圍　flying(b) 目前是否不受重力　onBell(b) 聽到鐘聲　viewUp 會飛的凶獸：鏡頭往上抬幾格　ash 倒下時的碎屑顏色
const BOSSES = {};
const BOSS = { hitInv: 8, grav: 0.35, introFrames: 170, points: 5000 };
const EMPTY_CTRL = { left: false, right: false, jump: false, jumpPressed: false, run: false, attackPressed: false, attack: false };

const bossKind = (b) => BOSSES[b.type];
const bossEnraged = (b) => b.hp <= b.maxHp / 2;
const timing = (b, key) => bossKind(b).timing[key][bossEnraged(b) ? 1 : 0];
// 關卡可以沒有魔王（level.boss 為 null）：這時 G.boss 也是 null，終點一開始就開放
const bossActive = () => G.bossStarted && !G.bossDefeated;
const goalOpen = () => !level.boss || G.bossDefeated;
const bossIntroLock = () => !!G.boss && G.boss.state === 'intro';

function makeBoss(def) {
  const { w, h, hp } = BOSSES[def.type];
  return {
    type: def.type, x: def.tx * TILE, y: (def.ty + 1) * TILE - h, w, h,
    vx: 0, vy: 0, hp, maxHp: hp, hpTrail: hp, trailDelay: 0,
    state: 'dormant', t: 0, anim: 0, facing: -1, flash: 0, inv: 0, step: 0,
    onGround: true, targetX: 0, shots: 0, afterimages: [], enraged: false,
  };
}

function setBossState(b, s) {
  b.state = s;
  b.t = 0;
}

function faceToward(b, x) {
  b.facing = x > b.x + b.w / 2 ? 1 : -1;
}

// 輪到的下一招
function nextMove(b) {
  const pattern = bossKind(b).patterns[bossEnraged(b) ? 1 : 0];
  return pattern[b.step++ % pattern.length];
}

// ---------- 登場 ----------
// 重試時（已看過登場演出）只保留最後一小段，名號不再顯示
const INTRO_RETRY_FRAMES = 40;
// 主角已走進場地、魔王還沒現身
const bossAtGate = () => !!G.boss && G.boss.state === 'dormant' && !G.ambush && G.player.x > level.boss.arenaL * TILE + 40;

function startBossFight() {
  G.bossStarted = true;
  G.arenaLock = true;
  G.bossCheckpoint = true;
  setBossState(G.boss, 'intro');
  if (G.bossSeen) {
    G.boss.t = BOSS.introFrames - INTRO_RETRY_FRAMES;
    G.bossTitle = 0;
  } else {
    G.bossSeen = true;
    G.bossTitle = 230;
  }
  SFX.bossRumble();
}

// 第一次放出飛行物時提示可以斬破
function hintParry() {
  if (G.parryHinted) return;
  G.parryHinted = true;
  G.toast = { text: bossKind(G.boss).shotHint, life: 170 };
}

function addBossShot(shot) {
  hintParry();
  G.bossShots.push(shot);
}

// ---------- 每隻凶獸都有的狀態 ----------
const BOSS_STATES = {
  intro(b) {
    if (b.t === 70) { SFX.bossRoar(b.x + b.w / 2); feel(FEEL.bossRoar); }
    if (b.t >= BOSS.introFrames) setBossState(b, 'idle');
  },
  dying(b) {
    b.vx = 0;
    // 墨散：身體化為大小不一的墨點，向上飄散成灰燼（夾雜少量碎屑）
    if (b.t % 2 === 0) {
      for (let i = 0; i < 4; i++) {
        spawnParticle({
          x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h, vx: (Math.random() - 0.5) * 1.4, vy: -0.5 - Math.random() * 1.8,
          drag: 0.975, life: 60 + Math.random() * 40, color: Math.random() < 0.2 ? bossKind(b).ash : '#141218', size: 2 + Math.floor(Math.random() * 3),
        });
      }
    }
    if (b.t % 30 === 0) { feel(FEEL.bossCrumble); SFX.stomp(b.x + b.w / 2); }
    if (b.t >= 160) finishBoss(b);
  },
  dead() {},
};

// ---------- 每幀更新 ----------
function bossPhysics(b) {
  if (b.state === 'intro' || b.state === 'dying' || b.state === 'dead') return;
  const { flying } = bossKind(b);
  if (!flying || !flying(b)) b.vy = Math.min(b.vy + BOSS.grav, 8);
  moveBody(b);
  const left = arenaLeft();
  const right = arenaRight();
  if (b.x < left) { b.x = left; b.vx = 0; }
  if (b.x + b.w > right) { b.x = right - b.w; b.vx = 0; }
}

function updateBossHp(b) {
  if (b.flash > 0) b.flash--;
  if (b.inv > 0) b.inv--;
  if (b.trailDelay > 0) b.trailDelay--;
  else if (b.hpTrail > b.hp) b.hpTrail = Math.max(b.hp, b.hpTrail - 0.12);
  b.afterimages = b.afterimages.filter((a) => --a.life > 0);
}

function updateBoss() {
  const b = G.boss;
  if (!b || b.state === 'dead') return;
  const p = G.player;
  if (b.state === 'dormant') {
    if (bossAtGate()) startBossFight();
    return;
  }
  b.t++;
  b.anim++;
  updateBossHp(b);
  const { states, fx } = bossKind(b);
  (states[b.state] || BOSS_STATES[b.state])(b, p);
  if (fx && fx[b.state] && b.t > 0) fx[b.state](b); // 招式的粒子與震動
  bossPhysics(b);
  if (!b.enraged && bossEnraged(b) && b.state !== 'dying') {
    b.enraged = true;
    SFX.bossRoar(b.x + b.w / 2);
    feel(FEEL.bossRoar);
  }
}

function updateBossShots() {
  if (!G.boss) return;
  const ground = arenaGround();
  for (const s of G.bossShots) {
    const { move } = bossKind(G.boss).shots[s.kind];
    if (move && !s.reflected) move(s, ground);
    s.x += s.vx;
    s.y += s.vy;
    s.life--;
  }
  G.bossShots = G.bossShots.filter((s) => !s.dead && s.life > 0 && s.x > arenaLeft() - 20 && s.x < arenaRight() + 20);
}

// 吸力、風力推移主角：不穿過地形，也不離開魔王場地
function pullPlayer(p, dx) {
  const nx = clamp(p.x + dx, arenaLeft(), arenaRight() - p.w);
  const edge = dx > 0 ? nx + p.w - 0.01 : nx;
  if (!solidInColumn(Math.floor(edge / TILE), p.y, p.y + p.h - 0.01)) p.x = nx;
}

// ---------- 碰撞：斬擊、踩背、接觸、飛行物 ----------
function damageBoss(b, dmg, dir) {
  if (b.inv > 0 || b.state === 'dying' || b.state === 'intro') return;
  b.hp = Math.max(0, b.hp - dmg);
  b.flash = 8;
  b.inv = BOSS.hitInv;
  b.trailDelay = 30;
  hitSpark(b.x + b.w / 2 + dir * 8, b.y + 10, dir || 1, dmg > 1);
  registerHit();
  feel(dmg > 1 ? FEEL.bossHeavyHit : FEEL.bossHit);
  SFX.bossHit(b.x + b.w / 2);
  addScore(100 + chainBonus(), b.x + b.w / 2, b.y - 4);
  if (b.hp <= 0) defeatBoss(b);
}

function defeatBoss(b) {
  setBossState(b, 'dying');
  G.bossShots = [];
  feel(FEEL.bossDie);
  SFX.bossDie();
  addScore(BOSS.points, b.x + b.w / 2, b.y - 16);
}

function finishBoss(b) {
  setBossState(b, 'dead');
  G.bossDefeated = true;
  G.arenaLock = false;
  G.toast = { text: level.boss.defeatText, life: 180 };
  SFX.checkpoint();
}

// 彈開的飛行物直線飛回魔王身上
function reflectShot(s) {
  const b = G.boss;
  const dx = b.x + b.w / 2 - (s.x + s.w / 2);
  const dy = b.y + b.h / 2 - (s.y + s.h / 2);
  const d = Math.max(1, Math.hypot(dx, dy));
  s.reflected = true;
  s.vx = (dx / d) * PARRY.reflectSpeed;
  s.vy = (dy / d) * PARRY.reflectSpeed;
}

function checkBossShots(p, box) {
  const { shots } = bossKind(G.boss);
  for (const s of G.bossShots) {
    if (s.reflected) {
      if (!overlap(s, G.boss)) continue;
      s.dead = true;
      damageBoss(G.boss, PARRY.reflectDmg, Math.sign(s.vx));
      continue;
    }
    if (box && overlap(box, s) && inParryWindow(p)) {
      parryEffect(s.x + s.w / 2, s.y + s.h / 2, p.facing);
      if (shots[s.kind].reflects) reflectShot(s);
      else s.dead = true;
      continue;
    }
    if (box && overlap(box, s)) {
      s.dead = true;
      hitSpark(s.x + s.w / 2, s.y + s.h / 2, p.facing);
      SFX.parry(s.x);
      feel(FEEL.cutShot);
      continue;
    }
    if (!overlap(p, s) || untouchable(p)) continue;
    s.dead = true;
    if (!damagePlayer(shots[s.kind].dmg, s.x + s.w / 2)) return false;
  }
  return true;
}

function checkBossBody(p, box) {
  const b = G.boss;
  const kind = bossKind(b);
  const body = kind.body ? kind.body(b) : b;
  if (b.state === 'intro' || b.state === 'dying' || b.state === 'dead') return true;
  const strike = kind.strike && kind.strike(b);
  if (strike && overlap(p, strike.box) && !damagePlayer(strike.dmg, b.x + b.w / 2)) return false;
  if (box && !p.hitIds.has('boss') && overlap(box, b)) {
    p.hitIds.add('boss');
    p.landed = true;
    damageBoss(b, slashOf(p).dmg, hitDir(p, b));
    return true;
  }
  if (!overlap(p, body)) return true;
  if (p.vy > 0 && p.prevBottom <= body.y + 8) {
    damageBoss(b, 1, 0);
    p.vy = -6.6;
    p.vx = (p.x + p.w / 2 < b.x + b.w / 2 ? -1 : 1) * 1.6;
    p.stretch = 1;
    SFX.stomp(b.x + b.w / 2);
    return true;
  }
  return damagePlayer(DAMAGE.bossBody, b.x + b.w / 2);
}

// 回傳 false 表示主角被擊倒
function checkBossInteractions(p) {
  if (!bossActive()) return true;
  const box = attackBox(p);
  if (!checkBossShots(p, box) || !checkBossBody(p, box)) {
    killPlayer(false);
    return false;
  }
  return true;
}

function resetBoss() {
  G.boss = level.boss ? makeBoss(level.boss) : null;
  if (G.boss && G.bossDefeated) G.boss.state = 'dead';
  G.bossStarted = G.bossDefeated;
  G.bossShots = [];
  G.arenaLock = false;
  G.bossTitle = 0;
}
