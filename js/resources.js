'use strict';
// ===== 資源包：角色模型、整首配樂、樂器錄音各自一個檔（resources/*.js），需要時才載入 =====
// 每個檔只呼叫一次 putResource(名稱, 內容)。用 <script> 標籤載入而不是 fetch，雙擊 index.html（file://）才讀得到。
// 清單與版本號在 resourceList.js（由 tools/stamp-version.js 產生）。
// 載入順序：這一章的角色 → 聲音 → 魔王 → 下一章。角色到齊前不開始，敵人才不會看不見。
const RESOURCE_LANES = 2; // 同時載入幾個
const RESOURCE_RETRY_MS = 2500; // 網路中斷時，隔多久再試
// 敵人種類 → 模型名稱；新增敵人時要加一筆
const ENEMY_MODELS = { blob: 'wraith', brute: 'wraith', guard: 'guard', bat: 'crow', archer: 'archer' };

const Resources = { data: {}, done: {}, jobs: {}, queue: [], active: 0 };

// 資源檔載入時呼叫
function putResource(name, data) { Resources.data[name] = data; }

// ---------- 載入 ----------
function jobOf(name) {
  if (!has(RESOURCE_LIST, name)) throw new Error(`資源包 ${name} 不存在，請執行 npm run build`);
  if (!Resources.jobs[name]) {
    const job = { started: false };
    job.loaded = new Promise((resolve) => { job.resolve = resolve; });
    Resources.jobs[name] = job;
  }
  return Resources.jobs[name];
}

function fetchResource(name) {
  const tag = document.createElement('script');
  tag.src = `resources/${name}.js?v=${RESOURCE_LIST[name].v}`;
  const retry = () => {
    tag.remove();
    console.warn(`資源包 ${name} 載入失敗，稍後再試`);
    setTimeout(() => fetchResource(name), RESOURCE_RETRY_MS);
  };
  tag.onload = () => {
    if (!(name in Resources.data)) { retry(); return; } // 回來的不是資源檔（例如公共網路的登入頁）
    tag.remove();
    Resources.active--;
    Resources.done[name] = true;
    jobOf(name).resolve();
    pumpResources();
  };
  tag.onerror = retry;
  document.body.appendChild(tag);
}

function pumpResources() {
  while (Resources.active < RESOURCE_LANES && Resources.queue.length) {
    const name = Resources.queue.shift();
    const job = jobOf(name);
    if (job.started) continue;
    job.started = true;
    Resources.active++;
    fetchResource(name);
  }
}

// 把這些資源排到最前面
function requestResources(names) {
  const waiting = [...names, ...Resources.queue].filter((name) => !jobOf(name).started);
  Resources.queue = [...new Set(waiting)];
  pumpResources();
}

// 取出內容（只能取一次，取出後就釋放文字，不重複占記憶體）。排在隊伍最後，不搶先於這一章的角色
async function openResource(name) {
  if (!jobOf(name).started) requestResources([...Resources.queue, name]);
  await jobOf(name).loaded;
  const data = Resources.data[name];
  delete Resources.data[name];
  return data;
}

function base64Bytes(text) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text).buffer;
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes.buffer;
}

// ---------- 每一章需要什麼 ----------
function chapterModels(def) {
  const fights = def.sections.map((s) => s.ambush).filter(Boolean);
  const types = [
    ...def.sections.flatMap((s) => s.enemies || []).map((e) => e.type),
    ...fights.flatMap((a) => a.waves.flat()).map((e) => e.type),
    ...fights.flatMap((a) => a.hooks || []).map((h) => h.brings),
  ];
  return ['hero', ...new Set(types.map((t) => ENEMY_MODELS[t]))];
}

const modelFile = (name) => `model-${name}`;

function chapterResources(def) {
  const boss = def.boss ? [modelFile(def.boss.type), 'song-boss', 'song-rage'] : [];
  return [...chapterModels(def).map(modelFile), 'samples', 'song-field', ...boss];
}

const chapterDef = (id) => [...LEVELS, ...DRAFTS].find((l) => l.id === id);

// 進到某一章時呼叫：先載這一章，再趁遊玩時備好下一章
function requestChapter(id) {
  const next = LEVELS[LEVELS.findIndex((l) => l.id === id) + 1];
  requestResources([chapterDef(id), next].filter(Boolean).flatMap(chapterResources));
}

// 這一章的角色是否都能畫了（下載完並解析好）
const chapterReady = (id) => Render3D.modelsReady(chapterModels(chapterDef(id)));

// 玩家走到魔王場地時模型還沒好：世界先停住等牠
const awaitingBoss = () => bossAtGate() && !Render3D.modelsReady([G.boss.type]);

// ---------- 等待時的一筆墨跡 ----------
const WAIT_STROKE = { w: 96, h: 3.4, grow: 0.08 };
const Waiting = { names: '', shown: 0 };

function waitProgress(names) {
  const files = names.map(modelFile);
  const size = (list) => list.reduce((sum, f) => sum + RESOURCE_LIST[f].size, 0);
  return size(files.filter((f) => Resources.done[f])) / size(files);
}

// 隨載入進度畫長的墨跡；換了等待的對象就重新開始
function drawWaiting(names, y) {
  if (Waiting.names !== names.join()) Object.assign(Waiting, { names: names.join(), shown: 0 });
  Waiting.shown += (waitProgress(names) - Waiting.shown) * WAIT_STROKE.grow;
  inkGauge(VW / 2 - WAIT_STROKE.w / 2, y, WAIT_STROKE.w, WAIT_STROKE.h, { ratio: Waiting.shown, trail: 0, color: MOONLIT });
}
