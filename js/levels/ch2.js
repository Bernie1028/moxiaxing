'use strict';
// ===== 第二章　寒江夜渡（灰盒版：只有玩法，還沒有專屬景色） =====
// draft: true 表示製作中，不會出現在選章裡；用 index.html?level=ch2 進入。
// 新東西：斬索（吊橋、懸木、船纜、鉤索）與墨弩手。寫法見 docs/levels.md。
defineLevel({
  id: 'ch2',
  draft: true,
  chapter: '第二章',
  title: '寒江夜渡',
  clearText: '一 葦 渡 江',
  width: 172,
  timeLimit: 240,
  rating: { fastSec: 120, okSec: 190 },

  ambience: [
    { x: 10, wind: 0.5, crickets: 0.4, creek: 0.4 }, // 蘆葦灘
    { x: 50, wind: 0.4, creek: 0.5, chimes: 0.2 }, // 漁村
    { x: 76, wind: 0.8, creek: 0.9 }, // 斷橋
    { x: 100, wind: 0.5, creek: 0.6 }, // 渡口
    { x: 130, wind: 0.9, creek: 1 }, // 江心
    { x: 160, wind: 0.6, creek: 0.5, crickets: 0.2 }, // 對岸
  ],
  surfaces: [{ from: 0, type: 'grass' }, { from: 30, type: 'wood' }, { from: 85, type: 'stone' }, { from: 120, type: 'wood' }, { from: 148, type: 'grass' }],

  start: { x: 2, y: 13 },
  checkpoint: { x: 110, y: 13 }, // 渡口打完、上船之前：渡船失手從這裡重來
  goal: { x: 163, y: 13 },

  sections: [
    {
      name: '江邊蘆葦', // 坑 22–29：太寬跳不過，斬 20 的索放下吊橋
      ground: [0, 21],
      coins: [{ x: [6, 8], y: 12 }, { x: [23, 28], y: 12 }],
      enemies: [{ type: 'blob', x: 12, y: 13, count: 2 }],
      ropes: [{ type: 'bridge', x: 20, y: [11, 13], span: [22, 29] }],
      props: [{ type: 'lamp', x: 1, y: 13 }, { type: 'lamp', x: 18, y: 13 }],
    },
    {
      name: '漁村口', // 第一隻弩手單獨出現
      ground: [30, 66],
      enemies: [{ type: 'archer', x: 41, y: 13 }, { type: 'blob', x: 46, y: 13, count: 3 }],
      props: [{ type: 'lamp', x: 31, y: 13 }, { type: 'stone', x: 45, y: 13 }],
    },
    {
      name: '漁村上下路', // 上路：屋頂的弩手與銅錢；下路：一群墨魘和墨俑，跳起來斬 55 的索用懸木砸
      tiles: [
        { x: 48, y: 11, row: '====' },
        { x: 53, y: 8, row: '============' },
      ],
      coins: [{ x: [49, 50], y: 9 }, { x: [54, 61], y: 6 }],
      enemies: [
        { type: 'archer', x: 60, y: 7 }, // 再往右就會從背後射到過斷橋的人
        { type: 'blob', x: 57, y: 13, count: 3 }, { type: 'guard', x: 62, y: 13 },
      ],
      ropes: [{ type: 'log', x: 55, y: [9, 11], over: [57, 60], hang: 9 }],
      props: [{ type: 'lamp', x: 52, y: 13 }, { type: 'lamp', x: 65, y: 13 }],
    },
    {
      name: '斷橋', // 坑 67–84：對岸弩手以固定節奏射水平箭，看準再跳
      tiles: [{ x: 69, y: 12, row: '===' }, { x: 80, y: 12, row: '===' }, { x: 88, y: [12, 13], fill: 'B' }],
      platforms: [{ x: 73, y: 12, range: 3, speed: 0.02 }],
      coins: [{ x: [69, 71], y: 9 }, { x: [80, 82], y: 9 }],
      enemies: [{ type: 'archer', x: 88, y: 11, steady: true }],
    },
    {
      name: '渡口', // 弩手在後、墨俑在前
      ground: [85, 119],
      ambush: {
        arena: [90, 106],
        waves: [
          [{ type: 'archer', x: 104, y: 13 }, { type: 'guard', x: 99, y: 13 }],
          [{ type: 'archer', x: 91, y: 13 }, { type: 'blob', x: 101, y: 13, count: 3 }, { type: 'bat', x: 97, y: 10 }],
        ],
      },
      props: [{ type: 'lamp', x: 91, y: 13 }, { type: 'lamp', x: 105, y: 13 }],
    },
    {
      name: '江景', // 沒有敵人，喘口氣
      coins: [{ x: [112, 117], y: 12 }],
      props: [{ type: 'lamp', x: 109, y: 13 }, { type: 'stone', x: 114, y: 13 }, { type: 'lamp', x: 118, y: 13 }],
    },
    {
      name: '渡船', // 船 120–139，坑 140–147；斬 131 的船纜開戰，靠岸後跳板自動放下
      ground: [120, 139],
      tiles: [{ x: [120, 139], y: 14, fill: 'B' }],
      ropes: [
        { type: 'boat', x: 131, y: [11, 13], ambush: '渡船' },
        { type: 'bridge', span: [140, 147], after: '渡船' },
      ],
      ambush: {
        byRope: true,
        arena: [120, 139],
        attackers: 2,
        waves: [
          [{ type: 'blob', x: 134, y: 13, count: 3 }], // 一條鉤索：先學會去斷它
          [{ type: 'guard', x: 135, y: 13 }, { type: 'blob', x: 125, y: 13, count: 2 }], // 左右各一條，要選先斷哪邊
          [{ type: 'archer', x: 123, y: 13 }, { type: 'archer', x: 136, y: 13 }, { type: 'bat', x: 130, y: 10 }], // 兩側放箭
          [{ type: 'archer', x: 137, y: 13 }, { type: 'brute', x: 125, y: 13 }, { type: 'brute', x: 134, y: 13 }], // 全部一起來
        ],
        hooks: [
          { wave: 0, x: 122, brings: 'blob', every: 110, supply: 5 },
          { wave: 1, x: 122, brings: 'blob', every: 130, supply: 5 }, { wave: 1, x: 137, brings: 'blob', every: 130, supply: 5 },
          { wave: 2, x: 129, brings: 'blob', every: 120, supply: 5 },
          { wave: 3, x: 122, brings: 'blob', every: 150, supply: 6 }, { wave: 3, x: 138, brings: 'blob', every: 150, supply: 6 },
        ],
      },
    },
    {
      name: '對岸',
      ground: [148, 171],
      coins: [{ x: [152, 156], y: 12 }],
      props: [{ type: 'lamp', x: 149, y: 13 }, { type: 'stone', x: 158, y: 13 }],
    },
  ],
});
