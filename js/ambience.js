'use strict';
// ===== 環境聲：風、溪水、瀑布、竹林、蟲鳴、風鈴的錄音循環，隨主角所在位置平順交替 =====
// 每一關在哪裡聽到什麼寫在關卡資料的 ambience（見 docs/levels.md）。
const AMBIENCE_VOLUME = 0.3;
const AMBIENCE_LEVEL = { play: 1, title: 0.7, paused: 0.35 }; // 各畫面的比例；沒列出的為 0.5
const BOSS_AMBIENCE = 0.4; // 魔王戰讓位給鼓樂
const AMBIENCE_FADE = 0.6; // 音量變化的快慢（秒）
const AMBIENCE_UPDATE = 0.2; // 每隔幾秒更新一次
const GUST = { depth: 0.3, seconds: 11 }; // 風勢起伏的幅度與週期
const AMBIENCE_LAYERS = ['wind', 'creek', 'fall', 'bamboo', 'crickets', 'chimes'];

const Ambience = { bus: null, gains: null, next: 0 };

function startAmbience() {
  Ambience.gains = {};
  for (const layer of AMBIENCE_LAYERS) {
    const clip = Samples.groups[layer][0];
    const src = actx.createBufferSource();
    const g = actx.createGain();
    g.gain.value = 0;
    src.buffer = clip.buffer;
    src.loop = true;
    [src.loopStart, src.loopEnd] = clip.loop;
    src.connect(g);
    g.connect(Ambience.bus);
    src.start(0, clip.loop[0]);
    Ambience.gains[layer] = g.gain;
  }
}

// 某個位置（格）各種環境聲的音量：在前後兩個定點之間漸變
function ambienceAt(points, x) {
  const after = points.find((p) => p.x > x) || points[points.length - 1];
  const before = points[Math.max(0, points.indexOf(after) - 1)];
  const k = after.x === before.x ? 1 : clamp((x - before.x) / (after.x - before.x), 0, 1);
  return Object.fromEntries(AMBIENCE_LAYERS.map((l) => [l, (before[l] || 0) * (1 - k) + (after[l] || 0) * k]));
}

function ambienceLevel() {
  const inBossFight = G.bossStarted && !G.bossDefeated;
  return AMBIENCE_VOLUME * (AMBIENCE_LEVEL[G.state] ?? 0.5) * (inBossFight ? BOSS_AMBIENCE : 1);
}

function updateAmbience() {
  if (!actx || !Samples.ready || actx.currentTime < Ambience.next) return;
  const now = actx.currentTime;
  Ambience.next = now + AMBIENCE_UPDATE;
  if (!Ambience.gains) startAmbience();
  const mix = ambienceAt(level.ambience, (G.camX + VW / 2) / TILE);
  const gust = 1 + GUST.depth * Math.sin((now / GUST.seconds) * 2 * Math.PI);
  for (const layer of AMBIENCE_LAYERS) {
    const vol = mix[layer] * ambienceLevel() * (layer === 'wind' || layer === 'bamboo' ? gust : 1);
    Ambience.gains[layer].setTargetAtTime(vol, now, AMBIENCE_FADE);
  }
}
