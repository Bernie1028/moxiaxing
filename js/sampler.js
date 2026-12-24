'use strict';
// ===== 錄音播放：解碼 sampleData.js 內嵌的真實錄音，並挑選、變調播放 =====
// 錄音依名稱分組：zheng0、zheng1… 屬於 zheng 組；有 midi 的可以變調成任意音高。
const ONSET_LEVEL = 0.02; // MP3 開頭會多出一小段空白；從音量達到峰值這個比例處開始播
const SHORT_PENALTY = 6; // 錄音不夠長時，寧可選相差這麼多半音以內的另一段
const VARIANT_RANGE = 0.5; // 音高相差不到半個半音的錄音視為同一音的不同彈法，輪流使用

const Samples = { ready: false, loading: null, groups: {}, turn: {} };

const base64Bytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;

function onsetSeconds(buffer) {
  const data = buffer.getChannelData(0);
  const peak = data.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return Math.max(0, data.findIndex((v) => Math.abs(v) >= peak * ONSET_LEVEL)) / buffer.sampleRate;
}

async function decodeSample([name, { mp3, midi, loop }]) {
  const buffer = await actx.decodeAudioData(base64Bytes(mp3));
  const start = loop ? 0 : onsetSeconds(buffer);
  return { group: name.replace(/\d+$/, ''), buffer, midi, loop, start, seconds: buffer.duration - start };
}

// 只解碼一次；完成前配樂等待、音效略過錄音的部分
function loadSamples() {
  if (Samples.loading) return Samples.loading;
  Samples.loading = Promise.all(Object.entries(SAMPLE_DATA).map(decodeSample)).then((clips) => {
    for (const clip of clips) (Samples.groups[clip.group] ||= []).push(clip);
    Samples.ready = true;
    Music.nextTime = 0; // 從現在開始演奏，不補播等待期間的音符
  }).catch((err) => console.warn('錄音解碼失敗，配樂與環境聲將不播放：', err));
  return Samples.loading;
}

// ---------- 挑選 ----------
// 同組的幾段錄音輪流使用，連續的腳步或鼓點才不會一模一樣
function nextClip(group, clips = Samples.groups[group]) {
  if (!clips) return null;
  Samples.turn[group] = (Samples.turn[group] || 0) + 1;
  return clips[Samples.turn[group] % clips.length];
}

// 最適合演奏某個音高、某個長度的錄音
function pitchedClip(group, midi, seconds) {
  const clips = Samples.groups[group];
  if (!clips) return null;
  const cost = (c) => Math.abs(c.midi - midi) + (c.seconds < seconds ? SHORT_PENALTY * (1 - c.seconds / seconds) : 0);
  const best = Math.min(...clips.map(cost));
  return nextClip(group, clips.filter((c) => cost(c) < best + VARIANT_RANGE));
}

// ---------- 播放 ----------
// dur 省略時播到錄音結束；attack、release 是淡入與收尾的秒數
function playClip(clip, t, { vol, out, rate = 1, dur = Infinity, attack = 0, release = 0.12 }) {
  if (!clip) return null;
  const src = actx.createBufferSource();
  const g = actx.createGain();
  src.buffer = clip.buffer;
  src.playbackRate.value = rate;
  g.gain.setValueAtTime(attack ? 0 : vol, t);
  if (attack) g.gain.linearRampToValueAtTime(vol, t + attack);
  src.connect(g);
  g.connect(out);
  src.start(t, clip.start);
  if (dur < clip.seconds / rate) {
    const end = t + Math.max(attack, dur);
    g.gain.setValueAtTime(vol, end);
    g.gain.exponentialRampToValueAtTime(0.0008, end + release);
    src.stop(end + release + 0.02);
  }
  return src;
}

const midiOf = (freq) => 69 + 12 * Math.log2(freq / 440);

function playPitched(group, freq, t, options) {
  const midi = midiOf(freq);
  const clip = pitchedClip(group, midi, options.dur);
  return clip && playClip(clip, t, { ...options, rate: 2 ** ((midi - clip.midi) / 12) });
}
