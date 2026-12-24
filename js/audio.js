'use strict';
// ===== 音效與背景音樂：中國風五聲音階（古箏、笛、鼓），WebAudio 即時合成，無外部檔案 =====
let actx = null;
let master = null;
let musicGain = null;
let sfxBus = null;
const MUSIC_VOLUME = 0.22;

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
    master.gain.value = 0.55;
    master.connect(actx.destination);
    const reverb = makeReverb();
    const wet = actx.createGain();
    wet.gain.value = 0.4;
    reverb.connect(wet);
    wet.connect(master);
    musicGain = actx.createGain();
    musicGain.gain.value = G.musicOn === false ? 0 : MUSIC_VOLUME;
    musicGain.connect(master);
    musicGain.connect(reverb);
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

function gong(t, vol = 0.25) {
  [1, 1.48, 2.03, 2.74, 3.9].forEach((m, i) => {
    const o = actx.createOscillator();
    const g = envGain(t, vol / (i + 1), 0.01, 3.5 - i * 0.4);
    o.type = 'sine';
    o.frequency.setValueAtTime(98 * m, t);
    o.frequency.exponentialRampToValueAtTime(96 * m, t + 3);
    o.connect(g);
    g.connect(sfxBus);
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

// ---------- 一般音效 ----------
function tone(freq, dur, type = 'square', vol = 0.15, slide = 0, delay = 0) {
  if (!actx) return;
  const t = actx.currentTime + delay;
  const o = actx.createOscillator();
  const g = envGain(t, vol, 0.004, dur);
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  o.connect(g);
  g.connect(sfxBus);
  o.start(t);
  o.stop(t + dur + 0.03);
}

function whoosh(dur, vol, from, to) {
  if (!actx) return;
  const t = actx.currentTime;
  const len = Math.floor(actx.sampleRate * dur);
  const buf = actx.createBuffer(1, len, actx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = actx.createBufferSource();
  const f = actx.createBiquadFilter();
  const g = envGain(t, vol, dur * 0.3, dur);
  f.type = 'bandpass';
  f.Q.value = 1.5;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  src.buffer = buf;
  src.connect(f);
  f.connect(g);
  g.connect(sfxBus);
  src.start(t);
}

const now = () => actx.currentTime;
const SFX = {
  jump: () => whoosh(0.18, 0.12, 900, 3200),
  ember: () => { tone(1760, 0.14, 'triangle', 0.09); tone(2637, 0.25, 'triangle', 0.06, 0, 0.05); },
  stomp: () => { tone(110, 0.22, 'sine', 0.5, -70); tone(220, 0.08, 'square', 0.12, -150); whoosh(0.1, 0.12, 800, 250); },
  // 揮刀：短促高頻風切＋金屬顫音
  slash: () => { whoosh(0.14, 0.16, 2400, 7000); tone(3200, 0.06, 'triangle', 0.03, -800); },
  // 第二刀更尖更短；第三刀低沉有份量
  slash2: () => { whoosh(0.13, 0.17, 3000, 8500); tone(3700, 0.06, 'triangle', 0.03, -900); },
  slash3: () => { whoosh(0.3, 0.26, 900, 5200); tone(150, 0.25, 'sine', 0.2, -70); tone(2600, 0.1, 'triangle', 0.04, -900, 0.08); },
  // 連擊：每一下沿五聲音階往上走一音
  chain: (n) => { if (actx && n > 1) zheng(scaleFreq(Math.min(n, 12) + 3, 220), now(), 0.12, sfxBus, 0.7); },
  heavyHit: () => { SFX.hit(); tone(52, 0.45, 'sine', 0.6, -22); whoosh(0.25, 0.2, 1600, 200); },
  // 盾擋：厚實的悶響；破盾：碎裂；彈刀：清亮長音
  block: () => { tone(520, 0.1, 'square', 0.08, -180); tone(1500, 0.12, 'triangle', 0.08, -300); tone(130, 0.12, 'sine', 0.3, -50); },
  guardBreak: () => { whoosh(0.3, 0.3, 3200, 300); tone(200, 0.25, 'square', 0.16, -140); },
  guardShatter: () => [900, 1300, 700, 1100].forEach((f, i) => tone(f, 0.08, 'triangle', 0.08, -300, i * 0.045)),
  guardWind: () => tone(170, 0.3, 'triangle', 0.14, 90),
  guardThrust: () => whoosh(0.14, 0.2, 700, 3600),
  perfectParry: () => { tone(3100, 0.7, 'triangle', 0.13, -120); tone(4650, 0.5, 'sine', 0.07, -80); tone(1550, 0.25, 'triangle', 0.1); whoosh(0.08, 0.2, 6000, 9000); },
  // 命中：低頻重擊＋破裂噪音＋金屬餘韻，與命中停頓同時發生
  hit: () => { tone(80, 0.25, 'sine', 0.6, -40); tone(180, 0.1, 'square', 0.18, -120); whoosh(0.12, 0.25, 4000, 900); tone(2400, 0.18, 'triangle', 0.05, -400, 0.02); },
  // 妖邪消散：顫抖下滑的嘶鳴
  demonDie: () => { tone(620, 0.35, 'sawtooth', 0.05, -480); tone(655, 0.35, 'sawtooth', 0.04, -500, 0.02); },
  // ---- 饕餮 ----
  bossRumble: () => { tone(45, 1.6, 'sawtooth', 0.12, 10); whoosh(1.4, 0.1, 120, 400); },
  bossRoar: () => { tone(90, 0.9, 'sawtooth', 0.22, -40); tone(134, 0.9, 'sawtooth', 0.14, -60); whoosh(0.9, 0.2, 300, 900); },
  bossStep: () => tone(55, 0.25, 'sine', 0.35, -15),
  bossCharge: () => { tone(70, 0.5, 'sawtooth', 0.12, 60); whoosh(0.4, 0.08, 200, 600); },
  bossDash: () => { whoosh(0.5, 0.22, 400, 1600); tone(60, 0.4, 'sine', 0.4, -20); },
  bossSlam: () => { tone(50, 0.6, 'sine', 0.7, -25); whoosh(0.35, 0.3, 900, 150); },
  bossInhale: () => whoosh(1.5, 0.22, 3000, 200),
  bossBite: () => { tone(120, 0.15, 'square', 0.25, -80); whoosh(0.1, 0.3, 2500, 600); },
  bossSpit: () => { whoosh(0.2, 0.15, 600, 2000); tone(300, 0.2, 'triangle', 0.08, 300); },
  bossHit: () => { SFX.hit(); tone(60, 0.3, 'sine', 0.5, -20); },
  bossDie: () => { if (actx) gong(now(), 0.4); tone(110, 2.2, 'sawtooth', 0.2, -80); whoosh(2, 0.2, 1200, 100); },
  parry: () => { tone(2800, 0.25, 'triangle', 0.1, -200); tone(4200, 0.15, 'sine', 0.05); },
  bump: () => tone(420, 0.07, 'triangle', 0.15, -120),
  // 受傷：短促下滑的悶響；回氣：上揚的清亮雙音
  hurt: () => { tone(300, 0.18, 'square', 0.12, -220); whoosh(0.12, 0.15, 1800, 500); },
  heal: () => { tone(1320, 0.12, 'triangle', 0.08, 200); tone(1980, 0.18, 'triangle', 0.06, 200, 0.06); },
  rune: () => { if (actx) zheng(scaleFreq(12, 220), now(), 0.14, sfxBus, 1.2); SFX.ember(); },
  die: () => { if (actx) [12, 10, 8, 7, 5, 3].forEach((d, i) => zheng(scaleFreq(d, 220), now() + i * 0.14, 0.16, sfxBus, 1.4)); },
  checkpoint: () => { if (actx) gliss(now(), 5, 15, 220, sfxBus, 0.1, 0.05); },
  clear: () => { if (actx) { gong(now()); gliss(now() + 0.3, 5, 20, 220, sfxBus, 0.1, 0.06); } },
  oneUp: () => [1760, 1975, 1760, 2349].forEach((f, i) => tone(f, 0.1, 'sine', 0.08, 0, i * 0.07)),
  pause: () => { if (actx) woodblock(now(), 0.15, sfxBus); },
  tick: () => tone(2000, 0.025, 'sine', 0.04),
};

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
  if (s === 0) gong(t, 0.12);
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
