'use strict';
// ===== 關卡：第一章「暮光森林」 =====
// 圖塊：'#' 草地土塊  'B' 石磚  '?' 符文方塊  'U' 已用方塊  '=' 木棧板(單向)  '^' 尖刺  '.' 空
const LW = 190;
const LH = 17;
const SOLID = new Set(['#', 'B', '?', 'U']);
let level = null;

function tileAt(tx, ty) {
  if (tx < 0 || tx >= LW) return '#';
  if (ty < 0 || ty >= LH) return '.';
  return level.grid[ty][tx];
}
const isSolid = (c) => SOLID.has(c);
const solidAt = (tx, ty) => SOLID.has(tileAt(tx, ty));

function createLevelBuilder() {
  const grid = Array.from({ length: LH }, () => Array(LW).fill('.'));
  const spawns = [];
  const embers = [];
  const platforms = [];
  const props = [];
  const set = (x, y, c) => { if (x >= 0 && x < LW && y >= 0 && y < LH) grid[y][x] = c; };
  const fill = (x0, x1, y0, y1, c) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c);
  };
  return {
    grid, spawns, embers, platforms, props, set, fill,
    ground: (x0, x1, top = 14) => fill(x0, x1, top, LH - 1, '#'),
    enemy: (type, tx, ty) => spawns.push({ type, tx, ty }),
    ember: (tx, ty) => embers.push({ tx, ty }),
    emberRow: (x0, x1, ty) => { for (let x = x0; x <= x1; x++) embers.push({ tx: x, ty }); },
    plat: (tx, ty, rangeTiles, speed, phase = 0) => platforms.push({ tx, ty, range: rangeTiles * TILE, speed, phase }),
    prop: (type, tx, ty) => props.push({ type, tx, ty }),
    stairsUp: (x, steps, base = 13) => { for (let i = 0; i < steps; i++) fill(x + i, x + i, base - i, base, '#'); },
  };
}

function buildLevel() {
  const b = createLevelBuilder();

  // 區段 1：起點草原
  b.ground(0, 24);
  b.prop('lamp', 0, 13); b.prop('stone', 6, 13); b.prop('lamp', 16, 13);
  b.emberRow(5, 7, 12);
  b.set(9, 10, '?'); b.set(10, 10, 'B'); b.set(11, 10, '?'); b.set(12, 10, 'B'); b.set(13, 10, '?');
  b.set(11, 6, '?');
  b.enemy('blob', 19, 13);
  b.ember(25, 11); b.ember(26, 10); b.ember(27, 11);

  // 區段 2：小高台
  b.ground(28, 45);
  b.fill(36, 40, 12, 13, '#');
  b.prop('lamp', 30, 13); b.prop('stone', 42, 13);
  b.emberRow(37, 39, 10);
  b.enemy('blob', 33, 13); b.enemy('blob', 39, 11); b.enemy('blob', 44, 13);

  // 坑 46–50 + 木棧板
  b.fill(47, 49, 11, 11, '=');
  b.emberRow(47, 49, 9);

  // 區段 3：石柱與蝙蝠
  b.ground(51, 62);
  b.fill(54, 54, 12, 13, 'B');
  b.fill(59, 59, 11, 13, 'B');
  b.ember(54, 10); b.ember(59, 9);
  b.prop('lamp', 52, 13); b.prop('stone', 61, 13);
  b.enemy('blob', 57, 13);
  b.enemy('bat', 57, 8);

  // 大坑 63–71 + 移動浮石
  b.plat(64, 12, 4, 0.02);
  b.emberRow(65, 69, 9);

  // 區段 4：中繼燈籠
  b.ground(72, 92);
  b.prop('lamp', 77, 13); b.prop('stone', 84, 13); b.prop('lamp', 92, 13);
  b.set(80, 13, '^'); b.set(81, 13, '^'); b.set(82, 13, '^');
  b.emberRow(80, 82, 10);
  b.set(85, 10, '?'); b.set(86, 10, 'B'); b.set(87, 10, '?');
  b.fill(88, 91, 7, 7, '=');
  b.emberRow(88, 91, 5);
  b.enemy('blob', 78, 13);
  b.enemy('guard', 88, 13); // 第一隻持盾墨俑：平地單獨出現，讓玩家學會破盾

  // 坑 93–97
  b.fill(94, 95, 11, 11, '=');
  b.ember(94, 9); b.ember(95, 9);

  // 區段 5：山丘
  b.ground(98, 124);
  b.prop('lamp', 99, 13); b.prop('stone', 107, 9); b.prop('lamp', 112, 9); b.prop('stone', 121, 13);
  b.stairsUp(102, 4);
  b.fill(106, 113, 10, 13, '#');
  b.fill(114, 114, 11, 13, '#'); b.fill(115, 115, 12, 13, '#'); b.fill(116, 116, 13, 13, '#');
  b.set(108, 6, 'B'); b.set(109, 6, '?'); b.set(110, 6, 'B');
  b.emberRow(107, 112, 8);
  b.enemy('blob', 110, 9); b.enemy('guard', 121, 13); b.enemy('bat', 118, 7);

  // 坑 125–133 + 兩座浮石
  b.plat(125, 12, 2, 0.025);
  b.plat(129, 10, 3, 0.03, Math.PI);
  b.emberRow(126, 127, 10); b.emberRow(130, 132, 8);

  // 區段 6：尖刺與蝙蝠群
  b.ground(134, 152);
  b.prop('lamp', 135, 13); b.prop('stone', 137, 13); b.prop('lamp', 146, 13); b.prop('stone', 152, 13);
  b.set(138, 10, 'B'); b.set(139, 10, '?'); b.set(140, 10, 'B');
  b.set(143, 13, '^'); b.set(144, 13, '^');
  b.emberRow(143, 144, 10);
  b.enemy('blob', 141, 13); b.enemy('guard', 149, 13); b.enemy('bat', 145, 8); b.enemy('bat', 150, 9);

  // 終點：階梯、饕餮魔王場地（163–183）、劍塚
  b.ground(153, LW - 1);
  b.stairsUp(155, 7);
  b.fill(162, 162, 7, 13, '#');
  b.ember(156, 10); b.ember(158, 8); b.ember(160, 6);
  b.prop('lamp', 158, 9); b.prop('lamp', 166, 13); b.prop('stone', 175, 13);

  return {
    grid: b.grid,
    spawns: b.spawns,
    embers: b.embers,
    platforms: b.platforms,
    props: b.props,
    start: { tx: 2, ty: 13 },
    checkpoint: { tx: 74, ty: 13 },
    goal: { tx: 185, ty: 13 },
    // 魔王：進入場地後鎖鏡頭；arenaR 右側封印，擊敗後解除
    boss: { tx: 177, ty: 13, arenaL: 163, arenaR: 183 },
    bossRespawn: { tx: 158, ty: 9 },
  };
}
