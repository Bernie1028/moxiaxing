// ===== 關卡檢查：所有關卡資料正確、寫錯時有清楚的訊息、沒有魔王的關卡也能過關 =====
//   node tests/levels.js
const assert = require('assert');
const { loadGame } = require('./game.js');

const MAX_FRAMES = 1500;
const game = loadGame();

// 測試用的小關卡：沒有魔王，有一個坑、一隻敵人
const MINI = {
  id: 'mini', chapter: '測試', title: '小關卡', clearText: '過關', width: 60, timeLimit: 60, rating: { fastSec: 20, okSec: 40 },
  start: { x: 2, y: 13 }, checkpoint: { x: 25, y: 13 }, goal: { x: 50, y: 13 },
  sections: [
    { name: '前段', ground: [0, 20], enemies: [{ type: 'blob', x: 14, y: 13 }], coins: [{ x: [5, 7], y: 12 }] },
    { name: '後段', ground: [24, 59], props: [{ type: 'lamp', x: 30, y: 13 }] },
  ],
};
const define = (def) => game.run(`LEVELS.length = Math.min(LEVELS.length, builtIn); defineLevel(${JSON.stringify(def)});`);
const load = (def) => { define(def); game.run(`loadLevel('${def.id}')`); };

const TESTS = {
  '內建關卡的資料全部正確': () => {
    const ids = game.run('LEVELS.map((l) => l.id).join()').split(',');
    assert.ok(ids.length > 0);
    ids.forEach((id) => game.run(`loadLevel('${id}')`));
  },

  '寫錯的內容會一次列出，並指出區段與座標': () => {
    const broken = {
      ...MINI,
      goal: { x: 22, y: 13 },
      sections: [
        { ...MINI.sections[0], enemies: [{ type: 'dragon', x: 5, y: 13 }, { type: 'blob', x: 22, y: 13 }], tiles: [{ x: 58, y: 10, row: '?X??' }] },
        MINI.sections[1],
      ],
    };
    assert.throws(() => load(broken), (err) => {
      for (const part of ['［整關］終點 goal (22, 13) 腳下沒有地面', '［前段］不認得的敵人「dragon」', '［前段］敵人 blob (22, 13) 腳下沒有地面', '不認得的圖塊「X」', '圖塊 (60, 10) 超出關卡範圍']) {
        assert.ok(err.message.includes(part), `訊息裡沒有「${part}」：\n${err.message}`);
      }
      return true;
    });
  },

  '魔王場地超出關卡時會報錯': () => {
    const boss = { type: 'taotie', x: 40, y: 13, arena: [35, 70], respawn: { x: 30, y: 13 }, defeatText: '' };
    assert.throws(() => load({ ...MINI, boss }), /［魔王］位置要在場地 arena 之內/);
  },

  '關卡代號不能重複': () => {
    define(MINI);
    assert.throws(() => game.run(`defineLevel(${JSON.stringify(MINI)})`), /mini 重複登錄/);
  },

  '沒有魔王的關卡可以直接走到終點過關': () => {
    define(MINI);
    game.run("G.levelId = 'mini'; resetGame(); startNewRun();");
    const step = 'botStep(); G.player.inv = 2; update(); G.state';
    let frames = 0;
    while (game.run(step) !== 'clear' && frames < MAX_FRAMES) frames++;
    assert.equal(game.run('G.state'), 'clear');
    assert.equal(game.run('G.boss'), null);
    assert.equal(game.run('G.result.grade'), '甲');
  },
};

game.run('var builtIn = LEVELS.length;');
for (const [name, test] of Object.entries(TESTS)) {
  try {
    test();
    console.log(`✓ ${name}`);
  } catch (err) {
    console.log(`✗ ${name}\n  ${err.message}`);
    process.exitCode = 1;
  }
}
