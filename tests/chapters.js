// ===== 章節與存檔檢查：解鎖、選章、接續下一章、重新開啟後的進度、舊紀錄與壞掉的存檔 =====
//   node tests/chapters.js
const assert = require('assert');
const { loadGame } = require('./game.js');

const SAVE = 'moxiaxing.save.v2';
const CH1_DONE = { bestTime: 100, bestScore: 500, bestGrade: '乙' };
const VEIL = 40; // 轉場走完需要的格數（多留一點）
const CLEAR_FRAMES = 60;

// 開啟遊戲；records 為 localStorage 的初始內容
function open(records = {}) {
  const game = loadGame({ records });
  game.run(`G.levelId = resumeChapter(); resetGame();`);
  const press = (key, frames = VEIL) => game.run(`Input.pressed.${key} = true; for (let i = 0; i < ${frames}; i++) update();`);
  const at = () => game.run('[G.state, G.levelId, level.id].join()');
  // 直接抵達終點，停在結算畫面
  const finish = () => game.run(`G.runFrames = 3600; G.bossDefeated = true; if (G.boss) G.boss.state = 'dead'; reachGoal(); for (let i = 0; i < ${CLEAR_FRAMES}; i++) update();`);
  return { ...game, press, at, finish, saved: () => JSON.parse(game.storage[SAVE]) };
}
const withSave = (save) => ({ [SAVE]: typeof save === 'string' ? save : JSON.stringify(save) });

const TESTS = {
  '第一次玩只有第一章，左右鍵和其他鍵一樣直接開始': () => {
    const g = open();
    assert.equal(g.at(), 'title,ch1,ch1');
    g.press('ArrowRight', 1);
    assert.equal(g.at(), 'play,ch1,ch1');
  },

  '第一章過關後按繼續，直接進入第二章': () => {
    const g = open();
    g.press('Enter', 1);
    g.finish();
    assert.equal(g.saved().chapter, 'ch2');
    g.press('Enter');
    assert.equal(g.at(), 'play,ch2,ch2');
    assert.equal(g.run('G.score + G.runFrames < 100 && G.lives'), 3);
  },

  '過關後回標題，停在剛解鎖的章節，並可用左右鍵換章': () => {
    const g = open();
    g.press('Enter', 1);
    g.finish();
    g.press('KeyT');
    assert.equal(g.at(), 'title,ch2,ch2');
    g.press('ArrowLeft');
    assert.equal(g.at(), 'title,ch1,ch1');
    g.press('ArrowLeft'); // 前面沒有了：停在原處，不會誤開始
    assert.equal(g.at(), 'title,ch1,ch1');
    g.press('KeyD');
    assert.equal(g.at(), 'title,ch2,ch2');
  },

  '最後一章過關後按繼續是重玩同一章': () => {
    const g = open(withSave({ chapter: 'ch4', records: { ch1: CH1_DONE, ch2: CH1_DONE, ch3: CH1_DONE } }));
    g.press('Enter', 1);
    g.finish();
    g.press('Enter', 1);
    assert.equal(g.at(), 'play,ch4,ch4');
    assert.equal(g.saved().chapter, 'ch4');
  },

  '第三章過關後直接進第四章；早就過了第三章的存檔也能選到第四章': () => {
    const g = open(withSave({ chapter: 'ch3', records: { ch1: CH1_DONE, ch2: CH1_DONE } }));
    assert.equal(g.run('nextChapter()'), null);
    g.press('Enter', 1);
    g.finish();
    g.press('Enter');
    assert.equal(g.at(), 'play,ch4,ch4');
    const old = open(withSave({ chapter: 'ch3', records: { ch1: CH1_DONE, ch2: CH1_DONE, ch3: CH1_DONE } }));
    old.press('ArrowRight');
    assert.equal(old.at(), 'title,ch4,ch4');
  },

  '第二章過關後直接進第三章；早就過了第二章的存檔也能選到第三章': () => {
    const g = open(withSave({ chapter: 'ch2', records: { ch1: CH1_DONE } }));
    assert.equal(g.run('nextChapter()'), null);
    g.press('Enter', 1);
    g.finish();
    g.press('Enter');
    assert.equal(g.at(), 'play,ch3,ch3');
    const old = open(withSave({ chapter: 'ch2', records: { ch1: CH1_DONE, ch2: CH1_DONE } }));
    assert.equal(old.at(), 'title,ch2,ch2');
    old.press('ArrowRight');
    assert.equal(old.at(), 'title,ch3,ch3');
  },

  '重新開啟時從上次的章節開始，各章紀錄分開': () => {
    const first = open(withSave({ chapter: 'ch1', records: { ch1: CH1_DONE } }));
    first.press('ArrowRight');
    first.press('Enter', 1);
    first.finish();
    const again = open(first.storage);
    assert.equal(again.at(), 'title,ch3,ch3'); // 第二章剛過關，停在解鎖的第三章
    assert.deepEqual(again.saved().records.ch1, CH1_DONE);
    assert.ok(again.saved().records.ch2.bestTime > 0);
  },

  '轉場變黑的期間不接受其他操作': () => {
    const g = open(withSave({ chapter: 'ch1', records: { ch1: CH1_DONE } }));
    g.press('ArrowRight', 3);
    g.press('Enter', 3);
    assert.equal(g.at(), 'title,ch1,ch1');
    g.run(`for (let i = 0; i < ${VEIL}; i++) update();`);
    assert.equal(g.at(), 'title,ch2,ch2');
  },

  '只有一章時的舊紀錄會變成第一章的紀錄': () => {
    const g = open({ 'moxiaxing.records.v1': JSON.stringify({ bestScore: 900, bestTime: 88, bestGrade: '甲' }) });
    assert.equal(g.run("JSON.stringify(recordOf('ch1'))"), JSON.stringify({ bestTime: 88, bestScore: 900, bestGrade: '甲' }));
    assert.equal(g.run('nextChapter()'), 'ch2');
  },

  '存檔壞掉、章節不存在或還沒解鎖時，從第一章開始': () => {
    const broken = ['{壞掉', '3', '{"records":5}', { chapter: 'gone', records: {} }, { chapter: 'ch2', records: { ch1: { bestTime: 'x' } } }, { chapter: 'ch2', records: { ch1: null } }];
    for (const save of broken) assert.equal(open(withSave(save)).at(), 'title,ch1,ch1', JSON.stringify(save));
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
