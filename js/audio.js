'use strict';
// ===== 混音、樂器與背景音樂：中國風五聲音階（古箏、笛、鼓），WebAudio 即時合成，無外部檔案；音效在 sfx.js =====
// 混音流程：配樂 → 壓低（重擊時）┐
//           音效 ─────────────────┴→ 殘響＋總音量 → 限幅（防破音）→ 喇叭
let actx = null;
let master = null;
let musicGain = null;
let musicDuck = null;
let sfxBus = null;
const MUSIC_VOLUME = 0.22;
const MASTER_VOLUME = 0.5;
const DUCK_LEVEL = 0.4; // 重擊時配樂降到幾成

// 限幅：平常不作用，許多聲音疊在一起時才壓住峰值
function makeLimiter() {
  const c = actx.createDynamicsCompressor();
  c.threshold.value = -9;
  c.knee.value = 6;
  c.ratio.value = 20;
  c.attack.value = 0.001;
  c.release.value = 0.12;
  return c;
}

// 暫時壓低配樂 seconds 秒，讓重要的音效更突出，之後平順回復
function duckMusic(seconds) {
  const t = actx.currentTime;
  const g = musicDuck.gain;
  g.cancelScheduledValues(t);
  g.setTargetAtTime(DUCK_LEVEL, t, 0.012);
  g.setTargetAtTime(1, t + seconds, 0.18);
}

function makeReverb(seconds = 2.8, decay = 2.6) {
  const len = Math.floor(actx.sampleRate * seconds);
  const buf = actx.createBuffer(2, len, actx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  const conv = actx.createConvolver();
  conv.buffer = buf;
  return conv;
}

function initAudio() {
  if (actx) {
    if (actx.state === 'suspended') actx.resume().catch(() => {});
    return;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  try {
    actx = new Ctx();
    master = actx.createGain();
    master.gain.value = MASTER_VOLUME;
    const limiter = makeLimiter();
    master.connect(limiter);
    limiter.connect(actx.destination);
    const reverb = makeReverb();
    const wet = actx.createGain();
    wet.gain.value = 0.4;
    reverb.connect(wet);
    wet.connect(master);
    musicGain = actx.createGain();
    musicGain.gain.value = G.musicOn === false ? 0 : MUSIC_VOLUME;
    musicDuck = actx.createGain();
    musicGain.connect(musicDuck);
    musicDuck.connect(master);
    musicDuck.connect(reverb);
    sfxBus = actx.createGain();
    sfxBus.connect(master);
    const sfxSend = actx.createGain();
    sfxSend.gain.value = 0.3;
    sfxBus.connect(sfxSend);
    sfxSend.connect(reverb);
    Music.nextTime = actx.currentTime + 0.1;
    setInterval(scheduleMusic, 30);
  } catch (err) {
    console.warn('音效初始化失敗，遊戲將以靜音進行：', err);
    actx = null;
  }
}

// ---------- 樂器 ----------
function envGain(t, vol, attack, dur) {
  const g = actx.createGain();
  g.gain.setValueAtTime(0.0008, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  return g;
}

// 古箏：撥弦音色，起音略帶上滑音
function zheng(freq, t, vol = 0.15, out = musicGain, dur = 1.6) {
  const o = actx.createOscillator();
  const o2 = actx.createOscillator();
  const f = actx.createBiquadFilter();
  const g2 = actx.createGain();
  const g = envGain(t, vol, 0.004, dur);
  o.type = 'sawtooth';
  o2.type = 'triangle';
  o.frequency.setValueAtTime(freq * 0.985, t);
  o.frequency.exponentialRampToValueAtTime(freq, t + 0.04);
  o2.frequency.setValueAtTime(freq * 2, t);
  f.type = 'lowpass';
  f.Q.value = 2;
  f.frequency.setValueAtTime(Math.min(12000, freq * 6), t);
  f.frequency.exponentialRampToValueAtTime(Math.max(200, freq * 1.2), t + 0.5);
  g2.gain.value = 0.25;
  o.connect(f);
  o2.connect(g2);
  g2.connect(f);
  f.connect(g);
  g.connect(out);
  [o, o2].forEach((x) => { x.start(t); x.stop(t + dur + 0.05); });
}

// 笛：柔和吹管音色，含倚音與漸入顫音
function dizi(freq, t, dur, vol = 0.16) {
  const o = actx.createOscillator();
  const o2 = actx.createOscillator();
  const lfo = actx.createOscillator();
  const lg = actx.createGain();
  const g2 = actx.createGain();
  const g = actx.createGain();
  o.type = 'sine';
  o2.type = 'triangle';
  [o, o2].forEach((x) => {
    x.frequency.setValueAtTime(freq * 0.94, t);
    x.frequency.exponentialRampToValueAtTime(freq, t + 0.07);
  });
  lfo.frequency.value = 5.2;
  lg.gain.setValueAtTime(0, t);
  lg.gain.linearRampToValueAtTime(freq * 0.012, t + Math.min(0.5, dur * 0.6));
  lfo.connect(lg);
  lg.connect(o.frequency);
  lg.connect(o2.frequency);
  g2.gain.value = 0.18;
  g.gain.setValueAtTime(0.0008, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.06);
  g.gain.linearRampToValueAtTime(vol * 0.8, t + dur * 0.8);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.2);
  o.connect(g);
  o2.connect(g2);
  g2.connect(g);
  g.connect(musicGain);
  [o, o2, lfo].forEach((x) => { x.start(t); x.stop(t + dur + 0.25); });
}

function drum(t, vol = 0.5, freq = 90, out = musicGain) {
  const o = actx.createOscillator();
  const g = envGain(t, vol, 0.005, 0.4);
  o.type = 'sine';
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + 0.45);
}

function woodblock(t, vol = 0.12, out = musicGain) {
  const o = actx.createOscillator();
  const g = envGain(t, vol, 0.002, 0.06);
  o.type = 'triangle';
  o.frequency.setValueAtTime(1150, t);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + 0.08);
}

function gong(t, vol = 0.25, out = musicGain) {
  [1, 1.48, 2.03, 2.74, 3.9].forEach((m, i) => {
    const o = actx.createOscillator();
    const g = envGain(t, vol / (i + 1), 0.01, 3.5 - i * 0.4);
    o.type = 'sine';
    o.frequency.setValueAtTime(98 * m, t);
    o.frequency.exponentialRampToValueAtTime(96 * m, t + 3);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + 3.6);
  });
}

// 五聲音階（羽調式：A C D E G）
const PENT = [0, 3, 5, 7, 10];
const scaleFreq = (deg, base) => base * 2 ** ((Math.floor(deg / 5) * 12 + PENT[((deg % 5) + 5) % 5]) / 12);

function gliss(t, from, to, base, out, vol = 0.08, gap = 0.035) {
  const dir = to >= from ? 1 : -1;
  for (let d = from, i = 0; d !== to + dir; d += dir, i++) zheng(scaleFreq(d, base), t + i * gap, vol, out, 1.2);
}

// ---------- 背景音樂：原創小曲〈煙雨竹林〉 ----------
const Music = { step: 0, nextTime: 0, tempo: 78, mode: 'field' };
// 笛子主旋律（相對 A4 的半音；null 表示延長）
const DIZI = [
  7, null, null, null, 5, null, 3, null,
  5, null, null, null, null, null, null, null,
  0, null, 3, null, 5, null, 7, null,
  10, null, null, null, 7, null, null, null,
  12, null, null, 10, 7, null, 5, null,
  7, null, null, null, null, null, 3, 5,
  3, null, 0, null, -2, null, 0, null,
  0, null, null, null, null, null, null, null,
];
const ROOT_DEG = [0, 2, 0, 3, 1, 4, 2, 0]; // 每小節古箏根音（音階級數）
const ZHENG_PATTERN = [0, 2, 4, 5, 7, 5, 4, 2];

function playMusicStep(s, t) {
  const eighth = 60 / Music.tempo / 2;
  const n = DIZI[s];
  if (n !== null) {
    let len = 1;
    while (len < DIZI.length && DIZI[(s + len) % DIZI.length] === null) len++;
    dizi(440 * 2 ** (n / 12), t, len * eighth * 0.95);
  }
  const root = ROOT_DEG[Math.floor(s / 8) % ROOT_DEG.length];
  zheng(scaleFreq(root + ZHENG_PATTERN[s % 8], 110), t, s % 2 ? 0.09 : 0.14);
  if (s % 8 === 0) zheng(scaleFreq(root - 5, 110), t, 0.18, musicGain, 2.4);
  if (s % 32 === 0) gliss(t, 5, 14, 110, musicGain, 0.06, 0.03);
  if (s % 8 === 0) drum(t, 0.45);
  else if (s % 8 === 4) drum(t, 0.18, 120);
  if (s % 16 === 14) woodblock(t, 0.1);
}

// ---------- 魔王戰配樂：原創〈饕餮〉——大鼓、低音古箏急奏、嗩吶般的尖銳旋律 ----------
const BOSS_TEMPO = 140;
const SUONA = [
  0, null, 0, 3, 5, null, 3, 0,
  -2, null, -5, null, 0, null, null, null,
  7, null, 5, 7, 10, null, 7, 5,
  3, null, 5, 3, 0, null, -2, null,
];
const BOSS_ROOTS = [0, 0, -2, -1];
const TAIKO = [1, 0, 0, 1, 0, 0, 1, 0];

function suona(freq, t, dur, vol = 0.07) {
  const o = actx.createOscillator();
  const f = actx.createBiquadFilter();
  const lfo = actx.createOscillator();
  const lg = actx.createGain();
  const g = envGain(t, vol, 0.03, dur + 0.1);
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(freq * 0.97, t);
  o.frequency.exponentialRampToValueAtTime(freq, t + 0.05);
  lfo.frequency.value = 6.5;
  lg.gain.value = freq * 0.01;
  lfo.connect(lg);
  lg.connect(o.frequency);
  f.type = 'bandpass';
  f.frequency.value = freq * 2.5;
  f.Q.value = 1.2;
  o.connect(f);
  f.connect(g);
  g.connect(musicGain);
  [o, lfo].forEach((x) => { x.start(t); x.stop(t + dur + 0.15); });
}

function playBossStep(s, t) {
  const eighth = 60 / BOSS_TEMPO / 2;
  const n = SUONA[s];
  if (n !== null) {
    let len = 1;
    while (len < SUONA.length && SUONA[(s + len) % SUONA.length] === null) len++;
    suona(440 * 2 ** (n / 12), t, len * eighth * 0.9);
  }
  const root = BOSS_ROOTS[Math.floor(s / 8) % BOSS_ROOTS.length];
  zheng(scaleFreq(root + (s % 2 ? 5 : 0), 55), t, 0.16, musicGain, 0.4);
  if (TAIKO[s % 8]) drum(t, 0.7, 75);
  if (s % 8 === 4) drum(t, 0.3, 140);
  if (s % 2 === 1) woodblock(t, 0.06);
  if (s === 0) gong(t, 0.4);
}

function musicMode() {
  if (G.state === 'play' && G.bossStarted && !G.bossDefeated) return 'boss';
  return 'field';
}

function scheduleMusic() {
  if (!actx) return;
  const playing = G.musicOn && (G.state === 'play' || G.state === 'title');
  musicGain.gain.setTargetAtTime(playing ? MUSIC_VOLUME : 0, actx.currentTime, 0.2);
  const mode = musicMode();
  if (mode !== Music.mode) { Music.mode = mode; Music.step = 0; }
  const boss = mode === 'boss';
  const eighth = 60 / (boss ? BOSS_TEMPO : Music.tempo) / 2;
  const length = boss ? SUONA.length : DIZI.length;
  if (Music.nextTime < actx.currentTime - 1) Music.nextTime = actx.currentTime + 0.05;
  while (Music.nextTime < actx.currentTime + 0.15) {
    if (playing) (boss ? playBossStep : playMusicStep)(Music.step, Music.nextTime);
    Music.nextTime += eighth;
    Music.step = (Music.step + 1) % length;
  }
}
