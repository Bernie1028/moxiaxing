'use strict';
// ===== 目前關卡：圖塊查詢與關卡登錄 =====
// 每關的內容寫在 js/levels/*.js（純資料），由 levelBuilder.js 檢查並轉成遊戲用的格式。
// 圖塊：'#' 草地土塊  'B' 石磚  '?' 符文方塊  'U' 已用方塊  '=' 木棧板(單向)  '^' 尖刺  '.' 空
const LH = 17; // 關卡高度（格）；寬度每關不同，用 level.width
const SOLID = new Set(['#', 'B', '?', 'U']);
const LEVELS = []; // 已登錄的關卡資料，依章節順序
let level = null; // 目前遊玩的關卡（buildLevel 的結果）

// 登錄一關；章節順序就是 index.html 載入關卡檔的順序
function defineLevel(def) {
  if (LEVELS.some((l) => l.id === def.id)) throw new Error(`關卡 ${def.id} 重複登錄`);
  LEVELS.push(def);
}

// 換成指定關卡的全新狀態（頂過的方塊等都會復原）
function loadLevel(id) {
  const def = LEVELS.find((l) => l.id === id);
  if (!def) throw new Error(`找不到關卡 ${id}`);
  level = buildLevel(def);
}


function tileAt(tx, ty) {
  if (tx < 0 || tx >= level.width) return '#';
  if (ty < 0 || ty >= LH) return '.';
  return level.grid[ty][tx];
}
const isSolid = (c) => SOLID.has(c);
const solidAt = (tx, ty) => SOLID.has(tileAt(tx, ty));
