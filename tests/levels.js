// ===== 關卡檢查：所有關卡資料正確、寫錯時有清楚的訊息、沒有魔王的關卡也能過關 =====
//   node tests/levels.js
const assert = require('assert');
const { loadGame } = require('./game.js');
const MINI = require('./miniLevel.js');

const MAX_FRAMES = 1500;
const DRAFT_FRAMES = 12000;
const game = loadGame();

const define = (def) => game.run(`LEVELS.length = Math.min(LEVELS.length, builtIn); defineLevel(${JSON.stringify(def)});`);
const load = (def) => { define(def); game.run(`loadLevel('${def.id}')`); };

const TESTS = {
  '內建關卡的資料全部正確': () => {
    const ids = game.run('[...LEVELS, ...DRAFTS].map((l) => l.id).join()').split(',');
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

  '第二章會受傷也走得完：不同時機出發，只有斷橋會摔死，而且從斷橋前重來': () => {
    for (const wait of [0, 23, 47, 71]) {
      const { run } = loadGame();
      run(`G.levelId = 'ch2'; resetGame(); startNewRun(); falls = []; back = []; for (let i = 0; i < ${wait}; i++) update();`);
      run(`was = G.state; for (let n = 0; n < ${DRAFT_FRAMES} && G.state !== 'clear'; n++) {
        G.lives = 9; botStep(); update();
        if (was === 'play' && G.state === 'dying' && G.player.fell) falls.push(Math.round(G.player.x / TILE));
        if (was === 'dying' && G.state === 'play') back.push(Math.round(G.player.x / TILE));
        was = G.state; }`);
      assert.equal(run('G.state'), 'clear', `等 ${wait} 格出發，停在第 ${run('Math.round(G.player.x / TILE)')} 格`);
      const falls = run('falls.join()').split(',').filter(Boolean).map(Number);
      assert.ok(falls.every((x) => x >= 66 && x <= 84), `摔落位置：${falls}`);
      if (falls.length) assert.ok(run('back.includes(65)'), `重生位置：${run('back.join()')}`);
    }
  },

  '第二章的淺灘爬得起來，不會失去一命也不會卡住': () => {
    for (const [from, to] of [[39, 42], [152, 159], [154, 159], [156, 159]]) {
      const { run } = loadGame();
      run(`G.levelId = 'ch2'; resetGame(); startNewRun(); G.enemies = []; level.ambushes.forEach((a) => G.ambushCleared.add(a.id)); resetRopes();
        Object.assign(G.player, { x: ${from} * TILE, prevX: ${from} * TILE, y: 15 * TILE, prevY: 15 * TILE });
        for (let i = 0; i < 400 && G.player.x < ${to} * TILE; i++) { G.enemies = []; botStep(); update(); }`);
      assert.ok(run(`G.player.x >= ${to} * TILE && G.deathCount === 0`), `從第 ${from} 格爬不出來`);
    }
  },

  '驛站可以有好幾座：從最近的重來，不會卡在方塊裡，斷橋前那座身後不再有敵人': () => {
    const { run } = loadGame();
    run("G.levelId = 'ch2'; resetGame(); startNewRun();");
    [65, 110].forEach((x, i) => {
      run(`cp = level.checkpoints[${i}]; G.enemies = []; G.player.x = cp.tx * TILE + 2; G.player.y = (cp.ty + 1) * TILE - G.player.h; update(); spawnActors(); update();`);
      assert.equal(run('G.station'), i);
      assert.equal(run('Math.floor(G.player.x / TILE)'), x);
      assert.ok(run('!solidAt(Math.floor(G.player.x / TILE), Math.floor((G.player.y + G.player.h - 2) / TILE)) && G.player.onGround'));
      if (i === 0) assert.ok(run('G.enemies.length > 0 && G.enemies.every((e) => e.x > 65 * TILE)'));
    });
    const bad = { ...MINI, checkpoint: [{ x: 25, y: 13 }, { x: 10, y: 14 }] };
    assert.throws(() => load(bad), /埋在方塊裡[\s\S]*由左到右/);
  },

  '有墨俑或厲魘的圍攻場地有台階時會報錯': () => {
    const siege = { name: '台階', tiles: [{ x: 8, y: 13, fill: '#' }], ambush: { arena: [4, 18], waves: [[{ type: 'guard', x: 6, y: 13 }]] } };
    assert.throws(() => load({ ...MINI, sections: [...MINI.sections, siege] }), /圍攻場地第 8 格不平整/);
  },

  '第二章可以從頭走到過關': () => {
    const { run } = loadGame();
    run("G.levelId = 'ch2'; resetGame(); startNewRun();");
    let frames = 0;
    while (run('botStep(); G.player.inv = 2; G.lives = 9; update(); G.state') !== 'clear' && frames < DRAFT_FRAMES) frames++;
    assert.equal(run('G.state'), 'clear', `停在第 ${run('Math.round(G.player.x / TILE)')} 格`);
    assert.ok(run('G.deathCount') <= 1, '斷橋可能跳不準，其他地方不該失手');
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
