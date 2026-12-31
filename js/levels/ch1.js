'use strict';
// ===== 第一章　楓林晚照 =====
// 座標單位是格：x 由左往右、y 由上往下；一般地面頂端在第 14 列，站在上面的東西寫 y: 13。
// 各欄位的寫法見 docs/levels.md。
defineLevel({
  id: 'ch1',
  scene: 'ch1', // 3D 景色（src/render3d/scenes/ch1）
  chapter: '第一章',
  title: '楓林晚照',
  clearText: '劍 塚 得 劍',
  width: 190,
  timeLimit: 240, // 每條命的時限（秒）
  rating: { fastSec: 125, okSec: 195 }, // 用時評分：幾秒內得 2 分、1 分

  // 環境聲：鏡頭中心走到 x（格）時各種聲音的音量，定點之間漸變
  ambience: [
    { x: 10, wind: 0.55, crickets: 0.3 }, // 楓林農舍
    { x: 44, wind: 0.5, crickets: 0.12, creek: 0.35 },
    { x: 56, wind: 0.35, creek: 0.9, fall: 0.15 }, // 溪谷
    { x: 65, wind: 0.3, creek: 0.6, fall: 0.8 }, // 瀑布旁
    { x: 74, wind: 0.35, creek: 0.3, fall: 0.12 },
    { x: 84, wind: 0.45, crickets: 0.15, chimes: 0.15 }, // 驛站
    { x: 104, wind: 0.2, bamboo: 0.9 }, // 竹海
    { x: 126, wind: 0.3, bamboo: 0.8 },
    { x: 142, wind: 1, crickets: 0.1 }, // 荒村：只剩風聲
    { x: 160, wind: 0.6, crickets: 0.3, chimes: 0.8 }, // 古廟簷鈴
    { x: 185, wind: 0.5, crickets: 0.35, chimes: 0.7 },
  ],
  surfaces: [{ from: 0, type: 'grass' }, { from: 72, type: 'stone' }, { from: 98, type: 'grass' }, { from: 154, type: 'stone' }],

  start: { x: 2, y: 13 },
  checkpoint: { x: 74, y: 13 },
  goal: { x: 185, y: 13 },
  boss: {
    type: 'taotie',
    x: 177, y: 13,
    arena: [163, 183], // 進場後鎖住鏡頭與兩側；擊敗後解除
    respawn: { x: 158, y: 9 }, // 魔王戰失手後從這裡重來
    epithet: '食糧，食餉，食人。', // 登場時名號下的小字
    defeatText: '凶獸伏誅　劍塚封印已解',
  },

  // 劇情：主角要把四十個被墨塗掉的名字送回雪嶺；劍塚的劍就是名冊
  story: [
    {
      id: 'ch1-開場', on: 'start', hold: true, frames: 600, dark: 400,
      shot: { at: 'hero', up: 5, dist: 22, until: 420 }, // 從遠山緩降到主角
      cards: [
        { at: 20, until: 310, gap: 110, text: ['雪嶺名冊，四十人被墨塗去。', '墨乾之後，爬出了獸。'] },
        { at: 400, until: 590, text: ['他去劍塚，取回那些名字。'] },
      ],
    },
    { id: 'ch1-荒村', on: 'cleared', after: '荒村', frames: 240, cards: [{ at: 50, until: 235, text: ['四十人的家，在這裡。'] }] },
    {
      id: 'ch1-劍塚', on: 'goal', hold: true, frames: 400,
      shot: { at: 'goal', up: 0, dist: 13, until: 400 },
      cues: [{ at: 170, name: 'light' }],
      cards: [{ at: 40, until: 390, gap: 130, y: 234, text: ['他用刀。這柄劍，是名冊。', '四十個名字，都刻在上面。'] }],
    },
  ],

  sections: [
    {
      name: '起點草原',
      ground: [0, 24],
      tiles: [
        { x: 9, y: 10, row: '?B?B?' },
        { x: 11, y: 6, row: '?' },
      ],
      coins: [{ x: [5, 7], y: 12 }, { x: 25, y: 11 }, { x: 26, y: 10 }, { x: 27, y: 11 }],
      enemies: [{ type: 'blob', x: 19, y: 13 }],
      props: [{ type: 'lamp', x: 0, y: 13 }, { type: 'stone', x: 6, y: 13 }, { type: 'lamp', x: 16, y: 13 }],
    },
    {
      name: '小高台', // 前面是坑 25–27
      ground: [28, 45],
      ambush: { // 第一場圍攻：只有墨魘，先左後右再夾擊
        arena: [28, 46],
        waves: [
          [{ type: 'blob', x: 41, y: 13, count: 3 }],
          [{ type: 'blob', x: 30, y: 13, count: 2 }, { type: 'blob', x: 42, y: 13, count: 2 }],
        ],
      },
      tiles: [{ x: [36, 40], y: [12, 13], fill: '#' }],
      coins: [{ x: [37, 39], y: 10 }],
      props: [{ type: 'lamp', x: 30, y: 13 }, { type: 'stone', x: 42, y: 13 }],
    },
    {
      name: '木棧板', // 坑 46–50
      tiles: [{ x: 47, y: 11, row: '===' }],
      coins: [{ x: [47, 49], y: 9 }],
    },
    {
      name: '石柱與蝙蝠',
      ground: [51, 62],
      tiles: [
        { x: 54, y: [12, 13], fill: 'B' },
        { x: 59, y: [11, 13], fill: 'B' },
      ],
      coins: [{ x: 54, y: 10 }, { x: 59, y: 9 }],
      enemies: [{ type: 'blob', x: 55, y: 13, count: 3 }, { type: 'bat', x: 57, y: 8 }],
      props: [{ type: 'lamp', x: 52, y: 13 }, { type: 'stone', x: 61, y: 13 }],
    },
    {
      name: '大坑浮石', // 坑 63–71
      platforms: [{ x: 64, y: 12, range: 4, speed: 0.02 }],
      coins: [{ x: [65, 69], y: 9 }],
    },
    {
      name: '驛站',
      ground: [72, 92],
      tiles: [
        { x: 76, y: 13, row: '^^' },
        { x: 85, y: 10, row: '?B?' },
        { x: 88, y: 7, row: '====' },
      ],
      coins: [{ x: [76, 77], y: 10 }, { x: 82, y: 12 }, { x: [88, 91], y: 5 }],
      ambush: {
        arena: [78, 93],
        waves: [
          [{ type: 'guard', x: 88, y: 13 }], // 第一隻持盾墨俑：單獨出現，讓玩家學會破盾
          [{ type: 'blob', x: 79, y: 13, count: 2 }, { type: 'blob', x: 90, y: 13, count: 2 }],
          [{ type: 'blob', x: 80, y: 13, count: 3 }, { type: 'guard', x: 90, y: 13 }],
        ],
      },
      props: [{ type: 'lamp', x: 78, y: 13 }, { type: 'stone', x: 84, y: 13 }, { type: 'lamp', x: 92, y: 13 }],
    },
    {
      name: '驛道缺口', // 坑 93–97
      tiles: [{ x: 94, y: 11, row: '==' }],
      coins: [{ x: [94, 95], y: 9 }],
    },
    {
      name: '山丘',
      ground: [98, 124],
      stairs: [{ x: 102, steps: 4 }],
      tiles: [
        { x: [106, 113], y: [10, 13], fill: '#' },
        { x: 114, y: [11, 13], fill: '#' },
        { x: 115, y: [12, 13], fill: '#' },
        { x: 116, y: 13, fill: '#' },
        { x: 108, y: 6, row: 'B?B' },
      ],
      coins: [{ x: [107, 112], y: 8 }],
      enemies: [
        { type: 'brute', x: 111, y: 9 }, // 第一隻厲魘：山丘上單獨出現
        { type: 'blob', x: 118, y: 13, count: 4 }, { type: 'guard', x: 123, y: 13 }, { type: 'bat', x: 118, y: 7 },
      ],
      props: [
        { type: 'lamp', x: 99, y: 13 }, { type: 'stone', x: 107, y: 9 },
        { type: 'lamp', x: 112, y: 9 }, { type: 'stone', x: 121, y: 13 },
      ],
    },
    {
      name: '雙浮石', // 坑 125–133
      platforms: [
        { x: 125, y: 12, range: 2, speed: 0.025 },
        { x: 129, y: 10, range: 3, speed: 0.03, phase: Math.PI },
      ],
      coins: [{ x: [126, 127], y: 10 }, { x: [130, 132], y: 8 }],
    },
    {
      name: '荒村',
      ground: [134, 152],
      ambush: { // 最後一場圍攻：所有敵人混編
        arena: [134, 153],
        attackers: 2,
        waves: [
          [{ type: 'blob', x: 146, y: 13, count: 3 }, { type: 'bat', x: 143, y: 10 }],
          [{ type: 'brute', x: 148, y: 13 }, { type: 'blob', x: 135, y: 13, count: 2 }],
          [{ type: 'guard', x: 137, y: 13 }, { type: 'brute', x: 149, y: 13 }, { type: 'blob', x: 144, y: 13, count: 2 }],
        ],
      },
      tiles: [{ x: 138, y: 10, row: 'B?B' }],
      coins: [{ x: [143, 144], y: 10 }],
      props: [
        { type: 'lamp', x: 135, y: 13 }, { type: 'stone', x: 137, y: 13 },
        { type: 'lamp', x: 146, y: 13 }, { type: 'stone', x: 152, y: 13 },
      ],
    },
    {
      name: '古廟與劍塚', // 階梯、魔王場地 163–183、終點
      ground: [153, 189],
      stairs: [{ x: 155, steps: 7 }],
      tiles: [{ x: 162, y: [7, 13], fill: '#' }],
      coins: [{ x: 156, y: 10 }, { x: 158, y: 8 }, { x: 160, y: 6 }],
      props: [{ type: 'lamp', x: 158, y: 9 }, { type: 'lamp', x: 166, y: 13 }, { type: 'stone', x: 175, y: 13 }],
    },
  ],
});
