// ===== 配樂檢查：樂譜格式、長度，以及選曲、換段與戰鬥鼓點的時機（不發出聲音） =====
const assert = require('assert');
const { loadGame } = require('./game.js');

const MIN_SECONDS = { title: 90, field: 90, boss: 20, rage: 20 };

// 以假的音訊時鐘執行排程，記錄每一格演奏了哪首曲子的第幾格
function musicGame() {
  const game = loadGame();
  game.run(`
    const param = () => ({ value: 0, target: 0, setTargetAtTime(v) { this.target = v; } });
    actx = { currentTime: 0 };
    Samples.ready = true;
    Tracks.settled = { field: true, boss: true, rage: true };
    Tracks.loading = { ...Tracks.settled };
    musicGain = { gain: param() };
    battleGain = { gain: param() };
    var gongs = 0;
    nextClip = (name) => name;
    playClip = (clip) => { if (clip === "gong") gongs++; };
    var played = [];
    var drums = 0;
    playStep = (song, i) => played.push([song.id, i]);
    playBattleStep = () => { drums++; };
    var listen = (seconds) => {
      played = [];
      drums = 0;
      for (let t = 0; t < seconds; t += 0.03) { actx.currentTime += 0.03; scheduleMusic(); }
      return JSON.stringify({ played, drums, battle: battleGain.gain.target, volume: musicGain.gain.target });
    };`);
  return { run: game.run, listen: (seconds) => JSON.parse(game.run(`listen(${seconds})`)) };
}
// 換成錄好的音檔，記錄每次從音檔第幾秒開始播
function trackGame() {
  const game = musicGame();
  game.run(`
    var starts = [];
    var stops = 0;
    const node = () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {}, start(t, at) { starts.push([t, at]); }, stop() { stops++; } });
    Object.assign(actx, { createGain: node, createBufferSource: node });
    playStep = (song, i, t) => { played.push([song.id, i]); if (song.buffer) followTrack(song, song.steps[i], t); };
    for (const [id, data] of Object.entries(TRACK_DATA)) Tracks.songs[id] = compileTrack(id, data, {});
    startNewRun(); G.enemies = [];`);
  return { ...game, starts: () => JSON.parse(game.run('JSON.stringify(starts)')) };
}
const near = (a, b) => Math.abs(a - b) < 0.001;
const START_BOSS = "startNewRun(); G.enemies = []; G.bossStarted = true; setBossState(G.boss, 'walk');";

const TESTS = {
  '每首曲子夠長，不會很快重複': () => {
    const { run } = musicGame();
    for (const [id, min] of Object.entries(MIN_SECONDS)) {
      const seconds = run(`(SONGS.${id}.steps.length - SONGS.${id}.loopStart) * SONGS.${id}.stepSeconds`);
      assert.ok(seconds >= min, `${id} 只有 ${seconds.toFixed(1)} 秒`);
    }
  },
  '譜寫錯時會指出樂曲、段落與小節': () => {
    const { run } = musicGame();
    const song = (bar, perc) => `compileSong('x', { tempo: 60, sections: [{ melody: ['6 - - - - - - -', ${JSON.stringify(bar)}], roots: [0], perc: ['${perc}'] }] })`;
    assert.throws(() => run(song('6 - -', '........')), /樂曲 x 第 1 段第 2 小節有 3 格/);
    assert.throws(() => run(song('6 - - 4 - - - -', '........')), /看不懂的音「4」/);
    assert.throws(() => run(song('6 - - - - - - -', 'D..')), /鼓點應為 8 個/);
    assert.throws(() => run("compileSong('x', { tempo: 60, sections: [{ melody: ['6 - - - - - - -'], roots: [0], perc: ['........'], bass: ['x..'] }] })"), /低音應為 8 個/);
  },
  '標題曲與一般曲奏完後循環，魔王曲跳過引子': () => {
    const { run, listen } = musicGame();
    for (const [id, enter] of [['title', ''], ['field', "startNewRun(); G.enemies = [];"]]) {
      run(enter);
      const [total, loopStart] = [run(`SONGS.${id}.steps.length`), run(`SONGS.${id}.loopStart`)];
      const { played } = listen(110);
      assert.ok(played.every((p) => p[0] === id), `應該一直是 ${id}`);
      assert.deepStrictEqual(played.slice(0, total + 2).map((p) => p[1]).slice(-3), [total - 1, loopStart, loopStart + 1]);
    }
    run(START_BOSS);
    const boss = listen(45).played.map((p) => p[1]);
    const end = boss.indexOf(run('SONGS.boss.steps.length') - 1);
    assert.strictEqual(boss[end + 1], run('SONGS.boss.loopStart'));
  },
  '從標題啟程敲一記鑼就接關卡曲，開場演出中不斷、播完不重頭；終點演出仍留白': () => {
    const { run, listen } = musicGame();
    listen(2);
    run('Story.on = true; Story.seen = new Set(); startNewRun(); G.enemies = [];');
    const intro = listen(5);
    assert.ok(run('storyHolding()') && intro.volume > 0 && intro.played.every((p) => p[0] === 'field') && intro.played[0][1] === 0);
    run('finishHold();');
    const { played } = listen(3);
    assert.strictEqual(played[0][1], intro.played[intro.played.length - 1][1] + 1);
    assert.strictEqual(run('gongs'), 1);
    run("beginStory(level.story.find((s) => s.on === 'goal'), () => {});");
    assert.strictEqual(listen(1).volume, 0);
  },
  '下一首的音檔還沒載完時，繼續原本那首，載完才換': () => {
    const { run, listen } = musicGame();
    run(START_BOSS);
    run('Tracks.settled.boss = false; G.bossStarted = false;');
    listen(1);
    run('G.bossStarted = true;');
    assert.ok(listen(1).played.every((p) => p[0] === 'field'));
    run('Tracks.settled.boss = true;');
    assert.strictEqual(listen(1).played.pop()[0], 'boss');
  },
  '敵人靠近時鼓點淡入，離開後淡出': () => {
    const { run, listen } = musicGame();
    run('startNewRun(); G.enemies = [];');
    assert.strictEqual(listen(3).drums, 0);
    run('G.enemies = [{ x: G.player.x + 60, active: true, dead: 0 }];');
    const near = listen(2);
    assert.ok(near.drums > 0 && near.battle === 1);
    run('G.enemies = [];');
    assert.strictEqual(listen(1).battle, 1, '剛打完不該立刻停');
    assert.strictEqual(listen(3).battle, 0);
    assert.strictEqual((listen(4), listen(2)).drums, 0);
  },
  '圍攻戰全程都有鼓點，兩波之間也不停': () => {
    const { run, listen } = musicGame();
    run('startNewRun(); G.enemies = []; G.ambush = { wave: 0, foes: [] };');
    assert.strictEqual(listen(4).battle, 1);
    assert.ok(listen(4).drums > 0);
  },
  '饕餮半血後在小節開頭換成狂怒段': () => {
    const { run, listen } = musicGame();
    run(START_BOSS);
    listen(5.3);
    run('G.boss.hp = G.boss.maxHp / 2;');
    const { played } = listen(4);
    const at = played.findIndex((p) => p[0] === 'rage');
    assert.ok(at >= 0 && at <= 8, '一小節內要換段');
    assert.strictEqual(played[at][1], 0);
    if (at > 0) assert.strictEqual(played[at - 1][1] % 8, 7, '要奏完整個小節');
  },
  '饕餮倒下時配樂留白，擊敗後回到一般曲': () => {
    const { run, listen } = musicGame();
    run(START_BOSS);
    listen(2);
    run("setBossState(G.boss, 'dying');");
    const dying = listen(1);
    assert.strictEqual(dying.volume, 0);
    assert.strictEqual(dying.played.length, 0);
    run("setBossState(G.boss, 'dead'); G.bossDefeated = true;");
    assert.deepStrictEqual(listen(1).played[0], ['field', 0]);
  },
  '一般曲的音檔連續播放，播到結尾才跳回循環點': () => {
    const { run, listen, starts } = trackGame();
    listen(260);
    const bars = JSON.parse(run('JSON.stringify(TRACK_DATA.field.bars)'));
    const loop = run('Tracks.songs.field.steps[Tracks.songs.field.loopStart].at');
    const [first, second, third] = starts();
    assert.strictEqual(starts().length, 3);
    assert.ok(near(first[1], bars[0]) && near(second[1], loop) && near(third[1], loop));
    assert.ok(third[0] - second[0] > 90, '循環太短');
  },
  '音檔暫停時停下，回來從同一拍接著播': () => {
    const { run, listen, starts } = trackGame();
    const last = listen(5).played.pop()[1];
    run("setState('paused');");
    listen(3);
    assert.strictEqual(run('stops'), 1);
    run("setState('play');");
    listen(1);
    assert.strictEqual(starts().length, 2);
    assert.ok(near(starts()[1][1], run(`Tracks.songs.field.steps[${last + 1}].at`)));
  },
  '進魔王戰時換成魔王曲，前一首停下': () => {
    const { run, listen, starts } = trackGame();
    listen(3);
    run(START_BOSS);
    listen(1);
    assert.strictEqual(run('stops'), 1);
    assert.strictEqual(run('Tracks.playing.song.id'), 'boss');
    assert.ok(near(starts()[1][1], run('TRACK_DATA.boss.bars[0]')));
  },
  '魔王曲的音檔在小節開頭換成狂怒段的音檔，前一首停下': () => {
    const { run, listen, starts } = trackGame();
    run(START_BOSS);
    listen(20.3);
    run('G.boss.hp = G.boss.maxHp / 2;');
    const { played } = listen(3);
    const at = played.findIndex((p) => p[0] === 'rage');
    assert.ok(at >= 0 && at <= 8, '一小節內要換段');
    if (at > 0) assert.strictEqual(played[at - 1][1] % 8, 7, '要奏完整個小節');
    assert.strictEqual(run('Tracks.playing.song.id'), 'rage');
    assert.ok(near(starts().pop()[1], run('TRACK_DATA.rage.bars[0]')));
    assert.strictEqual(run('stops'), starts().length - 1, '前一首要停下');
  },
  '暫停後從同一拍接著演奏': () => {
    const { run, listen } = musicGame();
    run('startNewRun(); G.enemies = [];');
    const last = listen(5).played.pop()[1];
    run("setState('paused');");
    assert.strictEqual(listen(3).played.length, 0);
    run("setState('play');");
    assert.strictEqual(listen(1).played[0][1], last + 1);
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
