'use strict';
// ===== 主流程：狀態機、HD-2D 後製合成（水墨調色）、HUD、主迴圈 =====
const screen = document.getElementById('screen');
const sctx = screen.getContext('2d');
const MAX_BACKBUFFER_W = 1920;
// 標題用行書（macOS：行楷-繁；Windows：華文行楷），沒有時退回楷體
const TITLE_FONT = '"Xingkai TC","Xingkai SC","STXingkai","華文行楷","HanziPen TC","Libian TC","Kaiti TC","STKaiti","KaiTi",serif';
const FONT = '"Kaiti TC","STKaiti","BiauKai","DFKai-SB","KaiTi","Songti TC","PMingLiU",serif';

const L = {
  sky: makeLayer(VW, VH, true),
  far: makeLayer(),
  mid: makeLayer(),
  near: makeLayer(),
  main: makeLayer(VW + 2, VH),
  fg: makeLayer(),
  glow: makeLayer(VW + 2, VH, true),
  light: makeLayer(VW + 2, VH, true),
  lit: makeLayer(VW + 2, VH),
};
const chain = [makeLayer(240, 135, true), makeLayer(120, 68, true), makeLayer(60, 34, true)];
const dof = [makeLayer(480, 270, true), makeLayer(240, 135, true), makeLayer(120, 68, true)];
const dofMask = (() => {
  const g = dof[2].ctx.createLinearGradient(0, 0, 0, 68);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.24, 'rgba(0,0,0,0)');
  g.addColorStop(0.86, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.75)');
  return g;
})();
let vignette = null;
// 宣紙紋理：以 multiply 疊在畫面上
const paper = (() => {
  const { c, ctx } = makeLayer(VW, VH, true);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = `rgba(190,172,140,${(0.1 + Math.random() * 0.25).toFixed(2)})`;
    ctx.fillRect(Math.random() * VW, Math.random() * VH, 1, 1);
  }
  ctx.strokeStyle = 'rgba(170,150,120,0.18)';
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * VW;
    const y = Math.random() * VH;
    const a = Math.random() * Math.PI;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
    ctx.stroke();
  }
  return c;
})();

// ---------- 視窗尺寸 ----------
function resize() {
  const dpr = window.devicePixelRatio || 1;
  let w = window.innerWidth;
  let h = (w * 9) / 16;
  if (h > window.innerHeight) { h = window.innerHeight; w = (h * 16) / 9; }
  const scale = Math.min(dpr, MAX_BACKBUFFER_W / w);
  screen.style.width = `${Math.round(w)}px`;
  screen.style.height = `${Math.round(h)}px`;
  screen.width = Math.round(w * scale);
  screen.height = Math.round(h * scale);
  const W = screen.width;
  const H = screen.height;
  vignette = sctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 1.0);
  vignette.addColorStop(0, 'rgba(4,5,12,0)');
  vignette.addColorStop(1, 'rgba(4,5,12,0.7)');
}
window.addEventListener('resize', resize);

// ---------- 遊戲流程 ----------
function setState(s) {
  G.state = s;
  G.stateTimer = 0;
}

function spawnActors() {
  const pos = G.bossCheckpoint ? level.bossRespawn : G.checkpointReached ? level.checkpoint : level.start;
  G.player = makePlayer(pos.tx * TILE + 3, (pos.ty + 1) * TILE - PLAYER_H);
  G.player.inv = G.checkpointReached ? 60 : 0;
  resetBoss();
  G.enemies = level.spawns.map(makeEnemy);
  G.platforms = level.platforms.map(makePlatform);
  G.bumps.clear();
  G.time = LEVEL_TIME;
  G.camX = clamp(G.player.x - VW * 0.4, 0, LW * TILE - VW);
  G.camY = LH * TILE - VH;
  G.prevCamX = G.camX;
  G.hitstop = 0;
  G.look = 0;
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
  spawnActors();
}

function updateCamera() {
  const p = G.player;
  G.look = lerp(G.look, p.facing * 28 + p.vx * 6, 0.04);
  // 魔王戰鎖定鏡頭於場地
  const target = G.arenaLock ? LW * TILE - VW : p.x + p.w / 2 - VW * 0.45 + G.look;
  G.camX = clamp(lerp(G.camX, target, 0.1), 0, LW * TILE - VW);
}

function updatePlay() {
  if (pausePressed()) { SFX.pause(); setState('paused'); return; }
  // 命中停頓：整個世界凍結數幀，打擊才有「咬住」的手感
  if (G.hitstop > 0) { G.hitstop--; return; }
  // 魔王登場演出期間鎖住操作
  const c = bossIntroLock() ? EMPTY_CTRL : readControls();
  updatePlatforms();
  updatePlayer(G.player, c);
  updateEnemies();
  updateBoss();
  updateBossShots();
  checkInteractions();
  updateBumps();
  if (G.state !== 'play') return;
  updateCamera();
  G.time -= STEP;
  if (G.time <= 0) { G.time = 0; killPlayer(false); }
}

function updateDying() {
  const p = G.player;
  if (!p.fell && G.stateTimer > 20) {
    p.vy = Math.min(p.vy + 0.3, 7);
    p.y += p.vy;
  }
  if (G.stateTimer < 130) return;
  if (G.lives <= 0) setState('gameover');
  else { spawnActors(); setState('play'); }
}

function updateClear() {
  const g = level.goal;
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
  updateCamera();
  if (G.stateTimer > 150 && G.time <= 0 && startPressed()) { resetGame(); setState('title'); }
}

function updateTitle() {
  G.camX = 40 + (Math.sin(G.frame * 0.003) * 0.5 + 0.5) * 520;
  if (startPressed()) {
    resetGame();
    setState('play');
    G.toast = { text: '第一章　竹林夜行', life: 150 };
  }
}

function rememberPrevious() {
  G.prevCamX = G.camX;
  const p = G.player;
  p.prevX = p.x;
  p.prevY = p.y;
  for (const pl of G.platforms) pl.prevX = pl.x;
}

function update() {
  rememberPrevious();
  pollGamepad();
  G.frame++;
  if (wasPressed(KEYS.music)) {
    G.musicOn = !G.musicOn;
    G.toast = { text: G.musicOn ? '音樂：開' : '音樂：關', life: 80 };
  }
  switch (G.state) {
    case 'title': updateTitle(); break;
    case 'play': updatePlay(); break;
    case 'paused': if (pausePressed()) setState('play'); break;
    case 'dying': updateDying(); break;
    case 'clear': updateClear(); break;
    case 'gameover': if (G.stateTimer > 60 && startPressed()) { resetGame(); setState('title'); } break;
    default: break;
  }
  if (G.state !== 'paused') {
    G.stateTimer++;
    updateParticles();
    if (G.toast && --G.toast.life <= 0) G.toast = null;
    if (G.bossTitle > 0) G.bossTitle--;
    G.shake = Math.max(0, G.shake - 0.5);
  }
  Input.pressed = Object.create(null);
}

// ---------- HD-2D 後製 ----------
const AMBIENT = '#5a6490';      // 月夜環境光（光照貼圖底色，越暗夜越深）
const WORLD_W = VW + 2;         // 主世界圖層多留 2px，供次像素平移
const view = { cam: 0, frac: 0, scale: 1 };

function downsample(src, levels) {
  let cur = src;
  for (let i = 0; i < levels; i++) {
    const d = chain[i];
    d.ctx.clearRect(0, 0, d.c.width, d.c.height);
    d.ctx.drawImage(cur, 0, 0, d.c.width, d.c.height);
    cur = d.c;
  }
  return cur;
}

function blit(canvas, smooth, alpha = 1, op = 'source-over') {
  sctx.imageSmoothingEnabled = smooth;
  sctx.globalAlpha = alpha;
  sctx.globalCompositeOperation = op;
  sctx.drawImage(canvas, 0, 0, screen.width, screen.height);
  sctx.globalAlpha = 1;
  sctx.globalCompositeOperation = 'source-over';
}

// 主世界座標系圖層（寬 WORLD_W）：依鏡頭小數位做次像素平移，捲動才會順
function blitWorld(canvas, smooth, alpha = 1, op = 'source-over') {
  const s = screen.width / VW;
  sctx.imageSmoothingEnabled = smooth;
  sctx.globalAlpha = alpha;
  sctx.globalCompositeOperation = op;
  sctx.drawImage(canvas, -view.frac * s, 0, screen.width * (WORLD_W / VW), screen.height);
  sctx.globalAlpha = 1;
  sctx.globalCompositeOperation = 'source-over';
}

// 光照：主圖層 × 光照貼圖（環境光＋各光源），保留主圖層的透明度
function applyLighting() {
  const { ctx } = L.lit;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, WORLD_W, VH);
  ctx.drawImage(L.main.c, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(L.light.c, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(L.main.c, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
}

// 移軸景深：畫面上下緣模糊，中段清晰，營造「微縮模型」感
function tiltShift() {
  let src = screen;
  for (const d of dof) {
    d.ctx.globalCompositeOperation = 'source-over';
    d.ctx.clearRect(0, 0, d.c.width, d.c.height);
    d.ctx.drawImage(src, 0, 0, d.c.width, d.c.height);
    src = d.c;
  }
  const last = dof[dof.length - 1].ctx;
  last.globalCompositeOperation = 'destination-in';
  last.fillStyle = dofMask;
  last.fillRect(0, 0, 120, 68);
  last.globalCompositeOperation = 'source-over';
  blit(src, true);
}

function composite() {
  blit(L.sky.c, true);
  blit(downsample(L.far.c, 2), true);
  blit(downsample(L.mid.c, 2), true);
  blit(downsample(L.near.c, 1), true);
  applyLighting();
  blitWorld(L.lit.c, false);
  blit(downsample(L.fg.c, 2), true);
  tiltShift();
  // 泛光：收斂在光源附近，不遮擋操作
  blitWorld(L.glow.c, true, 0.5, 'lighter');
  blitWorld(downsample(L.glow.c, 1), true, 0.55, 'lighter');
  blitWorld(downsample(L.glow.c, 2), true, 0.35, 'lighter');
  sctx.globalCompositeOperation = 'saturation';
  sctx.fillStyle = 'rgba(128,128,128,0.15)';
  sctx.fillRect(0, 0, screen.width, screen.height);
  blit(paper, true, 0.45, 'multiply');
  sctx.globalCompositeOperation = 'source-over';
  sctx.fillStyle = vignette;
  sctx.fillRect(0, 0, screen.width, screen.height);
}

// 物理以 60Hz 固定步長更新，畫面依剩餘時間比例在前後兩步之間插值
function interpolatedView(alpha) {
  const p = G.player;
  return {
    player: { ...p, x: lerp(p.prevX, p.x, alpha), y: lerp(p.prevY, p.y, alpha) },
    platforms: G.platforms.map((pl) => ({ ...pl, x: lerp(pl.prevX, pl.x, alpha) })),
  };
}

function render(alpha) {
  const t = G.frame;
  // 震屏：左右交替的短促震動（比隨機抖動更俐落）
  const shake = G.shake > 0 ? (G.frame % 2 ? 1 : -1) * G.shake * 0.7 : 0;
  const shakeY = G.shake > 0 ? (Math.floor(G.frame / 2) % 2 ? 1 : -1) * G.shake * 0.35 : 0;
  const camF = lerp(G.prevCamX, G.camX, alpha) + shake;
  const camX = Math.floor(camF);
  const camY = Math.round(G.camY + shakeY);
  view.cam = camF;
  view.frac = camF - camX;
  const gctx = L.glow.ctx;
  gctx.globalCompositeOperation = 'source-over';
  gctx.clearRect(0, 0, WORLD_W, VH);
  gctx.globalCompositeOperation = 'lighter';
  const lctx = L.light.ctx;
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = AMBIENT;
  lctx.fillRect(0, 0, WORLD_W, VH);
  lctx.globalCompositeOperation = 'lighter';
  lightCtx = lctx;
  drawSkyLayer(L.sky.ctx, t, camF);
  drawFarLayer(L.far.ctx, t, camF);
  drawMidLayer(L.mid.ctx, t, camF);
  drawNearLayer(L.near.ctx, t, camF);
  drawSceneryGlow(gctx, t, camF, view.frac);
  drawWorld(L.main.ctx, gctx, camX, camY, t, interpolatedView(alpha));
  drawFgLayer(L.fg.ctx, t, camF);
  composite();
  drawHUD(camF, camY);
}

// ---------- HUD 與畫面文字（宣紙卷軸風） ----------
const U = () => screen.height / VH;
const PAPER = 'rgba(244,236,218,0.9)';
const VERMILION = '#b8432f';
const MOONLIT = '#f1e8d2';
const DIM = '#b9b0a0';
const EMBER = '#ffcf7a';

function text(str, x, y, size, color = MOONLIT, align = 'left', weight = 700, halo = 'rgba(8,10,18,0.85)', font = FONT) {
  const u = U();
  sctx.font = `${weight} ${size * u}px ${font}`;
  sctx.textAlign = align;
  sctx.textBaseline = 'middle';
  if (halo) {
    sctx.lineJoin = 'round';
    sctx.lineWidth = size * u * 0.22;
    sctx.strokeStyle = halo;
    sctx.strokeText(str, x * u, y * u);
  }
  sctx.fillStyle = color;
  sctx.fillText(str, x * u, y * u);
}

function panel(x, y, w, h) {
  const u = U();
  sctx.fillStyle = PAPER;
  sctx.fillRect(x * u, y * u, w * u, h * u);
  sctx.fillStyle = INK;
  sctx.fillRect((x - 2) * u, y * u, 2 * u, h * u);
  sctx.fillRect((x + w) * u, y * u, 2 * u, h * u);
  sctx.fillStyle = 'rgba(42,38,34,0.35)';
  sctx.fillRect(x * u, (y + h - 1) * u, w * u, u);
}

function seal(ch, x, y, s) {
  const u = U();
  sctx.fillStyle = VERMILION;
  sctx.fillRect((x - s / 2) * u, (y - s / 2) * u, s * u, s * u);
  sctx.strokeStyle = 'rgba(250,240,225,0.8)';
  sctx.lineWidth = Math.max(1, u * 0.6);
  sctx.strokeRect((x - s / 2 + 1.5) * u, (y - s / 2 + 1.5) * u, (s - 3) * u, (s - 3) * u);
  text(ch, x, y + 0.5, s * 0.62, '#f8efe0', 'center', 700, null);
}

function coinIcon(x, y, r) {
  const u = U();
  sctx.fillStyle = INK;
  sctx.beginPath();
  sctx.arc(x * u, y * u, (r + 1) * u, 0, Math.PI * 2);
  sctx.fill();
  sctx.fillStyle = '#d9a84a';
  sctx.beginPath();
  sctx.arc(x * u, y * u, r * u, 0, Math.PI * 2);
  sctx.fill();
  sctx.fillStyle = INK;
  sctx.fillRect((x - 1.5) * u, (y - 1.5) * u, 3 * u, 3 * u);
}

function hatIcon(x, y) {
  const u = U();
  const tri = (w, top, bottom, color) => {
    sctx.fillStyle = color;
    sctx.beginPath();
    sctx.moveTo((x - w) * u, (y + bottom) * u);
    sctx.lineTo(x * u, (y + top) * u);
    sctx.lineTo((x + w) * u, (y + bottom) * u);
    sctx.closePath();
    sctx.fill();
  };
  tri(8, -5, 3, INK);
  tri(6, -3.5, 2, '#c9b27a');
}

function drawHUD(camX, camY) {
  for (const p of G.popups) {
    sctx.globalAlpha = clamp(p.life / 20, 0, 1);
    text(p.text, p.x - camX, p.y - camY, 7, p.text === '1UP' ? '#9ff0a0' : EMBER, 'center');
    sctx.globalAlpha = 1;
  }
  if (G.state === 'title') { drawTitle(); return; }
  drawBossBar();
  drawBossTitle();
  panel(10, 7, 114, 18);
  coinIcon(21, 16, 5);
  text(`× ${G.emberCount}`, 30, 16.5, 9, INK, 'left', 700, null);
  text(String(G.score).padStart(6, '0'), 118, 16.5, 9, VERMILION, 'right', 700, null);
  panel(VW / 2 - 32, 7, 64, 18);
  text(`時辰 ${Math.ceil(G.time)}`, VW / 2, 16.5, 9, G.time < 60 ? VERMILION : INK, 'center', 700, null);
  panel(VW - 72, 7, 62, 18);
  hatIcon(VW - 58, 16.5);
  text(`× ${Math.max(0, G.lives)}`, VW - 46, 16.5, 9, INK, 'left', 700, null);
  if (G.toast) {
    sctx.globalAlpha = clamp(G.toast.life / 30, 0, 1);
    text(G.toast.text, VW / 2, 62, 16, MOONLIT, 'center', 700);
    sctx.globalAlpha = 1;
  }
  drawOverlay();
}

function wash(alpha) {
  sctx.fillStyle = `rgba(8,10,18,${alpha})`;
  sctx.fillRect(0, 0, screen.width, screen.height);
}

function drawOverlay() {
  const blink = Math.floor(G.frame / 30) % 2 === 0;
  if (G.state === 'paused') {
    wash(0.6);
    text('暫　停', VW / 2, VH / 2 - 8, 26, MOONLIT, 'center');
    text('按 P／Esc 繼續', VW / 2, VH / 2 + 18, 9, DIM, 'center', 500);
  } else if (G.state === 'gameover') {
    wash(Math.min(0.75, G.stateTimer / 60));
    text('勝敗乃兵家常事', VW / 2, VH / 2 - 18, 24, MOONLIT, 'center');
    text('大俠請重新來過', VW / 2, VH / 2 + 8, 11, EMBER, 'center', 700);
    text(`分數 ${G.score}　銅錢 ${G.emberCount}`, VW / 2, VH / 2 + 28, 9, DIM, 'center', 500);
    if (G.stateTimer > 60 && blink) text('按 Enter 回到標題', VW / 2, VH / 2 + 46, 9, DIM, 'center', 500);
  } else if (G.state === 'clear' && G.stateTimer > 50) {
    wash(Math.min(0.55, (G.stateTimer - 50) / 80));
    text('第一章　竹林夜行', VW / 2, VH / 2 - 40, 12, DIM, 'center', 600);
    text('劍 塚 得 劍', VW / 2, VH / 2 - 18, 26, MOONLIT, 'center');
    seal('過', VW / 2 + 82, VH / 2 - 18, 18);
    text(`銅錢 ${G.emberCount} / ${G.totalEmbers}`, VW / 2, VH / 2 + 10, 10, MOONLIT, 'center', 500);
    text(`分數 ${G.score}`, VW / 2, VH / 2 + 26, 10, EMBER, 'center', 700);
    if (G.stateTimer > 150 && G.time <= 0 && blink) text('按 Enter 回到標題', VW / 2, VH / 2 + 48, 9, DIM, 'center', 500);
  }
}

function drawTitle() {
  const g = sctx.createLinearGradient(0, 0, 0, screen.height);
  g.addColorStop(0, 'rgba(8,10,18,0.55)');
  g.addColorStop(0.5, 'rgba(8,10,18,0.1)');
  g.addColorStop(1, 'rgba(8,10,18,0.7)');
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, screen.width, screen.height);
  text('墨俠行', VW / 2, 78, 54, MOONLIT, 'center', 700, 'rgba(8,10,18,0.85)', TITLE_FONT);
  seal('俠', VW / 2 + 98, 90, 20);
  text('— 第一章　竹林夜行 —', VW / 2, 116, 11, DIM, 'center', 600);
  if (Math.floor(G.frame / 30) % 2 === 0) text('按 Enter／空白鍵 啟程', VW / 2, 176, 13, EMBER, 'center', 700);
  text('← →／A D 移動　空白／Z／↑ 輕功（長按跳更高）　X／J 拔刀斬　Shift 疾行', VW / 2, 230, 7.5, MOONLIT, 'center', 600);
  text('斬殺或踏頂擊退妖邪　頂朱紅方塊得銅錢　P 暫停　M 音樂', VW / 2, 244, 7.5, MOONLIT, 'center', 600);
}

// ---------- 主迴圈（固定步長） ----------
let acc = 0;
let last = performance.now();
function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  while (acc >= STEP) {
    update();
    acc -= STEP;
  }
  render(acc / STEP);
  requestAnimationFrame(frame);
}

resize();
resetGame();
requestAnimationFrame(frame);
