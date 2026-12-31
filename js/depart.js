'use strict';
// ===== 啟程：從標題畫面進到關卡，一鏡到底 =====
// 標題字淡去，鏡頭從標題停著的地方滑到主角身上；第一次玩時，墨還會從「墨」字漫開，托著開場字幕。
// 鏡頭的混合在 src/render3d/camera.js，標題字在 screens.js。
const DEPART = {
  title: 34, // 標題字幾格淡完
  glideStory: 280, // 有開場演出時，鏡頭滑到主角的格數
  glideQuick: 44, // 直接開始（或跳過演出）時
  inkIn: 70, // 墨漫開、退去的格數
  inkOut: 48,
  inkAlpha: 0.5, // 再深就像黑場
};
const INK_ORIGIN = { x: VW / 2 - 76, y: 92 }; // 標題「墨」字的位置
// 主墨團周圍的幾灘：偏移、大小比例，讓邊緣不是正圓
const INK_BLOTS = [[0, 0, 1], [70, 60, 0.7], [-60, 40, 0.55], [150, -10, 0.6]];
const DEPART_DONE = { wanted: false, t: Infinity, k: 1, prevK: 1, spread: 0, ink: 0 };
const Depart = { ...DEPART_DONE };

function departFromTitle() {
  Object.assign(Depart, DEPART_DONE, { t: 0, k: 0, prevK: 0 });
  startNewRun();
}

const clearDepart = () => Object.assign(Depart, DEPART_DONE);

// 每個遊玩格呼叫一次；停住的演出中也照走
function updateDepart() {
  Depart.prevK = Depart.k;
  if (Depart.t <= DEPART.title) Depart.t++;
  if (Depart.k < 1) Depart.k = Math.min(1, Depart.k + 1 / (storyHolding() ? DEPART.glideStory : DEPART.glideQuick));
  if (storyHolding() && Story.t < (Story.scene.ink || 0)) {
    Depart.ink = 1;
    Depart.spread = Math.min(1, Depart.spread + 1 / DEPART.inkIn);
  } else {
    Depart.ink = Math.max(0, Depart.ink - 1 / DEPART.inkOut);
  }
}

// 給鏡頭用：0 還在標題的位置，1 已經回到主角身上
function departGlide(alpha) {
  const k = lerp(Depart.prevK, Depart.k, alpha);
  return k * k * (3 - 2 * k);
}

const titleFading = () => Depart.t <= DEPART.title;

function drawDepart() {
  drawInkSpill();
  if (titleFading()) drawTitleText(1 - Depart.t / DEPART.title);
}

function drawInkSpill() {
  if (Depart.ink <= 0) return;
  const u = U();
  const reach = VW * 1.5 * Depart.spread ** 1.4 * u;
  for (const [dx, dy, size] of INK_BLOTS) {
    const x = (INK_ORIGIN.x + dx * Depart.spread) * u;
    const y = (INK_ORIGIN.y + dy * Depart.spread) * u;
    const g = sctx.createRadialGradient(x, y, 0, x, y, Math.max(1, reach * size));
    g.addColorStop(0, 'rgba(8,10,18,1)');
    g.addColorStop(0.7, 'rgba(8,10,18,0.92)');
    g.addColorStop(1, 'rgba(8,10,18,0)');
    const strength = size === 1 ? 1 : 0.2; // 旁邊幾灘只添層次
    faded(DEPART.inkAlpha * Depart.ink * strength, () => { sctx.fillStyle = g; sctx.fillRect(0, 0, screen.width, screen.height); });
  }
}
