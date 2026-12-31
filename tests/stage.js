// ===== 換關檢查：3D 場景跟著關卡切換、換回來畫面相同、反覆換關與重來都不累積顯示卡資源 =====
//   node tests/stage.js
const assert = require('assert');
const { withGamePage } = require('./chrome.js');
const MINI = require('./miniLevel.js');

const MAX_DIFF = 0.001; // 換關再換回來，不同的像素不可超過這個比例
const MODEL_WAIT_MS = 2500; // 等角色模型解析完，資源數才穩定
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

// 計算還沒釋放的 WebGL 資源
const COUNT_RESOURCES = `
  window.live = {};
  for (const kind of ['Buffer', 'Texture', 'VertexArray']) {
    const proto = WebGL2RenderingContext.prototype;
    const [make, free] = [proto['create' + kind], proto['delete' + kind]];
    live[kind] = 0;
    proto['create' + kind] = function (...a) { live[kind]++; return make.apply(this, a); };
    proto['delete' + kind] = function (o) { if (o) live[kind]--; return free.call(this, o); };
  }`;

const HELPERS = `
  // 到指定關卡，主角站在第 tx 格
  window.goTo = (id, tx) => {
    G.levelId = id; testReset(1); backToTitle(); startNewRun(); G.enemies = []; G.toast = null;
    G.player.x = G.player.prevX = tx * TILE; testStep(40);
  };
  window.capture = () => {
    render(1);
    const c = Object.assign(document.createElement('canvas'), { width: 480, height: 270 });
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(gl, 0, 0, c.width, c.height);
    return x.getImageData(0, 0, c.width, c.height).data;
  };
  window.differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 48) n++; return n / (a.length / 4); };
  window.tour = () => { goTo('ch1', 12); goTo('mini', 12); return { ...live }; };`;

const TESTS = {
  '換到沒有指定景色的關卡，場景換成預設景色': async (evaluate) => {
    await evaluate("goTo('ch1', 12); window.home = capture(); goTo('mini', 12); window.away = capture(); 0");
    assert.ok(await evaluate('differ(home, away)') > 0.1, '畫面沒有跟著關卡改變');
    assert.deepEqual(await evaluate('pageErrors'), []);
  },

  '換回第一關，畫面和原本相同': async (evaluate) => {
    const diff = await evaluate("goTo('ch1', 12); differ(home, capture())");
    assert.ok(diff <= MAX_DIFF, `${(diff * 100).toFixed(2)}% 的像素不同`);
  },

  '反覆換關不累積顯示卡資源': async (evaluate) => {
    const before = await evaluate('tour()');
    const after = await evaluate('tour(); tour(); tour()');
    assert.deepEqual(after, before);
  },

  '反覆重新開始不累積顯示卡資源，頂過的方塊會復原': async (evaluate) => {
    const restart = "G.levelId = 'ch1'; goTo('ch1', 12); ({ ...live })";
    const before = await evaluate(restart);
    await evaluate("window.used = level; level.grid[10][9] = 'U'; G.checkpointReached = true; testStep(2); 0");
    await evaluate(`${restart}; ${restart}`);
    assert.equal(await evaluate('level !== used && level.grid[10][9]'), '?');
    // 驛站旗的另一面第一次顯示時才會上傳，容許多一次
    const settled = await evaluate(`G.checkpointReached = true; testStep(2); ${restart}`);
    assert.deepEqual(await evaluate(`${restart}; ${restart}`), settled);
    assert.ok(settled.Buffer - before.Buffer < 10, '重新開始後資源變多');
  },

  '第二章換進換出不累積顯示卡資源（含斬索、敵船）': async (evaluate) => {
    // 走到渡船、斬斷船纜，讓鉤索與敵船都出現過
    const round = `goTo('ch2', 20); cutRope(G.ropes[0]); testStep(20);
      G.player.x = G.player.prevX = 130 * TILE; testStep(3); cutRope(G.ropes.find((r) => r.type === 'boat')); testStep(5);
      G.ambush.wave = 2; G.ambush.delay = 1; testStep(120); window.hooks = G.ropes.filter((r) => r.type === 'hook').length;
      goTo('ch1', 12); ({ ...live })`;
    await evaluate(round);
    const before = await evaluate(round);
    assert.ok(await evaluate('hooks') > 0, '沒有出現鉤索');
    assert.deepEqual(await evaluate(`${round}; ${round}`), before);
    assert.deepEqual(await evaluate('pageErrors'), []);
  },

  '第三章換進換出不累積顯示卡資源（含吊燈、墨牆、墨潮）': async (evaluate) => {
    const round = `goTo('ch3', 25); cutRope(G.ropes[0]); testStep(60); goTo('ch3', 160); G.tide.x = G.player.x - 90; testStep(20); window.rolled = tideRolling();
      goTo('ch1', 12); ({ ...live })`;
    await evaluate(round);
    const before = await evaluate(round);
    assert.ok(await evaluate('rolled'), '沒有出現墨潮');
    assert.deepEqual(await evaluate(`${round}; ${round}`), before);
    assert.deepEqual(await evaluate('pageErrors'), []);
  },

  '敵人消失後不累積顯示卡資源': async (evaluate) => {
    const round = `G.enemies = ['blob', 'brute', 'guard', 'bat', 'archer'].map((type, i) => ({ ...makeEnemy({ type, tx: 14 + i, ty: 11 }), active: true }));
      G.player.inv = 99; testStep(3); G.enemies = []; testStep(2); ({ ...live })`;
    await evaluate(`goTo('ch1', 12); ${round}`);
    const before = await evaluate(round);
    assert.deepEqual(await evaluate(`${round}; ${round}`), before);
  },

  '土坡的每個頂點都有朝向（少了會讓整個畫面全黑）': async (evaluate) => {
    for (const id of ['ch1', 'ch2', 'ch3', 'ch4']) {
      const missing = await evaluate(`goTo('${id}', 12); var missing = 0; Render3D.debugScene().traverse((o) => {
        if (!o.isMesh || !Array.isArray(o.material)) return;
        const n = o.geometry.attributes.normal;
        for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.01)) missing++;
      }); missing`);
      assert.equal(missing, 0, `${id} 有 ${missing} 個頂點沒有朝向`);
    }
  },

  '指定不存在的景色會說明原因': async (evaluate) => {
    await evaluate(`defineLevel({ ...${JSON.stringify(MINI)}, id: 'lost', scene: 'nowhere' }); 0`);
    await assert.rejects(evaluate("goTo('lost', 12)"), /景色「nowhere」不存在/);
  },
};

withGamePage(async (evaluate) => {
  for (let i = 0; i < 100 && !(await evaluate("document.readyState === 'complete'")); i++) await wait(100);
  await evaluate(COUNT_RESOURCES);
  await evaluate(`${HELPERS}; defineLevel(${JSON.stringify(MINI)}); testStep(1); 0`);
  await wait(MODEL_WAIT_MS);
  await evaluate('tour()'); // 先各走一遍，共用的材質與貼圖才都建立好
  for (const [name, test] of Object.entries(TESTS)) {
    try {
      await test(evaluate);
      console.log(`✓ ${name}`);
    } catch (err) {
      console.log(`✗ ${name}\n  ${err.message}`);
      process.exitCode = 1;
    }
  }
}).catch((err) => { console.error(err); process.exitCode = 1; });
