'use strict';
// ===== 遊玩中的介面：平常只有一筆墨跡血量，其他資訊需要時才短暫出現 =====
// 分數照常計算（影響最佳紀錄），但畫面上不顯示；想恢復飄字就把 SHOW_SCORE 改成 true
const SHOW_SCORE = false;
const HP_BAR = { x: 16, y: 17, w: 118, h: 5.2 };
const LIVES = { y: 41, size: 24 }; // 主角頭像與剩餘命數，在血量下方
const BOSS_BAR = { y: 254, w: 236, h: 4.4 };
const REVEAL_FRAMES = 110; // 命數變動後顯示多久
const REVEAL_FADE = 25;
const TIME_WARNING = 30; // 時辰剩幾秒才顯示
const DANGER_PULSE = 0.09; // 低血量時畫面邊緣的脈動速度

// 只影響顯示的狀態：血量消退、上次看到的數值
const HudState = { hpTrail: 0, player: null, lives: 0, livesUntil: 0 };

// 依操作方式切換提示文字（觸控裝置顯示觸控說法）
const hint = (keys, touch) => (typeof TOUCH !== 'undefined' && TOUCH.active ? touch : keys);

function trackHud() {
  const s = HudState;
  const p = G.player;
  if (s.player !== p) { s.player = p; s.hpTrail = p.hp; }
  s.hpTrail = s.hpTrail > p.hp ? Math.max(p.hp, s.hpTrail - 0.15) : p.hp;
  if (G.lives !== s.lives && G.runFrames > 0) s.livesUntil = G.frame + REVEAL_FRAMES;
  s.lives = G.lives;
}

function drawHUD() {
  drawPopups();
  drawPerf();
  if (G.state === 'title') { drawTitle(); return; }
  trackHud();
  markInkReady();
  if (G.state === 'play' || G.state === 'dying') drawPlay();
  else drawScreen();
}

function drawPlay() {
  if (storyHolding()) { drawStory(); return; }
  const left = SAFE.l + HP_BAR.x;
  drawBurst();
  drawDanger();
  drawHealth(left);
  drawReveals(left);
  drawTime();
  drawChain();
  drawBoss();
  if (!Story.scene) drawActionHint(); // 看字幕時不出操作提示
  drawToast();
  drawStory();
}

// ---------- 劇情字幕：一次最多兩行，第二行稍後浮現；dark 期間整個畫面是黑的 ----------
const CAPTION = { size: 13.5, y: 206, darkY: 128, line: 21, fadeIn: 26, fadeOut: 34, darkFade: 80 };
function drawStory() {
  const { scene, t, cut } = Story;
  if (!scene) return;
  const dark = scene.dark ? clamp((scene.dark - t) / CAPTION.darkFade, 0, 1) : 0;
  if (dark > 0) wash(dark);
  const kept = 1 - cut / STORY.cut;
  for (const card of scene.cards) {
    const middle = card.y || (card.until <= scene.dark ? CAPTION.darkY : CAPTION.y);
    const top = middle - ((card.text.length - 1) * CAPTION.line) / 2;
    card.text.forEach((str, i) => {
      const since = t - card.at - i * card.gap;
      const alpha = Math.min(since / CAPTION.fadeIn, (card.until - t) / CAPTION.fadeOut) * kept;
      faded(alpha, () => text(str, VW / 2, top + i * CAPTION.line, CAPTION.size));
    });
  }
}

// ---------- 血量與危險 ----------
function drawHealth(x) {
  const p = G.player;
  const color = p.hp <= LOW_HP ? VERMILION : MOONLIT;
  inkGauge(x, HP_BAR.y, HP_BAR.w, HP_BAR.h, { ratio: p.hp / HEALTH.max, trail: HudState.hpTrail / HEALTH.max, color });
}

// 墨斬：蓄勢時四周壓暗、只留主角周圍；放出時幾道刀痕劃過整個畫面
const BURST_CUTS = [{ y: -44, h: 5, tilt: -0.3 }, { y: 2, h: 9, tilt: 0.1 }, { y: 30, h: 4, tilt: -0.12 }];
const BURST_DARK = 0.72;
function drawBurst() {
  const p = G.player;
  if (!p.attack || p.slash !== 'burst') return;
  const s = ARTS.burst;
  const at = Render3D.project(p.x + p.w / 2, p.y + p.h / 2);
  const fade = clamp((s.total - p.attack) / (s.total - s.activeEnd), 0, 1);
  drawSpotlight(at, BURST_DARK * Math.min(1, p.attack / 10) * fade);
  if (p.attack < s.release) return;
  const grow = clamp((p.attack - s.release + 1) / 4, 0, 1);
  const thin = clamp((s.activeEnd + 8 - p.attack) / 10, 0, 1); // 劃過後很快收細消失
  for (const k of BURST_CUTS) {
    sctx.save();
    sctx.translate(at.x * U(), at.y * U());
    sctx.rotate(k.tilt * p.facing);
    sctx.scale(p.facing, 1);
    drawCut(k.y, k.h * 3 * thin, grow, OUTLINE);
    drawCut(k.y, k.h * thin, grow, '#fff8e4');
    sctx.restore();
  }
}

// 一道刀痕：兩端尖、中段最粗；reach 0～1 是劃到哪裡
function drawCut(y, h, reach, color) {
  if (h <= 0) return;
  const u = U();
  const from = -VW * u;
  const to = lerp(from, VW * u, reach);
  sctx.fillStyle = color;
  sctx.beginPath();
  sctx.moveTo(from, y * u);
  sctx.quadraticCurveTo((from + to) / 2, (y - h) * u, to, y * u);
  sctx.quadraticCurveTo((from + to) / 2, (y + h * 0.4) * u, from, y * u);
  sctx.fill();
}

function drawSpotlight(at, alpha) {
  const u = U();
  const g = sctx.createRadialGradient(at.x * u, at.y * u, 40 * u, at.x * u, at.y * u, VW * 0.5 * u);
  g.addColorStop(0, 'rgba(8,10,18,0)');
  g.addColorStop(1, 'rgba(8,10,18,1)');
  faded(alpha, () => { sctx.fillStyle = g; sctx.fillRect(0, 0, screen.width, screen.height); });
}

// 畫面邊緣的朱紅墨暈：低血量時持續脈動，受傷瞬間加深；不必看血條也知道危險
function drawDanger() {
  const p = G.player;
  const low = p.hp <= LOW_HP ? 0.42 + 0.14 * Math.sin(G.frame * DANGER_PULSE) : 0;
  const alpha = Math.max(low, p.hurt > 0 ? 0.5 : 0);
  if (alpha <= 0) return;
  const { width: w, height: h } = screen;
  const g = sctx.createRadialGradient(w / 2, h / 2, h * 0.48, w / 2, h / 2, w * 0.62);
  g.addColorStop(0, 'rgba(150,24,16,0)');
  g.addColorStop(1, 'rgba(150,24,16,1)');
  faded(alpha, () => { sctx.fillStyle = g; sctx.fillRect(0, 0, w, h); });
}

// ---------- 短暫出現的資訊 ----------
const revealAlpha = (until) => clamp((until - G.frame) / REVEAL_FADE, 0, 1);

function drawReveals(x) {
  faded(revealAlpha(HudState.livesUntil), () => {
    heroIcon(x + LIVES.size / 2, LIVES.y, LIVES.size);
    text('×', x + LIVES.size + 4, LIVES.y + 2, 11, MOONLIT, { align: 'left' });
    text(String(G.lives), x + LIVES.size + 16, LIVES.y + 1, 20, MOONLIT, { align: 'left' });
  });
}

function drawTime() {
  if (G.time > TIME_WARNING) return;
  text(String(Math.ceil(G.time)), VW / 2, 24, 26, G.time <= 10 ? VERMILION : MOONLIT);
}

// 連斬數：命中時放大一下，停手約一秒就淡出（連擊本身仍可接續）
const CHAIN_HOLD = CHAIN.window - 60;
function drawChain() {
  const { n, t, pop } = G.chain;
  if (n < CHAIN.showFrom) return;
  const right = VW - SAFE.r - 58;
  faded((t - CHAIN_HOLD) / 20, () => {
    text(String(n), right, 92, 28 + pop, n >= CHAIN.bonusCap ? '#ff9a5a' : EMBER, { align: 'right' });
    text('斬', right + 4, 95, 14, MOONLIT, { align: 'left' });
  });
}

// 受傷、破盾等情境訊息；帶 sub 的是開場章名大字
function drawToast() {
  const m = G.toast;
  if (!m) return;
  faded(m.life / 30, () => {
    if (!m.sub) { text(m.text, VW / 2, 62, 15); return; }
    text(m.sub, VW / 2, 68, 12);
    text(m.text, VW / 2, 104, 44);
  });
}

function drawPopups() {
  if (!SHOW_SCORE) return;
  for (const p of G.popups) {
    const s = Render3D.project(p.x, p.y); // 世界座標經 3D 鏡頭投影到畫面
    faded(p.life / 20, () => text(p.text, s.x, s.y, 13, MOONLIT));
  }
}

// ---------- 魔王 ----------
function drawBoss() {
  const b = G.boss;
  if (!b || !G.bossStarted || b.state === 'dead' || b.state === 'dormant') return;
  if (b.state === 'intro') { drawBossName(); return; }
  const x = (VW - BOSS_BAR.w) / 2;
  const enraged = bossEnraged(b) && b.state !== 'dying';
  const color = enraged && Math.sin(G.frame * 0.25) > 0 ? '#ee6a44' : VERMILION;
  text('饕餮', VW / 2, BOSS_BAR.y - 16, 17);
  inkGauge(x, BOSS_BAR.y, BOSS_BAR.w, BOSS_BAR.h, { ratio: b.hp / BOSS.hp, trail: b.hpTrail / BOSS.hp, color });
}

// 登場時的大字名號（重試時 G.bossTitle 為 0，不再出現）
const BOSS_TITLE = { total: 230, delay: 60 };
function drawBossName() {
  if (G.bossTitle <= 0) return;
  const shown = BOSS_TITLE.total - G.bossTitle - BOSS_TITLE.delay;
  faded(Math.min(shown / 25, G.bossTitle / 40), () => {
    text('饕 餮', VW / 2, 50, 56);
    if (level.boss.epithet) text(level.boss.epithet, VW / 2, 92, CAPTION.size);
  });
}

// 效能顯示（` 鍵切換）：每秒格數、CPU 端每格繪製時間、實際渲染解析度、畫質等級
function drawPerf() {
  if (!G.showPerf) return;
  const s = Render3D.perf();
  const line = `FPS ${s.fps.toFixed(0)}  CPU ${s.cpu.toFixed(1)}ms  ${s.px[0]}x${s.px[1]}  Q${Render3D.quality}`;
  text(line, VW / 2, VH - 8, SMALL_TEXT, s.fps < 50 ? '#ff9a7a' : '#a8f0a0');
}
