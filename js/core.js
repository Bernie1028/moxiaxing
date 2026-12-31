'use strict';
// ===== 核心常數、工具、全域狀態與輸入 =====
// 內部像素解析度：高固定 270；寬依螢幕比例在 480（16:9）～ 640（約 2.37:1）之間調整，
// 寬螢幕手機橫向時往左右多看一點而填滿畫面，不裁切也不變形（由 main.js 的 resize 設定）
const VW_MIN = 480;
const VW_MAX = 640;
let VW = VW_MIN;
const VH = 270;
// 瀏海／動態島的安全邊距（內部像素），介面避開這個範圍
const SAFE = { l: 0, r: 0 };
const TILE = 16;
const STEP = 1 / 60; // 固定物理步長
const LIFT = 2;      // 角色往上偏移，站在方塊「頂面」中央，營造立體感

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;

function hash2(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// 全域遊戲狀態
const G = {
  state: 'title',
  levelId: '', // 目前遊玩的關卡（js/levels/），開啟時由存檔決定（chapters.js）
  stateTimer: 0,
  frame: 0,
  score: 0,
  lives: 3,
  emberCount: 0,
  totalEmbers: 0,
  time: 0, // 剩餘時辰（秒）；每條命從 level.timeLimit 起算
  camX: 0,
  prevCamX: 0, // 上一個物理步的鏡頭位置（畫面插值用）
  camY: 0,
  look: 0,
  lookDir: 1, // 鏡頭目前往哪一側多看一點
  lookWait: 0, // 角色回頭後已經過幾格
  // 打擊回饋：只由 feel.js 修改
  shake: 0,
  hitstop: 0, // 命中停頓剩餘幀數
  slowmo: 0, // 慢動作剩餘幀數
  punch: 0, // 重擊時鏡頭推近的程度（1 → 0）
  chain: { n: 0, t: 0, pop: 0 }, // 連擊數、剩餘時間、數字彈跳（impact.js）
  musicOn: true, // 背景音樂（M 鍵切換）
  player: null,
  enemies: [],
  pickups: [], // 回氣丹（health.js）
  embers: [],
  platforms: [],
  particles: [],
  popups: [],
  bumps: new Map(),
  checkpointReached: false,
  station: 0, // 最近抵達的是第幾座驛站
  goalLit: false,
  toast: null,
  // 魔王戰
  boss: null,
  bossShots: [],
  bossStarted: false,
  bossDefeated: false,
  bossCheckpoint: false,
  arenaLock: false, // 場地封住（魔王戰、圍攻戰）
  ambush: null, // 進行中的圍攻戰（ambush.js）
  ambushCleared: new Set(),
  arrows: [], // 飛行中的箭（archer.js）
  ropes: [], // 可以斬斷的繩索（ropes.js）
  ropesKept: new Set(), // 抵達驛站時已斬斷的繩索，失手重來時不還原
  tide: null, // 追來的墨潮（tide.js）
  tideDone: false,
  bells: [], // 可以敲響的鐘（bells.js）
  snow: { balls: [], waits: [] }, // 滾下來的雪球與各個源頭的倒數（snow.js）
  ropeWait: 0, // 在繩索或鐘旁停留幾格了
  bossTitle: 0,
};

// ===== 輸入（鍵盤 + 手把） =====
const Input = {
  down: Object.create(null),
  pressed: Object.create(null),
  pad: { left: false, right: false, jump: false, attack: false, start: false },
  padPressed: {}, // 這一格剛按下的手把按鈕（欄位同 pad）
  holdFrames: 0, // 方向鍵持續按住的格數（點按走、按住疾行）
  touchRun: null, // 觸控方向鍵的走跑狀態；沒在用觸控時為 null
};

// 方向按住超過這個格數（約 0.13 秒）就自動疾行，輕點一下仍是走；鍵盤與手把共用。再長會覺得起跑遲鈍
const RUN_HOLD_FRAMES = 8;

const KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  jump: ['Space', 'KeyZ', 'ArrowUp', 'KeyW', 'KeyK'],
  attack: ['KeyX', 'KeyJ', 'KeyC'],
  start: ['Enter', 'NumpadEnter', 'Space'],
  pause: ['KeyP', 'Escape'],
  title: ['KeyT'], // 暫停、失敗、過關畫面回標題
  music: ['KeyM'],
};
const BLOCKED_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

window.addEventListener('keydown', (e) => {
  if (BLOCKED_KEYS.has(e.code)) e.preventDefault();
  if (!e.repeat) Input.pressed[e.code] = true;
  Input.down[e.code] = true;
  initAudio();
});
window.addEventListener('keyup', (e) => { Input.down[e.code] = false; });
window.addEventListener('blur', () => { Input.down = Object.create(null); });

const isDown = (list) => list.some((k) => Input.down[k]);
const wasPressed = (list) => list.some((k) => Input.pressed[k]);

// 手把按鈕編號（標準配置）：下／右 跳、左 斬
const PAD_BUTTONS = { jump: [0, 1], attack: [2], start: [9] };
const NO_PAD = { left: false, right: false, jump: false, attack: false, start: false };

function pollGamepad() {
  const pads = navigator.getGamepads ? Array.from(navigator.getGamepads() || []) : [];
  const gp = pads.find(Boolean);
  const pad = { ...NO_PAD };
  if (gp) {
    const btn = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const ax = gp.axes[0] || 0;
    pad.left = ax < -0.4 || btn(14);
    pad.right = ax > 0.4 || btn(15);
    for (const [name, ids] of Object.entries(PAD_BUTTONS)) pad[name] = ids.some(btn);
    if (pad.jump || pad.start) initAudio();
  }
  const keep = Input.keepPresses ? Input.padPressed : {};
  Input.padPressed = Object.fromEntries(Object.keys(NO_PAD).map((k) => [k, (pad[k] && !Input.pad[k]) || !!keep[k]]));
  Input.pad = pad;
}

// 每個邏輯格呼叫一次：記錄方向鍵連續按住多久（換方向不中斷，放開才歸零）；
// 左右同時按住時角色不動，也不累積，放開一邊才從走路開始
function trackDirectionHold() {
  const left = isDown(KEYS.left) || Input.pad.left;
  const right = isDown(KEYS.right) || Input.pad.right;
  Input.holdFrames = left !== right ? Input.holdFrames + 1 : 0;
}

function readControls() {
  const p = Input.pad;
  return {
    left: isDown(KEYS.left) || p.left,
    right: isDown(KEYS.right) || p.right,
    jump: isDown(KEYS.jump) || p.jump,
    jumpPressed: wasPressed(KEYS.jump) || Input.padPressed.jump,
    // 觸控方向鍵自己決定走或跑（內圈走、外圈跑）；鍵盤與手把為按住疾行
    run: Input.touchRun !== null ? Input.touchRun : Input.holdFrames >= RUN_HOLD_FRAMES,
    attackPressed: wasPressed(KEYS.attack) || Input.padPressed.attack,
    attack: isDown(KEYS.attack) || p.attack, // 是否按住（墨斬用）
  };
}

const startPressed = () => wasPressed(KEYS.start) || Input.padPressed.start || Input.padPressed.jump;
const pausePressed = () => wasPressed(KEYS.pause) || Input.padPressed.start;
