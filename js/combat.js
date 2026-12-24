'use strict';
// ===== 刀法：三段連斬、彈刀、命中反應 =====
// 每一刀都是「前搖 → 判定 → 收招」。前兩刀到 chainAt 格後可接下一刀，收招可用跳躍取消；
// 第三刀威力大、能破盾、把敵人擊飛；揮空有破綻（不能跳、走得慢），但只要斬中就能立刻跳開或接下一輪。空中只有單刀。
// 按住前進方向出刀會順勢滑斬（impact.js），疾行中的一刀和第三刀一樣會擊飛敵人。
// next 是可以接的下一段。衝刺斬、反擊、墨斬寫在 arts.js 的 ARTS，格式相同；p.slash 是段數或招式名稱
const SLASHES = [
  { total: 20, activeStart: 4, activeEnd: 10, chainAt: 12, next: 1, dmg: 1, reach: 28, height: 18, lunge: 0.8, knock: 0.5, hitstop: 4, shake: 4, sfx: 'slash' },
  { total: 20, activeStart: 3, activeEnd: 9, chainAt: 12, next: 2, dmg: 1, reach: 30, height: 18, lunge: 1.2, knock: 0.6, hitstop: 5, shake: 4, sfx: 'slash2' },
  { total: 32, activeStart: 7, activeEnd: 14, dmg: 2, reach: 36, relinkAt: 20, height: 26, lunge: 2, knock: 1.7, hitstop: 11, shake: 7, sfx: 'slash3', heavy: true },
];
// buffer：提早按的斬會記住這麼多格；window：一刀收完後多久內再按仍接下一刀
const COMBO = { buffer: 12, window: 18, cooldown: 4, heavyCooldown: 8 };
// 彈刀：判定開始後的前幾格碰到敵人攻擊才算
const PARRY = { frames: 4, slowmo: 18, hitstop: 8, reflectSpeed: 5, reflectDmg: 2, points: 200 };
const LUNGE_CLEAR = 14; // 前方敵人比這更近時不再前踏，避免自己撞上去

const slashOf = (p) => SLASHES[p.slash] || ARTS[p.slash];
const heavyLocked = (p) => p.attack > 0 && p.onGround && !!slashOf(p).heavy && !p.landed;

// 前踏會不會踩空或撞上敵人
function canLunge(p) {
  const front = p.facing > 0 ? p.x + p.w : p.x;
  if (!solidAt(Math.floor((front + p.facing * 8) / TILE), Math.floor((p.y + p.h + 2) / TILE))) return false;
  const targets = bossActive() ? [...G.enemies, G.boss] : G.enemies;
  return !targets.some((e) => {
    if (e.dead || e.y > p.y + p.h || e.y + e.h < p.y) return false;
    const gap = p.facing > 0 ? e.x - front : front - (e.x + e.w);
    return gap > -e.w && gap < LUNGE_CLEAR;
  });
}

function startSlash(p, c, step) {
  const want = (c.right ? 1 : 0) - (c.left ? 1 : 0);
  if (want) p.facing = want;
  p.attackBuf = 0;
  p.comboT = 0;
  p.slash = step;
  p.attack = 1;
  p.hitIds = new Set();
  p.landed = false; // 這一刀有沒有斬中（斬中才能提早接招或跳開）
  const s = slashOf(p);
  p.rush = p.onGround && !s.steer && Math.abs(p.vx) >= IMPACT.rushSpeed;
  setupArt(p, step);
  SFX[s.sfx](p.x);
  if (p.onGround && canLunge(p)) p.vx += p.facing * s.lunge;
}

// 下一刀是第幾段（剛彈刀成功則是反擊）；null 表示現在還不能出招
function nextSlashStep(p) {
  const s = slashOf(p);
  if (steering(p)) return null;
  if (p.riposte > 0) return 'riposte';
  const canChain = p.onGround && s.next !== undefined;
  if (p.attack > 0) {
    if (p.landed && s.heavy && p.onGround) return p.attack >= s.relinkAt ? 0 : null;
    return canChain && p.attack >= (p.landed ? s.activeEnd : s.chainAt) ? s.next : null;
  }
  if (p.comboT > 0 && canChain) return s.next;
  return p.attackCd === 0 ? 0 : null;
}

function applyAttack(p, c) {
  if (p.attackCd > 0) p.attackCd--;
  if (p.comboT > 0) p.comboT--;
  p.attackBuf = c.attackPressed ? COMBO.buffer : Math.max(0, p.attackBuf - 1);
  const step = nextArt(p, c) ?? (p.attackBuf > 0 ? nextSlashStep(p) : null);
  if (step !== null) { startSlash(p, c, step); return; }
  if (p.attack === 0) return;
  p.attack++;
  if (p.attack <= slashOf(p).total) return;
  p.attack = 0;
  p.comboT = p.onGround && !slashOf(p).heavy ? COMBO.window : 0;
  p.attackCd = slashOf(p).heavy ? COMBO.heavyCooldown : COMBO.cooldown;
}

// 起跳時取消收招；斬中之後隨時能跳開（判定中還沒斬中就起跳則照舊邊跳邊斬）
function cancelRecovery(p) {
  if (p.attack > 0 && (p.landed || p.attack > slashOf(p).activeEnd)) p.attack = 0;
  p.comboT = 0;
}

// 判定結束後按反方向：直接收招轉身，下一刀照樣接續連段（第三刀揮空除外）
function turnOutOfSlash(p) {
  const s = slashOf(p);
  if (p.attack <= s.activeEnd || (s.heavy && !p.landed)) return;
  p.attack = 0;
  p.comboT = p.onGround && !s.heavy ? COMBO.window : 0;
}

function attackBox(p) {
  const s = slashOf(p);
  if (p.attack < s.activeStart || p.attack > s.activeEnd) return null;
  if (ART_BOX[p.slash]) return ART_BOX[p.slash](p, s);
  const x = p.facing > 0 ? p.x + p.w - 4 : p.x - s.reach + 4;
  return { x, y: p.y + 16 - s.height, w: s.reach, h: s.height };
}

const inParryWindow = (p) => !slashOf(p).steer && p.attack >= slashOf(p).activeStart && p.attack < slashOf(p).activeStart + PARRY.frames;

// 彈刀成功：專屬火花、清亮的金屬聲、短暫慢動作；下一刀變成反擊（arts.js）
function parryEffect(x, y, dir) {
  spawnParticle({ kind: 'ring', x, y, life: 16, size: 6 });
  spawnParticle({ kind: 'ring', x, y, life: 9, size: 4 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const s = 3.5 + Math.random() * 2.5;
    spawnParticle({ kind: 'streak', x, y, vx: Math.cos(a) * s + dir, vy: Math.sin(a) * s, drag: 0.82, life: 12 + Math.random() * 6, color: '#fff8e0', glow: '255,226,150' });
  }
  G.player.riposte = RIPOSTE.window;
  gainInk(INK.parry);
  SFX.perfectParry(x);
  buzz(BUZZ.parry);
  G.hitstop = Math.max(G.hitstop, PARRY.hitstop);
  G.slowmo = PARRY.slowmo;
  G.shake = Math.max(G.shake, 5);
  addScore(PARRY.points, x, y - 8);
}

// 慢動作：每兩格才讓世界前進一格
const slowmoSkips = () => G.slowmo % 2 === 1;

const isPowerHit = (p) => !!slashOf(p).heavy || !!p.rush;

function hitFeedback(p, x, y, dir = p.facing) {
  const s = slashOf(p);
  const power = isPowerHit(p);
  p.landed = true;
  registerHit();
  hitSpark(x, y, dir, power);
  if (power) SFX.heavyHit(x);
  else SFX.hit(x);
  buzz(power ? BUZZ.heavy : BUZZ.light);
  if (power) G.punch = 1;
  G.hitstop = power ? Math.max(s.hitstop, IMPACT.rushHitstop) : s.hitstop;
  G.shake = Math.max(G.shake, power ? Math.max(SLASHES[2].shake, s.shake) : s.shake);
  if (!p.onGround && p.vy > -1) p.vy = -1.8; // 空中命中短暫滯空，方便連斬
}

function slash(p, e) {
  if (p.hitIds.has(e)) return;
  p.hitIds.add(e);
  if (e.type === 'guard') { slashGuard(p, e); return; }
  const dir = hitDir(p, e);
  defeatEnemy(e, true, dir);
  if (isPowerHit(p)) launchEnemy(e, dir);
  hitFeedback(p, e.x + e.w / 2, e.y + e.h / 2, dir);
  scoreSlashKill(p, e);
}

function scoreSlashKill(p, e, bonus = 0) {
  const pts = COMBO_POINTS[Math.min(p.combo, COMBO_POINTS.length - 1)];
  p.combo = p.onGround ? 0 : p.combo + 1;
  addScore(pts + bonus + chainBonus(), e.x + e.w / 2, e.y);
}
