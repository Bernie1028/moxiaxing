'use strict';
// ===== 配樂播放：依遊戲狀況選曲、換段，並讓戰鬥鼓點淡入淡出。樂譜在 songs.js =====
const LOOK_AHEAD_SECONDS = 0.15; // 提前排定多久的音符，避免畫面卡頓時漏拍
const RESTART_DELAY = 0.05;
const BATTLE = { range: 150, hold: 2.5, fadeIn: 0.15, fadeOut: 0.8 }; // 敵人多近算戰鬥（像素）、結束後續多久（秒）
const BATTLE_TAIL = 3; // 淡出期間仍要繼續打鼓的秒數

const Music = { song: null, score: null, step: 0, nextTime: 0, volume: -1, battleOn: false, battleUntil: -Infinity };

// ---------- 選曲 ----------
// 回傳樂曲代號；null 表示留白（魔王倒下的演出）
function pickSong() {
  const b = G.boss;
  if (G.state === 'title') return 'title';
  if (!b || !G.bossStarted || G.bossDefeated) return 'field';
  if (b.state === 'dying' || b.state === 'dead') return null;
  return bossEnraged(b) ? 'rage' : 'boss';
}

// 這一章會用到的音檔；沒有魔王的章節不必解碼魔王曲
const tracksNeeded = () => (level.boss ? ['field', 'boss', 'rage'] : ['field']);

function inBattle() {
  if (G.state !== 'play' || !G.player) return false;
  return !!G.ambush || tideRolling() || G.chain.t > 0 || G.enemies.some((e) => e.active && !e.dead && Math.abs(e.x - G.player.x) < BATTLE.range);
}

// 進入狂怒要等這一小節奏完才換，節拍才接得上；其他情況立即換
function changeSong(want) {
  const score = songOf(want); // 樂譜或錄好的音檔（tracks.js）
  if (Music.score === score) return;
  if (Music.song === 'boss' && want === 'rage' && Music.score.steps[Music.step].beat !== 0) return;
  stopTrack();
  Music.song = want;
  Music.score = score;
  Music.step = 0;
}

// ---------- 演奏 ----------
const LEADS = {
  dizi: (f, t, dur) => dizi(f, t, dur),
  zheng: (f, t, dur) => zheng(f, t, 0.42, musicGain, Math.max(dur, 0.5)),
  suona: (f, t, dur) => suona(f, t, dur, 0.445),
};
const PERCUSSION = {
  D: (t, drums, out) => bigDrum(t, velocity(drums.D), out),
  d: (t, drums, out) => smallDrum(t, velocity(drums.d), out),
  w: (t, drums, out) => woodblock(t, velocity(drums.w), out),
  c: (t, drums, out) => cymbal(t, velocity(drums.c), out),
  C: (t, drums, out) => { PERCUSSION.D(t, drums, out); PERCUSSION.c(t, drums, out); },
  r: (t, drums, out, step) => { PERCUSSION.d(t, drums, out); PERCUSSION.d(t + step / 2, drums, out); },
};
const OPENINGS = {
  gliss: (t, song) => gliss(t, 5, 14, song.base, musicGain, 0.06, 0.03),
  gong: (t) => gong(t, 0.4),
};

// 真人演奏的細微誤差：拍點差幾毫秒、力度略有不同
const loose = (t) => t + Math.random() * 0.012;
const velocity = (vol) => vol * (0.88 + Math.random() * 0.24);

function strike(symbol, drums, t, out, stepSeconds) {
  if (symbol !== '.') PERCUSSION[symbol](t, drums, out, stepSeconds);
}

const ACCENTS = new Set([0, 3, 6]); // 三三二切分的重音
const LOW_BASE = 100; // base 低於此值的樂曲（魔王曲）用低音急奏
function playZheng(song, step, t) {
  const pattern = ZHENG_PATTERNS[step.section.zheng];
  const deg = pattern ? pattern[step.beat] : null;
  if (deg === null) return;
  if (song.base < LOW_BASE) {
    zheng(scaleFreq(step.root + deg, song.base), loose(t), velocity(0.13), deepened(musicGain), 0.4);
    // 疊一個高八度，手機喇叭才聽得到節奏
    zheng(scaleFreq(step.root + deg + 10, song.base), t, velocity(0.1), musicGain, 0.35);
    return;
  }
  zheng(scaleFreq(step.root + deg, song.base), loose(t), velocity(ACCENTS.has(step.beat) ? 0.1 : 0.065), musicGain, song.stepSeconds * 4);
}

// 低音：每段沒有指定 bass 時，只在小節第一拍撥一下
function playBass(song, step, t) {
  const written = !!step.section.bass;
  if (written ? !step.bass : step.beat !== 0 || !step.section.zheng || song.base < LOW_BASE) return;
  zheng(scaleFreq(step.root - 5, song.base), t, 0.14, deepened(musicGain), written ? song.stepSeconds * 2 : 2.4);
}

function playMelody(song, step, t) {
  if (!step.note) return;
  const freq = 440 * 2 ** (step.note.semi / 12);
  const dur = step.note.len * song.stepSeconds * 0.95;
  LEADS[step.section.lead || song.lead](freq, t, dur);
  if (step.section.double) zheng(freq / 2, t, 0.15, musicGain, Math.max(dur, 0.4));
}

function playStep(song, index, t) {
  const step = song.steps[index];
  if (song.buffer) { followTrack(song, step, t); return; }
  if (step.first && step.section.opening) OPENINGS[step.section.opening](t, song);
  playMelody(song, step, t);
  playZheng(song, step, t);
  playBass(song, step, t);
  strike(step.perc, song.drums, t, musicGain, song.stepSeconds);
}

function playBattleStep(index, t, stepSeconds) {
  const perc = G.ambush ? SIEGE_PERC : BATTLE_PERC;
  const bar = perc.bars[Math.floor(index / STEPS_PER_BAR) % perc.bars.length];
  strike(bar[index % STEPS_PER_BAR], perc.drums, t, battleGain, stepSeconds);
}

// ---------- 音量 ----------
function updateMusicVolume(target) {
  if (Music.volume === target) return;
  Music.volume = target;
  musicGain.gain.setTargetAtTime(target, actx.currentTime, 0.2);
}

function updateBattleLayer(now) {
  if (Music.song === 'field' && inBattle()) Music.battleUntil = now + BATTLE.hold;
  const on = Music.song === 'field' && now < Music.battleUntil;
  if (on === Music.battleOn) return;
  Music.battleOn = on;
  battleGain.gain.setTargetAtTime(on ? 1 : 0, now, on ? BATTLE.fadeIn : BATTLE.fadeOut);
}

// 從標題啟程：一記輕鑼，餘音裡接關卡曲的引子。第一次按鍵才解鎖聲音時，標題曲還沒響過（song 是 null）
const DEPART_GONG = { volume: 0.2, lead: 0.4 };
const departing = (want) => want === 'field' && (Music.song === 'title' || (Music.song === null && !G.bossDefeated));

// 每 30 毫秒呼叫一次（initAudio）：把接下來一小段時間的音符排進去
function scheduleMusic() {
  if (!actx || !Samples.ready) return;
  tracksNeeded().forEach(loadTrack);
  const now = actx.currentTime;
  const wish = pickSong();
  const want = wish === null || trackReady(wish) ? wish : Music.song; // 音檔還沒載完就先繼續原本那首
  const hushed = storyHolding() && Story.scene.on !== 'start'; // 終點的演出留白；開場的演出由關卡曲的引子墊底
  const playing = G.musicOn && want !== null && !hushed && (G.state === 'play' || G.state === 'title');
  updateMusicVolume(playing ? MUSIC_VOLUME : 0);
  updateBattleLayer(now);
  if (want === null) Music.song = Music.score = null;
  // 暫停、倒地時停在原處，回來從同一拍接著演奏
  if (!playing || Music.nextTime < now - 1) Music.nextTime = now + RESTART_DELAY;
  if (!playing) { stopTrack(); return; }
  if (departing(want)) {
    gong(now, DEPART_GONG.volume, sfxBus);
    changeSong(want);
    Music.nextTime = now + DEPART_GONG.lead;
  }
  while (Music.nextTime < now + LOOK_AHEAD_SECONDS) {
    changeSong(want);
    const song = Music.score;
    const seconds = song.steps[Music.step].seconds || song.stepSeconds;
    playStep(song, Music.step, Music.nextTime);
    if (song.id === 'field' && now < Music.battleUntil + BATTLE_TAIL) playBattleStep(Music.step, Music.nextTime, seconds);
    Music.nextTime += seconds;
    Music.step = Music.step + 1 < song.steps.length ? Music.step + 1 : song.loopStart;
  }
}
