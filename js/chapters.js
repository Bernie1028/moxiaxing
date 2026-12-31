'use strict';
// ===== 章節流程：解鎖、標題畫面選章、過關接下一章、換章時的墨色轉場 =====
// 章節順序就是關卡的登錄順序（index.html 載入 js/levels/ 的順序）。過了一章，下一章就解鎖。
const chapterIndex = (id) => LEVELS.findIndex((l) => l.id === id);
const chapterUnlocked = (i) => i === 0 || (i > 0 && i < LEVELS.length && !!recordOf(LEVELS[i - 1].id));

// 往前（-1）或往後（1）一章的代號；沒有或還沒解鎖時為 null
function chapterBeside(dir) {
  const now = chapterIndex(G.levelId);
  if (now < 0) return null; // 製作中的關卡不在章節裡
  const i = now + dir;
  return chapterUnlocked(i) ? LEVELS[i].id : null;
}
const nextChapter = () => chapterBeside(1);

// 開啟遊戲時從上次進行的章節開始；存檔裡的章節已不存在或沒解鎖時回到第一章
function resumeChapter() {
  return chapterUnlocked(chapterIndex(save.chapter)) ? save.chapter : LEVELS[0].id;
}

// 標題畫面換章：背後的場景跟著換
function browseChapter(dir) {
  const id = chapterBeside(dir);
  if (!id) return;
  crossInk(() => { G.levelId = id; resetGame(); });
}

// 過關後直接進下一章
function goNextChapter() {
  const id = nextChapter();
  requestChapter(id);
  crossInk(() => { G.levelId = id; resetGame(); startNewRun(); }, id);
}

// 過關後回標題：直接停在剛解鎖的下一章
function leaveToNextTitle() {
  const id = nextChapter() || G.levelId;
  crossInk(() => { G.levelId = id; backToTitle(); });
}

// ---------- 墨色轉場：先全黑再換場景，建立新場景的停頓就看不到 ----------
const VEIL_HALF = 16; // 變黑、恢復各幾格
const Veil = { t: 0, action: null, needs: null };

// needs：換過去就要開始玩的章節；角色還沒載入完時，停在全黑等它
function crossInk(action, needs = null) {
  if (Veil.t > 0) return;
  Veil.t = VEIL_HALF * 2;
  Veil.action = action;
  Veil.needs = needs;
}

const veilWaiting = () => Veil.t === VEIL_HALF && !!Veil.action && !!Veil.needs && !chapterReady(Veil.needs);

// 每格呼叫一次；回傳是否正在變黑（這段時間不接受操作）
function updateVeil() {
  if (Veil.t <= 0) return false;
  if (veilWaiting()) return true;
  Veil.t--;
  if (Veil.t >= VEIL_HALF) return true; // 全黑的那一格先畫出來，下一格才換場景
  if (Veil.action) {
    const { action } = Veil;
    Veil.action = null;
    action();
    return true;
  }
  return false;
}

function drawVeil() {
  if (Veil.t > 0) wash(1 - Math.abs(Veil.t - VEIL_HALF) / VEIL_HALF);
  if (veilWaiting()) drawWaiting(chapterModels(chapterDef(Veil.needs)), VH / 2);
}
