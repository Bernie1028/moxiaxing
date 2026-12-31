'use strict';
// ===== 音效：每個音效是 SOUNDS 裡的一筆配方，用下方幾種基本聲音疊出來 =====
// 播放時統一處理：音高每次略有不同、依發聲位置分左右聲道、重擊時壓低配樂、同名音效不重疊。
//   SFX.hit(x)   x 為世界座標，可省略（正中央）
//   新增音效：在 SOUNDS 加一筆即可用 SFX.名稱() 播放；響度檢查見 tests/audio.js
const PITCH_SPREAD = 0.07; // 音高上下浮動的比例，避免連斬聽起來像機關槍
const PAN_WIDTH = 0.65; // 畫面最左／最右對應的左右聲道偏移（1 為完全單邊）
const REPEAT_GAP = 0.035; // 同名音效在這段時間內只播一次（秒），一刀斬到多個敵人時不會爆音
// 有旋律的音效要保持音準
const MELODIC = new Set(['ember', 'chain', 'heal', 'rune', 'die', 'checkpoint', 'clear', 'oneUp', 'pause', 'inkFull', 'ambushStart', 'ambushClear', 'bell', 'bellClear']);
// 播放時把配樂壓低多久（秒）
const DUCKING = { heavyHit: 0.16, guardBreak: 0.2, perfectParry: 0.4, bossRoar: 0.8, bossSlam: 0.25, riposte: 0.25, burstCharge: 0.5, burst: 1, bossDie: 1.5, die: 0.8, ambushStart: 0.5, tideRise: 0.8, lampFall: 0.16, bell: 0.4, bellClear: 3, bellBreak: 0.8, ambushClear: 0.6 };

const OMEN_DELAY = 1.6; // 過關聲收尾後才響（秒）

const voice = { out: null, pitch: 1 }; // 目前這個音效的輸出與音高倍率
const lastPlayed = {};

// ---------- 基本聲音 ----------
function tone(freq, dur, type = 'square', vol = 0.15, slide = 0, delay = 0) {
  const t = actx.currentTime + delay;
  const f = freq * voice.pitch;
  const o = actx.createOscillator();
  const g = envGain(t, vol, 0.004, dur);
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
  o.connect(g);
  g.connect(voice.out);
  o.start(t);
  o.stop(t + dur + 0.03);
}

function filteredNoise(t, dur, filter, gain) {
  const src = noiseSource(t, dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(voice.out);
}

// 風切：頻帶由 from 掃到 to
function whoosh(dur, vol, from, to, delay = 0) {
  const t = actx.currentTime + delay;
  const f = actx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.1;
  f.frequency.setValueAtTime(from * voice.pitch, t);
  f.frequency.exponentialRampToValueAtTime(to * voice.pitch, t + dur);
  filteredNoise(t, dur, f, envGain(t, vol, dur * 0.3, dur));
}

// 脆響：起音極快的高頻噪音，是「刀刃咬入」的那一下；手機喇叭主要靠它聽見打擊
function crack(vol, freq, dur, delay = 0) {
  const t = actx.currentTime + delay;
  const f = actx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = freq * voice.pitch;
  filteredNoise(t, dur, f, envGain(t, vol, 0.001, dur));
}

// 金屬聲：幾個不成整數倍的泛音，聽起來像刀劍而不是音符
const METAL_RATIOS = [1, 1.52, 2.27, 3.16];
function metal(freq, dur, vol, delay = 0) {
  METAL_RATIOS.forEach((r, i) => tone(freq * r, dur / (1 + i * 0.4), 'triangle', vol / (1 + i * 0.6), -freq * 0.04, delay));
}

// 真實錄音：同組的幾段輪流播放
function record(group, vol, rate = 1, dur = Infinity) {
  playClip(nextClip(group), actx.currentTime, { vol, out: voice.out, rate: rate * voice.pitch, dur });
}

// ---------- 配方 ----------
const STEP_CLIPS = { grass: 'stepGrass', stone: 'stepStone', wood: 'stepWood' };
const pluck = (deg, vol, dur, delay = 0) => zheng(scaleFreq(deg, 220), actx.currentTime + delay, vol, voice.out, dur);

const SOUNDS = {
  // ---- 主角 ----
  // 腳步刻意小聲，只在安靜時聽得清楚；落地越重越響，並帶一點低頻
  step: ({ surface, run }) => record(STEP_CLIPS[surface], run ? 0.34 : 0.22),
  land: ({ surface, force }) => { record(STEP_CLIPS[surface], 0.13 + force * 0.16, 0.82); tone(95, 0.14, 'sine', 0.11 * force, -45); },
  sheath: () => record('sheath', 0.4),
  jump: () => whoosh(0.2, 0.55, 700, 2600),
  slash: () => { whoosh(0.15, 1, 1500, 5200); metal(2600, 0.09, 0.03, 0.02); },
  // 第二刀更尖更短；第三刀低沉有份量
  slash2: () => { whoosh(0.13, 0.85, 2000, 6600); metal(3100, 0.09, 0.03, 0.02); },
  slash3: () => { whoosh(0.3, 1.15, 600, 4200); tone(170, 0.25, 'sine', 0.22, -80); metal(2100, 0.2, 0.04, 0.08); },
  // 絕技：衝刺是一道長風切；反擊先出鞘再重劈；墨斬蓄勢由低往高捲，放出時鑼鼓齊鳴
  dash: () => { whoosh(0.26, 0.95, 900, 5600); metal(2300, 0.14, 0.04, 0.03); tone(130, 0.16, 'sine', 0.2, -60); },
  riposte: () => { metal(1750, 0.3, 0.09); whoosh(0.3, 1.5, 700, 5400, 0.03); tone(120, 0.32, 'sine', 0.36, -60, 0.03); },
  burstCharge: () => { whoosh(0.6, 1.2, 180, 2600); tone(58, 0.65, 'sine', 0.4, 70); pluck(0, 0.14, 0.8); },
  burst: () => {
    crack(0.6, 1200, 0.12);
    whoosh(0.5, 1.9, 4200, 260);
    tone(48, 0.8, 'sine', 0.6, -16);
    metal(1250, 0.7, 0.07, 0.02);
    gong(actx.currentTime, 0.16, voice.out);
  },
  inkFull: () => [5, 8, 10].forEach((d, i) => pluck(d, 0.15, 1, i * 0.07)),
  // 命中：刀刃脆響 → 中頻厚度 → 低頻重量 → 金屬餘韻，與命中停頓同時發生
  hit: () => {
    crack(0.45, 2200, 0.05);
    whoosh(0.12, 1, 2600, 700);
    tone(330, 0.1, 'square', 0.2, -190);
    tone(85, 0.2, 'sine', 0.42, -40);
    metal(1900, 0.2, 0.05, 0.01);
  },
  heavyHit: () => {
    crack(0.8, 1500, 0.08);
    whoosh(0.26, 1.9, 2200, 300);
    tone(260, 0.18, 'square', 0.28, -170);
    tone(62, 0.42, 'sine', 0.6, -28);
    metal(1450, 0.38, 0.07, 0.01);
  },
  // 連擊：每一下沿五聲音階往上走一音
  chain: (n) => { if (n > 1) pluck(Math.min(n, 12) + 3, 0.12, 0.7); },
  stomp: () => { crack(0.3, 1200, 0.05); tone(240, 0.12, 'square', 0.16, -160); tone(110, 0.22, 'sine', 0.4, -70); },
  hurt: () => { crack(0.3, 1000, 0.06); tone(340, 0.2, 'square', 0.2, -240); whoosh(0.16, 0.9, 1600, 400); },
  die: () => [12, 10, 8, 7, 5, 3].forEach((d, i) => pluck(d, 0.16, 1.4, i * 0.14)),
  // ---- 盾兵 ----
  // 盾擋：厚實的悶響；破盾：碎裂；彈刀：清亮長音
  block: () => { crack(0.35, 1800, 0.04); metal(820, 0.16, 0.12); tone(150, 0.12, 'sine', 0.3, -50); },
  guardBreak: () => { crack(0.6, 900, 0.14); whoosh(0.3, 1.6, 2800, 300); tone(220, 0.25, 'square', 0.22, -150); },
  guardShatter: () => [900, 1300, 700, 1100].forEach((f, i) => { crack(0.2, 2500, 0.03, i * 0.045); tone(f, 0.08, 'triangle', 0.12, -300, i * 0.045); }),
  guardWind: () => tone(220, 0.3, 'triangle', 0.18, 120),
  guardThrust: () => whoosh(0.16, 1.3, 700, 3600),
  perfectParry: () => { crack(0.4, 4000, 0.03); metal(1550, 0.75, 0.13); whoosh(0.1, 1, 4000, 8000); },
  parry: () => { crack(0.25, 3000, 0.03); metal(1800, 0.3, 0.1); },
  // 成群的敵人：蓄勢低吼、撲擊風聲、從墨裡爬出的悶響
  foeWind: () => { tone(210, 0.34, 'sawtooth', 0.16, 190); whoosh(0.3, 1, 500, 1700); },
  foeStrike: () => { whoosh(0.18, 1.2, 900, 3400); tone(240, 0.14, 'sawtooth', 0.07, -120); },
  foeRise: () => { whoosh(0.7, 0.8, 160, 700); tone(62, 0.6, 'sine', 0.3, 30); },
  // 斬燈與墨潮：燈油潑開轟地燒起；墨牆滋滋燒開；墨潮是一道壓低的長吼
  lampFall: () => { crack(0.4, 1400, 0.08); whoosh(0.7, 1.2, 300, 1500); tone(90, 0.3, 'sine', 0.35, -40); },
  inkBurn: () => { whoosh(0.8, 0.9, 4200, 900); tone(150, 0.4, 'triangle', 0.1, -80); },
  tideRise: () => { tone(48, 1.4, 'sawtooth', 0.18, 16); whoosh(1.4, 1.1, 120, 620); gong(actx.currentTime, 0.18, voice.out); },
  tideDie: () => { whoosh(1.4, 1.3, 2400, 200); tone(120, 1.3, 'sawtooth', 0.14, -80); },
  // 斬鐘：戰鬥中的鐘聲發悶（低頻、短），最後一鐘才清亮悠長
  bell: () => { crack(0.3, 900, 0.05); [1, 2.4, 3].forEach((r, i) => tone(98 * r, 1.5 / (i + 1), 'sine', 0.42 / (i + 1), -3)); whoosh(0.3, 0.6, 700, 160); },
  bellClear: () => { crack(0.3, 2400, 0.04); [[196, 5, 0.3], [470, 4, 0.16], [588, 3.4, 0.12], [1060, 2.4, 0.07], [1570, 1.6, 0.04]].forEach(([f, dur, vol]) => tone(f, dur, 'sine', vol)); },
  bellBreak: () => { crack(0.7, 800, 0.16); metal(310, 1, 0.16); tone(70, 0.6, 'sine', 0.5, -30); whoosh(0.4, 1.6, 2400, 200); },
  iceBreak: () => { crack(0.4, 3200, 0.07); [2300, 3100, 2700].forEach((f, i) => tone(f, 0.12, 'triangle', 0.08, -500, i * 0.04)); },
  // 雪嶺的風與雪
  gust: () => whoosh(0.9, 0.7, 260, 1300),
  snowBreak: () => { whoosh(0.2, 1.3, 1800, 300); tone(120, 0.16, 'sine', 0.3, -50); },
  crumble: () => { crack(0.2, 1600, 0.05); whoosh(0.3, 0.7, 900, 200); },
  // 圍攻戰：封場兩記大鼓加鑼；清場鑼聲後琴音上行
  ambushStart: () => { [0, 0.16].forEach((d) => bigDrum(actx.currentTime + d, 0.32, voice.out)); gong(actx.currentTime + 0.16, 0.2, voice.out); },
  ambushClear: () => { gong(actx.currentTime, 0.2, voice.out); gliss(actx.currentTime + 0.12, 5, 14, 220, voice.out, 0.1, 0.045); },
  // 妖邪消散：顫抖下滑的嘶鳴
  demonDie: () => { tone(620, 0.35, 'sawtooth', 0.07, -480); tone(655, 0.35, 'sawtooth', 0.06, -500, 0.02); whoosh(0.35, 0.5, 2400, 500); },
  // ---- 拾取與關卡 ----
  ember: () => { tone(1760, 0.14, 'triangle', 0.1); tone(2637, 0.25, 'triangle', 0.07, 0, 0.05); },
  heal: () => { tone(1320, 0.14, 'triangle', 0.12, 200); tone(1980, 0.22, 'triangle', 0.09, 200, 0.06); },
  oneUp: () => [1760, 1975, 1760, 2349].forEach((f, i) => tone(f, 0.1, 'sine', 0.12, 0, i * 0.07)),
  rune: () => { pluck(12, 0.14, 1.2); SOUNDS.ember(); },
  bump: () => tone(420, 0.07, 'triangle', 0.2, -120),
  checkpoint: () => gliss(actx.currentTime, 5, 15, 220, voice.out, 0.1, 0.05),
  clear: () => { gong(actx.currentTime, 0.25, voice.out); gliss(actx.currentTime + 0.3, 5, 20, 220, voice.out, 0.1, 0.06); },
  // 劍身的刻痕亮起：一聲拉長的清響
  swordRing: () => { metal(1180, 1.9, 0.1); tone(590, 1.6, 'sine', 0.07, 0, 0.02); },
  pause: () => woodblock(actx.currentTime, 0.15, voice.out),
  // ---- 饕餮 ----
  // 過關餘韻：等過關聲收尾後，遠山傳來一聲低沉的吼
  omen: () => { tone(58, 2.2, 'sawtooth', 0.07, 24, OMEN_DELAY); whoosh(1.9, 0.3, 110, 380, OMEN_DELAY); },
  bossRumble: () => { tone(52, 1.6, 'sawtooth', 0.16, 10); whoosh(1.4, 0.6, 150, 500); },
  bossRoar: () => { tone(110, 0.9, 'sawtooth', 0.24, -45); tone(163, 0.9, 'sawtooth', 0.16, -65); whoosh(0.9, 1.2, 350, 1100); },
  bossStep: () => { tone(60, 0.25, 'sine', 0.35, -15); whoosh(0.12, 0.6, 700, 250); },
  bossCharge: () => { tone(90, 0.5, 'sawtooth', 0.16, 80); whoosh(0.4, 0.5, 250, 800); },
  bossDash: () => { whoosh(0.5, 1.3, 400, 1800); tone(66, 0.4, 'sine', 0.35, -20); },
  bossSlam: () => { crack(0.5, 700, 0.12); whoosh(0.38, 2, 1200, 160); tone(190, 0.2, 'square', 0.18, -120); tone(55, 0.55, 'sine', 0.6, -25); },
  bossInhale: () => whoosh(1.5, 0.8, 2600, 250),
  bossBite: () => { crack(0.45, 1600, 0.05); tone(180, 0.16, 'square', 0.28, -110); whoosh(0.12, 1.4, 2500, 600); },
  bossSpit: () => { whoosh(0.24, 0.9, 500, 1900); tone(300, 0.2, 'triangle', 0.12, 300); },
  wingBeat: () => { whoosh(0.34, 1.2, 240, 900); tone(70, 0.24, 'sine', 0.24, -24); },
  gale: () => { whoosh(0.3, 1.1, 900, 4200); metal(1500, 0.12, 0.03); },
  bossHit: () => { SOUNDS.hit(); tone(140, 0.22, 'square', 0.12, -70); tone(60, 0.3, 'sine', 0.35, -20); },
  bossDie: () => { gong(actx.currentTime, 0.4, voice.out); tone(130, 2.2, 'sawtooth', 0.2, -95); whoosh(2, 1, 1400, 120); },
};

// ---------- 播放 ----------
// 依發聲位置在畫面上的左右，接一個聲道偏移節點；舊瀏覽器不支援時維持正中央
function outputAt(x) {
  if (x === undefined || !actx.createStereoPanner) return sfxBus;
  const pan = actx.createStereoPanner();
  pan.pan.value = clamp(((x - G.camX) / VW) * 2 - 1, -1, 1) * PAN_WIDTH;
  pan.connect(sfxBus);
  return pan;
}

function playSound(name, x, arg) {
  if (!actx) return;
  const t = actx.currentTime;
  if (t - (lastPlayed[name] ?? -1) < REPEAT_GAP) return;
  lastPlayed[name] = t;
  voice.out = outputAt(x);
  voice.pitch = MELODIC.has(name) ? 1 : 1 + (Math.random() * 2 - 1) * PITCH_SPREAD;
  SOUNDS[name](arg);
  if (DUCKING[name]) duckMusic(DUCKING[name]);
}

const SFX = Object.fromEntries(Object.keys(SOUNDS).map((name) => [name, (x) => playSound(name, x)]));
SFX.chain = (n) => playSound('chain', undefined, n); // 參數是連擊數
// 參數是腳下材質與力道，見 motionSounds.js
SFX.step = (x, how) => playSound('step', x, how);
SFX.land = (x, how) => playSound('land', x, how);
