'use strict';
// ===== 混音：各種聲音的音量、殘響與防破音 =====
// 樂器在 instruments.js（真實錄音，見 sampler.js）；音效在 sfx.js；環境聲在 ambience.js；樂譜在 songs.js，播放在 music.js
// 混音流程：配樂 → 壓低（重擊時）┐
//           音效 ─────────────────┴→ 殘響＋總音量 → 限幅（防破音）→ 喇叭
//         環境聲 ───────────────────→ 總音量 ──────┘
let actx = null;
let master = null;
let musicGain = null;
let musicDuck = null;
let battleGain = null; // 戰鬥鼓點的音量，由 music.js 淡入淡出
let trackBus = null; // 錄好的整首配樂（tracks.js）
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
    musicGain.gain.value = 0;
    musicDuck = actx.createGain();
    battleGain = actx.createGain();
    battleGain.gain.value = 0;
    battleGain.connect(musicGain);
    musicGain.connect(musicDuck);
    musicDuck.connect(master);
    musicDuck.connect(reverb);
    trackBus = actx.createGain();
    trackBus.connect(musicGain);
    sfxBus = actx.createGain();
    sfxBus.connect(master);
    const sfxSend = actx.createGain();
    sfxSend.gain.value = 0.3;
    sfxBus.connect(sfxSend);
    sfxSend.connect(reverb);
    Ambience.bus = actx.createGain();
    Ambience.gains = null;
    Ambience.next = 0;
    Ambience.bus.connect(master);
    loadSamples();
    loadTracks();
    setInterval(() => { scheduleMusic(); updateAmbience(); }, 30);
  } catch (err) {
    console.warn('音效初始化失敗，遊戲將以靜音進行：', err);
    actx = null;
  }
}

// 起音與衰減（音效配方用）
function envGain(t, vol, attack, dur) {
  const g = actx.createGain();
  g.gain.setValueAtTime(0.0008, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  return g;
}

// ---------- 噪音（風切、脆響共用） ----------
let noiseBuffer = null;
const NOISE_SECONDS = 3;
function noiseSource(t, dur) {
  if (!noiseBuffer) {
    noiseBuffer = actx.createBuffer(1, actx.sampleRate * NOISE_SECONDS, actx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = actx.createBufferSource();
  src.buffer = noiseBuffer;
  // 每次從不同位置開始，同一個音效的質地就不會完全一樣
  src.start(t, Math.random() * (NOISE_SECONDS - dur), dur);
  return src;
}
