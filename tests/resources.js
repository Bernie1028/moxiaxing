// ===== 資源包檢查：清單齊全、載入順序，以及還沒載完時會等（不開瀏覽器） =====
//   node tests/resources.js
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { loadGame, ROOT } = require('./game.js');

const FOLDER = path.join(ROOT, 'resources');

// 開一局遊戲，並攔下每個 <script> 標籤：由測試決定何時載完或失敗
function openGame(options) {
  const game = loadGame(options);
  game.run(`
    var step = (n = 1) => { for (let i = 0; i < n; i++) update(); };
    var tags = [];
    var later = [];
    var modelsOk = false;
    Render3D.modelsReady = () => modelsOk;
    setTimeout = (f) => later.push(f);
    document.createElement = () => ({ remove() {} });
    document.body.appendChild = (tag) => tags.push(tag);
    console = { ...console, warn() {} };
    Resources.jobs = {}; Resources.queue = []; Resources.active = 0;
    var nameOf = (tag) => tag.src.replace(/^resources\\/|\\.js.*$/g, '');
    var arrive = (tag) => { putResource(nameOf(tag), 'x'); tag.onload(); };`);
  return game;
}
const unlocked = { records: { 'moxiaxing.save.v2': JSON.stringify({ chapter: 'ch1', records: { ch1: { bestTime: 90, bestScore: 0, bestGrade: '甲' } } }) } };

const TESTS = {
  '清單和 resources/ 裡的檔案一致，版本號是最新的': () => {
    const { run } = loadGame();
    const list = JSON.parse(run('JSON.stringify(RESOURCE_LIST)'));
    const files = fs.readdirSync(FOLDER).filter((f) => f.endsWith('.js'));
    assert.deepStrictEqual(Object.keys(list).sort(), files.map((f) => f.slice(0, -3)).sort());
    for (const f of files) {
      const hash = crypto.createHash('sha1').update(fs.readFileSync(path.join(FOLDER, f))).digest('hex').slice(0, 8);
      assert.strictEqual(list[f.slice(0, -3)].v, hash, `${f} 改過，請執行 npm run stamp`);
    }
  },

  '每種敵人、每一章、每首音檔都有對應的資源包': () => {
    const { run } = loadGame();
    assert.deepStrictEqual(run('Object.keys(ENEMIES).filter((t) => !ENEMY_MODELS[t])').length, 0);
    assert.ok(run('LEVELS.flatMap(chapterResources).every((n) => n in RESOURCE_LIST)'));
    assert.ok(run("Object.keys(TRACK_DATA).every((id) => `song-${id}` in RESOURCE_LIST)"));
  },

  '只載這一章需要的：先角色、再聲音、再魔王，最後才是下一章': () => {
    const { run } = openGame();
    run("requestChapter('ch1'); while (tags.some((t) => !t.used)) { const t = tags.find((x) => !x.used); t.used = true; arrive(t); }");
    const order = run('tags.map(nameOf).join()').split(',');
    const at = (name) => order.indexOf(name);
    assert.ok(at('model-wraith') < at('samples') && at('samples') < at('model-taotie') && at('model-taotie') < at('model-archer'), order.join());
    assert.strictEqual(at('model-qiongqi'), -1);
    assert.strictEqual(new Set(order).size, order.length);
  },

  '載入失敗或內容不對會再試，其他資源不受影響': () => {
    const { run } = openGame();
    run("requestResources(['model-hero', 'model-crow', 'samples']); tags[0].onerror(); tags[1].onload();");
    assert.strictEqual(run('later.length'), 2);
    run('later.forEach((f) => f());');
    assert.strictEqual(run('tags.slice(2).map(nameOf).join()'), 'model-hero,model-crow');
    run('arrive(tags[2]);');
    assert.ok(run("Resources.done['model-hero'] && nameOf(tags[4]) === 'samples'"));
  },

  '角色沒載完時先記住「啟程」，載完自動出發；換章就取消': () => {
    const { run } = openGame(unlocked);
    run("setState('title'); step(5); Input.pressed.Enter = true; step(30);");
    assert.strictEqual(run('G.state'), 'title');
    run('Input.pressed.ArrowRight = true; step(60);');
    assert.ok(run("G.levelId === 'ch2' && !Depart.wanted"));
    run('Input.pressed.Enter = true; step(5); modelsOk = true; step(2);');
    assert.strictEqual(run('G.state'), 'play');
  },

  '過關接下一章時，角色沒載完就停在全黑等它': () => {
    const { run } = openGame(unlocked);
    run('modelsOk = true; startNewRun(); modelsOk = false; goNextChapter(); step(120);');
    assert.ok(run("veilWaiting() && G.levelId === 'ch1'"));
    run('modelsOk = true; step(40);');
    assert.ok(run("Veil.t === 0 && G.levelId === 'ch2' && G.state === 'play'"));
  },

  '走進魔王場地時模型沒好，世界停住等牠，仍可暫停': () => {
    const { run } = openGame();
    run('startNewRun(); G.enemies = []; level.ambushes.forEach((a) => G.ambushCleared.add(a.id)); G.player.x = level.boss.arenaL * TILE + 60; step(60);');
    assert.ok(run("awaitingBoss() && !G.bossStarted"));
    run('Input.pressed.Escape = true; step(1);');
    assert.strictEqual(run('G.state'), 'paused');
    run('Input.pressed.Escape = true; step(1); modelsOk = true; step(2);');
    assert.ok(run('G.bossStarted'));
  },
};

for (const [name, test] of Object.entries(TESTS)) {
  try { test(); console.log(`✓ ${name}`); } catch (err) { console.log(`✗ ${name}：${err.message}`); process.exitCode = 1; }
}
