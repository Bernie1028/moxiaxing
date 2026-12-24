'use strict';
// ===== 樂器：以真實錄音演奏（sampler.js），來源見 licenses/AUDIO-SOURCES.md =====
// GAIN 讓各樂器在相同 vol 下的響度接近，調整單一樂器的大小聲改這裡。
const GAIN = { zheng: 3.6, dizi: 8, reed: 3.3, suona: 1.6, big: 1.9, skin: 0.7, small: 1.2, wood: 1.6, cymbal: 2.2, gong: 1.6 };
const SUONA_FROM = 80; // 這個音高以上再疊真正的嗩吶（錄音只有高音，壓低太多會失真）
const BLOW_SCOOP = 0.97; // 吹管起音略低再滑上來
const DEEP = { below: 120, boost: 9 }; // 大鼓與低音弦在這個頻率（Hz）以下加強幾 dB
const DRUM_PITCH = 0.86; // 大鼓調低，聽起來更大更沉

// 加強低頻後再送往 out
function deepened(out) {
  const shelf = actx.createBiquadFilter();
  shelf.type = 'lowshelf';
  shelf.frequency.value = DEEP.below;
  shelf.gain.value = DEEP.boost;
  shelf.connect(out);
  return shelf;
}

// 古箏：dur 秒後以手按弦收掉餘音
function zheng(freq, t, vol = 0.15, out = musicGain, dur = 1.6) {
  playPitched('zheng', freq, t, { vol: vol * GAIN.zheng, out, dur, release: 0.25 });
}

function blow(group, freq, t, dur, vol, attack) {
  const src = playPitched(group, freq, t, { vol, out: musicGain, dur, attack, release: 0.14 });
  if (!src) return;
  const rate = src.playbackRate.value;
  src.playbackRate.setValueAtTime(rate * BLOW_SCOOP, t);
  src.playbackRate.exponentialRampToValueAtTime(rate, t + 0.05);
}

const dizi = (freq, t, dur, vol = 0.16) => blow('dizi', freq, t, dur, vol * GAIN.dizi, 0.02);

// 嗩吶：魔王戰的主旋律
function suona(freq, t, dur, vol) {
  blow('reed', freq, t, dur, vol * GAIN.reed, 0.015);
  if (midiOf(freq) >= SUONA_FROM) blow('suona', freq, t, dur, vol * GAIN.suona, 0.015);
}

// 大鼓：低沉的鼓身疊上清楚的鼓皮聲，手機喇叭才聽得到
function bigDrum(t, vol, out = musicGain) {
  playClip(nextClip('drumBig'), t, { vol: vol * GAIN.big, out: deepened(out), rate: DRUM_PITCH });
  playClip(nextClip('drumSkin'), t, { vol: vol * GAIN.skin, out });
}
const smallDrum = (t, vol, out = musicGain) => playClip(nextClip('drumSmall'), t, { vol: vol * GAIN.small, out });
const woodblock = (t, vol = 0.12, out = musicGain) => playClip(nextClip('wood'), t, { vol: vol * GAIN.wood, out });
const cymbal = (t, vol = 0.08, out = musicGain) => playClip(nextClip('cymbal'), t, { vol: vol * GAIN.cymbal, out });
const gong = (t, vol = 0.25, out = musicGain) => playClip(nextClip('gong'), t, { vol: vol * GAIN.gong, out });

// ---------- 音階 ----------
// 五聲音階（羽調式：A C D E G）
const PENT = [0, 3, 5, 7, 10];
const scaleFreq = (deg, base) => base * 2 ** ((Math.floor(deg / 5) * 12 + PENT[((deg % 5) + 5) % 5]) / 12);

function gliss(t, from, to, base, out, vol = 0.08, gap = 0.035) {
  const dir = to >= from ? 1 : -1;
  for (let d = from, i = 0; d !== to + dir; d += dir, i++) zheng(scaleFreq(d, base), t + i * gap, vol, out, 1.2);
}
