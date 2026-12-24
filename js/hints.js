'use strict';
// ===== 情境教學：需要用到某個動作時才提示一次，做出來就不再出現（記在瀏覽器裡） =====
// 鍵盤：在主角頭上顯示動作與按鍵；觸控：讓對應的按鈕發亮（touch.js 依 body 的 data-hint 上色）。
const LEARNED_KEY = 'moxiaxing.learned.v1';
const LOOK_AHEAD = 4; // 前方幾格內有坑就提示跳
const FOE_NEAR = 90; // 敵人多近才提示斬（像素）
const IDLE_FRAMES = 60; // 開場站著不動多久才提示移動

// 依序檢查，同時只顯示一個
const ACTION_HINTS = [
  { id: 'slash', label: '斬', key: 'X', when: foeAhead, done: (c) => c.attackPressed },
  { id: 'jump', label: '躍', key: '空白鍵', when: pitAhead, done: (c) => c.jumpPressed },
  // touch：觸控時也要寫字說明的提示（其他的讓按鈕發亮就夠）
  { id: 'burst', label: '墨斬', key: '按住 X', touch: '按住 斬', when: (p) => inkFull(p) && (foeAhead(p) || bossTouchable()), done: () => G.player.attack > 0 && G.player.slash === 'burst' },
  { id: 'move', label: '行', key: '← →', when: () => G.runFrames > IDLE_FRAMES, done: (c) => c.left || c.right },
];
const Hints = { learned: loadLearned(), current: null };

function loadLearned() {
  try {
    const list = JSON.parse(window.localStorage.getItem(LEARNED_KEY) || '[]');
    return new Set(Array.isArray(list) ? list : []);
  } catch (err) {
    return new Set(); // 讀不到只是會再教一次
  }
}

function saveLearned() {
  try {
    window.localStorage.setItem(LEARNED_KEY, JSON.stringify([...Hints.learned]));
  } catch (err) {
    console.warn('無法記住已學會的操作（可能是無痕模式）：', err);
  }
}

function foeAhead(p) {
  return G.enemies.some((e) => {
    const gap = (e.x - p.x) * p.facing;
    return e.active && !e.dead && gap > 0 && gap < FOE_NEAR && Math.abs(e.y - p.y) < TILE * 2;
  });
}

function pitAhead(p) {
  if (!p.onGround) return false;
  const front = Math.floor((p.x + p.w / 2) / TILE);
  const feet = Math.floor((p.y + p.h) / TILE);
  const hasGround = (tx) => {
    for (let ty = feet; ty < LH; ty++) if (solidAt(tx, ty)) return true;
    return false;
  };
  return Array.from({ length: LOOK_AHEAD }, (_, i) => front + (i + 1) * p.facing).some((tx) => !hasGround(tx));
}

function setHint(next) {
  if (Hints.current === next) return;
  Hints.current = next;
  document.body.dataset.hint = next ? next.id : '';
}

// 每個遊玩格呼叫一次，c 為這一格的操作
function updateHints(c) {
  const done = ACTION_HINTS.filter((h) => !Hints.learned.has(h.id) && h.done(c));
  if (done.length) {
    done.forEach((h) => Hints.learned.add(h.id));
    saveLearned();
  }
  setHint(ACTION_HINTS.find((h) => !Hints.learned.has(h.id) && h.when(G.player)) || null);
}

// 墨氣滿時觸控的「斬」轉金色（touch.js）
function markInkReady() {
  const ink = inkFull(G.player) ? 'full' : '';
  if (document.body.dataset.ink !== ink) document.body.dataset.ink = ink;
}

function drawActionHint() {
  const h = Hints.current;
  const how = h && hint(h.key, h.touch);
  if (!how || G.state !== 'play') return;
  const p = G.player;
  const s = Render3D.project(p.x + p.w / 2, p.y - 24);
  text(h.label, s.x, s.y - 12, 24, EMBER);
  text(how, s.x, s.y + 8, 12);
}
