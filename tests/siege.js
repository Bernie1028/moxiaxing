// ===== 成群敵人與圍攻戰檢查（js/pack.js、js/guard.js 的厲魘、js/ambush.js） =====
//   node tests/siege.js
const assert = require('assert');
const { loadGame } = require('./game.js');

// 平地關卡：場地 20～38 格有兩波圍攻，50～53 格是坑，60 格有兩格高的台子
const FIELD = {
  id: 'siege', chapter: '測試', title: '練武場', clearText: '過關', width: 90, timeLimit: 200, rating: { fastSec: 20, okSec: 40 },
  start: { x: 5, y: 13 }, checkpoint: { x: 12, y: 13 }, goal: { x: 86, y: 13 },
  sections: [
    { name: '場地', ground: [0, 49], ambush: { arena: [20, 38], waves: [[{ type: 'blob', x: 33, y: 13, count: 3 }], [{ type: 'guard', x: 22, y: 13 }, { type: 'bat', x: 30, y: 10 }]] } },
    { name: '後段', ground: [54, 89], tiles: [{ x: [60, 64], y: [12, 13], fill: '#' }] },
  ],
};

const HELPERS = `
  const step = (n = 1) => { for (let i = 0; i < n; i++) update(); };
  const tap = (code, n = 1) => { Input.pressed[code] = true; step(n); };
  const place = (tx) => { const p = G.player; p.x = p.prevX = tx * TILE; p.y = 14 * TILE - p.h; p.vx = 0; p.vy = 0; p.onGround = true; G.camX = Math.max(0, p.x - VW / 2); };
  const foe = (type, tx, pack = true) => { const e = makeEnemy({ type, tx, ty: 13, pack }); e.active = true; G.enemies.push(e); return e; };
  const killAll = () => G.ambush.foes.forEach((e) => { if (!e.dead) { e.rise = 0; e.active = true; defeatEnemy(e, false); } });
  const living = () => G.enemies.filter((e) => !e.dead).length;
  const enter = () => { place(24); step(2); };`;

function game() {
  const { run } = loadGame();
  run(HELPERS);
  run(`defineLevel(${JSON.stringify(FIELD)}); G.levelId = 'siege'; resetGame(); startNewRun(); step(20);`);
  return run;
}

const TESTS = {
  // ---- 成群 ----
  '一群墨魘會追上來，而且同一時間只有一隻出手': () => {
    const run = game();
    run("place(44); [36, 37, 38, 39].forEach((x) => foe('blob', x)); most = 0; strikes = 0;");
    run("for (let i = 0; i < 600; i++) { G.player.inv = 2; step(); const n = G.enemies.filter((e) => ATTACK_STATES.has(e.state)).length; most = Math.max(most, n); if (n) strikes++; }");
    assert.strictEqual(run('most'), 1);
    assert.ok(run('strikes > 100'));
  },
  '撲擊前先蓄勢，站著不動會被撲中': () => {
    const run = game();
    run("e = foe('blob', 8); e.rest = 0; seen = false; for (let i = 0; i < 200 && !G.player.hurt; i++) { step(); if (e.state === 'wind') seen = true; }");
    assert.ok(run('seen && G.player.hurt > 0'));
  },
  '追擊時不會跳下坑，遇到台子會跳上去': () => {
    const run = game();
    run("place(56); a = foe('blob', 48); step(400)");
    assert.ok(run('!a.dead && a.x < 50 * TILE'));
    run("G.enemies = []; place(62); G.player.y -= 32; b = foe('blob', 57); high = false; for (let i = 0; i < 400; i++) { G.player.inv = 2; step(); if (b.y + b.h <= 12 * TILE + 1) high = true; }");
    assert.ok(run('high'));
  },
  '主角站在場地任何位置不動，敵人都會來攻擊': () => {
    for (const tx of [31, 33, 34.9, 38, 40.4, 43]) {
      const { run } = loadGame();
      run(HELPERS);
      run(`startNewRun(); place(${tx}); if (solidAt(Math.floor(${tx}), 13)) G.player.y -= 2 * TILE;
        hits = 0; for (let i = 0; i < 1200; i++) { G.player.inv = 2; step(); hits += G.enemies.filter((e) => e.state === 'pounce' && e.t === 1).length; }`);
      assert.ok(run('hits >= 6'), `站在第 ${tx} 格只被攻擊 ${run('hits')} 次`);
    }
  },
  '落單的墨魘不追人，照舊來回飄': () => {
    const run = game();
    run("e = foe('blob', 9, false); G.player.inv = 1e6; step(200)");
    assert.strictEqual(run('e.state'), 'stalk');
    assert.ok(run('Math.abs(e.vx) === BLOB_SPEED'));
  },
  // ---- 厲魘 ----
  '厲魘剛好一套三刀斬倒': () => {
    const run = game();
    run("e = foe('brute', 6); e.x = G.player.x + 24; e.rest = 999; hp = []; for (let i = 0; i < 3; i++) { tap('KeyX', 22); hp.push(e.hp); }");
    assert.strictEqual(run('hp.join()'), '3,2,0');
    assert.ok(run('e.dead > 0'));
  },
  '厲魘的爪擊可以彈刀，反擊一刀斬倒': () => {
    const run = game();
    run("e = foe('brute', 6); e.x = G.player.x + 30; e.dir = -1; setGuardState(e, 'thrust'); e.t = -3; tap('KeyX', 40)");
    assert.strictEqual(run('e.state'), 'stagger');
    run("tap('KeyX', 40)");
    assert.ok(run('e.dead > 0'));
  },
  '厲魘被重擊斬倒時會撞倒後面的墨魘': () => {
    const run = game();
    run("e = foe('brute', 6); e.x = G.player.x + 24; e.hp = 2; e.rest = 999; b = foe('blob', 9); b.rest = 999; G.player.comboT = 18; G.player.slash = 1; tap('KeyX', 60)");
    assert.ok(run('e.dead > 0 && b.dead > 0'));
  },
  // ---- 圍攻戰 ----
  '走進場地就封場，主角兩側都出不去': () => {
    const run = game();
    run('enter()');
    assert.ok(run('G.arenaLock && G.ambush'));
    for (const [key, edge] of [['ArrowLeft', 'G.player.x === arenaLeft()'], ['ArrowRight', 'G.player.x + G.player.w === arenaRight()']]) {
      run(`Input.down = Object.create(null); Input.down.${key} = true; for (let i = 0; i < 200; i++) { G.player.inv = 2; step(); }`);
      assert.ok(run(edge), `${key} 沒有停在邊界`);
    }
  },
  '圍攻時不會誤觸魔王登場': () => {
    const { run } = loadGame();
    run(HELPERS);
    run('startNewRun(); place(33); step(60)');
    assert.ok(run('G.ambush && !G.bossStarted'));
  },
  '敵人爬出來之前碰不到人；清完一波才出下一波': () => {
    const run = game();
    run('enter(); step(40)');
    assert.strictEqual(run('G.ambush.wave'), 0);
    assert.ok(run('G.ambush.foes.every((e) => e.rise > 0 && !e.active)'));
    run('step(60)');
    assert.ok(run('G.ambush.foes.every((e) => e.active)'));
    assert.strictEqual(run('G.ambush.wave'), 0);
    run('killAll(); step(40)');
    assert.strictEqual(run('G.ambush.wave'), 1);
  },
  '清場後放行、掉一顆大回氣丹，回頭也不會再觸發': () => {
    const run = game();
    run('enter(); step(40); killAll(); step(40); G.pickups = []; killAll(); G.pickups = []; step(1)');
    assert.ok(run('!G.ambush && !G.arenaLock'));
    assert.ok(run('G.pickups.length === 1 && G.pickups[0].big'));
    run('step(80); place(20); step(10); enter(); step(10)');
    assert.ok(run('!G.ambush'));
  },
  '圍攻中失手：解除封場、敵人清空，回來重新開始': () => {
    const run = game();
    run('enter(); step(120); killPlayer(false); step(60)');
    assert.strictEqual(run('G.state'), 'play');
    assert.ok(run('!G.ambush && !G.arenaLock'));
    assert.strictEqual(run('living()'), 0);
    run('enter()');
    assert.strictEqual(run('G.ambush.wave'), -1);
  },
  '主角站在出現點上也不會卡住波次': () => {
    const run = game();
    run('enter(); place(34); for (let i = 0; i < 260; i++) { G.player.inv = 2; place(34); step(); }');
    assert.ok(run('G.ambush.foes.every((e) => e.active)'));
  },
  '圍攻戰的資料寫錯會指出來': () => {
    const { run } = loadGame();
    const bad = JSON.parse(JSON.stringify(FIELD));
    bad.id = 'bad';
    bad.sections[0].ambush = { arena: [36, 54], waves: [[], [{ type: 'blob', x: 20, y: 13 }]] };
    run(`defineLevel(${JSON.stringify(bad)})`);
    assert.throws(() => run("loadLevel('bad')"), (err) => ['第 50 格沒有地面', '每一波都要有敵人', '敵人要在場地內'].every((m) => err.message.includes(m)));
  },
};

for (const [name, test] of Object.entries(TESTS)) {
  try {
    test();
    console.log(`✓ ${name}`);
  } catch (err) {
    console.log(`✗ ${name}：${err.message}`);
    process.exitCode = 1;
  }
}
