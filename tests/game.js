// ===== 在 Node 裡執行遊戲邏輯（不開瀏覽器、不畫圖）：照 index.html 的順序載入 js/，以假的瀏覽器物件代替畫面 =====
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
// 只跟畫面、觸控有關的檔案不需要
const SKIP = /js\/(fonts|ink|hud|screens|touch|fullscreen)\.js|dist\//;

// 固定種子的亂數：每次執行的粒子與掉落都相同
function seededRandom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fakeBrowser(storage) {
  const element = () => ({
    style: {}, dataset: {}, width: 0, height: 0, getContext: () => ({}), appendChild() {}, insertAdjacentHTML() {}, addEventListener() {},
  });
  const window = { innerWidth: 960, innerHeight: 540, devicePixelRatio: 1, addEventListener() {}, localStorage: storage };
  return {
    window,
    document: { getElementById: element, createElement: element, body: element(), addEventListener() {}, hidden: false },
    navigator: {},
    getComputedStyle: () => ({}),
    requestAnimationFrame() {},
    performance: { now: () => 0 },
    setTimeout() {},
    setInterval() {},
    console,
    TOUCH: { active: false },
    Render3D: { init() {}, resize() {}, render() {}, setQuality() {}, modelsReady: () => true, quality: 0 },
  };
}

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, data };
}

// 開一局新的遊戲環境；run(程式碼) 可在遊戲的全域範圍執行並取回結果
// 預設不播劇情，操作與格數才和過去的基準相同；story: true 時照常播放
function loadGame({ seed = 1, records = {}, story = false } = {}) {
  const storage = memoryStorage(records);
  const context = vm.createContext(fakeBrowser(storage));
  context.seededRandom = seededRandom(seed);
  vm.runInContext('Math.random = seededRandom;', context);
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const files = [...html.matchAll(/<script src="([^"?]+)/g)].map((m) => m[1]).filter((f) => !SKIP.test(f));
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), context, { filename: f });
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'bot.js'), 'utf8'), context, { filename: 'tests/bot.js' });
  vm.runInContext(`Story.on = ${story};`, context);
  return { run: (code) => vm.runInContext(code, context), storage: storage.data };
}

module.exports = { loadGame, ROOT };
