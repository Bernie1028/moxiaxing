// ===== 打擊回饋檢查：只有 feel.js 能改停頓與震動、同時發生時取較大的、停頓與慢動作的節奏 =====
//   node tests/feel.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { loadGame, ROOT } = require('./game.js');

const FIELDS = ['hitstop', 'slowmo', 'shake', 'punch'];
const CLEAR = 'Object.assign(G, { hitstop: 0, slowmo: 0, shake: 0, punch: 0 });';
const SOURCES = fs.readdirSync(path.join(ROOT, 'js'), { recursive: true }).filter((f) => f.endsWith('.js'))
  .map((name) => ({ name, code: fs.readFileSync(path.join(ROOT, 'js', name), 'utf8') }));
const game = loadGame();
const json = (code) => JSON.parse(game.run(`JSON.stringify(${code})`));
const state = () => json('[G.hitstop, G.slowmo, G.shake, G.punch]');

const TESTS = {
  '停頓、慢動作、震動、推近只在 feel.js 修改': () => {
    const write = new RegExp(`G\\.(${FIELDS.join('|')})\\s*([-+*/]?=(?!=)|\\+\\+|--)`);
    const bad = SOURCES.filter((s) => s.name !== 'feel.js' && write.test(s.code)).map((s) => s.name);
    assert.deepEqual(bad, [], `請改用 feel(FEEL.名稱)：${bad.join('、')}`);
  },

  '用到的回饋都有定義，表裡沒有寫錯的欄位': () => {
    const names = json('Object.keys(FEEL)');
    const used = SOURCES.flatMap((s) => [...s.code.matchAll(/FEEL\.(\w+)/g)].map((m) => m[1]));
    assert.deepEqual(used.filter((n) => !names.includes(n)), []);
    assert.deepEqual(names.filter((n) => !used.includes(n)), [], '有沒用到的回饋');
    const keys = json('Object.values(FEEL).flatMap(Object.keys)');
    assert.deepEqual(keys.filter((k) => ![...FIELDS, 'buzz'].includes(k)), []);
  },

  '小的一擊不會打斷大的': () => {
    game.run(`${CLEAR} feel(FEEL.bossDie); feel(FEEL.hurt);`);
    assert.deepEqual(state(), [30, 0, 12, 0]);
  },

  '停頓先走完，慢動作再每兩格前進一格': () => {
    const ticks = game.run(`${CLEAR} feel({ hitstop: 2, slowmo: 4 }); Array.from({ length: 7 }, tickFreeze).map(Number).join('')`);
    assert.equal(ticks, '1101010');
    assert.deepEqual(state(), [0, 0, 0, 0]);
  },

  '第三刀與普通刀的份量不同': () => {
    const hit = (n) => {
      game.run(`resetGame(); startNewRun(); ${CLEAR} G.player.slash = ${n}; G.player.rush = false; hitFeedback(G.player, 0, 0);`);
      return state();
    };
    assert.deepEqual(hit(0), [4, 0, 4, 0]);
    assert.deepEqual(hit(2), [11, 0, 7, 1]);
  },
};

for (const [name, test] of Object.entries(TESTS)) {
  try {
    test();
    console.log(`✓ ${name}`);
  } catch (err) {
    console.log(`✗ ${name}\n  ${err.message}`);
    process.exitCode = 1;
  }
}
