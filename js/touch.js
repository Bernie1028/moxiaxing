'use strict';
// ===== 手機觸控操作：螢幕虛擬按鈕 → 模擬鍵盤按鍵（Input.down／Input.pressed） =====
// 左手：方向盤（滑動即可左右切換；點按走、按住自動疾行）；右手：躍、斬。
// 右上命數欄下方：暫停、音樂、畫質。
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
    border-radius: 50%; background: rgba(20,16,14,0.24); border: 2px solid rgba(241,232,210,0.5);
    color: rgba(241,232,210,0.9); font: 700 22px "${KAI_FONT}", "Kaiti TC", "STKaiti", serif; box-sizing: border-box; }
  .tbtn.on { background: rgba(232,160,90,0.55); border-color: rgba(255,230,190,0.9); }
  #t-dpad { left: calc(14px + env(safe-area-inset-left)); bottom: calc(16px + env(safe-area-inset-bottom));
    width: 168px; height: 84px; border-radius: 42px; justify-content: space-between; padding: 0 20px; font-size: 26px;
    background: radial-gradient(ellipse at center, rgba(244,236,218,0.16), rgba(20,16,14,0.22) 70%); }
  #t-dpad span { opacity: 0.55; }
  #t-dpad.left span:first-child, #t-dpad.right span:last-child { opacity: 1; color: #ffd9a8; }
  #t-dpad.run { border-color: rgba(255,200,130,0.95); box-shadow: 0 0 14px rgba(255,170,90,0.6); }
  /* 右手拇指扇形：以右下角內側為圓心、半徑約 132px 的弧上排列，
     「躍」在弧的低處（拇指自然停放、最常按），「斬」在弧的上方；兩者都離螢幕邊緣有距離，避免邊緣誤觸 */
  #t-jump { right: calc(100px + env(safe-area-inset-right)); bottom: calc(36px + env(safe-area-inset-bottom)); width: 88px; height: 88px; }
  #t-attack { right: calc(28px + env(safe-area-inset-right)); bottom: calc(107px + env(safe-area-inset-bottom)); width: 82px; height: 82px; }
  /* 躍、斬：行書（內嵌於 fonts.js），字放大到幾乎貼齊按鈕邊緣 */
  #t-jump, #t-attack { font-family: "${CALLI_FONT}", "Xingkai TC", "STXingkai", "Kaiti TC", serif; font-weight: 400; line-height: 1; padding: 0 0 3px; overflow: hidden; }
  #t-jump { font-size: 80px; }
  #t-attack { font-size: 74px; }
  /* 暫停／音樂／畫質：命數欄下方橫排，遠離右手拇指的操作區 */
  /* 小按鈕做成朱紅印章：和卷軸、水墨主題一致，不像系統按鈕 */
  .tsmall { top: calc(52px + env(safe-area-inset-top)); width: 40px; height: 40px; font-size: 13px; border-radius: 4px;
    background: rgba(160,40,30,0.78); border: 1.5px solid rgba(250,240,225,0.85); color: #f8efe0;
    box-shadow: inset 0 0 0 2px rgba(160,40,30,0.78), inset 0 0 0 3px rgba(250,240,225,0.5); }
  .tsmall.on { background: rgba(200,70,50,0.9); }
  /* 右上只常駐「暫停」與「卷」；點「卷」才往左展開音樂、畫質、滿版，平時不佔遊玩畫面 */
  #t-pause { right: calc(12px + env(safe-area-inset-right)); }
  #t-menu { right: calc(58px + env(safe-area-inset-right)); font-family: "${CALLI_FONT}", "Kaiti TC", serif; font-size: 24px; font-weight: 400; }
  #t-music { right: calc(104px + env(safe-area-inset-right)); }
  #t-quality { right: calc(150px + env(safe-area-inset-right)); }
  #t-music, #t-quality, #t-full { display: none; }
  body.tmenu-open #t-music, body.tmenu-open #t-quality, body.tmenu-open #t-full { display: flex; }
  #t-rotate { position: fixed; inset: 0; display: none; align-items: center; justify-content: center; text-align: center;
    background: rgba(7,8,13,0.92); color: #f1e8d2; font: 26px "${KAI_FONT}", "Kaiti TC", "STKaiti", serif; line-height: 1.6; pointer-events: auto; }
  @media (orientation: portrait) { body.touch-on #t-rotate { display: flex; } }
`;

// 按鈕 → 對應的鍵盤按鍵（沿用 core.js 的 KEYS 設定）
const TOUCH_BUTTONS = [
  { id: 't-jump', label: '躍', code: 'Space' },
  { id: 't-attack', label: '斬', code: 'KeyX' },
  { id: 't-pause', label: '暫停', code: 'KeyP', small: true },
  { id: 't-music', label: '音', code: 'KeyM', small: true },
  { id: 't-quality', label: '畫', code: 'KeyQ', small: true },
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

// 「卷」選單鈕：展開／收起音樂、畫質、滿版；選了其中一項就自動收起
const MENU_ITEMS = '#t-music, #t-quality, #t-full';
const MENU_CLOSE_MS = 200;
function bindMenu(menuEl) {
  const toggle = (open) => {
    document.body.classList.toggle('tmenu-open', open);
    menuEl.classList.toggle('on', open);
  };
  menuEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    toggle(!document.body.classList.contains('tmenu-open'));
    initAudio();
  });
  document.addEventListener('pointerup', (e) => {
    // 稍等一下再收起：「滿版」是在 click（pointerup 之後）才觸發，太早隱藏會收不到
    if (e.target.closest && e.target.closest(MENU_ITEMS)) setTimeout(() => toggle(false), MENU_CLOSE_MS);
  });
  touchResets.push(() => toggle(false));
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

// 方向盤：依手指在左半或右半決定方向，滑動即可切換，不必抬手。
// 多指時以最後按下的手指為準；那一指放開後改由還按著的手指接手。
// 點按走、按住自動疾行的判斷在 core.js（鍵盤、手把、觸控共用）
function bindDpad(el) {
  const DEAD = 0.1; // 中間不觸發的比例，避免抖動
  const RUN_ZONE = 0.3; // 離中心超過此比例（外圈）才開始疾行
  const RUN_EXIT = 0.18; // 已在疾行時，要退回比此比例更內側才降成走（避免拇指稍偏就突然減速）
  const fingers = new Map(); // pointerId → 最後的 clientX（依按下順序）
  const set = (dir) => {
    el.classList.toggle('left', dir < 0);
    el.classList.toggle('right', dir > 0);
    if (dir < 0) pressVirtual('ArrowLeft'); else releaseVirtual('ArrowLeft');
    if (dir > 0) pressVirtual('ArrowRight'); else releaseVirtual('ArrowRight');
  };
  const offset = (x) => {
    const r = el.getBoundingClientRect();
    return (x - r.left) / r.width - 0.5;
  };
  const refresh = () => {
    const xs = [...fingers.values()];
    if (!xs.length) {
      set(0);
      Input.touchRun = null;
      el.classList.remove('run');
      return;
    }
    const k = offset(xs[xs.length - 1]);
    set(Math.abs(k) < DEAD ? 0 : Math.sign(k));
    Input.touchRun = Math.abs(k) >= (Input.touchRun ? RUN_EXIT : RUN_ZONE);
    el.classList.toggle('run', Input.touchRun);
  };
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    fingers.delete(e.pointerId);
    fingers.set(e.pointerId, e.clientX);
    refresh();
    capture(el, e.pointerId);
    initAudio();
  });
  el.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, e.clientX);
    refresh();
  });
  const end = (e) => {
    if (!fingers.delete(e.pointerId)) return;
    if (e.type === 'pointerup') initAudio();
    refresh();
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => el.addEventListener(t, end));
  touchResets.push(() => {
    fingers.clear();
    set(0);
    Input.touchRun = null;
    el.classList.remove('run');
  });
}

// 標題、過關、遊戲結束畫面：輕觸畫面任何地方等同按 Enter
// （按鈕、「請轉橫向」遮罩、iOS 加入主畫面提示除外，點它們不會順便開始遊戲）
const NOT_SCREEN_TAP = '.tbtn, #t-rotate, #t-ios-hint';
function bindScreenTap() {
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    enableTouch();
    if (e.target.closest && e.target.closest(NOT_SCREEN_TAP)) return;
    if (G.state === 'title' || G.state === 'gameover' || G.state === 'clear') {
      pressVirtual('Enter');
      setTimeout(() => releaseVirtual('Enter'), 50);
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
  root.innerHTML = '<div id="t-dpad" class="tbtn"><span>◀</span><span>▶</span></div>'
    + TOUCH_BUTTONS.map((b) => `<div id="${b.id}" class="tbtn${b.small ? ' tsmall' : ''}">${b.label}</div>`).join('')
    + '<div id="t-menu" class="tbtn tsmall">卷</div>'
    + '<div id="t-rotate">請將手機轉為橫向<br>以獲得最佳遊玩體驗</div>';
  document.body.appendChild(root);
  bindDpad(document.getElementById('t-dpad'));
  TOUCH_BUTTONS.forEach((b) => bindButton(document.getElementById(b.id), b.code));
  bindJumpSlash(document.getElementById('t-jump'), document.getElementById('t-attack'));
  bindMenu(document.getElementById('t-menu'));
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  bindScreenTap();
  watchPortrait();
  window.addEventListener('blur', resetAllTouch);
  document.addEventListener('visibilitychange', () => { if (document.hidden) resetAllTouch(); });
  watchOtherInputs();
  if (TOUCH.coarse) enableTouch(); // 手機／平板預設觸控模式
}

buildTouchUI();
