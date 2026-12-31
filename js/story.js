'use strict';
// ===== 劇情演出：依關卡資料的 story 播放字幕與運鏡（寫法見 docs/levels.md）。畫在 hud.js、鏡頭在 camera.js =====
// 停住操作的段落（hold）：世界靜止、不計時，任何鍵可跳過。邊走邊看的段落：敵人靠近就收掉。
// 每段只播一次，看過的記在瀏覽器裡。
const STORY_KEY = 'moxiaxing.story.v1';
const STORY = {
  skipAfter: 24, // 開始後幾格內不能跳過，免得戰鬥中的連按直接跳掉
  foeNear: 110, // 敵人多近就不出字幕（像素）
  cut: 16, // 字幕被打斷時幾格淡出
  startWithin: 30, // 開場字幕只在開局這麼多格內出現
  still: 0.3, // 走得比這慢才算停下來看風景
};
const Story = { on: true, seen: loadSeenStory(), scene: null, t: 0, cut: 0, done: null, cued: new Set() };

function loadSeenStory() {
  const list = readStore(STORY_KEY, []);
  return new Set(Array.isArray(list) ? list : []); // 讀不到只是會再播一次
}

function markStorySeen(scene) {
  Story.seen.add(scene.id);
  writeStore(STORY_KEY, [...Story.seen]);
}

const storyHolding = () => !!Story.scene && Story.scene.hold;
// 這一幕是否已經做過某個動作（例如已傳過獸吼，結算時就不再傳一次）
const storyCued = (name) => Story.cued.has(name);

function clearStory() {
  Object.assign(Story, { scene: null, t: 0, cut: 0, done: null, cued: new Set() });
  document.body.dataset.story = '';
}

function beginStory(scene, done = null) {
  Object.assign(Story, { scene, t: 0, cut: 0, done, cued: new Set() });
  document.body.dataset.story = scene.hold ? 'hold' : ''; // 停住操作時收起觸控按鈕（touch.js）
  if (!scene.hold) markStorySeen(scene);
}

const pendingStory = (match) => (Story.on && level.story.find((s) => !Story.seen.has(s.id) && match(s))) || null;

// 播放停住操作的段落，結束或跳過後執行 done；沒有這一段或已看過時直接執行 done
function holdStory(on, done) {
  const scene = pendingStory((s) => s.hold && s.on === on);
  if (!scene) { done(); return; }
  G.player.vx = 0;
  beginStory(scene, done);
}

function finishHold() {
  const { scene, done } = Story;
  markStorySeen(scene);
  Object.assign(Story, { scene: null, done: null }); // 保留 cued：接著的結算要知道做過什麼
  document.body.dataset.story = '';
  done();
}

const STORY_CUES = {
  light: () => { G.goalLit = true; SFX.swordRing(); },
  omen: () => SFX.omen(),
  burn: () => { G.goalLit = true; SFX.lampFall(); },
  dawn: () => { G.goalLit = true; }, // 日出由景色處理（src/render3d/mood.js）
};

function advanceStory(scene) {
  Story.t++;
  for (const { at, name } of scene.cues) {
    if (at !== Story.t) continue;
    Story.cued.add(name);
    STORY_CUES[name]();
  }
}

// ---------- 邊走邊看的字幕 ----------
const STORY_TRIGGERS = {
  start: () => G.runFrames < STORY.startWithin,
  cleared: (s) => G.ambushCleared.has(s.after),
  reach: (s, p) => p.onGround && p.x >= s.x * TILE,
};
const storyCalm = (p) => !G.ambush && !bossActive()
  && !G.enemies.some((e) => !e.dead && Math.abs(e.x - p.x) < STORY.foeNear);

function updateCaption(p) {
  const { scene } = Story;
  if (!scene) {
    const next = pendingStory((s) => !s.hold && STORY_TRIGGERS[s.on](s, p));
    if (next && storyCalm(p)) beginStory(next);
    return;
  }
  if (!storyCalm(p) || Story.cut) Story.cut++;
  advanceStory(scene);
  if (Story.t >= scene.frames || Story.cut >= STORY.cut) clearStory();
}

// 每個遊玩格呼叫一次；回傳是否停住世界
function updateStory() {
  const p = G.player;
  if (!storyHolding()) { updateCaption(p); return false; }
  updatePlayer(p, EMPTY_CTRL); // 主角照常落地、呼吸
  updateCamera();
  advanceStory(Story.scene);
  const skipped = Story.t > STORY.skipAfter && (anyKeyPressed() || Object.values(Input.padPressed).some(Boolean));
  if (skipped || Story.t >= Story.scene.frames) finishHold();
  return true;
}

// ---------- 給鏡頭用（src/render3d/camera.js） ----------
// 停住操作時鏡頭要看的地方：主角或終點，往上抬幾格、離多遠；過了 until 就回到主角
function storyShot() {
  const shot = storyHolding() && Story.scene.shot;
  if (!shot || Story.t >= shot.until) return null;
  const p = G.player;
  const at = shot.at === 'goal'
    ? { x: (level.goal.tx + 0.5) * TILE, y: (level.goal.ty - 1) * TILE }
    : { x: p.x + p.w / 2, y: p.y };
  return { x: at.x, y: at.y - shot.up * TILE, dist: shot.dist };
}

// 停下來看風景時拉遠幾倍；一走動就收回
function storyPull() {
  const { scene } = Story;
  return scene && scene.pull && !Story.cut && Math.abs(G.player.vx) < STORY.still ? scene.pull : 1;
}
