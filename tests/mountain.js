// ===== 第四章的新玩法檢查：斬鐘（js/bells.js）、風、雪簷、雪球（js/mountain.js）、窮奇（js/bosses/qiongqi.js） =====
//   node tests/mountain.js
const assert = require('assert');
const { loadGame } = require('./game.js');

const MAX_FRAMES = 16000;
// 高處的小關卡：地面在第 13 列，右邊 30 格起是第 0 列的高崖，崖邊有上升風
const FIELD = {
  id: 'peak', chapter: '測試', title: '高處', clearText: '過關', width: 80, top: -20, timeLimit: 300, rating: { fastSec: 20, okSec: 40 },
  start: { x: 3, y: 13 }, checkpoint: { x: 12, y: 13, calm: true }, goal: { x: 76, y: -1 },
  sections: [
    {
      name: '崖下', ground: [0, 25],
      bells: [{ x: 8, y: [11, 13], curtain: { x: [20, 20], y: [5, 13] }, ice: [{ x: [5, 6], y: 6 }] }],
    },
    { name: '風口', winds: [{ x: [26, 29], y: [-3, 16], up: true }] },
    {
      name: '高崖', ground: [30, 45], tiles: [{ x: [30, 45], y: [0, 13], fill: '#' }],
      snowballs: [{ x: 44, y: -1, dir: -1, every: 100 }],
    },
    { name: '雪簷', platforms: [{ x: 47, y: 0, crumble: true }], winds: [{ x: [46, 54], y: [-10, 3], push: -0.8, beat: [60, 60] }] },
    { name: '對岸', ground: [55, 79], tiles: [{ x: [55, 79], y: [0, 13], fill: '#' }] },
  ],
};

const HELPERS = `
  const step = (n = 1) => { for (let i = 0; i < n; i++) update(); };
  const place = (tx, ty, facing = 1) => { const p = G.player; Object.assign(p, { x: tx * TILE, prevX: tx * TILE, y: (ty + 1) * TILE - p.h, vx: 0, vy: 0, onGround: true, facing }); p.prevY = p.safeY = p.y; G.camX = Math.max(0, p.x - VW / 2); };
  const foe = (type, tx, ty) => { const e = makeEnemy({ type, tx, ty }); e.active = true; G.enemies.push(e); return e; };
  const slashNow = (n = 12) => { Input.pressed.KeyX = true; step(n); };
  const noSnow = () => { G.snow.waits = [1e9]; G.snow.balls = []; };`;

function game() {
  const { run } = loadGame();
  run(HELPERS);
  run(`defineLevel(${JSON.stringify(FIELD)}); G.levelId = 'peak'; resetGame(); startNewRun(); step(10);`);
  return run;
}

// 直接開打窮奇
function bossGame() {
  const { run } = loadGame();
  run(HELPERS);
  run("G.levelId = 'ch4'; resetGame(); startNewRun(); step(5); place(level.boss.arenaL + 8, -25); startBossFight(); for (let i = 0; i < 400 && G.boss.state === 'intro'; i++) step();");
  return run;
}

const TESTS = {
  // ---- 斬鐘 ----
  '一刀敲響銅鐘：冰簾碎開讓路，還在搖晃時敲不響': () => {
    const run = game();
    assert.ok(run('solidAt(20, 13)'));
    run('place(7, 13); slashNow();');
    assert.equal(run('[G.bells[0].rung, solidAt(20, 13)].join()'), '1,false');
    run('step(20); slashNow();');
    assert.equal(run('G.bells[0].rung'), 1);
  },
  '鐘聲震落飛鴉，冰柱砸倒底下的小怪，過一陣子會再結': () => {
    const run = game();
    run("crow = foe('bat', 10, 9); blob = foe('blob', 5, 13); blob.speed = 0; ringBell(G.bells[0], 1); down = false; for (let i = 0; i < 60; i++) { blob.x = 5.3 * TILE; step(); }");
    assert.ok(run('!!crow.dead || !G.enemies.includes(crow)'));
    assert.ok(run('!!blob.dead || !G.enemies.includes(blob)'));
    run('step(ICE.regrow);');
    assert.ok(run("G.bells[0].icicles.every((i) => i.state === 'hang' && i.t >= ICE.regrow)"));
  },
  '抵達驛站後失手，震碎的冰簾不會再長回來': () => {
    const run = game();
    run('ringBell(G.bells[0], 1); place(14, 13); step(15); killPlayer(false); for (let i = 0; i < 400 && G.state !== "play"; i++) step(); step(5);');
    assert.equal(run('[G.state, solidAt(20, 13)].join()'), 'play,false');
  },

  // ---- 風 ----
  '跳進上升風會被托到十幾格高的崖上，按著不放或放開都一樣': () => {
    for (const hold of [true, false]) {
      const run = game();
      run(`noSnow(); place(25, 13); Input.down.ArrowRight = true; Input.down.Space = ${hold}; Input.pressed.Space = true;
        for (let i = 0; i < 300 && !(G.player.onGround && G.player.x > 30 * TILE); i++) { if (G.player.x > 28 * TILE && G.player.y + G.player.h > 0) Input.down.ArrowRight = false; else Input.down.ArrowRight = true; step(); }`);
      assert.equal(run('Math.round((G.player.y + G.player.h) / TILE)'), 0, `按住：${hold}`);
    }
  },
  '側風把人往後吹，停下來時不吹，也不會推進牆裡': () => {
    const run = game();
    run("noSnow(); place(56, -1); G.player.x = 54 * TILE; G.player.y = -8 * TILE; w = level.winds.find((o) => o.push); G.runFrames = 0; x = G.player.x; updateWinds(G.player); blown = G.player.x - x; G.runFrames = 70; x = G.player.x; updateWinds(G.player); calm = G.player.x - x;");
    assert.ok(run('blown < 0 && calm === 0'));
    run('place(46, 5); G.player.x = 46 * TILE; blowPlayer(G.player, -0.8);');
    assert.equal(run('G.player.x'), run('46 * TILE'));
  },

  // ---- 雪簷 ----
  '雪簷踩上去一會兒就垮，過一陣子積回原處': () => {
    const run = game();
    run('noSnow(); level.winds.length = 0; pl = G.platforms[0]; place(48, -1); step(10); stood = G.player.onGround && !pl.gone; step(CRUMBLE.hold);');
    assert.ok(run('stood && pl.gone > 0 && !G.player.onGround'));
    run('place(35, -1); noSnow(); step(CRUMBLE.back + 5);');
    assert.ok(run('!pl.gone && pl.y === pl.y0'));
  },
  '從高處摔下去很快就重來，不必等掉到最底': () => {
    const run = game();
    run('noSnow(); level.winds.length = 0; place(46, -1); G.player.x = 52 * TILE; n = 0; while (G.state === "play" && n < 400) { step(); n++; }');
    assert.ok(run('G.state === "dying" && n < 90 && G.player.fell'), `花了 ${run('n')} 格`);
  },

  // ---- 雪球 ----
  '雪球滾下來會撞傷主角；揮刀斬碎就沒事': () => {
    const hurt = game();
    hurt('place(36, -1); step(160);');
    assert.equal(hurt('G.player.hp'), hurt('HEALTH.max - SNOWBALL.dmg'));
    const cut = game();
    cut('place(36, -1); for (let i = 0; i < 130; i++) { if (G.snow.balls.some((b) => b.x - G.player.x < 34) && !G.player.attack) Input.pressed.KeyX = true; step(); }');
    assert.ok(cut('G.player.hp === HEALTH.max && G.score > 0'));
  },
  '雪球也會撞倒小怪，鐘聲能震碎附近的雪球': () => {
    const run = game();
    run("place(32, -1); G.player.inv = 1e9; e = foe('blob', 40, -1); for (let i = 0; i < 90; i++) { G.player.inv = 9; step(); }");
    assert.ok(run('!!e.dead || !G.enemies.includes(e)'));
    run('G.snow.balls = [{ x: 9 * TILE, y: 12 * TILE, w: 22, h: 22, life: 99 }]; ringBell(G.bells[0], 1);');
    assert.ok(run('G.snow.balls.every((b) => b.dead)'));
  },

  // ---- 窮奇 ----
  '窮奇飛著時敲鐘會把牠震落，昏倒時碰到不會受傷': () => {
    const run = bossGame();
    run("setBossState(G.boss, 'windBlade'); G.boss.y = -33 * TILE; ringBell(G.bells.find((b) => b.brittle), 1);");
    assert.equal(run('G.boss.state'), 'fall');
    run("for (let i = 0; i < 200 && G.boss.state !== 'stunned'; i++) step(); G.player.inv = 0; G.player.x = G.boss.x + 10; G.player.y = -24 * TILE - G.player.h; hp = G.player.hp; step(5);");
    assert.equal(run('G.boss.state + (G.player.hp - hp)'), 'stunned0');
  },
  '半血時窮奇撞毀左邊的鐘，最後一鐘不會被毀': () => {
    const run = bossGame();
    run("G.boss.hp = G.boss.maxHp / 2 - 1; setBossState(G.boss, 'windWreck'); for (let i = 0; i < 400; i++) { G.player.inv = 9; step(); }");
    assert.equal(run('G.bells.map((b) => +b.broken).slice(-2).join()'), '1,0');
  },
  '窮奇的每個招式都有粒子，攻擊會震動畫面': () => {
    const shaking = ['windSwoop', 'swoop', 'windBlade', 'blade', 'whirl', 'windWreck', 'stunned'];
    for (const state of [...shaking, 'rise', 'skid', 'wreck', 'fall', 'rest']) {
      const run = bossGame();
      run(`b = G.boss; b.y = ${['rise', 'swoop', 'skid', 'rest', 'stunned'].includes(state)} ? footY(b) : hoverY(b); b.targetX = b.x; G.shake = 0; G.particles = []; setBossState(b, '${state}');
        most = 0; shook = 0; for (let i = 0; i < 14 && b.state === '${state}'; i++) { G.player.inv = 9; step(); most = Math.max(most, G.particles.length); shook = Math.max(shook, G.shake); }`);
      assert.ok(run('most') > 5 && run('most') < 500, `${state} 的粒子：${run('most')}`);
      if (shaking.includes(state)) assert.ok(run('shook') > 0, `${state} 沒有震動`);
    }
  },
  '打倒窮奇後要親手敲響最後一鐘才過關': () => {
    const run = bossGame();
    run("Story.on = false; G.bossDefeated = true; G.boss.state = 'dead'; G.arenaLock = false; G.enemies = []; place(207, -25); step(200);");
    assert.equal(run('G.state'), 'play');
    run('place(208, -25); slashNow(); step(700);');
    assert.equal(run('G.state'), 'clear');
  },

  // ---- 整章 ----
  '第四章走得完，從起點到終點爬升三十八格': () => {
    const { run } = loadGame();
    run(`G.levelId = 'ch4'; resetGame(); startNewRun(); for (let n = 0; n < ${MAX_FRAMES} && G.state !== 'clear'; n++) { G.lives = 9; botStep(); update(); }`);
    assert.equal(run('G.state'), 'clear', `停在第 ${run('Math.round(G.player.x / TILE)')} 格`);
    assert.equal(run('level.start.ty - level.goal.ty'), 38);
  },
  '資料寫錯會指出來': () => {
    const { run } = loadGame();
    const bad = { ...FIELD, id: 'bad', sections: [...FIELD.sections, { name: '錯處', winds: [{ x: [60, 62], y: [-5, -1] }], snowballs: [{ x: 60, y: -5, dir: 2, every: 0 }] }] };
    assert.throws(() => run(`defineLevel(${JSON.stringify(bad)}); loadLevel('bad')`), (err) => {
      for (const part of ['up 或 push', '雪球要寫 dir', '腳下沒有地面']) assert.ok(err.message.includes(part), err.message);
      return true;
    });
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
