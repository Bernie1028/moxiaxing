'use strict';
// ===== 核心常數、工具、全域狀態與輸入 =====
const VW = 480;      // 內部像素解析度（寬）
const VH = 270;      // 內部像素解析度（高）
const TILE = 16;
const STEP = 1 / 60; // 固定物理步長
const LIFT = 2;      // 角色往上偏移，站在方塊「頂面」中央，營造立體感
const LEVEL_TIME = 300;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;

function hash2(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function makeLayer(w = VW, h = VH, smooth = false) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = smooth;
  return { c, ctx };
}

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// 全域遊戲狀態
const G = {
  state: 'title',
  stateTimer: 0,
  frame: 0,
  score: 0,
  lives: 3,
  emberCount: 0,
  totalEmbers: 0,
  time: LEVEL_TIME,
  camX: 0,
  prevCamX: 0, // 上一個物理步的鏡頭位置（畫面插值用）
  camY: 0,
  look: 0,
  shake: 0,
  hitstop: 0, // 命中停頓剩餘幀數
  player: null,
  enemies: [],
  embers: [],
  platforms: [],
  particles: [],
  popups: [],
  bumps: new Map(),
  checkpointReached: false,
  goalLit: false,
  toast: null,
  // 魔王戰
  boss: null,
  bossShots: [],
  bossStarted: false,
  bossDefeated: false,
  bossCheckpoint: false,
  arenaLock: false,
  bossTitle: 0,
};

// ===== 輸入（鍵盤 + 手把） =====
const Input = {
  down: Object.create(null),
  pressed: Object.create(null),
  pad: { left: false, right: false, jump: false, run: false, attack: false, start: false },
  padPressed: { jump: false, attack: false, start: false },
};

const KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  jump: ['Space', 'KeyZ', 'ArrowUp', 'KeyW', 'KeyK'],
  run: ['ShiftLeft', 'ShiftRight'],
  attack: ['KeyX', 'KeyJ', 'KeyC'],
  start: ['Enter', 'NumpadEnter', 'Space'],
  pause: ['KeyP', 'Escape'],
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

function pollGamepad() {
  const pads = navigator.getGamepads ? Array.from(navigator.getGamepads() || []) : [];
  const gp = pads.find(Boolean);
  const pad = { left: false, right: false, jump: false, run: false, attack: false, start: false };
  if (gp) {
    const btn = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const ax = gp.axes[0] || 0;
    pad.left = ax < -0.4 || btn(14);
    pad.right = ax > 0.4 || btn(15);
    pad.jump = btn(0) || btn(1);
    pad.attack = btn(2);
    pad.run = btn(3) || btn(5) || btn(7);
    pad.start = btn(9);
    if (pad.jump || pad.start) initAudio();
  }
  Input.padPressed = {
    jump: pad.jump && !Input.pad.jump,
    attack: pad.attack && !Input.pad.attack,
    start: pad.start && !Input.pad.start,
  };
  Input.pad = pad;
}

function readControls() {
  const p = Input.pad;
  return {
    left: isDown(KEYS.left) || p.left,
    right: isDown(KEYS.right) || p.right,
    jump: isDown(KEYS.jump) || p.jump,
    jumpPressed: wasPressed(KEYS.jump) || Input.padPressed.jump,
    run: isDown(KEYS.run) || p.run,
    attackPressed: wasPressed(KEYS.attack) || Input.padPressed.attack,
  };
}

const startPressed = () => wasPressed(KEYS.start) || Input.padPressed.start || Input.padPressed.jump;
const pausePressed = () => wasPressed(KEYS.pause) || Input.padPressed.start;
