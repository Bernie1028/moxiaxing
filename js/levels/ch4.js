'use strict';
// ===== 第四章　雪嶺曉鐘 =====
// 一路往上爬 38 格：山門 → 棧道 → 冰谷 → 鐘樓 → 絕頂 → 鎮獸臺。負數的 y 是比一般關卡更高的地方。
// 新東西：斬鐘、上升風與側風、會垮的雪簷、滾下來的雪球。寫法見 docs/levels.md。
defineLevel({
  id: 'ch4',
  scene: 'ch4',
  chapter: '第四章',
  title: '雪嶺曉鐘',
  clearText: '一 劍 破 曉',
  stationText: '風雪稍歇',
  width: 222,
  top: -40,
  timeLimit: 300,
  rating: { fastSec: 135, okSec: 210 },

  ambience: [{ x: 6, wind: 0.6 }, { x: 50, wind: 1 }, { x: 105, wind: 0.4 }, { x: 150, wind: 0.8 }, { x: 200, wind: 1 }],
  surfaces: [{ from: 0, type: 'grass' }, { from: 120, type: 'stone' }],

  start: { x: 2, y: 13 },
  checkpoint: [
    { x: 43, y: 4, calm: true }, // 爬完第一道雪坡
    { x: 86, y: -7, calm: true }, // 乘風上來之後
    { x: 143, y: -10, calm: true }, // 鐘樓之後
    { x: 178, y: -23, calm: true }, // 絕頂
  ],
  goal: { x: 211, y: -25 },

  boss: {
    type: 'qiongqi',
    x: 204, y: -25,
    arena: [192, 212],
    respawn: { x: 189, y: -25 },
    epithet: '忠者食之，惡者賞之。',
    defeatText: '凶獸伏誅　鐘還在',
  },

  story: [
    { id: 'ch4-開場', on: 'start', frames: 240, cards: [{ at: 20, until: 235, text: ['人沒了，鐘也啞了。'] }] },
    { id: 'ch4-鐘樓', on: 'cleared', after: '鐘樓', frames: 300, cards: [{ at: 40, until: 295, gap: 100, text: ['山下得救。', '沒有人上來找過他們。'] }] },
    { id: 'ch4-石階', on: 'reach', x: 176, pull: 1.35, frames: 260, cards: [{ at: 20, until: 255, text: ['他空手回來那天，鐘已經停了。'] }] },
    { // 主角親手敲響最後一鐘：日出
      id: 'ch4-結尾', on: 'goal', hold: true, frames: 520,
      shot: { at: 'goal', up: 2.5, dist: 22, until: 520 },
      cues: [{ at: 50, name: 'dawn' }],
      cards: [{ at: 130, until: 510, gap: 150, y: 88, text: ['四十人，守住了雪嶺。', '第四十一個名字，他沒有刻。'] }],
    },
  ],

  sections: [
    {
      name: '山門', // 冰簾封住山門，敲響第一口鐘震碎它
      ground: [0, 46],
      tiles: [
        { x: [6, 46], y: [12, 13], fill: '#' }, { x: [11, 46], y: [10, 11], fill: '#' },
      ],
      coins: [{ x: [6, 9], y: 10 }, { x: [22, 24], y: 7 }],
      enemies: [{ type: 'blob', x: 12, y: 9, count: 2 }],
      bells: [{ x: 16, y: [7, 9], curtain: { x: [20, 21], y: [-2, 9] } }],
      props: [{ type: 'lamp', x: 1, y: 13 }, { type: 'stone', x: 14, y: 9 }, { type: 'stone', x: 24, y: 9 }],
    },
    {
      name: '雪坡', // 雪球從坡頂一路滾下來：迎著斬碎，或跳過去
      tiles: [
        { x: [27, 46], y: 9, fill: '#' }, { x: [30, 46], y: 8, fill: '#' }, { x: [33, 46], y: 7, fill: '#' },
        { x: [36, 46], y: 6, fill: '#' }, { x: [39, 46], y: 5, fill: '#' },
      ],
      coins: [{ x: [30, 32], y: 5 }, { x: [36, 38], y: 3 }],
      enemies: [{ type: 'blob', x: 34, y: 6 }],
      snowballs: [{ x: 41, y: 4, dir: -1, every: 125 }],
      props: [{ type: 'lamp', x: 45, y: 4 }],
    },
    {
      name: '崖邊棧道', // 雪簷踩了就垮，逆著一陣陣的風往前跳；中途一口鐘震落飛鴉
      tiles: [{ x: 60, y: 3, row: '=====' }, { x: 75, y: 4, row: '====' }],
      platforms: [
        { x: 48, y: 4, crumble: true }, { x: 52, y: 3, crumble: true }, { x: 56, y: 2, crumble: true },
        { x: 67, y: 2, crumble: true }, { x: 71, y: 3, crumble: true },
      ],
      winds: [{ x: [47, 73], y: [-6, 6], push: -0.75, beat: [80, 130] }],
      coins: [{ x: [52, 54], y: 1 }, { x: [67, 69], y: 0 }],
      enemies: [{ type: 'bat', x: 66, y: 0 }, { type: 'bat', x: 71, y: 0 }],
      bells: [{ x: 62, y: [0, 2] }],
    },
    {
      name: '乘風崖', // 跳進上升風，一口氣托上十格高的崖頂
      winds: [{ x: [79, 82], y: [-8, 8], up: true }],
      ground: [83, 95],
      tiles: [{ x: [83, 95], y: [-6, 13], fill: '#' }],
      coins: [{ x: 80, y: 1 }, { x: 81, y: -1 }, { x: 80, y: -3 }, { x: 81, y: -5 }],
      enemies: [{ type: 'bat', x: 81, y: -2 }, { type: 'blob', x: 91, y: -7, count: 2 }],
      props: [{ type: 'stone', x: 84, y: -7 }],
    },
    {
      name: '冰谷', // 往下跳進谷底：盾兵守在冰柱下，弩手在冰臺上。最後再乘風出谷
      ground: [96, 117],
      tiles: [
        { x: [96, 98], y: [-4, 13], fill: '#' }, { x: [99, 117], y: [0, 13], fill: '#' }, { x: [99, 100], y: [-2, -1], fill: '#' },
        { x: [112, 114], y: [-3, -1], fill: '#' }, { x: 111, y: [-1, -1], fill: '#' },
      ],
      coins: [{ x: [104, 106], y: -2 }, { x: [112, 114], y: -5 }, { x: 119, y: -3 }, { x: 120, y: -5 }, { x: 119, y: -7 }],
      enemies: [
        { type: 'guard', x: 106, y: -1 }, { type: 'guard', x: 109, y: -1 }, { type: 'blob', x: 107, y: -1, count: 2 },
        { type: 'archer', x: 113, y: -4 },
      ],
      bells: [{ x: 102, y: [-3, -1], ice: [{ x: [105, 106], y: -8 }, { x: [108, 110], y: -8 }] }],
      winds: [{ x: [118, 121], y: [-13, 12], up: true, beat: [190, 60] }],
      props: [{ type: 'lamp', x: 101, y: -1 }],
    },
    {
      name: '鐘樓', // 四十人敲鐘到天明的地方
      ground: [122, 145],
      tiles: [{ x: [122, 145], y: [-9, 13], fill: '#' }],
      ambush: {
        arena: [123, 141],
        y: -10,
        attackers: 2,
        waves: [
          [{ type: 'guard', x: 136, y: -10 }, { type: 'blob', x: 125, y: -10, count: 3 }],
          [{ type: 'bat', x: 127, y: -14 }, { type: 'bat', x: 137, y: -14 }, { type: 'guard', x: 126, y: -10 }, { type: 'guard', x: 138, y: -10 }],
          [{ type: 'brute', x: 137, y: -10 }, { type: 'archer', x: 124, y: -10 }, { type: 'blob', x: 126, y: -10, count: 3 }],
        ],
      },
      bells: [{ x: 132, y: [-12, -10], ice: [{ x: [126, 128], y: -17 }, { x: [136, 138], y: -17 }] }],
      props: [{ type: 'lamp', x: 123, y: -10 }, { type: 'lamp', x: 141, y: -10 }],
    },
    {
      name: '斷階', // 最長的一道坡：雪球更密，坡頂還有一隻厲魘
      ground: [146, 158],
      tiles: [
        { x: [146, 158], y: [-10, 13], fill: '#' }, { x: [148, 158], y: -11, fill: '#' }, { x: [150, 158], y: -12, fill: '#' },
        { x: [152, 158], y: -13, fill: '#' }, { x: [154, 158], y: -14, fill: '#' },
      ],
      coins: [{ x: [148, 151], y: -15 }],
      enemies: [{ type: 'brute', x: 155, y: -15 }],
      snowballs: [{ x: 158, y: -15, dir: -1, every: 95 }],
    },
    {
      name: '風口', // 雪簷、逆風、陣風一起來；最後站穩了等風，乘著它衝上絕頂
      tiles: [{ x: 168, y: -15, row: '===' }],
      platforms: [
        { x: 160, y: -15, crumble: true }, { x: 164, y: -16, crumble: true },
      ],
      winds: [
        { x: [159, 170], y: [-26, -12], push: -0.85, beat: [70, 100] },
        { x: [172, 175], y: [-24, -2], up: true, beat: [170, 60], phase: 60 },
      ],
      coins: [{ x: [160, 162], y: -18 }, { x: [164, 166], y: -19 }, { x: 173, y: -17 }, { x: 174, y: -19 }, { x: 173, y: -21 }],
      enemies: [{ type: 'bat', x: 165, y: -20 }],
    },
    {
      name: '絕頂', // 喘口氣，回頭看走過的路
      ground: [176, 187],
      tiles: [{ x: [176, 187], y: [-22, 13], fill: '#' }, { x: [184, 187], y: -23, fill: '#' }],
      props: [{ type: 'stone', x: 182, y: -23 }],
    },
    {
      name: '鎮獸臺', // 左右各一口鐘：左邊的半途會被撞毀，碑旁的留到最後
      ground: [188, 221],
      tiles: [{ x: [188, 221], y: [-24, 13], fill: '#' }],
      bells: [{ x: 195, y: [-27, -25], brittle: true }, { x: 209, y: [-27, -25], last: true }],
      props: [{ type: 'lamp', x: 190, y: -25 }],
    },
  ],
});
