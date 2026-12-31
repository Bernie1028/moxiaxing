// ===== 第三章的新玩法檢查：斬燈與墨牆（js/lamps.js）、墨潮追逐（js/tide.js） =====
//   node tests/lamps.js
const assert = require('assert');
const { loadGame } = require('./game.js');

// 燈在 20 格上方，燒開 23–24 格的墨牆；墨潮從 40 格開始，55 格的燈能擋它，大火盆在 90 格
const FIELD = {
  id: 'lamps', chapter: '測試', title: '燈火', clearText: '過關', width: 120, timeLimit: 300, rating: { fastSec: 20, okSec: 40 },
  start: { x: 5, y: 13 }, checkpoint: { x: 60, y: 13 }, goal: { x: 112, y: 13 }, tide: { from: 40 },
  sections: [{
    name: '長廊', ground: [0, 119],
    ropes: [
      { type: 'lamp', x: 18, y: [11, 13], at: 20, hang: 8, burns: { x: [23, 24], y: [4, 13] } },
      { type: 'lamp', x: 53, y: [11, 13], at: 55, hang: 8 },
      { type: 'lamp', big: true, endsTide: true, x: 94, y: [11, 13], at: 90, hang: 6, burns: { x: [97, 98], y: [4, 13] } },
    ],
  }],
};
const CHAPTER_FRAMES = 12000;

const HELPERS = `
  const step = (n = 1) => { for (let i = 0; i < n; i++) update(); };
  const place = (tx) => { const p = G.player; p.x = p.prevX = tx * TILE; p.y = 14 * TILE - p.h; p.vx = 0; p.vy = 0; p.onGround = true; p.facing = 1; G.camX = Math.max(0, p.x - VW / 2); };
  const foe = (type, tx) => { const e = { ...makeEnemy({ type, tx, ty: 13 }), active: true }; G.enemies.push(e); return e; };
  const cut = (x) => cutRope(G.ropes.find((r) => r.x === x));
  const run = (on) => { Input.down.ArrowRight = on; };`;

function game() {
  const g = loadGame();
  g.run(HELPERS);
  g.run(`defineLevel(${JSON.stringify(FIELD)}); G.levelId = 'lamps'; resetGame(); startNewRun(); step(10);`);
  return g.run;
}
const chapter = () => {
  const { run } = loadGame();
  run("G.levelId = 'ch3'; resetGame(); startNewRun();");
  return run;
};

const TESTS = {
  // ---- 斬燈 ----
  '墨牆擋路，斬斷吊燈後燒開才能過去': () => {
    const run = game();
    run('place(20); run(true); step(120); run(false);');
    assert.ok(run('G.player.x < 23 * TILE'));
    run('place(17); Input.pressed.KeyX = true; step(60);');
    assert.ok(run('G.ropes[0].cut && G.ropes[0].melted'));
    assert.strictEqual(run('tileAt(23, 13) + tileAt(24, 4)'), '..');
    run('run(true); step(120);');
    assert.ok(run('G.player.x > 26 * TILE'));
  },
  '燈火燒倒小怪與弩手、逼退墨俑，不傷主角；太遠的燒不到': () => {
    const run = game();
    run("place(16); a = foe('blob', 21); b = foe('archer', 19); c = foe('guard', 22); far = foe('blob', 33); cut(18); stag = false; for (let i = 0; i < 45; i++) { step(); stag = stag || c.state === 'stagger'; }");
    assert.deepEqual(run('[!!a.dead, !!b.dead, !!far.dead, !!c.dead, stag].join()'), 'true,true,false,false,true');
    run('G.enemies = []; G.arrows = []; place(20); G.player.inv = 0; G.player.hp = 20; step(20);');
    assert.ok(run('lampBurning(G.ropes[0]) && G.player.hp === 20'));
  },
  '待在火裡的墨俑與厲魘持續受傷直到倒下；離開火就不再受傷，火熄了也不再燒': () => {
    const run = game();
    run("place(2); a = foe('guard', 20); b = foe('brute', 19); out = foe('guard', 21); cut(18); while (!lampBurning(G.ropes[0])) step(); step(5);");
    assert.deepEqual(run('[a.hp, b.hp, out.hp].join()'), '2,3,2');
    run('out.x = 40 * TILE; step(LAMP.tick * 3);');
    assert.deepEqual(run('[!!a.dead, !!b.dead, out.hp].join()'), 'true,true,2');
    run("while (lampBurning(G.ropes[0])) step(); late = foe('guard', 20); step(LAMP.tick * 2);");
    assert.strictEqual(run('late.hp'), run('GUARD.hp'));
  },
  '失手重來時燈與墨牆還原；抵達驛站前斬的會保留': () => {
    const run = game();
    run('cut(18); step(60); spawnActors();');
    assert.strictEqual(run('tileAt(23, 13)'), 'I');
    run('cut(18); step(60); place(61); step(2); spawnActors();');
    assert.strictEqual(run('tileAt(23, 13)'), '.');
    assert.ok(run('!lampBurning(G.ropes[0]) && !inkPending(G.ropes[0])'));
  },
  '在墨牆前停留太久才提示斬；不擋路的燈不提示': () => {
    const run = game();
    run('G.tideDone = true; place(52); step(ROPE_HINT_FRAMES + 20);');
    assert.ok(!run("Hints.current && Hints.current.id === 'rope'"));
    run('place(17); step(ROPE_HINT_FRAMES + 20);');
    assert.strictEqual(run('Hints.current.id'), 'rope');
  },

  // ---- 墨潮 ----
  '走過起點墨潮才出現；疾行逃得掉，用走的會被追上': () => {
    const run = game();
    run('place(38); step(5);');
    assert.strictEqual(run('G.tide'), null);
    run('place(41); step(2); run(true); for (let i = 0; i < 400; i++) step();');
    assert.ok(run('G.player.hp === HEALTH.max && G.player.x > 90 * TILE'));
    run('spawnActors(); G.checkpointReached = false; spawnActors(); place(41); step(2); for (let i = 0; i < 300; i++) { Input.holdFrames = 0; step(); }');
    assert.ok(run('G.player.x - G.tide.x < 90'));
  },
  '碰到墨潮先受傷並被往前推，墨潮退開；站著不動最後會失去一命': () => {
    const run = game();
    run('place(45); step(2); for (let i = 0; i < 400 && !G.player.hurt; i++) step();');
    assert.ok(run('G.player.vx > 0 && G.player.x - G.tide.x > 50'));
    assert.strictEqual(run('G.player.hp'), run('HEALTH.max - TIDE.dmg'));
    run('for (let i = 0; i < 1500 && G.state === "play"; i++) step();');
    assert.strictEqual(run('G.state'), 'dying');
  },
  '回頭衝進墨裡會被吞沒，無敵時也一樣': () => {
    const run = game();
    run('place(45); step(60); G.player.inv = 60; G.player.x = G.tide.x - TIDE.deep - 5; checkTide(G.player);');
    assert.strictEqual(run('G.state'), 'dying');
  },
  '落地的燈火擋住墨潮一陣子，燒完才繼續追': () => {
    const run = game();
    run('place(52); step(2); cut(53); step(30); place(75); held = 0; for (let i = 0; i < 260; i++) { G.player.x = 75 * TILE; step(); if (G.tide.held) held++; }');
    assert.ok(run('held > 40 && held < 120'), `擋住 ${run('held')} 格`);
    assert.ok(run('G.tide.x > 56 * TILE'));
  },
  '斬落大火盆後墨潮退去，不會再出現': () => {
    const run = game();
    run('place(93); step(30); cut(94); step(40);');
    assert.ok(run('G.tide.ended && G.tideDone'));
    run('G.player.x = G.tide.x + 2; hp = G.player.hp; step(200);');
    assert.ok(run('G.tide === null && G.player.hp === hp'));
    assert.strictEqual(run('tileAt(97, 13)'), '.');
  },
  '墨潮吞掉路上的敵人與箭，不算主角打倒的': () => {
    const run = game();
    run("place(45); step(2); e = foe('blob', 36); G.score = 0; G.tide.x = 45 * TILE - 60; step(3);");
    assert.ok(run('!G.enemies.includes(e) && G.score === 0'));
  },
  '從途中的驛站重來時，墨潮也重新從身後開始': () => {
    const run = game();
    run('place(61); step(200); killPlayer(false); step(60);');
    assert.ok(run("G.state === 'play' && G.player.x - G.tide.x > 100"));
  },

  // ---- 整章 ----
  '第三章會受傷也走得完：不同時機出發，不會卡關也不會摔死': () => {
    for (const wait of [0, 31, 62]) {
      const run = chapter();
      run(`falls = 0; for (let i = 0; i < ${wait}; i++) update(); for (let n = 0; n < ${CHAPTER_FRAMES} && G.state !== 'clear'; n++) { G.lives = 9; botStep(); update(); if (G.state === 'dying' && G.player.fell) falls++; }`);
      assert.equal(run('G.state'), 'clear', `等 ${wait} 格出發，停在第 ${run('Math.round(G.player.x / TILE)')} 格`);
      assert.equal(run('falls'), 0);
    }
  },
  '第三章的追逐：每兩秒多停頓半秒的人也逃得掉，墨潮確實追得到': () => {
    const run = chapter();
    run(`G.checkpointReached = true; G.station = 1; spawnActors(); tries = 0; closest = 1e9; for (var n = 0; n < ${CHAPTER_FRAMES} && G.state !== 'clear'; n++) {
      G.lives = 9; if (n % 160 < 30) botKeys({}); else botStep(); const was = G.state; update(); if (was === 'play' && G.state === 'dying') tries++; if (tideRolling()) closest = Math.min(closest, G.player.x - G.tide.x); }`);
    assert.equal(run('G.state'), 'clear', `停在第 ${run('Math.round(G.player.x / TILE)')} 格`);
    assert.ok(run('tries') <= 1, `失手 ${run('tries')} 次`);
    assert.ok(run('closest') < 70, `最近只到 ${run('closest')} 像素，沒有壓迫感`);
  },
  '第三章的追逐：一路疾行不會受傷，但墨潮大半時間緊跟在七格內': () => {
    const run = chapter();
    run(`G.checkpointReached = true; G.station = 1; spawnActors(); gaps = []; hits = 0; for (let i = 0; i < ${CHAPTER_FRAMES} && G.state !== 'clear'; i++) {
      botStep(); const hp = G.player.hp; update(); if (tideRolling()) { gaps.push(G.player.x - G.tide.x); if (G.player.hp < hp) hits++; } } gaps.sort((a, b) => a - b);`);
    assert.equal(run('G.state'), 'clear');
    assert.equal(run('hits'), 0);
    const middle = run('gaps[gaps.length >> 1] / TILE');
    assert.ok(middle < 7, `一半以上的時間離了 ${middle.toFixed(1)} 格`);
  },
  '第三章的四座驛站都能重來': () => {
    const run = chapter();
    for (const i of [0, 1, 2, 3]) {
      run(`G.checkpointReached = true; G.station = ${i}; spawnActors(); for (let k = 0; k < 20; k++) update();`);
      assert.ok(run("G.state === 'play' && G.player.onGround && G.player.hp === HEALTH.max"));
      assert.equal(run('tideRolling()'), i >= 2);
    }
  },

  '燈與墨潮的資料寫錯時指出問題': () => {
    const { run } = loadGame();
    const bad = (ropes, extra = {}) => () => run(`buildLevel(${JSON.stringify({ ...FIELD, ...extra, sections: [{ ...FIELD.sections[0], ropes }] })})`);
    const [first, , brazier] = FIELD.sections[0].ropes;
    assert.throws(bad([{ ...first, at: undefined }, brazier]), /燈 lamp 要有關卡內的 at 與 hang/);
    assert.throws(bad([{ ...first, burns: { x: [23, 24], y: [4, 14] } }, brazier]), /墨牆 \(23, 14\) 和其他圖塊重疊/);
    assert.throws(bad([first]), /剛好一座 endsTide/);
    assert.throws(bad([brazier], { tide: { from: 500 } }), /起點 from 要在關卡內/);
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
