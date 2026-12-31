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
  document.body.dataset.state = s; // 觸控按鈕依畫面顯示或隱藏（touch.js 的 CSS）
}

// 鏡頭直接對到主角身上（標題畫面會平移鏡頭，開始遊戲時一定要歸位，否則主角會被推到鏡頭左緣）
function resetCamera() {
  G.camX = clamp(G.player.x - VW * 0.4, 0, level.width * TILE - VW);
  G.camY = LH * TILE - VH;
  G.prevCamX = G.camX;
}

function spawnActors() {
  const station = G.checkpointReached ? level.checkpoints[G.station] : null;
  const pos = G.bossCheckpoint ? level.boss.respawn : station || level.start;
  G.player = makePlayer(pos.tx * TILE + 3, (pos.ty + 1) * TILE - PLAYER_H);
  G.player.inv = G.checkpointReached ? 60 : 0;
  resetBoss();
  G.ambush = null;
  clearStory();
  G.arrows = [];
  resetRopes();
  resetBells();
  resetSnow();
  resetTide();
  G.enemies = level.spawns.filter((s) => !(station && station.calm && s.tx < station.tx)).map(makeEnemy);
  G.pickups = [];
  G.platforms = level.platforms.map(makePlatform);
  G.bumps.clear();
  G.time = level.timeLimit;
  resetCamera();
  resetFeel();
  G.chain = freshChain();
  G.look = 0;
  G.lookDir = 1;
  G.lookWait = 0;
}

function resetGame() {
  loadLevel(G.levelId);
  requestChapter(G.levelId);
  G.score = 0;
  G.lives = 3;
  G.emberCount = 0;
  G.checkpointReached = false;
  G.station = 0;
  G.goalLit = false;
  G.bossDefeated = false;
  G.bossCheckpoint = false;
  G.ambushCleared = new Set();
  G.ropesKept = new Set();
  G.embers = level.embers.map(makeEmber);
  G.totalEmbers = G.embers.length + rowNumbers(level.top).flatMap((ty) => level.grid[ty]).filter((c) => c === '?').length;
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
  // 魔王戰與圍攻戰時鏡頭固定在場地中央；場地可以在關卡的任何位置
  const target = G.arenaLock ? (arenaLeft() + arenaRight() - VW) / 2 : p.x + p.w / 2 - VW * 0.45 + G.look;
  G.camX = clamp(lerp(G.camX, target, 0.1), 0, level.width * TILE - VW);
}

function updatePlay() {
  if (pausePressed()) { SFX.pause(); setState('paused'); return; }
  // 命中停頓：整個世界凍結數幀，打擊才有「咬住」的手感
  if (tickFreeze()) return;
  updateDepart();
  if (awaitingBoss()) return;
  if (updateStory()) return; // 停住操作的劇情
  // 魔王登場演出期間鎖住操作
  const c = bossIntroLock() ? EMPTY_CTRL : readControls();
  updateHints(c);
  updatePlatforms();
  updateCrumbles();
  updatePlayer(G.player, c);
  updateWinds(G.player);
  updateEnemies();
  updateSnowballs();
  updateArrows();
  updateBells();
  updateRopes();
  updateTide();
  updateAmbush();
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

const DYING_FRAMES = 48; // 倒地到重來約 0.8 秒
const DYING_FALL_START = 14; // 倒地後第幾格開始往下掉
function updateDying() {
  const p = G.player;
  if (!p.fell && G.stateTimer > DYING_FALL_START) {
    p.vy = Math.min(p.vy + 0.3, 7);
    p.y += p.vy;
  }
  if (G.stateTimer < DYING_FRAMES) return;
  if (G.lives <= 0) setState('gameover');
  else { spawnActors(); setState('play'); }
}

function updateClear() {
  const g = level.goal;
  if (!G.result.saved) settleScore();
  if (G.stateTimer % 40 === 0 && G.stateTimer < 400) {
    sparkle(g.tx * TILE + 8 + (Math.random() - 0.5) * 120, 60 + Math.random() * 80, 24,
      ['#ffd27a', '#ff9a6a', '#fff4d8'][Math.floor(Math.random() * 3)], '255,220,160');
  }
  // 跳著碰到終點時繼續落地，不定格在空中
  updatePlayer(G.player, EMPTY_CTRL);
  updateCamera();
  if (!screenReady()) return;
  if (startPressed()) (nextChapter() ? goNextChapter : startNewRun)();
  else if (backPressed()) leaveToNextTitle();
}

// 剛進結算／失敗畫面的一小段時間不接受按鍵：避免戰鬥中的連按直接跳過
const SCREEN_READY = 24;
const screenReady = () => G.stateTimer > SCREEN_READY;

// 剩餘時辰換成分數，並保存最佳紀錄
const POINTS_PER_SECOND = 25;
function settleScore() {
  G.score += Math.round(G.time * POINTS_PER_SECOND);
  G.time = 0;
  finalizeRecords();
}

// 回標題鍵：鍵盤 T（Esc／P 也可以）、觸控「回標題」鈕、手把斬鍵
const backPressed = () => wasPressed(KEYS.title) || wasPressed(KEYS.pause) || Input.padPressed.attack;

function startNewRun() {
  if (!G.levelFresh) resetGame();
  G.levelFresh = false;
  if (!level.draft) updateSave({ chapter: G.levelId });
  resetCamera();
  setState('play');
  holdStory('start', () => { G.toast = { text: level.title, sub: level.chapter, life: 150 }; });
}

// 接關：命數回滿、從最近的驛站重來；分數減半，評等最高乙
const CONTINUE_LIVES = 3;
function continueRun() {
  G.lives = CONTINUE_LIVES;
  G.score = Math.floor(G.score / 2);
  G.continued = true;
  spawnActors();
  setState('play');
}

function updateGameOver() {
  if (!screenReady()) return;
  if (startPressed()) continueRun();
  else if (backPressed()) backToTitle();
}

function updatePaused() {
  if (pausePressed() || startPressed()) setState('play');
  else if (wasPressed(KEYS.title)) backToTitle();
}

// 標題畫面按任意鍵就開始（功能鍵除外）
const TITLE_IGNORES = new Set([...KEYS.music, ...KEYS.pause, 'KeyQ', 'Backquote', 'Tab', 'F5', 'F11', 'F12']);
const anyKeyPressed = () => Object.keys(Input.pressed)
  .some((k) => !TITLE_IGNORES.has(k) && !/^(Meta|Control|Alt|Shift)/.test(k));

const TITLE_PAN = { from: 40, range: 220 }; // 標題背景左右平移的範圍（像素）；不離主角太遠，啟程時鏡頭才滑得過去
// 有其他章節可選時，左右鍵換章；否則和其他鍵一樣直接開始
function browsePressed() {
  const dir = (wasPressed(KEYS.right) || Input.padPressed.right ? 1 : 0) - (wasPressed(KEYS.left) || Input.padPressed.left ? 1 : 0);
  return chapterBeside(-1) || chapterBeside(1) ? dir : 0;
}

function updateTitle() {
  const range = Math.min(TITLE_PAN.range, level.width * TILE - VW - TITLE_PAN.from);
  G.camX = TITLE_PAN.from + (Math.sin(G.frame * 0.003) * 0.5 + 0.5) * range;
  const dir = browsePressed();
  if (dir) { Depart.wanted = false; browseChapter(dir); return; }
  if (startPressed() || anyKeyPressed()) Depart.wanted = true; // 角色還在載入時先記住，好了就出發
  if (Depart.wanted && chapterReady(G.levelId)) departFromTitle();
}

// 回標題時就重設關卡：標題背景不殘留上一局（已頂的方塊、倒地的主角），開始時也不必再建一次
function backToTitle() {
  clearDepart();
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
  const frozen = G.state === 'play' && worldFrozen();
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
  const covered = updateVeil();
  switch (covered ? '' : G.state) {
    case 'title': updateTitle(); break;
    case 'play': updatePlay(); break;
    case 'paused': updatePaused(); break;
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
    fadeFeel();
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

// 畫質四級循環：流暢 → 標準 → 高 → 極致（Q 鍵；一般不需要，卡頓時會自動降低解析度）
const QUALITY_NAMES = ['流暢', '標準', '高', '極致'];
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
  drawVeil();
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
  G.levelId = draftFromUrl() || resumeChapter();
  loadLevel(G.levelId); // 3D 場景的佈景依關卡寬度建立
  try {
    Render3D.init(gl);
  } catch (err) {
    console.error('3D 初始化失敗：', err);
    document.body.insertAdjacentHTML('beforeend',
      '<p style="color:#f1e8d2;font:16px serif;position:absolute;top:40%;width:100%;text-align:center">此瀏覽器無法啟用 WebGL，請改用新版 Chrome／Edge／Safari／Firefox。</p>');
    return;
  }
  setState('title');
  resize();
  // 桌機與手機都預設高畫質；卡頓時自動降低解析度（src/render3d/autoscale.js）
  resetGame();
  requestAnimationFrame(frame);
}

boot();
