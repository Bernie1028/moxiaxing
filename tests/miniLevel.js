// 測試用的小關卡：沒有魔王，有一個坑、一隻敵人，沒有指定景色
module.exports = {
  id: 'mini', chapter: '測試', title: '小關卡', clearText: '過關', width: 60, timeLimit: 60, rating: { fastSec: 20, okSec: 40 },
  start: { x: 2, y: 13 }, checkpoint: { x: 25, y: 13 }, goal: { x: 50, y: 13 },
  sections: [
    { name: '前段', ground: [0, 20], enemies: [{ type: 'blob', x: 14, y: 13 }], coins: [{ x: [5, 7], y: 12 }] },
    { name: '後段', ground: [24, 59], props: [{ type: 'lamp', x: 30, y: 13 }] },
  ],
};
