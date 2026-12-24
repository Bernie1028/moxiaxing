'use strict';
// ===== 圍攻戰：走進場地後前後封住，敵人一波波從墨裡爬出，全部擊倒才放行 =====
// 場地與波次寫在關卡資料各區段的 ambush（見 docs/levels.md）。清過的不會再觸發；中途失手則整場重來。
const AMBUSH = {
  trigger: 44, // 走進場地多深才封場（像素），確保退路已經在身後
  firstDelay: 34, waveDelay: 22, // 封場後、上一波清空後，隔幾格出現下一波
  hitstop: 12, slowmo: 34, // 最後一擊的定格與慢動作
  margin: 20,
};
const RISE = { frames: 46, wait: 90, clear: 22 }; // 爬出的格數；主角站在上面時最多多等幾格，避免一出現就撞傷

// 目前封住的場地：圍攻戰或魔王戰
const arenaNow = () => G.ambush || level.boss;
const arenaLeft = () => arenaNow().arenaL * TILE;
const arenaRight = () => arenaNow().arenaR * TILE;
const arenaGround = () => (arenaNow().ty + 1) * TILE;

function startAmbush(def) {
  G.ambush = { ...def, wave: -1, t: 0, delay: AMBUSH.firstDelay, foes: [] };
  G.arenaLock = true;
  G.shake = Math.max(G.shake, 5);
  SFX.ambushStart();
}

function ambushEntered(p) {
  if (!p.onGround) return null;
  return level.ambushes.find((a) => !G.ambushCleared.has(a.id)
    && p.x > a.arenaL * TILE + AMBUSH.trigger && p.x + p.w < a.arenaR * TILE) || null;
}

function nextWave(a) {
  a.wave++;
  a.foes = a.waves[a.wave].map((s) => ({ ...makeEnemy({ ...s, pack: true }), rise: RISE.frames, riseWait: RISE.wait }));
  G.enemies = [...G.enemies, ...a.foes];
  SFX.foeRise();
}

function finishAmbush(a) {
  const last = a.foes.reduce((x, e) => (e.dead && e.dead < x.dead ? e : x), { dead: Infinity, x: G.player.x, y: G.player.y });
  spawnPickup(clamp(last.x, arenaLeft() + AMBUSH.margin, arenaRight() - AMBUSH.margin), last.y, true);
  G.ambushCleared.add(a.id);
  G.ambush = null;
  G.arenaLock = false;
  G.hitstop = Math.max(G.hitstop, AMBUSH.hitstop);
  G.slowmo = AMBUSH.slowmo;
  G.punch = 1;
  SFX.ambushClear();
}

// 每個遊玩格呼叫一次
function updateAmbush() {
  const a = G.ambush;
  if (!a) {
    const def = bossActive() ? null : ambushEntered(G.player);
    if (def) startAmbush(def);
    return;
  }
  a.t++;
  if (a.foes.some((e) => !e.dead && G.enemies.includes(e))) return;
  if (a.wave === a.waves.length - 1) { finishAmbush(a); return; }
  if (a.wave >= 0 && a.delay === 0) a.delay = AMBUSH.waveDelay;
  if (--a.delay <= 0) { a.delay = 0; nextWave(a); }
}

// 從墨池爬出：還碰不到、也打不到
function riseEnemy(e) {
  const p = G.player;
  const mid = e.x + e.w / 2;
  if (e.rise === 1 && e.riseWait > 0 && Math.abs(mid - p.x - p.w / 2) < RISE.clear) { e.riseWait--; return; }
  e.rise--;
  if (e.rise === 0) e.active = true;
  if (G.frame % 2 === 0) {
    const flying = ENEMIES[e.type].flying;
    spawnParticle({
      kind: 'ink', x: mid + (Math.random() - 0.5) * 18, y: e.y + (flying ? e.h / 2 : e.h - 1), vx: (Math.random() - 0.5) * 0.8, vy: -0.8 - Math.random() * 1.6,
      g: 0.05, drag: 0.96, life: 22 + Math.random() * 12, color: '#0c0a0e', size: 3 + Math.floor(Math.random() * 3),
    });
  }
}

// 封場時主角與敵人都不能離開場地
function confine(b) {
  if (b.x + b.w > arenaRight()) { b.x = arenaRight() - b.w; b.vx = Math.min(0, b.vx); }
  if (b.x < arenaLeft()) { b.x = arenaLeft(); b.vx = Math.max(0, b.vx); }
}

function confineToArena() {
  if (!G.arenaLock) return;
  confine(G.player);
  if (G.ambush) G.ambush.foes.filter((e) => e.active && !e.dead && e.type !== 'bat').forEach(confine);
}
