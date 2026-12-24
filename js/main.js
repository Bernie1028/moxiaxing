'use strict';
// ===== 主流程：狀態機、主迴圈；畫面由 Render3D（three.js 真 3D）繪製，介面由 hud.js 疊在上方 =====
const gl = document.getElementById('gl');
const screen = document.getElementById('screen'); // 介面用的透明 2D 畫布
const sctx = screen.getContext('2d');
const MAX_HUD_W = 1920;

// ---------- 視窗尺寸：兩張畫布同尺寸、置中；寬螢幕時加寬可視範圍以填滿畫面 ----------
// 讀取瀏海／動態島的安全邊距（CSS env 只能透過元素樣式取得）
const safeProbe = document.createElement('div');
safeProbe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;'
  + 'padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)';
document.body.appendChild(safeProbe);

// 實際可見區域：iOS Safari 的網址列、工具列會蓋住 innerHeight 的一部分，visualViewport 才準
function viewportSize() {
  const vv = window.visualViewport;
  return vv ? { vw: vv.width, vh: vv.height } : { vw: window.innerWidth, vh: window.innerHeight };
}

function resize() {
  const dpr = window.devicePixelRatio || 1;
  const { vw, vh } = viewportSize();
  VW = Math.round(clamp((VH * vw) / vh, VW_MIN, VW_MAX));
  let w = vw;
  let h = (w * VH) / VW;
  if (h > vh) { h = vh; w = (h * VW) / VH; }
  const css = getComputedStyle(safeProbe);
  const toInternal = VW / w;
  SAFE.l = (parseFloat(css.paddingLeft) || 0) * toInternal;
  SAFE.r = (parseFloat(css.paddingRight) || 0) * toInternal;
  for (const c of [gl, screen]) {
    c.style.width = `${Math.round(w)}px`;
    c.style.height = `${Math.round(h)}px`;
  }
  const scale = Math.min(dpr, MAX_HUD_W / w);
  screen.width = Math.round(w * scale);
  screen.height = Math.round(h * scale);
  Render3D.resize(Math.round(w), Math.round(h), dpr);
}
window.addEventListener('resize', resize);
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
// 轉向後部分手機回報的尺寸會晚一點才更新，延遲再量一次
const ROTATE_SETTLE_MS = 350;
window.addEventListener('orientationchange', () => setTimeout(resize, ROTATE_SETTLE_MS));
document.addEventListener('fullscreenchange', () => setTimeout(resize, ROTATE_SETTLE_MS));

// ---------- 遊戲流程 ----------
function setState(s) {
  G.state = s;
  G.stateTimer = 0;
}

// 鏡頭直接對到主角身上（標題畫面會平移鏡頭，開始遊戲時一定要歸位，否則主角會被推到鏡頭左緣）
function resetCamera() {
  G.camX = clamp(G.player.x - VW * 0.4, 0, LW * TILE - VW);
  G.camY = LH * TILE - VH;
  G.prevCamX = G.camX;
}

function spawnActors() {
  const pos = G.bossCheckpoint ? level.bossRespawn : G.checkpointReached ? level.checkpoint : level.start;
  G.player = makePlayer(pos.tx * TILE + 3, (pos.ty + 1) * TILE - PLAYER_H);
  G.player.inv = G.checkpointReached ? 60 : 0;
  resetBoss();
  G.enemies = level.spawns.map(makeEnemy);
  G.pickups = [];
  G.platforms = level.platforms.map(makePlatform);
  G.bumps.clear();
  G.time = LEVEL_TIME;
  resetCamera();
  G.hitstop = 0;
  G.slowmo = 0;
  G.punch = 0;
  G.chain = freshChain();
  G.look = 0;
  G.lookDir = 1;
  G.lookWait = 0;
}

function resetGame() {
  level = buildLevel();
  G.score = 0;
  G.lives = 3;
  G.emberCount = 0;
  G.checkpointReached = false;
  G.goalLit = false;
  G.bossDefeated = false;
  G.bossCheckpoint = false;
  G.embers = level.embers.map(makeEmber);
  G.totalEmbers = G.embers.length + level.grid.flat().filter((c) => c === '?').length;
  G.particles = [];
  G.popups = [];
  G.toast = null;
  G.runFrames = 0;
  G.hurtCount = 0;
  G.deathCount = 0;
  G.result = null;
  G.bossSeen = false;
  G.parryHinted = false;
  G.guardHinted = false;
  G.continued = false; // 是否接關過（評等最高乙）
  G.levelFresh = true; // 這份關卡還沒玩過：開始遊戲時可直接沿用，不必重建
  spawnActors();
}

const LOOK_TURN_DELAY = 18;
function updateCamera() {
  const p = G.player;
  // 回頭後過一會兒鏡頭才擺過去：連續左右調整位置時畫面不會跟著晃
  G.lookWait = p.facing === G.lookDir ? 0 : G.lookWait + 1;
  if (G.lookWait > LOOK_TURN_DELAY) { G.lookDir = p.facing; G.lookWait = 0; }
  G.look = lerp(G.look, G.lookDir * 28 + p.vx * 6, 0.06);
  // 魔王戰鎖定鏡頭於場地
  const target = G.arenaLock ? LW * TILE - VW : p.x + p.w / 2 - VW * 0.45 + G.look;
  G.camX = clamp(lerp(G.camX, target, 0.1), 0, LW * TILE - VW);
}

function updatePlay() {
  if (pausePressed()) { SFX.pause(); setState('paused'); return; }
  // 命中停頓：整個世界凍結數幀，打擊才有「咬住」的手感
  if (G.hitstop > 0) { G.hitstop--; return; }
  if (G.slowmo > 0) {
    const skip = slowmoSkips();
    G.slowmo--;
    if (skip) return;
  }
  // 魔王登場演出期間鎖住操作
  const c = bossIntroLock() ? EMPTY_CTRL : readControls();
  updatePlatforms();
  updatePlayer(G.player, c);
  updateEnemies();
  updatePickups();
  updateBoss();
  updateBossShots();
  checkInteractions();
  updateBumps();
  updateChain();
  if (G.state !== 'play') return;
  updateCamera();
  // 魔王登場與擊破演出期間玩家無法操作，時辰暫停
  const cinematic = G.boss && (G.boss.state === 'intro' || G.boss.state === 'dying');
  if (!cinematic) {
    G.time -= STEP;
    G.runFrames++;
  }
  if (G.time <= 0) { G.time = 0; killPlayer(false); }
}

const DYING_FRAMES = { fell: 70, hit: 100 };
function updateDying() {
  const p = G.player;
  if (!p.fell && G.stateTimer > 20) {
    p.vy = Math.min(p.vy + 0.3, 7);
    p.y += p.vy;
  }
  // 掉坑重來快一點；被打倒保留較長的倒地演出
  if (G.stateTimer < (p.fell ? DYING_FRAMES.fell : DYING_FRAMES.hit)) return;
  if (G.lives <= 0) setState('gameover');
  else { spawnActors(); setState('play'); }
}

function updateClear() {
  const g = level.goal;
  // 倒數中按確認鍵：剩餘時辰一次換成分數
  if (G.stateTimer > 60 && G.time > 0 && startPressed()) skipTimeBonus();
  else if (G.stateTimer > 60 && G.time <= 0) finalizeRecords();
  if (G.stateTimer > 60 && G.time > 0) {
    const dec = Math.min(G.time, 2);
    G.time -= dec;
    G.score += Math.round(dec * 25);
    if (G.stateTimer % 4 === 0) SFX.tick();
  }
  if (G.stateTimer % 40 === 0 && G.stateTimer < 400) {
    sparkle(g.tx * TILE + 8 + (Math.random() - 0.5) * 120, 60 + Math.random() * 80, 24,
      ['#ffd27a', '#ff9a6a', '#fff4d8'][Math.floor(Math.random() * 3)], '255,220,160');
  }
  // 跳著碰到終點時繼續落地，不定格在空中
  updatePlayer(G.player, EMPTY_CTRL);
  updateCamera();
  if (!resultReady()) return;
  if (startPressed()) startNewRun();
  else if (backPressed()) backToTitle();
}

const RESULT_READY = 90; // 結算／遊戲結束畫面至少停留的格數，避免連按誤觸
const resultReady = () => G.stateTimer > RESULT_READY && G.time <= 0 && !!G.result && G.result.saved;

// 跳過時辰加分倒數
function skipTimeBonus() {
  G.score += Math.round(G.time * 25);
  G.time = 0;
  SFX.tick();
}

// 回標題鍵：鍵盤 Esc／P、觸控「暫停」鈕、手把斬鍵（手把的開始鍵與跳鍵用來再戰或接關）
const backPressed = () => wasPressed(KEYS.pause) || Input.padPressed.attack;

function startNewRun() {
  if (!G.levelFresh) resetGame();
  G.levelFresh = false;
  resetCamera();
  setState('play');
  G.toast = { text: '第一章　楓林晚照', life: 150 };
}

// 接關：命數回滿、從最近的驛站重來；分數減半，評等最高乙
const CONTINUE_LIVES = 3;
function continueRun() {
  G.lives = CONTINUE_LIVES;
  G.score = Math.floor(G.score / 2);
  G.continued = true;
  spawnActors();
  setState('play');
  G.toast = { text: '再　戰', life: 90 };
}

function updateGameOver() {
  if (G.stateTimer <= RESULT_READY) return;
  if (startPressed()) continueRun();
  else if (backPressed()) backToTitle();
}

function updateTitle() {
  G.camX = 40 + (Math.sin(G.frame * 0.003) * 0.5 + 0.5) * 520;
  if (startPressed()) startNewRun();
}

// 回標題時就重設關卡：標題背景不殘留上一局（已頂的方塊、倒地的主角），開始時也不必再建一次
function backToTitle() {
  resetGame();
  setState('title');
}

function rememberPrevious() {
  G.prevCamX = G.camX;
  const p = G.player;
  p.prevX = p.x;
  p.prevY = p.y;
  for (const pl of G.platforms) pl.prevX = pl.x;
}

function update() {
  // 命中停頓期間按下的鍵要保留到停頓結束，否則停頓中按跳或斬會被吃掉
  const frozen = G.state === 'play' && (G.hitstop > 0 || slowmoSkips());
  Input.keepPresses = frozen;
  rememberPrevious();
  pollGamepad();
  trackDirectionHold();
  G.frame++;
  if (wasPressed(KEYS.music)) {
    KEYS.music.forEach((k) => { delete Input.pressed[k]; });
    G.musicOn = !G.musicOn;
    G.toast = { text: G.musicOn ? '音樂：開' : '音樂：關', life: 80 };
  }
  switch (G.state) {
    case 'title': updateTitle(); break;
    case 'play': updatePlay(); break;
    case 'paused': if (pausePressed()) setState('play'); break;
    case 'dying': updateDying(); break;
    case 'clear': updateClear(); break;
    case 'gameover': updateGameOver(); break;
    default: break;
  }
  if (G.state !== 'paused') {
    G.stateTimer++;
    updateParticles();
    if (G.toast && --G.toast.life <= 0) G.toast = null;
    if (G.bossTitle > 0) G.bossTitle--;
    G.shake = Math.max(0, G.shake - 0.5);
    G.punch = Math.max(0, G.punch - 0.06);
  }
  // 停頓中按了暫停而離開 play 時照常清空，否則保留的暫停鍵會在下一格立刻取消暫停
  if (!frozen || G.state !== 'play') Input.pressed = Object.create(null);
}

// 切到背景（換分頁、切 App、來電）時自動暫停，回來不會措手不及
function autoPause() {
  if (G.state !== 'play') return;
  SFX.pause();
  setState('paused');
}
document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
window.addEventListener('blur', autoPause);

// 畫質四級循環：流暢 → 標準 → 高 → 極致（Q 鍵或觸控「畫」）
const QUALITY_NAMES = ['流暢', '標準', '高（環境光遮蔽）', '極致（高解析陰影）'];
function toggleQuality() {
  const next = (Render3D.quality + 1) % QUALITY_NAMES.length;
  Render3D.setQuality(next);
  G.toast = { text: `畫質：${QUALITY_NAMES[next]}`, life: 90 };
}

// ---------- 繪製：3D 場景 → 介面 ----------
function render(alpha) {
  Render3D.render(alpha);
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.clearRect(0, 0, screen.width, screen.height);
  drawHUD();
}

// ---------- 主迴圈（固定步長 60Hz，畫面插值） ----------
let acc = 0;
let last = performance.now();
function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  while (acc >= STEP) {
    if (wasPressed(['KeyQ'])) { delete Input.pressed.KeyQ; toggleQuality(); }
    if (wasPressed(['Backquote'])) { delete Input.pressed.Backquote; G.showPerf = !G.showPerf; } // 效能顯示
    update();
    acc -= STEP;
  }
  render(acc / STEP);
  requestAnimationFrame(frame);
}

function boot() {
  try {
    Render3D.init(gl);
  } catch (err) {
    console.error('3D 初始化失敗：', err);
    document.body.insertAdjacentHTML('beforeend',
      '<p style="color:#f1e8d2;font:16px serif;position:absolute;top:40%;width:100%;text-align:center">此瀏覽器無法啟用 WebGL，請改用新版 Chrome／Edge／Safari／Firefox。</p>');
    return;
  }
  resize();
  // 桌機與手機都預設高畫質；手機若卡頓可用右上「畫」切換成流暢
  resetGame();
  requestAnimationFrame(frame);
}

boot();
