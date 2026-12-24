// ===== 絕技檢查：衝刺斬、彈刀反擊、墨斬（js/arts.js） =====
//   node tests/arts.js
const assert = require('assert');
const { loadGame } = require('./game.js');

// 平地關卡：左段沒有坑，21～24 格是坑；最右邊是魔王場地
const FIELD = {
  id: 'field', chapter: '測試', title: '練武場', clearText: '過關', width: 80, timeLimit: 99, rating: { fastSec: 20, okSec: 40 },
  start: { x: 5, y: 13 }, checkpoint: { x: 30, y: 13 }, goal: { x: 76, y: 13 },
  boss: { type: 'taotie', x: 60, y: 13, arena: [45, 70], respawn: { x: 40, y: 13 }, defeatText: '' },
  sections: [{ name: '左', ground: [0, 20] }, { name: '右', ground: [25, 79] }],
};

const HELPERS = `
  const tap = (code, n = 1) => { Input.pressed[code] = true; step(n); };
  const step = (n = 1) => { for (let i = 0; i < n; i++) update(); };
  // 疾行中按斬；按住斬
  const rush = (n) => { G.player.vx = G.player.facing * PHYS.run; tap('KeyX', n); };
  const hold = (n) => { Input.down.KeyX = true; tap('KeyX', n); };
  const settle = () => { Input.down = Object.create(null); step(20); };
  const foe = (type, tx) => { const e = makeEnemy({ type, tx, ty: 13 }); e.active = true; G.enemies.push(e); return e; };
  const place = (tx) => { const p = G.player; p.x = p.prevX = tx * TILE; p.y = 14 * TILE - p.h; p.vx = 0; p.vy = 0; p.onGround = true; };
  const fightBoss = (state) => { place(50); step(1); G.bossSeen = true; G.bossStarted = true; G.arenaLock = true; setBossState(G.boss, state); };`;

function game() {
  const { run } = loadGame();
  run(HELPERS);
  run(`defineLevel(${JSON.stringify(FIELD)}); G.levelId = 'field'; resetGame(); startNewRun(); settle();`);
  return run;
}

const TESTS = {
  '衝刺斬穿過小怪：斬倒牠、自己不受傷': () => {
    const run = game();
    run("e = foe('blob', 8); rush(40)");
    assert.ok(run('e.dead > 0'));
    assert.ok(run('G.player.x > 9 * TILE'));
    assert.strictEqual(run('G.player.hp'), run('HEALTH.max'));
  },
  '衝刺斬穿過舉盾的墨俑，到牠背後': () => {
    const run = game();
    run("e = foe('guard', 8); e.dir = -1; hp = e.hp; rush(24)");
    assert.strictEqual(run('hp - e.hp'), 1);
    assert.ok(run('G.player.x > e.x + e.w'));
    assert.strictEqual(run('G.player.hp'), run('HEALTH.max'));
  },
  '衝刺斬停在坑邊，不會掉下去': () => {
    const run = game();
    run("place(17); e = foe('blob', 20); rush(60)");
    assert.strictEqual(run('G.state'), 'play');
    assert.ok(run('G.player.onGround && G.player.x < 21 * TILE'));
  },
  '站定、空中、前方沒有敵人時都是普通斬': () => {
    const swing = (setup) => { const run = game(); run(`${setup}; tap('KeyX', 1)`); return run('G.player.slash'); };
    assert.strictEqual(swing("foe('blob', 8)"), 0);
    assert.strictEqual(swing('G.player.vx = PHYS.run'), 0);
    assert.strictEqual(swing("foe('blob', 8); Input.down.Space = true; tap('Space', 6); G.player.vx = PHYS.run"), 0);
    assert.strictEqual(swing("foe('blob', 8); G.player.vx = PHYS.run"), 'dash');
  },
  '飛行物逼近或墨俑要出矛時不衝刺，保留彈刀': () => {
    const run = game();
    run("e = foe('guard', 7); e.dir = -1; setGuardState(e, 'wind'); e.t = GUARD.wind - 4; rush(1)");
    assert.strictEqual(run('G.player.slash'), 0);
    run("settle(); G.player.riposte = 0; fightBoss('stunned'); G.boss.x = 55 * TILE; G.boss.t = -300; G.bossShots.push({ kind: 'shock', x: G.player.x + 40, y: arenaGround() - 10, w: 12, h: 10, vx: 0, vy: 0, life: 200 }); rush(1)");
    assert.strictEqual(run('G.player.slash'), 0);
  },
  '衝刺中按跳，衝完立刻起跳': () => {
    const run = game();
    run("e = foe('blob', 8); rush(8); Input.down.Space = true; tap('Space', 14)");
    assert.ok(run('G.player.vy < 0'));
  },
  '魔王貼牆時衝刺會翻回來，不會卡在身體裡受傷': () => {
    const run = game();
    run("fightBoss('stunned'); G.boss.x = arenaRight() - G.boss.w; place(65); G.player.facing = 1; G.boss.t = -200; hp = G.boss.hp; Input.down.ArrowRight = true; rush(45)");
    assert.ok(run('G.boss.hp < hp'));
    assert.strictEqual(run('G.player.hp'), run('HEALTH.max'));
    assert.ok(!run('overlap(G.player, G.boss)'));
  },
  '彈刀後的下一刀是反擊：一刀擊倒墨俑': () => {
    const run = game();
    run(`e = foe('guard', 6); e.x = G.player.x + 26; e.dir = -1; setGuardState(e, 'thrust'); e.t = -3; tap('KeyX', 40)`);
    assert.strictEqual(run('e.state'), 'stagger');
    assert.ok(run('G.player.riposte > 0'));
    run("tap('KeyX', 2)");
    assert.strictEqual(run('G.player.slash'), 'riposte');
    run('step(40)');
    assert.ok(run('e.dead > 0'));
    assert.strictEqual(run('G.player.riposte'), 0);
  },
  '太晚出刀就只是普通的一刀': () => {
    const run = game();
    run("G.player.riposte = 3; step(5); tap('KeyX', 2)");
    assert.strictEqual(run('G.player.slash'), 0);
  },
  '墨氣由命中累積，連擊越長給得越多；沒滿不能放': () => {
    const run = game();
    run('registerHit(); one = G.player.ink; registerHit(); two = G.player.ink - one');
    assert.ok(run('two > one && one > 0'));
    run('hold(40)');
    assert.notStrictEqual(run('G.player.slash'), 'burst');
  },
  '按斬當格就出第一刀，按住到第 18 格才放墨斬；短按不放': () => {
    const run = game();
    run('G.player.ink = INK.max; hold(1)');
    assert.strictEqual(run('G.player.slash'), 0);
    assert.strictEqual(run('G.player.attack'), 1);
    run('step(16)');
    assert.notStrictEqual(run('G.player.slash'), 'burst');
    run('step(1)');
    assert.strictEqual(run('G.player.slash'), 'burst');
    run("Input.down.KeyX = false; step(120); G.player.ink = INK.max; tap('KeyX', 40)");
    assert.strictEqual(run('G.player.ink'), run('INK.max'));
  },
  '墨斬擊倒四周所有敵人、清掉墨氣、期間不受傷': () => {
    const run = game();
    run("G.player.ink = INK.max; place(12); foes = [foe('blob', 11), foe('guard', 6), foe('blob', 18), foe('guard', 14)]; hold(150)");
    assert.strictEqual(run('foes.filter((e) => e.dead).length'), 4);
    assert.strictEqual(run('G.player.hp'), run('HEALTH.max'));
    assert.strictEqual(run('G.player.ink'), 0);
    assert.ok(run('foes[0].kx <= 0 && foes[2].kx >= 0'));
  },
  '墨斬對魔王只傷一次，並清掉飛行物': () => {
    const run = game();
    run("fightBoss('stunned'); G.boss.t = -300; G.boss.x = 56 * TILE; hp = G.boss.hp; G.player.ink = INK.max; G.bossShots.push({ kind: 'shock', x: 53 * TILE, y: arenaGround() - 10, w: 12, h: 10, vx: 0, vy: 0, life: 200 }); hold(150)");
    assert.strictEqual(run('hp - G.boss.hp'), run('ARTS.burst.dmg'));
    assert.strictEqual(run('G.bossShots.length'), 0);
  },
  '受傷會中斷反擊機會，失去一條命後墨氣歸零': () => {
    const run = game();
    run('G.player.riposte = 50; G.player.ink = 60; damagePlayer(3, 0)');
    assert.strictEqual(run('G.player.riposte'), 0);
    assert.strictEqual(run('G.player.ink'), 60);
    run('step(100); killPlayer(false); step(80)');
    assert.strictEqual(run('G.player.ink'), 0);
  },
  '暫停中按絕技不會在繼續後放出來': () => {
    const run = game();
    run("G.player.ink = INK.max; tap('KeyP'); tap('KeyX', 30); tap('KeyP', 30)");
    assert.strictEqual(run('G.state'), 'play');
    assert.strictEqual(run('G.player.attack'), 0);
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
