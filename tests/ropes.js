// ===== 第二章的新玩法檢查：墨弩手與彈箭（js/archer.js）、斬索與鉤索（js/ropes.js）、草稿關卡 =====
//   node tests/ropes.js
const assert = require('assert');
const { loadGame } = require('./game.js');

// 20–27 格是坑，斬 18 格的索放下吊橋；懸木在 40–43 格上方；船上圍攻在 60–78 格，靠岸後放下 80–87 格的跳板
const FIELD = {
  id: 'ropes', chapter: '測試', title: '繩索', clearText: '過關', width: 110, timeLimit: 300, rating: { fastSec: 20, okSec: 40 },
  start: { x: 5, y: 13 }, checkpoint: { x: 50, y: 13 }, goal: { x: 100, y: 13 },
  sections: [
    { name: '吊橋', ground: [0, 19], ropes: [{ type: 'bridge', x: 18, y: [11, 13], span: [20, 27] }] },
    { name: '懸木', ground: [28, 79], ropes: [{ type: 'log', x: 38, y: [9, 11], over: [40, 43], hang: 9 }] },
    {
      name: '渡船',
      ropes: [{ type: 'boat', x: 70, y: [11, 13], ambush: '渡船' }, { type: 'bridge', span: [80, 87], after: '渡船' }],
      ambush: {
        arena: [60, 78], byRope: true, waves: [[{ type: 'blob', x: 64, y: 13 }], [{ type: 'archer', x: 76, y: 13 }]],
        hooks: [{ wave: 0, x: 61, brings: 'blob', every: 100, supply: 3 }],
      },
    },
    { name: '對岸', ground: [88, 109] },
  ],
};

const HELPERS = `
  const step = (n = 1) => { for (let i = 0; i < n; i++) update(); };
  const place = (tx, facing = 1) => { const p = G.player; p.x = p.prevX = tx * TILE; p.y = 14 * TILE - p.h; p.vx = 0; p.vy = 0; p.onGround = true; p.facing = facing; G.camX = Math.max(0, p.x - VW / 2); };
  const foe = (type, tx, extra = {}) => { const e = makeEnemy({ type, tx, ty: 13, ...extra }); e.active = true; G.enemies.push(e); return e; };
  const slashNow = (n = 12) => { Input.pressed.KeyX = true; step(n); };
  const ropeOf = (type) => G.ropes.find((r) => r.type === type && !r.after);
  const killAll = () => G.ambush.foes.forEach((e) => { if (!e.dead) { e.rise = 0; e.active = true; defeatEnemy(e, false); } });
  const aboard = () => { place(69); slashNow(20); };`;

function game() {
  const { run } = loadGame();
  run(HELPERS);
  run(`defineLevel(${JSON.stringify(FIELD)}); G.levelId = 'ropes'; resetGame(); startNewRun(); step(10);`);
  return run;
}

const TESTS = {
  // ---- 墨弩手 ----
  '弩手先瞄準再放箭，站著不動會中箭': () => {
    const run = game();
    run("place(5); e = foe('archer', 14); aimed = 0; for (let i = 0; i < 260 && !G.player.hurt; i++) { step(); if (e.state === 'aim') aimed++; }");
    assert.ok(run('aimed >= ARCHER.aim - 1 && G.player.hurt > 0'));
    assert.strictEqual(run('G.player.hp'), run('HEALTH.max - ARCHER.dmg'));
  },
  '抓準時機斬中箭會彈回去射倒弩手，太早或太晚只把箭劈斷': () => {
    const shoot = (attack) => {
      const run = game();
      run(`place(5); e = foe('archer', 12); e.rest = 1e6; shootArrow(e); s = G.arrows[0]; s.x = G.player.x + 24; s.y = G.player.y + 8; s.vx = 0; s.vy = 0;
        G.player.slash = 0; G.player.attack = ${attack}; G.player.hitIds = new Set(); step(90);`);
      return JSON.parse(run('JSON.stringify([!!e.dead || !G.enemies.includes(e), G.arrows.length, G.player.hp === HEALTH.max])'));
    };
    assert.deepStrictEqual(shoot(4), [true, 0, true]);
    assert.deepStrictEqual(shoot(8), [false, 0, true]);
  },
  '同時只有一名弩手瞄準，也不佔其他敵人的出手名額': () => {
    const run = game();
    run("place(36); foe('archer', 46); foe('archer', 47); b = foe('blob', 41, { pack: true }); most = 0; both = 0;");
    run("for (let i = 0; i < 900; i++) { G.player.inv = 2; step(); const n = G.enemies.filter((e) => e.state === 'aim').length; most = Math.max(most, n); if (n && ATTACK_STATES.has(b.state)) both++; }");
    assert.strictEqual(run('most'), 1);
    assert.ok(run('both > 0'));
  },
  '主角在空中時弩手不會開始瞄準': () => {
    const run = game();
    run("place(5); e = foe('archer', 12); e.rest = 0; for (let i = 0; i < 60; i++) { G.player.y = 100; G.player.vy = 0; G.player.onGround = false; step(); }");
    assert.strictEqual(run('e.state'), 'watch');
  },
  '固定節奏的弩手只射水平箭': () => {
    const run = game();
    run("place(5); foe('archer', 16, { steady: true }); high = new Set(); shots = 0; for (let i = 0; i < 500; i++) { G.player.inv = 2; const n = G.arrows.length; step(); if (G.arrows.length > n) shots++; G.arrows.forEach((s) => high.add(s.y)); }");
    assert.ok(run('shots >= 2'));
    assert.strictEqual(run('high.size'), 1);
  },
  '跳躍途中中箭只扣血，不會被打落坑裡': () => {
    const run = game();
    run("place(12); e = foe('archer', 20); e.rest = 1e6; const p = G.player; p.y -= 30; p.vx = 2; p.vy = -2; p.onGround = false; shootArrow(e); s = G.arrows[0]; s.x = p.x + 2; s.y = p.y + 8; s.vx = -1; step();");
    assert.ok(run('G.player.hp < HEALTH.max && G.player.vx > 1.5 && !G.player.hurt'));
  },
  '箭射不穿牆': () => {
    const run = game();
    run("for (let y = 10; y < 14; y++) level.grid[y][9] = 'B'; place(5); e = foe('archer', 13); step(400);");
    assert.strictEqual(run('G.player.hp'), run('HEALTH.max'));
  },

  // ---- 斬索 ----
  '斬斷吊索，橋板放下後可以走過去': () => {
    const run = game();
    assert.strictEqual(run('tileAt(23, 14)'), '.');
    run('place(17); slashNow(60);');
    assert.ok(run("ropeOf('bridge').cut"));
    assert.strictEqual(run('tileAt(20, 14) + tileAt(27, 14)'), '==');
    run('Input.down.ArrowRight = true; step(150);');
    assert.ok(run('G.player.x > 28 * TILE'));
  },
  '懸木砸倒底下的敵人，盾牌也擋不住；沒砸到也不影響過關': () => {
    const run = game();
    run("place(37); G.player.y -= 40; a = foe('blob', 41); b = foe('guard', 42); far = foe('blob', 48); cutRope(ropeOf('log')); step(40);");
    assert.ok(run('a.dead && b.dead && !far.dead'));
  },
  '懸木的繩索要跳起來才斬得到': () => {
    const run = game();
    run('place(37); slashNow(30);');
    assert.ok(!run("ropeOf('log').cut"));
  },
  '抵達驛站前失手，繩索全部還原；抵達後失手，之前斬的保持斷開': () => {
    const run = game();
    const retry = () => run('killPlayer(false); step(60);');
    run('place(17); slashNow(60);');
    retry();
    assert.ok(!run("ropeOf('bridge').cut"));
    assert.strictEqual(run('tileAt(23, 14)'), '.');
    run('place(17); slashNow(60); place(52); step(2);');
    run("cutRope(ropeOf('log')); step(60)");
    retry();
    assert.ok(run("ropeOf('bridge').cut && !ropeOf('log').cut"));
    assert.strictEqual(run('tileAt(23, 14)'), '=');
  },
  '在繩索旁停留太久才出現提示': () => {
    const run = game();
    run('place(17); step(60);');
    assert.ok(!run("Hints.current && Hints.current.id === 'rope'"));
    run('step(ROPE_HINT_FRAMES);');
    assert.strictEqual(run('Hints.current.id'), 'rope');
  },

  // ---- 渡船 ----
  '斬船纜才開始渡船圍攻，走上船不會觸發': () => {
    const run = game();
    run('place(66); step(30);');
    assert.strictEqual(run('G.ambush'), null);
    run('aboard()');
    assert.strictEqual(run('G.ambush.id'), '渡船');
  },
  '鉤索沒斷就一直有敵人登船，斬斷後才進入下一波': () => {
    const run = game();
    run('aboard(); step(60); killAll(); for (let i = 0; i < 160; i++) { G.player.inv = 2; step(); }');
    assert.strictEqual(run('G.ambush.wave'), 0);
    assert.ok(run("G.ambush.foes.some((e) => e.hook)"));
    run("cutRope(ropeOf('hook')); killAll(); step(40);");
    assert.strictEqual(run('G.ambush.wave'), 1);
  },
  '斬斷鉤索時，正在攀爬的敵人一起落水': () => {
    const run = game();
    run("aboard(); for (let i = 0; i < 400 && !(G.ambush.foes.some((e) => e.hook && e.rise > 0)); i++) { G.player.inv = 2; step(); } climber = G.ambush.foes.find((e) => e.hook); cutRope(ropeOf('hook'));");
    assert.ok(run('climber.dead > 0'));
  },
  '鉤索的增援有上限，不斬也不會卡關': () => {
    const run = game();
    run("aboard(); step(60); for (let i = 0; i < 1500 && G.ambush.wave === 0; i++) { G.player.inv = 2; step(); if (i % 60 === 0) killAll(); }");
    assert.strictEqual(run('G.ambush.wave'), 1);
  },
  '離岸後不能走回原來的岸邊；失手重來時船又靠在岸邊': () => {
    const run = game();
    run("place(52); step(2); aboard(); step(80); G.ambush = null; G.arenaLock = false; G.ropes = G.ropes.filter((r) => r.type !== 'hook'); G.enemies = []; Input.down.ArrowLeft = true; step(200);");
    assert.strictEqual(run('G.player.x'), run('60 * TILE'));
    run('spawnActors(); G.enemies = []; place(62); step(200); Input.down.ArrowLeft = false;');
    assert.ok(run('G.player.x < 58 * TILE'));
  },
  '渡船打完放下跳板；途中失手則回到開船前': () => {
    const run = game();
    run('place(52); step(2); aboard(); step(80); killPlayer(false); step(60);');
    assert.ok(run("!G.ambush && !ropeOf('boat').cut && !ropeOf('hook')"));
    assert.strictEqual(run('tileAt(83, 14)'), '.');
    run("aboard(); step(60); cutRope(ropeOf('hook')); killAll(); step(60); killAll(); step(90);");
    assert.strictEqual(run('G.ambush'), null);
    assert.strictEqual(run('tileAt(83, 14)'), '=');
    run('killPlayer(false); step(60);');
    assert.ok(run("ropeOf('boat').cut"));
    assert.strictEqual(run('tileAt(83, 14)'), '=');
  },

  // ---- 資料檢查與草稿 ----
  '繩索資料寫錯時指出問題': () => {
    const { run } = loadGame();
    const bad = (rope) => `buildLevel(${JSON.stringify({ ...FIELD, sections: [{ ...FIELD.sections[0], ropes: [rope] }, ...FIELD.sections.slice(1)] })})`;
    assert.throws(() => run(bad({ type: 'vine', x: 18, y: [11, 13] })), /不認得的繩索「vine」/);
    assert.throws(() => run(bad({ type: 'bridge', x: 18, y: [11, 13], span: [10, 27] })), /吊橋第 10 格已經有地面/);
    assert.throws(() => run(bad({ type: 'boat', x: 18, y: [11, 13], ambush: '沒有' })), /找不到圍攻戰「沒有」/);
  },
  '草稿關卡不會出現在章節裡，也不留紀錄': () => {
    const { run, storage } = loadGame();
    assert.ok(!run("LEVELS.some((l) => l.draft)"));
    run("save.records.ch1 = { bestTime: 100, bestScore: 1, bestGrade: '甲' }; G.levelId = 'ch1';");
    assert.strictEqual(run('nextChapter()'), null);
    const before = storage['moxiaxing.save.v2'];
    run(`defineLevel(${JSON.stringify({ ...FIELD, draft: true })}); G.levelId = 'ropes'; resetGame(); startNewRun(); reachGoal(); for (let i = 0; i < 60; i++) update();`);
    assert.strictEqual(run('G.state + nextChapter() + chapterBeside(-1)'), 'clearnullnull');
    assert.strictEqual(storage['moxiaxing.save.v2'], before);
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
