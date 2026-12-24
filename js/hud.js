'use strict';
// ===== 介面（畫在 3D 畫面上方的 2D 透明畫布）：卷軸面板、文字、血條、魔王名號、標題 =====
const INK = '#2a2622';
const OUTLINE = '#141218';
// 字型（內嵌於 fonts.js）：大字用行書、小字用楷書（好辨識）；載入前或缺字時退回系統字型
const TITLE_FONT = '"' + CALLI_FONT + '","Xingkai TC","Xingkai SC","STXingkai","華文行楷","Kaiti TC","STKaiti","KaiTi",serif';
const FONT = '"' + KAI_FONT + '","Kaiti TC","STKaiti","BiauKai","DFKai-SB","KaiTi","Songti TC","PMingLiU",serif';
const BIG_TEXT = 14; // 字級達此值以上自動改用行書（標題、章節名、暫停、勝敗等）

const U = () => screen.height / VH;
const PAPER = 'rgba(244,236,218,0.9)';
const VERMILION = '#b8432f';
const MOONLIT = '#f1e8d2';
const DIM = '#b9b0a0';
const EMBER = '#ffcf7a';

function text(str, x, y, size, color = MOONLIT, align = 'left', weight = 700, halo = 'rgba(8,10,18,0.85)', font = size >= BIG_TEXT ? TITLE_FONT : FONT) {
  const u = U();
  // 行書不做模擬加粗（筆畫會糊在一起）；楷書維持粗體以便在畫面上辨識
  const w = font === TITLE_FONT ? 400 : weight;
  sctx.font = `${w} ${size * u}px ${font}`;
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
  sctx.fillStyle = 'rgba(42,38,34,0.35)';
  sctx.fillRect(x * u, (y + h - 1) * u, w * u, u);
  scrollRoller(x - 4, y - 2, h + 4);
  scrollRoller(x + w, y - 2, h + 4);
}

// 卷軸兩端的木質軸頭：深木色、上下凸出、帶一道高光
function scrollRoller(x, y, h) {
  const u = U();
  sctx.fillStyle = '#4a2e1c';
  sctx.fillRect(x * u, y * u, 4 * u, h * u);
  sctx.fillStyle = 'rgba(255,214,160,0.45)';
  sctx.fillRect((x + 1) * u, (y + 1) * u, 1 * u, (h - 2) * u);
  sctx.fillStyle = '#2a1a10';
  sctx.fillRect((x - 0.5) * u, y * u, 5 * u, 1.2 * u);
  sctx.fillRect((x - 0.5) * u, (y + h - 1.2) * u, 5 * u, 1.2 * u);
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

// 直式卷軸上下的橫向木軸
function hRoller(x, y, w) {
  const u = U();
  sctx.fillStyle = '#4a2e1c';
  sctx.fillRect(x * u, y * u, w * u, 3 * u);
  sctx.fillStyle = 'rgba(255,214,160,0.45)';
  sctx.fillRect((x + 1) * u, (y + 0.8) * u, (w - 2) * u, 0.8 * u);
  sctx.fillStyle = '#2a1a10';
  sctx.fillRect((x - 1) * u, (y - 0.3) * u, 1.4 * u, 3.6 * u);
  sctx.fillRect((x + w - 0.4) * u, (y - 0.3) * u, 1.4 * u, 3.6 * u);
}

// 血條（參考元祖洛克人的直式一格一格，由下往上填）：做成直式小卷軸——紙底、上下木軸、墨色格子，
// 頂端蓋一枚「氣」字印；低於 LOW_HP 轉朱紅並閃爍
const HP_TICK = 2.4; // 每格高度（含間隔）
const HP_W = 8;
function drawHealthBar(x, y) {
  const p = G.player;
  if (!p) return;
  const u = U();
  const h = HEALTH.max * HP_TICK + 2;
  sctx.fillStyle = PAPER;
  sctx.fillRect(x * u, y * u, HP_W * u, h * u);
  hRoller(x - 1, y - 3, HP_W + 2);
  hRoller(x - 1, y + h, HP_W + 2);
  const low = p.hp <= LOW_HP;
  const blinkOff = low && Math.floor(G.frame / 8) % 2 === 1;
  for (let i = 0; i < HEALTH.max; i++) {
    const ty = y + h - 1 - (i + 1) * HP_TICK;
    const filled = i < p.hp;
    sctx.fillStyle = !filled ? 'rgba(42,38,34,0.12)' : low ? (blinkOff ? '#e0745a' : VERMILION) : INK;
    sctx.fillRect((x + 1.5) * u, (ty + 0.5) * u, (HP_W - 3) * u, (HP_TICK - 0.8) * u);
  }
  seal('氣', x + HP_W / 2, y - 10.5, 12);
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

function drawHUD() {
  for (const p of G.popups) {
    const s = Render3D.project(p.x, p.y); // 世界座標經 3D 鏡頭投影到畫面
    sctx.globalAlpha = clamp(p.life / 20, 0, 1);
    // 米白字＋粗墨邊：命中處的光暈再亮也看得清分數
    text(p.text, s.x, s.y, 11, p.text === '1UP' ? '#9ff0a0' : MOONLIT, 'center', 700, 'rgba(12,10,14,0.95)');
    sctx.globalAlpha = 1;
  }
  drawPerf();
  if (G.state === 'title') { drawTitle(); return; }
  drawBossBar();
  drawBossTitle();
  const L = SAFE.l; // 避開瀏海／動態島
  const R = VW - SAFE.r;
  drawHealthBar(L + 12, 44);
  panel(L + 10, 7, 114, 18);
  coinIcon(L + 21, 16, 5);
  text(`× ${G.emberCount}`, L + 30, 16.5, 10, INK, 'left', 700, null);
  text(String(G.score).padStart(6, '0'), L + 118, 16.5, 10, VERMILION, 'right', 700, null);
  panel(VW / 2 - 32, 7, 64, 18);
  text(`時辰 ${Math.ceil(G.time)}`, VW / 2, 16.5, 10, G.time < 60 ? VERMILION : INK, 'center', 700, null);
  panel(R - 72, 7, 62, 18);
  hatIcon(R - 58, 16.5);
  text(`× ${Math.max(0, G.lives)}`, R - 46, 16.5, 10, INK, 'left', 700, null);
  drawChain(L);
  if (G.toast) {
    sctx.globalAlpha = clamp(G.toast.life / 30, 0, 1);
    text(G.toast.text, VW / 2, 62, 16, MOONLIT, 'center', 700);
    sctx.globalAlpha = 1;
  }
  drawOverlay();
}

// 連擊數：血條右側，命中時數字放大一下；下方墨線是剩餘時間，走完就中斷
function drawChain(left) {
  const { n, t, pop } = G.chain;
  if (n < CHAIN.showFrom || G.state !== 'play') return;
  const u = U();
  const x = left + 34;
  const size = 24 + (n >= CHAIN.bonusCap ? 4 : 0) + pop * 0.9;
  sctx.globalAlpha = clamp(t / 30, 0, 1);
  text(String(n), x, 60, size, n >= CHAIN.bonusCap ? '#ff9a5a' : EMBER, 'left', 700, 'rgba(12,10,14,0.95)');
  text('連斬', x + 6 + size * 0.55 * String(n).length, 63, 14, MOONLIT, 'left', 700, 'rgba(12,10,14,0.95)');
  sctx.fillStyle = VERMILION;
  sctx.fillRect(x * u, 76 * u, 44 * (t / CHAIN.window) * u, 1.6 * u);
  sctx.globalAlpha = 1;
}

// 效能顯示（` 鍵切換）：每秒格數、CPU 端每格繪製時間、實際渲染解析度、畫質等級
function drawPerf() {
  if (!G.showPerf) return;
  const s = Render3D.perf();
  const line = `FPS ${s.fps.toFixed(0)}  CPU ${s.cpu.toFixed(1)}ms  ${s.px[0]}x${s.px[1]}  Q${Render3D.quality}`;
  text(line, VW / 2, VH - 8, 8, s.fps < 50 ? '#ff9a7a' : '#a8f0a0', 'center', 600);
}

function wash(alpha) {
  sctx.fillStyle = `rgba(8,10,18,${alpha})`;
  sctx.fillRect(0, 0, screen.width, screen.height);
}

const PAUSE_W = 140; // 暫停卷軸寬度

// 依操作方式切換提示文字（觸控裝置顯示觸控說法）
const hint = (keys, touch) => (typeof TOUCH !== 'undefined' && TOUCH.active ? touch : keys);

function drawOverlay() {
  const blink = Math.floor(G.frame / 30) % 2 === 0;
  if (G.state === 'paused') {
    // 暫停：置中展開一幅卷軸，墨字寫在紙上、蓋朱印（和 HUD 面板同一套語彙）
    wash(0.45);
    panel(VW / 2 - PAUSE_W / 2, VH / 2 - 30, PAUSE_W, 56);
    text('暫　停', VW / 2, VH / 2 - 10, 26, INK, 'center', 700, null);
    seal('停', VW / 2 + 40, VH / 2 - 4, 12);
    text(hint('按 P／Esc 繼續', '點「暫停」繼續'), VW / 2, VH / 2 + 15, 9, INK, 'center', 600, null);
  } else if (G.state === 'gameover') {
    wash(Math.min(0.75, G.stateTimer / 60));
    text('勝敗乃兵家常事', VW / 2, VH / 2 - 18, 24, MOONLIT, 'center');
    text('大俠請重新來過', VW / 2, VH / 2 + 8, 11, EMBER, 'center', 700);
    text(`分數 ${G.score}　銅錢 ${G.emberCount}`, VW / 2, VH / 2 + 28, 9, DIM, 'center', 500);
    if (G.stateTimer <= RESULT_READY) return;
    if (blink) text(hint('Enter／空白鍵 從最近的驛站接關　Esc 回到標題', '輕觸畫面 從最近的驛站接關　「暫停」回到標題'), VW / 2, VH / 2 + 46, 9, MOONLIT, 'center', 600);
    text('接關：分數減半，評等最高為乙', VW / 2, VH / 2 + 60, 8.5, DIM, 'center', 500);
  } else if (G.state === 'clear' && G.stateTimer > 50) {
    wash(Math.min(0.55, (G.stateTimer - 50) / 80));
    text('第一章　楓林晚照', VW / 2, VH / 2 - 40, 12, DIM, 'center', 600);
    text('劍 塚 得 劍', VW / 2, VH / 2 - 18, 26, MOONLIT, 'center');
    seal('過', VW / 2 + 82, VH / 2 - 18, 18);
    text(`銅錢 ${G.emberCount} / ${G.totalEmbers}`, VW / 2, VH / 2 + 8, 10, MOONLIT, 'center', 500);
    text(`分數 ${G.score}`, VW / 2, VH / 2 + 22, 10, EMBER, 'center', 700);
    drawResult();
    if (G.time > 0 && G.stateTimer > 60) text(hint('按 Enter 略過', '輕觸畫面略過'), VW / 2, VH / 2 + 84, 8.5, DIM, 'center', 500);
    if (resultReady() && blink) text(hint('Enter／空白鍵 再戰一回　Esc 回到標題', '輕觸畫面 再戰一回　「暫停」回到標題'), VW / 2, VH / 2 + 84, 9, MOONLIT, 'center', 600);
  }
}

// 過關評等（甲乙丙印章）、用時與受傷、各項得分與下一級提示、最佳紀錄
function drawResult() {
  const r = G.result;
  if (!r) return;
  seal(r.grade, VW / 2 - 92, VH / 2 + 15, 26);
  text(`用時 ${formatTime(r.sec)}　受傷 ${r.hurts} 次　失手 ${r.deaths} 次`, VW / 2, VH / 2 + 36, 9.5, MOONLIT, 'center', 500);
  const marks = partMarks(r.parts);
  text(r.hint ? `${marks}　｜　${r.hint}` : marks, VW / 2, VH / 2 + 51, 9.5, r.hint ? EMBER : MOONLIT, 'center', 600);
  if (!r.saved) return;
  const mark = (flag) => (flag ? '（新紀錄）' : '');
  text(`最佳分數 ${r.best.bestScore}${mark(r.newScore)}　最快 ${formatTime(r.best.bestTime)}${mark(r.newTime)}`, VW / 2, VH / 2 + 66, 9.5, r.newScore || r.newTime ? EMBER : DIM, 'center', 600);
}

const TOUCH_TITLE_LINES = [
  '◀ ▶ 輕按走、按到外圈疾行（可滑動換向）',
  '「躍」輕功，長按跳更高　「斬」連按三段',
  '按著「躍」滑到「斬」，可邊跳邊斬',
  '斬殺或踏頂擊退妖邪　頂朱紅方塊得銅錢',
];

function drawTitle() {
  const g = sctx.createLinearGradient(0, 0, 0, screen.height);
  g.addColorStop(0, 'rgba(30,20,16,0.3)');
  g.addColorStop(0.5, 'rgba(30,20,16,0)');
  g.addColorStop(1, 'rgba(30,20,16,0.45)');
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, screen.width, screen.height);
  text('墨俠行', VW / 2, 78, 54, MOONLIT, 'center', 700, 'rgba(8,10,18,0.85)', TITLE_FONT);
  seal('俠', VW / 2 + 98, 90, 20);
  text('— 第一章　楓林晚照 —', VW / 2, 116, 11, DIM, 'center', 600);
  const record = recordSummary();
  if (record) text(record, VW / 2, 134, 9, MOONLIT, 'center', 600);
  if (Math.floor(G.frame / 30) % 2 === 0) text(hint('按 Enter／空白鍵 啟程', '輕觸畫面 啟程'), VW / 2, 176, 13, EMBER, 'center', 700);
  if (hint(false, true)) {
    // 觸控模式：說明限制在左下方向鍵與右下「躍」「斬」之間的寬度內，分成短行，不被按鈕蓋住
    TOUCH_TITLE_LINES.forEach((line, i) => text(line, VW / 2, 194 + i * 13, 8.5, MOONLIT, 'center', 600));
    return;
  }
  text('← →／A D 點按走、按住疾行　空白／Z／↑ 輕功（長按跳更高）　X／J 連按三段斬', VW / 2, 229, 8.5, MOONLIT, 'center', 600);
  text('斬殺或踏頂擊退妖邪　頂朱紅方塊得銅錢　P 暫停　M 音樂　Q 畫質', VW / 2, 245, 8.5, MOONLIT, 'center', 600);
}

// ---------- HUD：血條、登場名號 ----------
function drawBossBar() {
  const b = G.boss;
  if (!b || !G.bossStarted || b.state === 'dead' || b.state === 'dormant') return;
  const u = U();
  const w = 200;
  const x = (VW - w) / 2; // 依畫面寬度置中
  const y = 250;
  // 名號：和血條左緣對齊，前面一枚「凶」字小印，和血條框之間留空隙（名號用楷書：小字行書難認）
  seal('凶', x + 4, y - 16, 10);
  text('凶獸・饕餮', x + 12, y - 15.5, 13, MOONLIT, 'left', 700, 'rgba(8,10,18,0.85)', FONT);
  // 血條外框：米白雙線，呼應卷軸面板
  sctx.fillStyle = 'rgba(244,236,218,0.85)';
  sctx.fillRect((x - 4) * u, (y - 4) * u, (w + 8) * u, 13 * u);
  sctx.fillStyle = OUTLINE;
  sctx.fillRect((x - 3) * u, (y - 3) * u, (w + 6) * u, 11 * u);
  sctx.fillStyle = 'rgba(244,236,218,0.5)';
  sctx.fillRect((x - 2) * u, (y - 2) * u, (w + 4) * u, 9 * u);
  sctx.fillStyle = OUTLINE;
  sctx.fillRect((x - 1.5) * u, (y - 1.5) * u, (w + 3) * u, 8 * u);
  sctx.fillStyle = '#2a2026';
  sctx.fillRect(x * u, y * u, w * u, 5 * u);
  sctx.fillStyle = '#f1e8d2';
  sctx.fillRect(x * u, y * u, (w * b.hpTrail / BOSS.hp) * u, 5 * u);
  const enraged = bossEnraged(b) && b.state !== 'dying';
  const pulse = enraged ? 0.75 + 0.25 * Math.sin(G.frame * 0.25) : 1;
  sctx.fillStyle = enraged ? `rgba(230,60,40,${pulse.toFixed(2)})` : '#b8432f';
  sctx.fillRect(x * u, y * u, (w * b.hp / BOSS.hp) * u, 5 * u);
  sctx.fillStyle = 'rgba(255,255,255,0.25)';
  sctx.fillRect(x * u, y * u, (w * b.hp / BOSS.hp) * u, u);
}

function drawBossTitle() {
  if (G.bossTitle <= 0) return;
  const elapsed = 230 - G.bossTitle;
  if (elapsed < 60) return;
  const a = clamp(Math.min((elapsed - 60) / 25, G.bossTitle / 40), 0, 1);
  sctx.globalAlpha = a;
  text('饕　餮', VW / 2, 98, 52, MOONLIT, 'center', 700, 'rgba(8,10,18,0.9)', TITLE_FONT);
  seal('凶', VW / 2 + 74, 112, 18);
  text('山海經・羊身人面　其目在腋下　虎齒人爪', VW / 2, 132, 9.5, DIM, 'center', 600);
  sctx.globalAlpha = 1;
}
