// ===== 在無視窗的 Chrome 裡離線算出聲音，供 audio.js 與 balance.js 量測 =====
const { withGamePage } = require('./chrome.js');

// 響度取最大聲的 50 毫秒（dB，越接近 0 越大聲）；mid 是濾掉 250Hz 以下後的響度，約等於手機喇叭聽到的
const HELPERS = `
  const Offline = window.OfflineAudioContext;
  const RATE = 48000;
  window.setInterval = () => 0;
  const WARM_UP = 0.5; // 限幅器剛啟動時會從靜音爬升，等它穩定才播放
  window.renderSound = async (seconds, play) => {
    window.AudioContext = function () { return new Offline(2, RATE * (seconds + WARM_UP), RATE); };
    actx = null;
    noiseBuffer = null;
    for (const k of Object.keys(lastPlayed)) delete lastPlayed[k];
    G.camX = 0;
    initAudio();
    await loadSamples();
    await loadTracks();
    Tracks.playing = null;
    actx.suspend(WARM_UP).then(() => { play(); actx.resume(); });
    return actx.startRendering();
  };
  const db = (v) => Math.round(200 * Math.log10(Math.max(v, 1e-6))) / 10;
  const WINDOW = RATE / 20;
  const loudest = (d) => {
    let max = 0;
    for (let i = 0; i < d.length; i += WINDOW) {
      let s = 0;
      for (let j = i; j < Math.min(i + WINDOW, d.length); j++) s += d[j] * d[j];
      max = Math.max(max, Math.sqrt(s / WINDOW));
    }
    return db(max);
  };
  const highPassed = (d) => {
    const a = 1 - Math.exp(-2 * Math.PI * 250 / RATE);
    let y = 0;
    let z = 0;
    return d.map((v) => { y += a * (v - y); const h = v - y; z += a * (h - z); return h - z; });
  };
  window.measure = (buffer) => {
    const [l, r] = [buffer.getChannelData(0), buffer.getChannelData(1)];
    const peak = Math.max(...[l, r].map((d) => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
    return { peak: db(peak), left: loudest(l), right: loudest(r), mid: loudest(highPassed(l)) };
  };
  // 從第 from 格起演奏 count 格；battle 為 true 時疊上戰鬥鼓點
  window.playBars = (id, from, count, battle = false, song = songOf(id)) => {
    musicGain.gain.value = MUSIC_VOLUME;
    battleGain.gain.value = battle ? 1 : 0;
    let t = actx.currentTime + 0.01;
    for (let i = from; i < from + count; i++) {
      const seconds = song.steps[i].seconds || song.stepSeconds;
      playStep(song, i, t);
      if (battle) playBattleStep(i, t, seconds);
      t += seconds;
    }
  };
  // 只演奏旋律或伴奏，量整段的平均響度：mid 是 250Hz 以上，low 是 150Hz 以下
  const PARTS = { melody: ['playMelody'], backing: ['playZheng', 'playBass', 'strike'] };
  const original = { playMelody, playZheng, playBass, strike };
  const average = (d) => db(Math.sqrt(d.reduce((sum, v) => sum + v * v, 0) / d.length));
  const lowPassed = (d) => {
    const a = 1 - Math.exp(-2 * Math.PI * 150 / RATE);
    let y = 0;
    let z = 0;
    return d.map((v) => { y += a * (v - y); z += a * (y - z); return z; });
  };
  const setParts = (names) => {
    playMelody = names.includes('playMelody') ? original.playMelody : () => {};
    playZheng = names.includes('playZheng') ? original.playZheng : () => {};
    playBass = names.includes('playBass') ? original.playBass : () => {};
    strike = names.includes('strike') ? original.strike : () => {};
  };
  window.partLevel = async (part, id, from, count) => {
    setParts(PARTS[part]);
    const b = await renderSound(count * SONGS[id].stepSeconds, () => playBars(id, from, count, false, SONGS[id])); // 分得出旋律與伴奏的只有樂譜
    setParts(Object.keys(original));
    const d = b.getChannelData(0).slice(WARM_UP * RATE);
    return { mid: average(highPassed(d)), low: average(lowPassed(d)) };
  };
  // 某個位置（格）的環境聲
  window.playAmbience = (tile) => {
    G.state = 'play';
    G.bossStarted = false;
    G.camX = tile * TILE - VW / 2;
    updateAmbience();
  };
  // 演奏單音並量出音高，回傳與正確音高的差距（音分）
  window.centsOff = async (instrument, midi) => {
    const freq = 440 * 2 ** ((midi - 69) / 12);
    const b = await renderSound(1, () => { musicGain.gain.value = 1; musicDuck.disconnect(); musicDuck.connect(master); LEADS[instrument](freq, actx.currentTime, 0.8); });
    const at = Math.round((WARM_UP + 0.25) * RATE);
    const d = b.getChannelData(0).slice(at, at + 8192);
    const same = (lag) => { let sum = 0; for (let i = 0; i < 6000; i++) sum += d[i] * d[i + lag]; return sum; };
    const lags = [];
    for (let lag = Math.floor(RATE / freq / 1.05); lag <= Math.ceil(RATE / freq * 1.05); lag++) lags.push([same(lag), lag]);
    const [, k] = lags.reduce((m, v) => (v[0] > m[0] ? v : m));
    const [a, c, e] = [same(k - 1), same(k), same(k + 1)];
    return Math.round(1200 * Math.log2(RATE / (k + 0.5 * (a - e) / (a - 2 * c + e)) / freq)) + 0; // 加 0：把 -0 變成 0，否則傳不回來
  };
  0`;

// 開啟遊戲頁面並裝好量測工具後執行 run(evaluate)
const withAudioPage = (run) => withGamePage(async (evaluate) => {
  for (let i = 0; i < 100 && !(await evaluate("document.readyState === 'complete'")); i++) await new Promise((r) => { setTimeout(r, 100); });
  await evaluate(HELPERS);
  await run(evaluate);
});

module.exports = { withAudioPage };
