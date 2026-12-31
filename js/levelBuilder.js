'use strict';
// ===== 關卡產生器：檢查關卡資料，並轉成遊戲使用的格式 =====
// 資料的寫法見 docs/levels.md。內容有誤時會一次列出所有問題與所在區段，不會帶著錯誤的關卡開始遊戲。
const PLACEABLE_TILES = new Set(['#', 'B', '?', '=', '^']);
const PROP_TYPES = new Set(['lamp', 'stone']);
const SURFACE_TYPES = new Set(['grass', 'stone', 'wood']);
const DEFAULT_AMBIENCE = [{ x: 0, wind: 0.5 }];
const GROUND_TOP = 14; // 一般地面的頂端列
const STAIR_BASE = 13; // 階梯第一階所在列
const AMBUSH_WIDTH = { min: 12, max: 22 }; // 太窄躲不開，太寬鏡頭會拉得太遠

const asRange = (v) => (Array.isArray(v) ? v : [v, v]);
const spot = ({ x, y }) => ({ tx: x, ty: y });
// count：從 x 起往右一格一隻的一群
const groupOf = ({ count = 1, ...e }) => Array.from({ length: count }, (_, i) => ({ ...e, x: e.x + i, pack: count > 1 }));

// ---------- 圖塊 ----------
function createGrid(width, top, report) {
  const grid = [];
  for (const y of rowNumbers(top)) grid[y] = Array(width).fill('.');
  const put = (x, y, tile, where) => {
    if (!PLACEABLE_TILES.has(tile)) report(where, `不認得的圖塊「${tile}」`);
    else if (!grid[y] || grid[y][x] === undefined) report(where, `圖塊 (${x}, ${y}) 超出關卡範圍`);
    else grid[y][x] = tile;
  };
  const fill = (xs, ys, tile, where) => {
    const [x0, x1] = asRange(xs);
    const [y0, y1] = asRange(ys);
    if (!(x0 <= x1 && y0 <= y1)) { report(where, `範圍 x:${xs} y:${ys} 要由小到大`); return; }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, tile, where);
  };
  return { grid, put, fill };
}

function placeTiles({ put, fill }, section, report) {
  const where = section.name;
  if (section.ground) fill(section.ground, [GROUND_TOP, LH - 1], '#', where);
  for (const { x, steps } of section.stairs || []) {
    for (let i = 0; i < steps; i++) fill(x + i, [STAIR_BASE - i, STAIR_BASE], '#', where);
  }
  for (const t of section.tiles || []) {
    if (t.row) [...t.row].forEach((tile, i) => { if (tile !== '.') put(t.x + i, t.y, tile, where); });
    else if (t.fill) fill(t.x, t.y, t.fill, where);
    else report(where, `圖塊 (${t.x}, ${t.y}) 要有 row 或 fill`);
  }
}

// ---------- 檢查 ----------
function checkBasics(def, report) {
  for (const key of ['id', 'chapter', 'title', 'clearText']) if (!def[key]) report('整關', `缺少 ${key}`);
  if (!(def.timeLimit > 0)) report('整關', 'timeLimit 要大於 0');
  if (!def.rating || !(def.rating.fastSec < def.rating.okSec)) report('整關', 'rating 要有 fastSec 與 okSec，且 fastSec 較小');
}

// 聲音：環境聲的定點與地面材質，都要由左到右排列
function checkSounds(def, report) {
  const ordered = (list, key) => list.every((p, i) => i === 0 || p[key] > list[i - 1][key]);
  const { ambience = DEFAULT_AMBIENCE, surfaces = [] } = def;
  if (!Array.isArray(ambience) || !ambience.length || !ordered(ambience, 'x')) report('整關', 'ambience 要有至少一個定點，x 由小到大');
  else for (const p of ambience) for (const k of Object.keys(p)) if (k !== 'x' && !AMBIENCE_LAYERS.includes(k)) report('整關', `不認得的環境聲「${k}」`);
  if (!Array.isArray(surfaces) || !ordered(surfaces, 'from')) report('整關', 'surfaces 要是陣列，from 由小到大');
  else for (const s of surfaces) if (!SURFACE_TYPES.has(s.type)) report('整關', `不認得的地面材質「${s.type}」`);
}

// 位置檢查：inside 是否在關卡內；ground 檢查腳下有沒有地面
function createSpotChecks(def, grid, report) {
  const inside = ({ x, y }) => x >= 0 && x < def.width && y >= (def.top || 0) && y < LH;
  const ground = (where, what, s) => {
    if (!s) { report(where, `缺少${what}`); return; }
    if (inside(s) && SOLID.has(grid[s.y][s.x])) { report(where, `${what} (${s.x}, ${s.y}) 埋在方塊裡`); return; }
    const below = grid[s.y + 1] && grid[s.y + 1][s.x];
    if (!inside(s) || !(SOLID.has(below) || below === '=')) report(where, `${what} (${s.x}, ${s.y}) 腳下沒有地面`);
  };
  return { inside, ground };
}

function checkFoes(where, enemies, { inside, ground }, report) {
  for (const e of enemies.flatMap(groupOf)) {
    const kind = ENEMIES[e.type];
    if (!kind) report(where, `不認得的敵人「${e.type}」`);
    else if (!kind.flying) ground(where, `敵人 ${e.type}`, e);
    else if (!inside(e)) report(where, `敵人 ${e.type} (${e.x}, ${e.y}) 超出關卡範圍`);
  }
}

function checkSection(s, checks, report) {
  const { inside, ground } = checks;
  checkFoes(s.name, s.enemies || [], checks, report);
  for (const p of s.props || []) {
    if (!PROP_TYPES.has(p.type)) report(s.name, `不認得的擺設「${p.type}」`);
    else ground(s.name, `擺設 ${p.type}`, p);
  }
  for (const p of s.platforms || []) {
    if (!inside(p) || (!p.crumble && (!(p.range > 0) || !(p.speed > 0)))) report(s.name, `浮石 (${p.x}, ${p.y}) 的位置、range 或 speed 不正確`);
  }
}

// 圍攻戰：場地內要全是地面（坑會讓敵人和主角掉出去），每一波都要有敵人
function checkAmbush(section, def, grid, checks, report) {
  const { arena = [], waves = [], hooks = [], y = STAIR_BASE } = section.ambush;
  const [left, right] = arena;
  if (!(left >= 0 && right <= def.width && right - left >= AMBUSH_WIDTH.min && right - left <= AMBUSH_WIDTH.max)) {
    report(section.name, `圍攻場地 arena 要在關卡內，寬 ${AMBUSH_WIDTH.min}～${AMBUSH_WIDTH.max} 格`);
    return;
  }
  for (let x = left; x < right; x++) if (!SOLID.has((grid[y + 1] || [])[x])) report(section.name, `圍攻場地第 ${x} 格沒有地面`);
  if (!waves.length || waves.some((w) => !w.length)) report(section.name, '圍攻戰的每一波都要有敵人');
  const foes = waves.flat();
  // 墨俑與厲魘不會跳：場地裡有台階，主角站上去就打不到了
  if (foes.some((e) => SOLDIERS[e.type])) {
    for (let x = left; x < right; x++) if (SOLID.has(grid[y][x])) report(section.name, `圍攻場地第 ${x} 格不平整，墨俑與厲魘上不去`);
  }
  checkFoes(section.name, foes, checks, report);
  if (hooks.some((h) => !(h.x >= left && h.x < right) || !waves[h.wave] || !ENEMIES[h.brings] || !(h.every > 0) || !(h.supply > 0))) report(section.name, '鉤索 hooks 要在場地內，並寫對 wave、brings、every、supply');
  if (foes.some((e) => e.x < left || e.x + (e.count || 1) > right)) report(section.name, '圍攻戰的敵人要在場地內');
}

function checkBoss(def, { ground }, report) {
  const { type, x, arena, respawn } = def.boss;
  const [left, right] = arena || [];
  if (!Object.hasOwn(BOSSES, type)) report('魔王', `不認得的魔王「${type}」`);
  if (!(left < x && x < right && right < def.width)) report('魔王', '位置要在場地 arena 之內，場地要在關卡之內');
  ground('魔王', '魔王', def.boss);
  ground('魔王', '重來位置 respawn', respawn);
}

// 驛站可以寫一座或一個陣列（由左到右）；重生的位置不可以卡在方塊裡
const stationsOf = (def) => (Array.isArray(def.checkpoint) ? def.checkpoint : [def.checkpoint]);
function checkStations(def, { ground }, report) {
  const list = stationsOf(def);
  list.forEach((s) => ground('整關', '驛站 checkpoint', s));
  if (list.some((s, i) => i > 0 && !(s.x > list[i - 1].x))) report('整關', '驛站 checkpoint 要由左到右');
}

// 劇情：段落代號不可重複、觸發方式要寫對、每行字數與時間要讀得完（播放見 story.js）
const CAPTION_LIMIT = { chars: 16, lines: 2 };
const HOLD_ON = new Set(['start', 'goal']);
function checkStory(def, report) {
  const list = def.story || [];
  const ambushes = def.sections.filter((s) => s.ambush).map((s) => s.name);
  if (new Set(list.map((s) => s.id)).size < list.length) report('劇情', '段落代號 id 重複');
  for (const s of list) {
    const where = `劇情「${s.id}」`;
    if (!(s.hold ? HOLD_ON.has(s.on) : STORY_TRIGGERS[s.on])) report(where, `不認得的觸發方式「${s.on}」`);
    if (s.on === 'cleared' && !ambushes.includes(s.after)) report(where, `找不到圍攻戰「${s.after}」`);
    if (s.on === 'reach' && !(s.x >= 0 && s.x < def.width)) report(where, '觸發位置 x 不在關卡內');
    for (const c of s.cards) {
      if (!c.text.length || c.text.length > CAPTION_LIMIT.lines || c.text.some((t) => t.length > CAPTION_LIMIT.chars)) report(where, `一次最多 ${CAPTION_LIMIT.lines} 行、每行 ${CAPTION_LIMIT.chars} 字`);
      if (!(c.at < c.until && c.until <= s.frames)) report(where, '字幕的 at、until 要由早到晚，並在 frames 之內');
    }
  }
}
const LINE_GAP = 80; // 第二行比第一行晚幾格出現
const storyOf = (s) => ({ ...s, hold: !!s.hold, cues: s.cues || [], cards: s.cards.map((c) => ({ gap: LINE_GAP, ...c })) });

function checkLevel(def, grid, report) {
  checkBasics(def, report);
  checkSounds(def, report);
  const checks = createSpotChecks(def, grid, report);
  checks.ground('整關', '起點 start', def.start);
  checkStations(def, checks, report);
  checks.ground('整關', '終點 goal', def.goal);
  def.sections.forEach((s) => {
    checkSection(s, checks, report);
    if (s.ambush) checkAmbush(s, def, grid, checks, report);
    for (const r of s.ropes || []) checkRopeData(s.name, r, def, grid, checks, report);
    for (const b of s.bells || []) checkBellData(s.name, b, grid, checks, report);
    checkMountainData(s, checks, report);
  });
  if (def.boss) checkBoss(def, checks, report);
  checkTideData(def, report);
  checkStory(def, report);
}

// ---------- 組合 ----------
const coinsOf = ({ x, y }) => {
  const [x0, x1] = asRange(x);
  return Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ tx: x0 + i, ty: y }));
};

const bossOf = (b) => ({
  type: b.type, ...spot(b), arenaL: b.arena[0], arenaR: b.arena[1], respawn: spot(b.respawn), defeatText: b.defeatText, epithet: b.epithet,
});

const spawnsOf = (e) => groupOf(e).map((o) => ({ type: o.type, pack: o.pack, steady: o.steady, ...spot(o) }));

const ambushOf = (s) => ({
  id: s.name, arenaL: s.ambush.arena[0], arenaR: s.ambush.arena[1], ty: s.ambush.y ?? STAIR_BASE, attackers: s.ambush.attackers,
  byRope: s.ambush.byRope, hooks: s.ambush.hooks, waves: s.ambush.waves.map((w) => w.flatMap(spawnsOf)),
});

function buildLevel(def) {
  if (!Number.isInteger(def.width) || !Array.isArray(def.sections)) throw new Error(`關卡 ${def.id} 要有 width（整數）與 sections（陣列）`);
  const { top = 0 } = def;
  if (!(Number.isInteger(top) && top <= 0)) throw new Error(`關卡 ${def.id} 的 top 要是 0 或負整數`);
  const errors = [];
  const report = (where, message) => errors.push(`［${where}］${message}`);
  const canvas = createGrid(def.width, top, report);
  def.sections.forEach((s) => placeTiles(canvas, s, report));
  checkLevel(def, canvas.grid, report);
  if (errors.length) throw new Error(`關卡 ${def.id} 的資料有 ${errors.length} 個問題：\n${errors.join('\n')}`);

  const collect = (key, convert) => def.sections.flatMap((s) => (s[key] || []).flatMap(convert));
  const { id, scene, chapter, title, clearText, stationText = '抵達驛站', width, timeLimit, rating, omen, ambience = DEFAULT_AMBIENCE, surfaces = [] } = def;
  return {
    id, draft: !!def.draft, scene, chapter, title, clearText, stationText, width, top, timeLimit, rating, omen: !!omen, ambience, surfaces,
    grid: canvas.grid,
    spawns: collect('enemies', spawnsOf),
    ambushes: def.sections.filter((s) => s.ambush).map(ambushOf),
    embers: collect('coins', coinsOf),
    platforms: collect('platforms', (p) => ({ ...spot(p), range: (p.range || 0) * TILE, speed: p.speed || 0, phase: p.phase || 0, crumble: !!p.crumble })),
    ropes: collect('ropes', (r) => r).map((r, i) => ({ ...r, id: `繩${i}` })),
    bells: collect('bells', (b) => b).map((b, i) => ({ ...b, id: `鐘${i}` })),
    winds: collect('winds', (w) => ({ phase: 0, ...w })),
    snowballs: collect('snowballs', (s) => s),
    props: collect('props', (p) => ({ type: p.type, ...spot(p) })),
    start: spot(def.start),
    checkpoints: stationsOf(def).map((s) => ({ ...spot(s), calm: !!s.calm })),
    goal: spot(def.goal),
    boss: def.boss ? bossOf(def.boss) : null,
    tide: def.tide || null,
    story: (def.story || []).map(storyOf),
  };
}
