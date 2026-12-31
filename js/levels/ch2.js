'use strict';
// ===== 第二章　寒江夜渡（景色在 src/render3d/scenes/ch2/） =====
// 新東西：斬索（吊橋、懸木、船纜、鉤索）與墨弩手。寫法見 docs/levels.md。
defineLevel({
  id: 'ch2',
  scene: 'ch2',
  chapter: '第二章',
  title: '寒江夜渡',
  clearText: '一 葦 渡 江',
  omen: true, // 過關時遠山傳來吼聲
  width: 172,
  timeLimit: 240,
  rating: { fastSec: 120, okSec: 190 },

  ambience: [
    { x: 10, wind: 0.5, crickets: 0.4, creek: 0.4 }, // 蘆葦灘
    { x: 50, wind: 0.3, creek: 0.4, chimes: 0.2, crickets: 0.22 }, // 漁村
    { x: 76, wind: 0.35, creek: 1 }, // 斷橋：風停了，只剩水聲
    { x: 100, wind: 0.4, creek: 0.5 }, // 渡口
    { x: 111, wind: 0.12, creek: 0.2 }, // 江景：幾乎靜下來
    { x: 130, wind: 0.9, creek: 1 }, // 江心
    { x: 160, wind: 0.6, creek: 0.5, crickets: 0.2 }, // 對岸
  ],
  surfaces: [{ from: 0, type: 'grass' }, { from: 30, type: 'wood' }, { from: 85, type: 'stone' }, { from: 120, type: 'wood' }, { from: 148, type: 'grass' }],

  start: { x: 2, y: 13 },
  checkpoint: [
    { x: 65, y: 13, calm: true }, // 斷橋前：摔下去從這裡重來，身後打過的敵人不再出現
    { x: 110, y: 11 }, // 渡口高台：渡船失手從這裡重來
  ],
  goal: { x: 163, y: 10 },

  // 劇情：開場直接能走；江景登高時鏡頭拉遠；對岸該有鐘聲的時刻，傳來的是獸吼
  story: [
    { id: 'ch2-開場', on: 'start', frames: 260, cards: [{ at: 20, until: 255, gap: 60, text: ['墨知道，名字還在。', '今夜，它會追來。'] }] },
    { id: 'ch2-江景', on: 'reach', x: 109, pull: 1.32, frames: 380, cards: [{ at: 60, until: 370, gap: 120, text: ['當年過江，四十一人。', '今夜，一人。'] }] },
    {
      id: 'ch2-對岸', on: 'goal', hold: true, frames: 540,
      shot: { at: 'goal', up: 4, dist: 25, until: 540 },
      cues: [{ at: 330, name: 'omen' }],
      cards: [{ at: 40, until: 320, gap: 120, y: 88, text: ['那夜敵襲，雪嶺的鐘響到天明。', '敲鐘的四十人，沒有下山。'] }],
    },
  ],

  sections: [
    {
      name: '江邊蘆葦', // 先翻過一座土坡；坑 22–29 太寬跳不過，斬 20 的索放下吊橋
      ground: [0, 21],
      tiles: [{ x: [8, 12], y: 13, fill: '#' }, { x: [9, 11], y: 12, fill: '#' }],
      coins: [{ x: [9, 11], y: 10 }, { x: [23, 28], y: 12 }],
      enemies: [{ type: 'blob', x: 14, y: 13, count: 2 }],
      ropes: [{ type: 'bridge', x: 20, y: [11, 13], span: [22, 29] }],
      props: [{ type: 'lamp', x: 1, y: 13 }, { type: 'lamp', x: 18, y: 13 }],
    },
    {
      name: '漁村口', // 第一隻弩手單獨出現：躲在高台後可以擋箭。斷口 38–40 底下是淺灘，失足爬得起來
      ground: [30, 37],
      tiles: [{ x: [33, 37], y: 13, fill: '#' }, { x: [34, 37], y: 12, fill: '#' }, { x: [38, 40], y: 16, fill: '#' }, { x: [41, 66], y: [14, 16], fill: '#' }],
      coins: [{ x: [38, 40], y: 10 }],
      enemies: [{ type: 'archer', x: 43, y: 13 }, { type: 'blob', x: 47, y: 13, count: 3 }],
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
      props: [{ type: 'lamp', x: 52, y: 13 }, { type: 'lamp', x: 63, y: 13 }], // 63：照出棚下的墨俑
    },
    {
      name: '斷橋', // 坑 67–84：對岸弩手以固定節奏射水平箭，看準再跳
      tiles: [{ x: 69, y: 12, row: '===' }, { x: 80, y: 12, row: '===' }, { x: 88, y: [12, 13], fill: 'B' }],
      platforms: [{ x: 73, y: 12, range: 3, speed: 0.02 }],
      coins: [{ x: [69, 71], y: 9 }, { x: [80, 82], y: 9 }],
      enemies: [{ type: 'archer', x: 88, y: 11, steady: true }],
      props: [{ type: 'lamp', x: 86, y: 13 }], // 對岸的落點；坑中不放燈，留給月光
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
      name: '江景', // 登上牌樓高台看江景，沒有敵人，喘口氣；116–119 是登船的跳板
      tiles: [{ x: [107, 114], y: 13, fill: '#' }, { x: [108, 113], y: 12, fill: '#' }],
      coins: [{ x: [109, 113], y: 10 }],
      props: [{ type: 'lamp', x: 115, y: 13 }], // 引向跳板
    },
    {
      name: '渡船', // 船 120–139，坑 140–147；斬 131 的船纜開戰，靠岸後跳板自動放下
      ground: [120, 139],
      ropes: [
        { type: 'boat', x: 131, y: [11, 13], ambush: '渡船' },
        { type: 'bridge', span: [140, 147], after: '渡船' },
      ],
      props: [{ type: 'lamp', x: 126, y: 13 }, { type: 'lamp', x: 133, y: 13 }], // 避開船纜與鉤索，紅布條才不會被照成橘色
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
      name: '對岸', // 踩木樁過淺灘（152–157，失足爬得起來），登上江堤
      ground: [148, 151],
      tiles: [
        { x: [152, 157], y: 16, fill: '#' }, { x: 153, y: 14, row: '=.=' },
        { x: [158, 171], y: [14, 16], fill: '#' }, { x: [159, 171], y: 13, fill: '#' }, { x: [160, 171], y: 12, fill: '#' }, { x: [161, 171], y: 11, fill: '#' },
      ],
      coins: [{ x: 153, y: 12 }, { x: 155, y: 12 }, { x: [159, 161], y: 9 }],
      props: [{ type: 'lamp', x: 149, y: 13 }],
    },
  ],
});
