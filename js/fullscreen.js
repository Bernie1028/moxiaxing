'use strict';
// ===== 手機全螢幕 =====
// Android：瀏覽器只在「放開手指」（pointerup／touchend／click）時認定為使用者操作，
//   在按下時要求全螢幕常被拒絕；因此改在放開時要求，並提供「滿版」按鈕可隨時重試。
// iOS Safari：iPhone 不支援網頁全螢幕，改提示「加入主畫面」，從主畫面開啟即為全螢幕。
// 注意：main.js 宣告了全域 const screen（介面畫布），這裡必須用 window.screen

const FS = {
  root: document.documentElement,
  autoTried: false, // 只在開始遊戲那一下自動要求一次；玩家自己退出全螢幕後不再強迫
  // iPadOS 會偽裝成 Mac，所以用「Mac＋觸控」判斷；UA 含 Android 時一定不是 iOS
  isIOS: !/Android/i.test(navigator.userAgent)
    && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)),
  standalone: window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches),
};
const HINT_KEY = 'moxiaxing.iosHintClosed';

const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
const fsSupported = () => !!(FS.root.requestFullscreen || FS.root.webkitRequestFullscreen);

function lockLandscape() {
  const o = window.screen.orientation;
  if (o && o.lock) o.lock('landscape').catch(() => {});
}

// 必須在 pointerup／click 等「放開」事件裡呼叫
function enterFullscreen() {
  if (fsElement()) return;
  try {
    if (FS.root.requestFullscreen) {
      FS.root.requestFullscreen({ navigationUI: 'hide' }).then(lockLandscape).catch((err) => console.warn('全螢幕被拒絕：', err));
    } else if (FS.root.webkitRequestFullscreen) {
      FS.root.webkitRequestFullscreen();
      lockLandscape();
    }
  } catch (err) {
    console.warn('全螢幕失敗：', err);
  }
}

function exitFullscreen() {
  if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
  else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
}

// ---------- iOS：加入主畫面提示 ----------
function hintClosed() {
  try { return window.localStorage.getItem(HINT_KEY) === '1'; } catch (err) { return false; }
}

function showIOSHint(force) {
  const el = document.getElementById('t-ios-hint');
  if (!el || FS.standalone || (!force && hintClosed())) return;
  el.style.display = 'flex';
}

function closeIOSHint() {
  const el = document.getElementById('t-ios-hint');
  if (el) el.style.display = 'none';
  try { window.localStorage.setItem(HINT_KEY, '1'); } catch (err) { /* 無痕模式：只是不記住 */ }
}

const FS_CSS = `
  #t-full { right: calc(150px + env(safe-area-inset-right)); }
  #t-ios-hint { position: fixed; left: 50%; top: calc(12px + env(safe-area-inset-top)); transform: translateX(-50%);
    display: none; align-items: center; gap: 10px; max-width: 86vw; padding: 8px 12px; border-radius: 10px;
    background: rgba(20,16,14,0.85); border: 1px solid rgba(241,232,210,0.5); color: #f1e8d2; pointer-events: auto;
    font: 14px/1.5 "Kaiti TC", "STKaiti", serif; z-index: 6; }
  #t-ios-hint b { color: #ffcf7a; font-weight: 400; }
  #t-ios-close { flex: none; width: 28px; height: 28px; border-radius: 50%; border: 1px solid rgba(241,232,210,0.5);
    display: flex; align-items: center; justify-content: center; }
`;

function buildFullscreenUI() {
  const root = document.getElementById('touch');
  if (!root) return;
  const style = document.createElement('style');
  style.textContent = FS_CSS;
  document.head.appendChild(style);
  // 「滿版」按鈕：Android 進出全螢幕；iOS 顯示加入主畫面的說明
  const needsHomeScreen = FS.isIOS && !FS.standalone && !fsSupported(); // iPhone Safari：不支援網頁全螢幕
  if (fsSupported() || needsHomeScreen) {
    const btn = document.createElement('div');
    btn.id = 't-full';
    btn.className = 'tbtn tsmall';
    btn.textContent = '滿版';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (!fsSupported()) { showIOSHint(true); return; }
      if (fsElement()) exitFullscreen(); else enterFullscreen();
    });
    root.appendChild(btn);
  }
  if (needsHomeScreen) {
    const hint = document.createElement('div');
    hint.id = 't-ios-hint';
    hint.innerHTML = '<span>iPhone 的 Safari 不支援網頁全螢幕：點下方 <b>分享</b> → <b>加入主畫面</b>，從主畫面開啟即可全螢幕遊玩</span><span id="t-ios-close">✕</span>';
    hint.querySelector('#t-ios-close').addEventListener('click', closeIOSHint);
    root.appendChild(hint);
    showIOSHint(false);
  }
  // 開始遊戲那一下（手指放開時）自動要求全螢幕一次
  document.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || FS.autoTried || !fsSupported()) return;
    if (e.target.closest && e.target.closest('#t-full, #t-ios-hint')) return;
    FS.autoTried = true;
    enterFullscreen();
  });
}

buildFullscreenUI();
