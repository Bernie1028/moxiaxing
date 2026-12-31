'use strict';
// ===== 手機觸控操作：螢幕虛擬按鈕 → 模擬鍵盤按鍵（Input.down／Input.pressed） =====
// 左手：按在左半邊任何位置，就以那裡為中心推動（輕推走、推遠疾行）；右手：躍、斬。右上：暫停。
// 只有觸控裝置（或第一次被觸碰時）才顯示，桌機不受影響。

const TOUCH = {
  coarse: window.matchMedia ? window.matchMedia('(pointer: coarse)').matches : false,
  active: false, // 是否顯示觸控按鈕（介面提示文字也依此切換）
};

const TOUCH_CSS = `
  body.touch-on, body.touch-on * { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
  body.touch-on { touch-action: none; }
  #touch { position: fixed; inset: 0; pointer-events: none; display: none; z-index: 5;
    padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }
  body.touch-on #touch { display: block; }
  .tbtn { position: absolute; pointer-events: auto; touch-action: none; display: flex; align-items: center; justify-content: center;
    box-sizing: border-box; color: rgba(241,232,210,0.72); text-shadow: 0 0 6px rgba(8,10,18,0.85), 0 0 2px rgba(8,10,18,0.9); }
  .tbtn.on { color: #ffcf7a; transform: scale(0.93); }
  /* 左半邊整塊都是移動區；平常看不見，按下時才在手指處出現一圈淡墨 */
  #t-move { position: absolute; left: 0; top: 22%; bottom: 0; width: 46%; pointer-events: auto; touch-action: none; }
  #t-ring, #t-knob { position: fixed; border-radius: 50%; transform: translate(-50%, -50%); pointer-events: none; opacity: 0; transition: opacity 0.15s; }
  #t-ring { width: 104px; height: 104px; box-sizing: border-box; border: 2px solid rgba(241,232,210,0.45); background: rgba(20,16,14,0.12); }
  #t-knob { width: 42px; height: 42px; background: rgba(241,232,210,0.55); }
  #touch.moving #t-ring, #touch.moving #t-knob { opacity: 1; }
  #touch.running #t-knob { background: rgba(255,207,122,0.8); }
  /* 右手拇指扇形：「躍」在弧的低處（拇指自然停放、最常按），「斬」在弧的上方；
     沒有外框，但可按的圓形範圍不變，且離螢幕邊緣有距離，避免邊緣誤觸 */
  #t-jump, #t-attack { border-radius: 50%; font-family: "${CALLI_FONT}", "Xingkai TC", "STXingkai", "Kaiti TC", serif; font-weight: 400; line-height: 1; padding: 0 0 3px; }
  #t-jump { right: calc(100px + env(safe-area-inset-right)); bottom: calc(36px + env(safe-area-inset-bottom)); width: 88px; height: 88px; font-size: 80px; }
  #t-attack { right: calc(28px + env(safe-area-inset-right)); bottom: calc(107px + env(safe-area-inset-bottom)); width: 82px; height: 82px; font-size: 74px; }
  /* 墨氣滿：「斬」轉金色，按住放墨斬 */
  body[data-ink=full] #t-attack { color: #ffcf7a; }
  #t-pause { right: calc(8px + env(safe-area-inset-right)); top: calc(6px + env(safe-area-inset-top)); width: 48px; height: 48px; }
  #t-pause::before { content: ''; width: 5px; height: 18px; border: solid rgba(241,232,210,0.72); border-width: 0 5px; filter: drop-shadow(0 0 2px rgba(8,10,18,0.9)); }
  #t-home { right: calc(14px + env(safe-area-inset-right)); top: calc(8px + env(safe-area-inset-top)); height: 48px; padding: 0 10px;
    font: 700 16px "${KAI_FONT}", "Kaiti TC", "STKaiti", serif; }
  /* 依目前畫面切換：遊玩中只有移動、躍、斬、暫停；其他畫面只有「回標題」。
     用透明而不是移除，按著的手指才不會在切換畫面時失去追蹤 */
  body:not([data-state=play]):not([data-state=dying]) :is(#t-move, #t-ring, #t-knob, #t-jump, #t-attack, #t-pause) { opacity: 0; pointer-events: none; }
  body[data-story=hold] :is(#t-move, #t-ring, #t-knob, #t-jump, #t-attack) { opacity: 0; pointer-events: none; }
  body:is([data-state=title], [data-state=play], [data-state=dying]) #t-home { display: none; }
  /* 情境教學（hints.js）：需要用到的按鈕發亮 */
  body[data-hint=jump] #t-jump, body:is([data-hint=slash], [data-hint=burst], [data-hint=rope]) #t-attack { color: #ffcf7a; animation: t-glow 0.9s ease-in-out infinite alternate; }
  body[data-hint=move][data-state=play] :is(#t-ring, #t-knob) { opacity: 1; }
  body[data-hint=move] #touch:not(.moving) #t-knob { animation: t-slide 1.4s ease-in-out infinite alternate; }
  @keyframes t-glow { to { text-shadow: 0 0 18px #ff9a4a, 0 0 6px #ff9a4a; } }
  @keyframes t-slide { from { margin-left: -30px; } to { margin-left: 30px; } }
  #t-rotate { position: fixed; inset: 0; display: none; align-items: center; justify-content: center; text-align: center;
    background: rgba(7,8,13,0.92); color: #f1e8d2; font: 26px "${KAI_FONT}", "Kaiti TC", "STKaiti", serif; line-height: 1.6; pointer-events: auto; }
  @media (orientation: portrait) { body.touch-on #t-rotate { display: flex; } }
`;

// 按鈕 → 對應的鍵盤按鍵（沿用 core.js 的 KEYS 設定）
const TOUCH_BUTTONS = [
  { id: 't-jump', label: '躍', code: 'Space' },
  { id: 't-attack', label: '斬', code: 'KeyX' },
  { id: 't-pause', label: '', code: 'KeyP' },
  { id: 't-home', label: '回標題', code: 'KeyT' },
];

// 鎖定手指：手指滑出按鈕外仍算同一顆按鈕。指標已失效時瀏覽器會丟例外，不能讓它中斷按鍵處理
function capture(el, pointerId) {
  try {
    el.setPointerCapture(pointerId);
  } catch (err) {
    // 指標已不存在（例如極快的點擊），略過鎖定即可
  }
}

function pressVirtual(code) {
  if (!Input.down[code]) Input.pressed[code] = true;
  Input.down[code] = true;
}

function releaseVirtual(code) {
  Input.down[code] = false;
}

// 所有觸控控制項的「全部放開」：切到背景、失焦、系統手勢打斷時呼叫，避免按鍵卡住
const touchResets = [];
function resetAllTouch() { touchResets.forEach((fn) => fn()); }

// 一般按鈕：支援多指同時按，任何一指放開前都維持按下。
// 失去鎖定（lostpointercapture）也視同放開，避免漏收 pointerup 時永遠卡在按下狀態
function bindButton(el, code) {
  const fingers = new Set();
  const down = (e) => {
    e.preventDefault();
    fingers.add(e.pointerId);
    el.classList.add('on');
    pressVirtual(code);
    capture(el, e.pointerId);
    initAudio();
  };
  const up = (e) => {
    fingers.delete(e.pointerId);
    if (e.type === 'pointerup') initAudio(); // iOS 部分版本要在放開手勢中才能喚醒音效
    if (fingers.size) return;
    el.classList.remove('on');
    releaseVirtual(code);
  };
  el.addEventListener('pointerdown', down);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => el.addEventListener(t, up));
  touchResets.push(() => {
    fingers.clear();
    el.classList.remove('on');
    releaseVirtual(code);
  });
}

// 一指跳斬：按著「躍」的手指滑進「斬」時出一刀，跳鍵維持按住（長按跳不中斷）；
// 滑出「斬」再滑進來可以再斬。從「斬」滑回「躍」不會觸發跳，避免誤跳
const SLASH_TAP_MS = 60;
function bindJumpSlash(jumpEl, attackEl) {
  const inside = new Map(); // pointerId → 是否已在「斬」範圍內
  // 按鈕是圓形：以圓心距離判斷，手指在兩顆鈕之間的空隙不會誤觸
  const within = (el, e) => {
    const r = el.getBoundingClientRect();
    return Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) <= r.width / 2;
  };
  jumpEl.addEventListener('pointerdown', (e) => inside.set(e.pointerId, false));
  jumpEl.addEventListener('pointermove', (e) => {
    if (!inside.has(e.pointerId)) return;
    const now = within(attackEl, e);
    if (now && !inside.get(e.pointerId)) {
      pressVirtual('KeyX');
      attackEl.classList.add('on');
      setTimeout(() => { releaseVirtual('KeyX'); attackEl.classList.remove('on'); }, SLASH_TAP_MS);
    }
    inside.set(e.pointerId, now);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => jumpEl.addEventListener(t, (e) => inside.delete(e.pointerId)));
  touchResets.push(() => inside.clear());
}

// 浮動方向盤：手指按下的地方就是中心，左右推動決定方向；推得夠遠就疾行。
// 推超過 follow 時中心會跟著手指走，回頭只要推一小段，不必滑回原點。
// 多指時以最後按下的手指為準；那一指放開後改由還按著的手指接手
const STICK = { dead: 7, run: 30, runExit: 18, follow: 44 }; // CSS 像素
const STICK_REST = { x: 104, bottom: 100 }; // 教學時顯示在左下的位置
function bindStick(zone, root) {
  const ring = document.getElementById('t-ring');
  const knob = document.getElementById('t-knob');
  const fingers = new Map(); // pointerId → { x0, y0, x }（依按下順序）
  const place = (el, x, y) => { el.style.left = `${x}px`; el.style.top = `${y}px`; };
  const rest = () => [ring, knob].forEach((el) => {
    el.style.left = `calc(${STICK_REST.x}px + env(safe-area-inset-left))`;
    el.style.top = `calc(100% - ${STICK_REST.bottom}px)`;
  });
  const press = (dir) => {
    if (dir < 0) pressVirtual('ArrowLeft'); else releaseVirtual('ArrowLeft');
    if (dir > 0) pressVirtual('ArrowRight'); else releaseVirtual('ArrowRight');
  };
  const refresh = () => {
    const f = [...fingers.values()].pop();
    const dx = f ? f.x - f.x0 : 0;
    press(Math.abs(dx) < STICK.dead ? 0 : Math.sign(dx));
    Input.touchRun = f ? Math.abs(dx) >= (Input.touchRun ? STICK.runExit : STICK.run) : null;
    root.classList.toggle('moving', !!f);
    root.classList.toggle('running', !!Input.touchRun);
    if (!f) { rest(); return; }
    place(ring, f.x0, f.y0);
    place(knob, f.x, f.y0);
  };
  zone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    fingers.delete(e.pointerId);
    fingers.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX });
    refresh();
    capture(zone, e.pointerId);
    initAudio();
  });
  zone.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const x0 = clamp(f.x0, e.clientX - STICK.follow, e.clientX + STICK.follow);
    fingers.set(e.pointerId, { ...f, x0, x: e.clientX });
    refresh();
  });
  const end = (e) => {
    if (!fingers.delete(e.pointerId)) return;
    if (e.type === 'pointerup') initAudio();
    refresh();
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => zone.addEventListener(t, end));
  touchResets.push(() => { fingers.clear(); refresh(); });
  rest();
}

const TAP_STATES = new Set(['title', 'paused', 'gameover', 'clear']);
// 標題、暫停、過關、遊戲結束畫面：輕觸（或用滑鼠點）畫面任何地方等同按 Enter
// （按鈕、「請轉橫向」遮罩、iOS 加入主畫面提示除外，點它們不會順便開始遊戲）
const NOT_SCREEN_TAP = '.tbtn, #t-rotate, #t-ios-hint';
// 標題畫面點左右兩側、且那一側有章節可換時：換章而不是開始
const BROWSE_EDGE = 0.22; // 佔畫面寬度的比例
function tapCode(e) {
  const k = e.clientX / window.innerWidth;
  const dir = k < BROWSE_EDGE ? -1 : k > 1 - BROWSE_EDGE ? 1 : 0;
  if (G.state !== 'title' || !dir || !chapterBeside(dir)) return 'Enter';
  return dir < 0 ? 'ArrowLeft' : 'ArrowRight';
}

function bindScreenTap() {
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') enableTouch();
    if (e.target.closest && e.target.closest(NOT_SCREEN_TAP)) return;
    if (TAP_STATES.has(G.state) || storyHolding()) {
      const code = tapCode(e);
      pressVirtual(code);
      setTimeout(() => releaseVirtual(code), 50);
      initAudio();
    }
  });
}

// 觸控模式下轉成直向：遊戲被遮罩蓋住、按鈕也點不到，所以自動暫停
function watchPortrait() {
  const portrait = window.matchMedia('(orientation: portrait)');
  const check = () => { if (TOUCH.active && portrait.matches) autoPause(); };
  if (portrait.addEventListener) portrait.addEventListener('change', check);
  else portrait.addListener(check); // 舊版 Safari
}

function enableTouch() {
  if (TOUCH.active) return;
  TOUCH.active = true;
  document.body.classList.add('touch-on');
}

function disableTouch() {
  if (!TOUCH.active) return;
  TOUCH.active = false;
  document.body.classList.remove('touch-on');
}

// ---------- 自動切換：依「最後使用的輸入」決定觸控模式或鍵盤／手把模式 ----------
const PAD_AXIS = 0.4;
const PAD_POLL_MS = 250;

function padInUse() {
  const pads = navigator.getGamepads ? Array.from(navigator.getGamepads() || []) : [];
  return pads.some((gp) => gp && (gp.buttons.some((b) => b.pressed) || gp.axes.some((a) => Math.abs(a) > PAD_AXIS)));
}

function watchOtherInputs() {
  // 實體鍵盤：一按就切回鍵盤模式（觸控按鈕只改 Input，不會觸發 keydown）
  window.addEventListener('keydown', disableTouch);
  // 手把：沒有輸入事件，只能定時檢查
  setInterval(() => { if (TOUCH.active && padInUse()) disableTouch(); }, PAD_POLL_MS);
}

function buildTouchUI() {
  const style = document.createElement('style');
  style.textContent = TOUCH_CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.id = 'touch';
  root.innerHTML = '<div id="t-move"></div><div id="t-ring"></div><div id="t-knob"></div>'
    + TOUCH_BUTTONS.map((b) => `<div id="${b.id}" class="tbtn">${b.label}</div>`).join('')
    + '<div id="t-rotate">請將手機轉為橫向<br>以獲得最佳遊玩體驗</div>';
  document.body.appendChild(root);
  bindStick(document.getElementById('t-move'), root);
  TOUCH_BUTTONS.forEach((b) => bindButton(document.getElementById(b.id), b.code));
  bindJumpSlash(document.getElementById('t-jump'), document.getElementById('t-attack'));
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  bindScreenTap();
  watchPortrait();
  window.addEventListener('blur', resetAllTouch);
  document.addEventListener('visibilitychange', () => { if (document.hidden) resetAllTouch(); });
  watchOtherInputs();
  if (TOUCH.coarse) enableTouch(); // 手機／平板預設觸控模式
}

buildTouchUI();
