'use strict';
// ===== 讀譜：把 songs.js 的簡譜換成逐格的音符，寫錯時指出樂曲、段落與小節 =====
const STEPS_PER_BAR = 8;
const JIANPU = { 1: -9, 2: -7, 3: -5, 5: -2, 6: 0 }; // 相對 A4 的半音數
const PERC_BAR = /^[DdwcCr.]{8}$/;
const BASS_BAR = /^[x.]{8}$/;
const NO_BASS = ['........'];

function noteSemitone(token) {
  const m = token.match(/^([12356])('*|,*)$/);
  if (!m) return null;
  const octave = m[2][0] === ',' ? -m[2].length : m[2].length;
  return JIANPU[m[1]] + octave * 12;
}

// 一段旋律 → 每格 { semi, len } 或 null（休止、延長）
function readMelody(bars, where) {
  const tokens = bars.flatMap((bar, i) => {
    const list = bar.split(' ');
    if (list.length !== STEPS_PER_BAR) throw new Error(`${where}第 ${i + 1} 小節有 ${list.length} 格，應為 ${STEPS_PER_BAR} 格：${bar}`);
    const bad = list.find((k) => k !== '-' && k !== '0' && noteSemitone(k) === null);
    if (bad) throw new Error(`${where}第 ${i + 1} 小節有看不懂的音「${bad}」：${bar}`);
    return list;
  });
  return tokens.map((token, i) => {
    if (token === '-' || token === '0') return null;
    let len = 1;
    while (tokens[i + len] === '-') len++;
    return { semi: noteSemitone(token), len };
  });
}

function readSection(section, where) {
  const badPerc = section.perc.find((p) => !PERC_BAR.test(p));
  if (badPerc) throw new Error(`${where}的鼓點應為 8 個 D d w c C r .：${badPerc}`);
  const bass = section.bass || NO_BASS;
  const badBass = bass.find((b) => !BASS_BAR.test(b));
  if (badBass) throw new Error(`${where}的低音應為 8 個 x .：${badBass}`);
  return readMelody(section.melody, where).map((note, i) => {
    const bar = Math.floor(i / STEPS_PER_BAR);
    return { note, beat: i % STEPS_PER_BAR, first: i === 0, root: section.roots[bar % section.roots.length],
      perc: section.perc[bar % section.perc.length][i % STEPS_PER_BAR],
      bass: bass[bar % bass.length][i % STEPS_PER_BAR] === 'x', section };
  });
}

function compileSong(id, song) {
  const parts = song.sections.map((s, i) => readSection(s, `樂曲 ${id} 第 ${i + 1} 段`));
  const loopStart = parts.slice(0, song.loopFrom || 0).reduce((n, p) => n + p.length, 0);
  return { ...song, id, steps: parts.flat(), loopStart, stepSeconds: 60 / song.tempo / 2 };
}
