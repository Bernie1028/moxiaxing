'use strict';
// ===== 目前關卡：圖塊查詢與關卡登錄 =====
// 每關的內容寫在 js/levels/*.js（純資料），由 levelBuilder.js 檢查並轉成遊戲用的格式。
// 圖塊：'#' 草地土塊  'B' 石磚  '?' 符文方塊  'U' 已用方塊  '=' 木棧板(單向)  '^' 尖刺  'I' 墨牆（lamps.js）  '.' 空
// 列的編號由上往下，地面在第 14 列、最底是第 16 列。往上爬的關卡可以寫 top: -38：多出來的列用負數編號，level.grid[-5] 就是第 -5 列
const LH = 17; // 最底列的下一列；寬度每關不同，用 level.width
const SOLID = new Set(['#', 'B', '?', 'U', 'I']);
const LEVELS = []; // 已登錄的關卡資料，依章節順序
const DRAFTS = []; // 製作中的關卡（資料寫 draft: true）：不算章節，只能用網址 ?level=代號 進入
let level = null; // 目前遊玩的關卡（buildLevel 的結果）

// 登錄一關；章節順序就是 index.html 載入關卡檔的順序
function defineLevel(def) {
  if ([...LEVELS, ...DRAFTS].some((l) => l.id === def.id)) throw new Error(`關卡 ${def.id} 重複登錄`);
  (def.draft ? DRAFTS : LEVELS).push(def);
}

// 換成指定關卡的全新狀態（頂過的方塊等都會復原）
function loadLevel(id) {
  const def = [...LEVELS, ...DRAFTS].find((l) => l.id === id);
  if (!def) throw new Error(`找不到關卡 ${id}`);
  level = buildLevel(def);
}

// 網址指定的製作中關卡，例如 index.html?level=ch4；沒有或不認得時為 null
function draftFromUrl() {
  const id = window.location ? new URLSearchParams(window.location.search).get('level') : null;
  return DRAFTS.some((l) => l.id === id) ? id : null;
}

function tileAt(tx, ty) {
  if (tx < 0 || tx >= level.width) return '#';
  if (ty < level.top || ty >= LH) return '.';
  return level.grid[ty][tx];
}
const rowNumbers = (top) => Array.from({ length: LH - top }, (_, i) => top + i);
const isSolid = (c) => SOLID.has(c);
const solidAt = (tx, ty) => SOLID.has(tileAt(tx, ty));
