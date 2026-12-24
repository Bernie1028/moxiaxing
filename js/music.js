'use strict';
// ===== 配樂播放：依遊戲狀況選曲、換段，並讓戰鬥鼓點淡入淡出。樂譜在 songs.js =====
const LOOK_AHEAD_SECONDS = 0.15; // 提前排定多久的音符，避免畫面卡頓時漏拍
const RESTART_DELAY = 0.05;
const BATTLE = { range: 150, hold: 2.5, fadeIn: 0.15, fadeOut: 0.8 }; // 敵人多近算戰鬥（像素）、結束後續多久（秒）
const BATTLE_TAIL = 3; // 淡出期間仍要繼續打鼓的秒數

const Music = { song: null, step: 0, nextTime: 0, volume: -1, battleOn: false, battleUntil: -Infinity };

// ---------- 選曲 ----------
// 回傳樂曲代號；null 表示留白（魔王倒下的演出）
function pickSong() {
  const b = G.boss;
  if (G.state === 'title' || !b || !G.bossStarted || G.bossDefeated) return 'field';
  if (b.state === 'dying' || b.state === 'dead') return null;
  return bossEnraged(b) ? 'rage' : 'boss';
}

function inBattle() {
  if (G.state !== 'play' || !G.player) return false;
  return G.chain.t > 0 || G.enemies.some((e) => e.active && !e.dead && Math.abs(e.x - G.player.x) < BATTLE.range);
}

// 進入狂怒要等這一小節奏完才換，節拍才接得上；其他情況立即換
function changeSong(want) {
  if (Music.song === want) return;
  if (Music.song === 'boss' && want === 'rage' && SONGS.boss.steps[Music.step].beat !== 0) return;
  Music.song = want;
  Music.step = 0;
}

// ---------- 演奏 ----------
const LEADS = {
  dizi: (f, t, dur) => dizi(f, t, dur),
  xiao: (f, t, dur) => dizi(f / 2, t, dur, 0.2), // 洞簫：低八度，柔和
  suona: (f, t, dur) => suona(f, t, dur, 0.42),
};
const PERCUSSION = {
  D: (t, vol, out) => drum(t, vol, 80, out),
  d: (t, vol, out) => drum(t, vol, 135, out),
  w: (t, vol, out) => woodblock(t, vol, out),
  c: (t, vol, out) => cymbal(t, vol, out),
};
const OPENINGS = {
  gliss: (t, song) => gliss(t, 5, 14, song.base, musicGain, 0.06, 0.03),
  gong: (t) => gong(t, 0.4),
};

// 真人演奏的細微誤差：拍點差幾毫秒、力度略有不同
const loose = (t) => t + Math.random() * 0.012;
const velocity = (vol) => vol * (0.88 + Math.random() * 0.24);

function strike(symbol, drums, t, out) {
  if (symbol !== '.') PERCUSSION[symbol](t, velocity(drums[symbol]), out);
}

function playZheng(song, step, t) {
  const pattern = ZHENG_PATTERNS[step.section.zheng];
  if (!pattern) return;
  const deg = pattern[step.beat];
  const fast = song.base < 100; // 低音急奏：短而有力
  if (deg !== null) {
    const vol = fast ? 0.16 : step.beat % 2 ? 0.09 : 0.14;
    zheng(scaleFreq(step.root + deg, song.base), loose(t), velocity(vol), musicGain, fast ? 0.4 : 1.6);
  }
  // 低音急奏疊一個高八度，手機喇叭才聽得到節奏
  if (deg !== null && fast) zheng(scaleFreq(step.root + deg + 10, song.base), t, velocity(0.26), musicGain, 0.35);
  if (step.beat === 0 && !fast) zheng(scaleFreq(step.root - 5, song.base), t, 0.18, musicGain, 2.4);
}

function playStep(song, index, t) {
  const step = song.steps[index];
  if (step.first && step.section.opening) OPENINGS[step.section.opening](t, song);
  if (step.note) LEADS[step.section.lead || song.lead](440 * 2 ** (step.note.semi / 12), t, step.note.len * song.stepSeconds * 0.95);
  playZheng(song, step, t);
  strike(step.perc, song.drums, t, musicGain);
}

function playBattleStep(index, t) {
  const bar = BATTLE_PERC.bars[Math.floor(index / STEPS_PER_BAR) % BATTLE_PERC.bars.length];
  strike(bar[index % STEPS_PER_BAR], BATTLE_PERC.drums, t, battleGain);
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

// 每 30 毫秒呼叫一次（initAudio）：把接下來一小段時間的音符排進去
function scheduleMusic() {
  if (!actx) return;
  const now = actx.currentTime;
  const want = pickSong();
  const playing = G.musicOn && want !== null && (G.state === 'play' || G.state === 'title');
  updateMusicVolume(playing ? MUSIC_VOLUME : 0);
  updateBattleLayer(now);
  if (want === null) Music.song = null;
  // 暫停、倒地時停在原處，回來從同一拍接著演奏
  if (!playing || Music.nextTime < now - 1) Music.nextTime = now + RESTART_DELAY;
  if (!playing) return;
  while (Music.nextTime < now + LOOK_AHEAD_SECONDS) {
    changeSong(want);
    const song = SONGS[Music.song];
    playStep(song, Music.step, Music.nextTime);
    if (song.id === 'field' && now < Music.battleUntil + BATTLE_TAIL) playBattleStep(Music.step, Music.nextTime);
    Music.nextTime += song.stepSeconds;
    Music.step = Music.step + 1 < song.steps.length ? Music.step + 1 : song.loopStart;
  }
}
