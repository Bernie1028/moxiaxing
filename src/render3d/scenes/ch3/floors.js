// ===== 第三章可以走的地方：倉內木地板、地窖、橫樑，倉外的夯土矮牆。都照關卡圖塊產生，改關卡不必改這裡 =====
// 頂面一律比下方與背景亮，踩得到的邊緣才清楚。
import { SetKit } from '../../sets/kit.js';

export const INDOOR = { from: 32, to: 366 }; // 倉內範圍（格，含頭尾）
export const FLOOR_Y = 3; // 主要地面的高度
export const WALL_Z = -5.6; // 後牆
const FRONT = 0.62;
const BACK = -1.7; // 可走地面的後緣；再後面是房間深處的地板
const CHUNK = 22; // 每段多長（格）：離開畫面的段落不畫
const PLANK = { rows: 5, len: 3.2 };
export const W = {
  board: ['#a08a6c', '#93805f', '#ab9574', '#8a7759'], deep: ['#4e4132', '#463a2d', '#54463a'], sill: '#4a3a2a', joist: '#5c4934',
  brick: ['#5b5450', '#504a47', '#655d57'], cellar: ['#6e6862', '#625c57', '#77706a'], timber: '#7a6044', timberDark: '#4c3a2a', timberTop: '#b0946a', iron: '#46434a',
  earth: '#6f6353', earthDark: '#625748', cap: '#444a54', capLight: '#5d6470', rope: '#b9a072',
};
const pick = (list, a, b) => list[Math.floor(hash2(a, b) * list.length)];

// 每一欄的地面頂端列；高度相同的相鄰欄併成一段
function floorRuns(grid, from, to) {
  const top = (x) => grid.findIndex((row) => row[x] === '#');
  const runs = [];
  for (let x = from; x <= to; x++) {
    const y = LH - top(x);
    const last = runs[runs.length - 1];
    if (last && last.y === y) last.x1 = x + 1;
    else runs.push({ x0: x, x1: x + 1, y });
  }
  return runs;
}

// 順著走道鋪的長木板，接縫錯開
function boards(kit, x0, x1, y, { colors = W.board, front = FRONT, back = BACK, rows = PLANK.rows } = {}) {
  const depth = (front - back) / rows;
  for (let r = 0; r < rows; r++) {
    for (let x = x0 - hash2(r, x0) * PLANK.len; x < x1; x += PLANK.len) {
      const a = Math.max(x0, x);
      const b = Math.min(x1, x + PLANK.len);
      if (b - a > 0.05) kit.box(b - a - 0.02, 0.16, depth - 0.02, pick(colors, Math.round(x * 3), r), [(a + b) / 2, y - 0.08 - hash2(r, Math.round(x)) * 0.012, front - (r + 0.5) * depth]);
    }
  }
}

// 地板下的磚基：錯縫砌，往下漸漸沒入黑暗
function footing(kit, x0, x1, y, colors = W.brick) {
  kit.box(x1 - x0, 0.3, 0.24, W.sill, [(x0 + x1) / 2, y - 0.31, FRONT - 0.12]);
  for (let x = x0 + 0.5; x < x1; x += 1.5) kit.box(0.24, 0.22, 0.2, W.joist, [x, y - 0.3, FRONT]);
  for (let row = 0; row < 5; row++) {
    const cy = y - 0.78 - row * 0.62;
    for (let x = x0 - (row % 2) * 1; x < x1; x += 2) {
      const a = Math.max(x0, x);
      const b = Math.min(x1, x + 2);
      if (b - a > 0.1) kit.box(b - a - 0.03, 0.6, 0.4, pick(colors, Math.round(x), row), [(a + b) / 2, cy, 0.3 - hash2(row, x) * 0.04]);
    }
  }
}

// 地窖：石砌的淺坑
function cellar(kit, x0, x1, y) {
  boards(kit, x0, x1, y, { colors: W.cellar, rows: 3 });
  footing(kit, x0, x1, y);
  for (let row = 0; row * 0.66 < FLOOR_Y - y; row++) {
    for (let x = x0 - (row % 2) * 0.9; x < x1; x += 1.8) {
      const a = Math.max(x0, x);
      const b = Math.min(x1, x + 1.8);
      if (b - a > 0.1) kit.box(b - a - 0.03, 0.64, 0.3, pick(W.brick, Math.round(x * 2), row + 9), [(a + b) / 2, y + 0.33 + row * 0.66, BACK]);
    }
  }
  for (const [x, dir] of [[x0, -1], [x1, 1]]) kit.box(0.24, FLOOR_Y - y - 0.1, FRONT - BACK, W.brick[1], [x + dir * 0.12, (FLOOR_Y + y) / 2 - 0.08, (FRONT + BACK) / 2]);
  kit.box(x1 - x0, 0.2, 0.3, W.sill, [(x0 + x1) / 2, FLOOR_Y - 0.1, BACK + 0.05]); // 坑後緣的木框
}

// 橫樑：亮面的踏板、下方粗樑、兩端立柱與斜撐
function beamWalk(kit, x0, x1, y, ground) {
  const mid = (x0 + x1) / 2;
  const len = x1 - x0;
  for (const [i, z] of [[0, 0.24], [1, -0.18], [2, -0.6]]) kit.box(len, 0.2, 0.4, i === 1 ? W.timberTop : '#a3885f', [mid, y - 0.1, z]);
  kit.box(len + 0.5, 0.4, 0.5, W.timber, [mid, y - 0.4, -0.2]);
  for (const s of [-1, 1]) {
    kit.box(0.14, 0.46, 0.56, W.iron, [mid + s * (len / 2 - 0.1), y - 0.4, -0.2]);
    const x = mid + s * (len / 2 - 0.35);
    kit.box(0.3, y - ground - 0.5, 0.3, W.timberDark, [x, (y + ground) / 2 - 0.25, -1.15]);
    kit.beam([x, y - 1.6, -1.15], [x - s * 0.9, y - 0.55, -0.5], 0.09, W.timberDark, 6);
  }
}

// 倉外的夯土牆：由前往後伸進夜色裡，牆頂壓著平整的瓦脊
function earthWall(kit, x0, x1, top) {
  const mid = (x0 + x1) / 2;
  const w = x1 - x0;
  const depth = 9;
  const z = FRONT - depth / 2;
  for (let y = FLOOR_Y; y < top - 0.3; y += 0.42) kit.box(w - 0.12 - hash2(y * 10, x0) * 0.05, 0.41, depth - 0.1, hash2(x0, y * 10) < 0.5 ? W.earth : W.earthDark, [mid, y + 0.2, z]);
  for (let y = FLOOR_Y - 0.35; y > -2.6; y -= 0.7) kit.box(w - 0.04, 0.68, depth, pick(W.brick, x0, Math.round(y * 10)), [mid, y, z]); // 石基
  kit.box(w + 0.12, 0.14, depth + 0.16, W.capLight, [mid, top - 0.07, z]);
  kit.box(w + 0.3, 0.12, depth + 0.3, W.cap, [mid, top - 0.2, z]);
  for (let x = x0 + 0.1; x < x1 + 0.1; x += 0.26) kit.cyl(0.085, 0.085, 0.1, W.capLight, [x, top - 0.2, FRONT + 0.16], [Math.PI / 2, 0, 0], 8); // 瓦當
}

// 木板圖塊（=）連成的每一段
function plankRuns(grid) {
  const runs = [];
  grid.forEach((row, ty) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== '=' || row[x - 1] === '=') continue;
      let end = x;
      while (row[end + 1] === '=') end++;
      const below = grid.findIndex((r, y) => y > ty && r[x] === '#');
      runs.push({ x0: x, x1: end + 1, y: LH - ty, ground: LH - below });
    }
  });
  return runs;
}

export function createFloors(group, land, level) {
  const build = (fn) => { const kit = new SetKit(); fn(kit); group.add(kit.build()); };
  for (const { x0, x1, y } of floorRuns(level.grid, INDOOR.from, INDOOR.to)) {
    for (let a = x0; a < x1; a += CHUNK) {
      const b = Math.min(x1, a + CHUNK);
      build((k) => {
        if (y < FLOOR_Y) { cellar(k, a, b, y); return; }
        boards(k, a, b, y);
        footing(k, a, b, y);
      });
    }
  }
  for (let a = INDOOR.from; a <= INDOOR.to; a += CHUNK) {
    const b = Math.min(INDOOR.to + 1, a + CHUNK);
    build((k) => boards(k, a, b, FLOOR_Y - 0.03, { colors: W.deep, front: BACK, back: WALL_Z, rows: 3 }));
  }
  for (const r of plankRuns(level.grid)) build((k) => beamWalk(k, r.x0, r.x1, r.y, r.ground));
  build((k) => { for (const { x0, x1, y } of floorRuns(level.grid, 9, 18)) if (y > FLOOR_Y) earthWall(k, x0, x1, y); });
  return {};
}
