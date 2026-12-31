// ===== 劇情演出檢查：停住與跳過、只播一次、不影響計時、敵人靠近就收掉、從頭玩到尾都播得到（js/story.js） =====
//   node tests/story.js
const assert = require('assert');
const { loadGame } = require('./game.js');
const MINI = require('./miniLevel.js');

const KEY = 'moxiaxing.story.v1';
const MAX_FRAMES = 12000;
const open = (id, seen = []) => {
  const game = loadGame({ story: true, records: { [KEY]: JSON.stringify(seen) } });
  game.run(`G.levelId = '${id}'; resetGame(); const step = (n) => { for (let i = 0; i < n; i++) update(); };`);
  return { ...game, seen: () => JSON.parse(game.storage[KEY] || '[]') };
};

const TESTS = {
  '第一章開場停住操作：世界靜止、不計時，播完才出現章名': () => {
    const g = open('ch1');
    g.run("startNewRun(); before = JSON.stringify(G.enemies); Input.down.ArrowRight = true; step(300);");
    assert.ok(g.run("storyHolding() && G.runFrames === 0 && G.time === level.timeLimit && G.toast === null && JSON.stringify(G.enemies) === before"));
    assert.equal(g.run('G.player.x'), g.run('level.start.tx * TILE + 3'));
    g.run('step(150);');
    assert.ok(g.run("!storyHolding() && G.toast.text === '楓林晚照' && G.runFrames > 0"));
    assert.deepEqual(g.seen(), ['ch1-開場']);
  },

  '從標題啟程：鏡頭一路滑到主角才結束演出；看過或跳過時很快就位': () => {
    const start = "setState('title'); step(5); Input.pressed.Enter = true; step(1);";
    const g = open('ch1');
    g.run(start);
    assert.ok(g.run('storyHolding() && departGlide(1) < 0.01 && titleFading()'));
    g.run('step(150);');
    assert.ok(g.run('departGlide(1) > 0.3 && departGlide(1) < 0.8 && !titleFading() && Depart.ink === 1'));
    g.run('while (storyHolding()) { glideAt = departGlide(1); inkAt = Depart.ink; step(1); }');
    assert.ok(g.run('glideAt === 1 && inkAt === 0'));
    const skip = open('ch1');
    skip.run(`${start} step(60); Input.pressed.Enter = true; step(50);`);
    assert.ok(skip.run('!storyHolding() && departGlide(1) === 1 && Depart.ink === 0 && G.runFrames > 40'));
    const again = open('ch1', ['ch1-開場']);
    again.run(`${start} step(50);`);
    assert.ok(again.run('departGlide(1) === 1 && Depart.ink === 0 && G.runFrames > 45'));
  },

  '按鍵可以跳過，但剛開始的連按不算，也不會順便起跳': () => {
    const g = open('ch1');
    g.run('startNewRun(); step(5); Input.pressed.Space = true; step(1);');
    assert.ok(g.run('storyHolding()'));
    g.run('step(30); Input.pressed.Space = true; step(3);');
    assert.ok(g.run('!storyHolding() && G.player.onGround'));
    assert.deepEqual(g.seen(), ['ch1-開場']);
  },

  '看過的不再播放；演出中可以暫停，回標題也不會卡住': () => {
    const g = open('ch1', ['ch1-開場']);
    g.run('startNewRun(); step(1);');
    assert.ok(g.run("!Story.scene && G.toast.text === '楓林晚照'"));
    const p = open('ch1');
    p.run('startNewRun(); step(40); Input.pressed.Escape = true; step(1);');
    assert.equal(p.run('G.state'), 'paused');
    p.run('Input.pressed.KeyT = true; step(1);');
    assert.ok(p.run("G.state === 'title' && !Story.scene"));
  },

  '第二章開場不停住操作': () => {
    const g = open('ch2');
    g.run('startNewRun(); Input.down.ArrowRight = true; step(40);');
    assert.ok(g.run("Story.scene.id === 'ch2-開場' && !storyHolding() && G.player.x > level.start.tx * TILE + 20 && G.runFrames === 40"));
  },

  '敵人靠近時收掉字幕': () => {
    const g = open('ch2');
    g.run("startNewRun(); step(30); G.enemies = [makeEnemy({ type: 'blob', tx: 5, ty: 13 })]; step(STORY.cut + 2);");
    assert.equal(g.run('Story.scene'), null);
  },

  '抵達終點先演出再結算，獸吼只傳一次，用時不受影響': () => {
    for (const skip of [false, true]) {
      const g = open('ch2', ['ch2-開場', 'ch2-江景']);
      g.run(`roars = 0; SFX.omen = () => { roars++; }; startNewRun(); G.enemies = []; level.ambushes.forEach((a) => G.ambushCleared.add(a.id));
        G.runFrames = 1200; G.player.x = level.goal.tx * TILE; G.player.y = (level.goal.ty + 1) * TILE - G.player.h; step(60);`);
      assert.ok(g.run("storyHolding() && G.state === 'play'"));
      g.run(skip ? 'Input.pressed.KeyX = true; step(2);' : 'step(500);');
      assert.equal(g.run('[G.state, roars, G.runFrames].join()'), 'clear,1,1201', `跳過：${skip}`);
    }
  },

  '四章從頭玩到尾都過得了關，每一段都播得到，重玩不再播': () => {
    for (const id of ['ch1', 'ch2', 'ch3', 'ch4']) {
      const g = open(id);
      const play = () => {
        g.run(`startNewRun(); for (let n = 0; n < ${MAX_FRAMES} && G.state !== 'clear'; n++) { if (!storyHolding()) botStep(); else Input.pressed = Object.create(null); G.player.inv = 2; G.lives = 9; update(); }`);
        assert.equal(g.run('G.state'), 'clear', id);
      };
      play();
      assert.deepEqual(g.seen().sort(), g.run("level.story.map((s) => s.id).join('|')").split('|').sort());
      const count = g.seen().length;
      g.run('held = false; const begin = beginStory; beginStory = (...a) => { held = true; begin(...a); }; resetGame();');
      play();
      assert.ok(!g.run('held') && g.seen().length === count);
    }
  },

  '劇情資料寫錯會指出來': () => {
    const bad = [
      { id: '甲', on: '不明', frames: 100, cards: [] },
      { id: '乙', on: 'cleared', after: '沒有', frames: 100, cards: [{ at: 10, until: 200, text: ['這一行字數實在是寫得太長太長太長了吧'] }] },
      { id: '乙', on: 'reach', x: 999, frames: 100, cards: [] },
    ];
    const { run } = loadGame();
    assert.throws(() => run(`buildLevel(${JSON.stringify({ ...MINI, story: bad })})`),
      /代號 id 重複[\s\S]*不認得的觸發方式「不明」[\s\S]*找不到圍攻戰「沒有」[\s\S]*每行 16 字[\s\S]*由早到晚[\s\S]*x 不在關卡內/);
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
