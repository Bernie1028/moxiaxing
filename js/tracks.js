'use strict';
// ===== 錄好的整首配樂：有音檔的樂曲改播音檔，沒有的（或解碼失敗時）照樂譜演奏（songs.js） =====
// 音檔放在 trackData.js 的 TRACK_DATA：{ 樂曲代號: { mp3, gain, everyBars, bars, loopBar, endBar } }
//   bars     每隔 everyBars 小節的開頭在第幾秒。音檔的速度會慢慢變，戰鬥鼓點照這份拍點走
//   loopBar  播到第 endBar 小節時，跳回第 loopBar 小節
const TRACK_FADE = 0.06; // 跳回循環點時，前後兩段交疊的秒數
const TRACK_STOP = 0.5; // 暫停或換曲時的淡出秒數
const TRACK_DRIFT = 0.02; // 音檔位置與排定的拍點差超過這麼多秒才重新對齊

const Tracks = { ready: false, loading: null, songs: {}, playing: null };

const songOf = (id) => Tracks.songs[id] || SONGS[id];

// 換成和樂譜相同的格式：一格一個八分音符，at 是在音檔裡的秒數
function compileTrack(id, data, buffer) {
  const stepsApart = data.everyBars * STEPS_PER_BAR;
  const at = (i) => {
    const k = Math.min(Math.floor(i / stepsApart), data.bars.length - 2);
    return lerp(data.bars[k], data.bars[k + 1], i / stepsApart - k);
  };
  const steps = Array.from({ length: data.endBar * STEPS_PER_BAR }, (_, i) => ({ beat: i % STEPS_PER_BAR, at: at(i), seconds: at(i + 1) - at(i) }));
  return { id, buffer, gain: data.gain, steps, loopStart: data.loopBar * STEPS_PER_BAR };
}

async function decodeTrack([id, data]) {
  Tracks.songs[id] = compileTrack(id, data, await actx.decodeAudioData(base64Bytes(data.mp3)));
}

// 只解碼一次；完成前配樂先等待，才不會先奏樂譜又突然換成音檔
function loadTracks() {
  if (Tracks.loading) return Tracks.loading;
  Tracks.loading = Promise.all(Object.entries(TRACK_DATA).map(decodeTrack))
    .catch((err) => console.warn('配樂音檔解碼失敗，改照樂譜演奏：', err))
    .then(() => { Tracks.ready = true; });
  return Tracks.loading;
}

function fadeOutTrack(t, seconds) {
  const { src, gain, level } = Tracks.playing;
  gain.gain.setValueAtTime(level, t);
  gain.gain.linearRampToValueAtTime(0, t + seconds);
  src.stop(t + seconds);
  Tracks.playing = null;
}

function stopTrack() {
  if (Tracks.playing) fadeOutTrack(actx.currentTime, TRACK_STOP);
}

// 每一格呼叫：音檔已在正確位置就不動；剛開始、暫停回來或跳回循環點時，從這一格的位置播
function followTrack(song, step, t) {
  const start = t - step.at; // 音檔開頭對應的時刻
  const now = Tracks.playing;
  if (now && now.song === song && Math.abs(now.start - start) < TRACK_DRIFT) return;
  if (now) fadeOutTrack(t, TRACK_FADE);
  const src = actx.createBufferSource();
  const gain = actx.createGain();
  src.buffer = song.buffer;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(song.gain, t + TRACK_FADE);
  src.connect(gain);
  gain.connect(trackBus);
  src.start(t, step.at);
  Tracks.playing = { song, src, gain, level: song.gain, start };
}
