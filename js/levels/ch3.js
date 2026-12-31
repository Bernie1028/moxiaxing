'use strict';
// ===== 第三章　空倉燈火 =====
// 新東西：斬燈（燒開墨牆、燒倒敵人）與墨潮追逐。寫法見 docs/levels.md。
defineLevel({
  id: 'ch3',
  scene: 'ch3',
  chapter: '第三章',
  title: '空倉燈火',
  clearText: '一 炬 焚 冊',
  width: 388,
  timeLimit: 315,
  rating: { fastSec: 145, okSec: 225 },

  ambience: [
    { x: 10, wind: 0.6, crickets: 0.35 }, // 倉外
    { x: 36, wind: 0.2 }, // 進倉：聲音一下子悶掉
    { x: 150, wind: 0.12 },
    { x: 360, wind: 0.3 },
    { x: 374, wind: 0.7, crickets: 0.3 }, // 出倉
  ],
  surfaces: [{ from: 0, type: 'grass' }, { from: 32, type: 'wood' }, { from: 367, type: 'grass' }],

  start: { x: 2, y: 13 },
  checkpoint: [
    { x: 99, y: 13, calm: true }, // 帳房圍攻前
    { x: 150, y: 13, calm: true }, // 墨潮前
    { x: 236, y: 13, calm: true }, // 追逐中途
    { x: 285, y: 13, calm: true }, // 塌倉前
  ],
  goal: { x: 376, y: 13 },
  tide: { from: 156 }, // 走過這裡，墨潮從身後湧出

  story: [
    { id: 'ch3-開場', on: 'start', frames: 280, cards: [{ at: 20, until: 275, gap: 80, text: ['那年他來求糧。', '守倉的人說：倉空了。'] }] },
    { id: 'ch3-名冊', on: 'cleared', after: '帳房', frames: 250, cards: [{ at: 40, until: 245, text: ['名冊上寫著：雪嶺四十人，棄守。'] }] },
    { id: 'ch3-官袍', on: 'reach', x: 138, frames: 220, cards: [{ at: 10, until: 215, text: ['塗名的人，也被墨吞了名字。'] }] },
    { id: 'ch3-混沌', on: 'reach', x: 157, frames: 200, cards: [{ at: 20, until: 195, text: ['掩人之功，藏人之罪。'] }] },
    {
      id: 'ch3-結尾', on: 'goal', hold: true, frames: 420,
      shot: { at: 'goal', up: 2, dist: 20, until: 420 },
      cues: [{ at: 60, name: 'burn' }],
      cards: [{ at: 40, until: 410, gap: 130, y: 88, text: ['假的名冊，燒了。', '真的，在他背上。'] }],
    },
  ],

  sections: [
    {
      name: '倉外矮牆', // 翻過兩道矮牆，第一盞燈燒開倉門口的墨牆
      ground: [0, 78],
      tiles: [
        { x: [9, 10], y: [12, 13], fill: '#' },
        { x: [15, 18], y: [12, 13], fill: '#' }, { x: [16, 17], y: 11, fill: '#' },
      ],
      coins: [{ x: [9, 10], y: 10 }, { x: [16, 17], y: 9 }],
      enemies: [{ type: 'blob', x: 21, y: 13, count: 2 }],
      ropes: [{ type: 'lamp', x: 26, y: [11, 13], at: 28, hang: 8, burns: { x: [30, 31], y: [4, 13] } }],
      props: [{ type: 'lamp', x: 1, y: 13 }, { type: 'lamp', x: 13, y: 13 }],
    },
    {
      name: '糧倉', // 爬過糧袋；第二盞燈底下正好有一群墨魘
      tiles: [
        { x: 34, y: 13, fill: 'B' }, { x: [35, 36], y: [12, 13], fill: 'B' }, { x: [37, 41], y: [11, 13], fill: 'B' },
        { x: [54, 56], y: [12, 13], fill: 'B' }, { x: [57, 60], y: [10, 13], fill: 'B' }, { x: [61, 62], y: [12, 13], fill: 'B' },
        { x: 64, y: 9, row: '====' },
      ],
      coins: [{ x: [38, 40], y: 9 }, { x: [57, 59], y: 8 }, { x: [64, 67], y: 7 }],
      enemies: [
        { type: 'blob', x: 46, y: 13, count: 4 }, { type: 'guard', x: 51, y: 13 },
        { type: 'archer', x: 60, y: 9 }, { type: 'blob', x: 69, y: 13, count: 3 },
      ],
      ropes: [{ type: 'lamp', x: 43, y: [11, 13], at: 47, hang: 7 }],
      props: [{ type: 'lamp', x: 33, y: 13 }, { type: 'lamp', x: 63, y: 13 }, { type: 'lamp', x: 74, y: 13 }],
    },
    {
      name: '樑架', // 上路走橫樑與吊籃；掉進下面的地窖不會死，但有一群敵人，可以先從樑上斬燈燒掉
      tiles: [
        { x: 76, y: 11, row: '===' }, { x: 80, y: 9, row: '=====' }, { x: 93, y: 9, row: '====' },
        { x: [79, 96], y: 16, fill: '#' },
      ],
      platforms: [{ x: 86, y: 9, range: 3, speed: 0.02 }],
      coins: [{ x: [81, 83], y: 7 }, { x: [87, 91], y: 6 }, { x: [94, 95], y: 7 }],
      enemies: [{ type: 'blob', x: 86, y: 15, count: 4 }, { type: 'guard', x: 92, y: 15 }, { type: 'bat', x: 92, y: 6 }],
      ropes: [{ type: 'lamp', x: 83, y: [6, 8], at: 87, hang: 11 }],
      props: [{ type: 'lamp', x: 80, y: 15 }, { type: 'lamp', x: 95, y: 15 }],
    },
    {
      name: '帳房', // 圍攻：兩盞燈各能用一次，留給哪一波由玩家決定
      ground: [97, 191],
      ambush: {
        arena: [102, 121],
        attackers: 2,
        waves: [
          [{ type: 'blob', x: 112, y: 13, count: 4 }],
          [{ type: 'archer', x: 119, y: 13 }, { type: 'guard', x: 114, y: 13 }, { type: 'blob', x: 103, y: 13, count: 2 }],
          [{ type: 'brute', x: 104, y: 13 }, { type: 'brute', x: 118, y: 13 }, { type: 'blob', x: 110, y: 13, count: 3 }],
        ],
      },
      ropes: [
        { type: 'lamp', x: 105, y: [11, 13], at: 108, hang: 8 },
        { type: 'lamp', x: 118, y: [11, 13], at: 115, hang: 8 },
      ],
      props: [{ type: 'lamp', x: 101, y: 13 }, { type: 'lamp', x: 111, y: 13 }, { type: 'lamp', x: 122, y: 13 }],
    },
    {
      name: '藏糧', // 沒有敵人：原來糧袋一路堆到屋頂。爬上去、再下來，盡頭是空官袍
      tiles: [
        { x: [126, 127], y: 13, fill: 'B' }, { x: [128, 129], y: [12, 13], fill: 'B' }, { x: [130, 131], y: [10, 13], fill: 'B' },
        { x: [132, 136], y: [8, 13], fill: 'B' }, { x: [137, 140], y: [10, 13], fill: 'B' }, { x: [141, 143], y: [12, 13], fill: 'B' },
      ],
      coins: [{ x: [132, 136], y: 6 }, { x: [138, 139], y: 8 }],
      props: [{ type: 'lamp', x: 134, y: 7 }, { type: 'lamp', x: 145, y: 13 }],
    },
    {
      name: '墨潮前段', // 跨糧袋、燒開墨牆、跳過地窖（失足只是慢下來），再上高台
      tiles: [
        { x: [164, 165], y: 13, fill: 'B' }, { x: [171, 172], y: 13, fill: 'B' }, { x: [173, 174], y: [12, 13], fill: 'B' },
        { x: [192, 195], y: 16, fill: '#' }, { x: [196, 212], y: [14, 16], fill: '#' },
        { x: [199, 200], y: [12, 13], fill: 'B' }, { x: [201, 212], y: [11, 13], fill: 'B' },
      ],
      coins: [{ x: [164, 165], y: 11 }, { x: [173, 174], y: 10 }, { x: [192, 195], y: 11 }],
      enemies: [{ type: 'blob', x: 189, y: 13 }],
      ropes: [
        { type: 'lamp', x: 180, y: [11, 13], at: 182, hang: 8, burns: { x: [184, 185], y: [4, 13] } },
        { type: 'lamp', x: 208, y: [8, 10], at: 206, hang: 5 }, // 不斬也能過；斬了能擋住墨潮，走樑時不必趕
      ],
      props: [{ type: 'lamp', x: 158, y: 13 }, { type: 'lamp', x: 168, y: 13 }, { type: 'lamp', x: 178, y: 13 }, { type: 'lamp', x: 197, y: 13 }],
    },
    {
      name: '墨潮樑架', // 橫樑 214–229；掉到底下走得慢，還要爬上來
      tiles: [
        { x: 214, y: 10, row: '====' }, { x: 220, y: 9, row: '====' }, { x: 226, y: 10, row: '====' },
        { x: [213, 230], y: 16, fill: '#' }, { x: [231, 277], y: [14, 16], fill: '#' },
      ],
      coins: [{ x: [215, 216], y: 8 }, { x: [221, 222], y: 7 }, { x: [227, 228], y: 8 }],
      props: [{ type: 'lamp', x: 211, y: 10 }, { type: 'lamp', x: 223, y: 15 }, { type: 'lamp', x: 232, y: 13 }],
    },
    {
      name: '墨潮後段', // 第二道墨牆的燈要跳起來才斬得到
      tiles: [
        { x: [252, 253], y: [12, 13], fill: 'B' }, { x: [254, 256], y: [10, 13], fill: 'B' }, { x: [257, 258], y: [12, 13], fill: 'B' },
        { x: [278, 281], y: 16, fill: '#' }, { x: 279, y: 12, row: '==' },
      ],
      coins: [{ x: [254, 256], y: 8 }, { x: [279, 280], y: 10 }],
      enemies: [{ type: 'blob', x: 262, y: 13 }, { type: 'blob', x: 265, y: 13 }],
      ropes: [
        { type: 'lamp', x: 243, y: [11, 13], at: 245, hang: 8, burns: { x: [247, 248], y: [4, 13] } },
        { type: 'lamp', x: 270, y: [9, 11], at: 272, hang: 7, burns: { x: [274, 275], y: [4, 13] } },
      ],
      props: [{ type: 'lamp', x: 241, y: 13 }, { type: 'lamp', x: 250, y: 13 }, { type: 'lamp', x: 260, y: 13 }, { type: 'lamp', x: 268, y: 13 }],
    },
    {
      name: '塌倉', // 在兩座糧堆頂上奔跑，再燒開第三道墨牆、跳過長地窖；掉下去只是變慢，都爬得回來
      tiles: [
        { x: [282, 327], y: [14, 16], fill: '#' }, { x: [328, 343], y: 16, fill: '#' }, { x: [344, 351], y: [14, 16], fill: '#' },
        { x: [292, 293], y: [12, 13], fill: 'B' }, { x: [294, 299], y: [10, 13], fill: 'B' }, { x: 301, y: 9, row: '===' },
        { x: 305, y: [12, 13], fill: 'B' }, { x: [306, 311], y: [10, 13], fill: 'B' }, { x: [312, 313], y: [12, 13], fill: 'B' },
        { x: 329, y: 12, row: '===' }, { x: 334, y: 10, row: '====' }, { x: 340, y: 11, row: '===' },
      ],
      coins: [{ x: [295, 298], y: 8 }, { x: [301, 303], y: 7 }, { x: [334, 337], y: 8 }],
      enemies: [{ type: 'blob', x: 324, y: 13 }],
      ropes: [
        { type: 'lamp', x: 315, y: [11, 13], at: 317, hang: 8, burns: { x: [320, 321], y: [4, 13] } },
        { type: 'lamp', x: 347, y: [11, 13], at: 345, hang: 8 }, // 不擋路：斬了能把墨潮攔在身後，從容走到倉門
      ],
      props: [{ type: 'lamp', x: 290, y: 13 }, { type: 'lamp', x: 308, y: 9 }, { type: 'lamp', x: 326, y: 13 }, { type: 'lamp', x: 336, y: 15 }],
    },
    {
      name: '倉門', // 斬落大火盆：燒退墨潮，也燒開倉門
      ground: [352, 387],
      ropes: [{ type: 'lamp', big: true, endsTide: true, x: 362, y: [11, 13], at: 358, hang: 6, burns: { x: [365, 366], y: [2, 13] } }],
      props: [{ type: 'lamp', x: 353, y: 13 }, { type: 'lamp', x: 370, y: 13 }],
    },
  ],
});
