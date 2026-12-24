// ===== 聲音檢查：離線算出音效與配樂，量響度、頻率、左右聲道與是否破音 =====
//   node tests/audio.js          檢查
//   node tests/audio.js --list   另外列出每個音效的數值，調音時使用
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
  window.playBars = (id, from, count, battle = false) => {
    const song = SONGS[id];
    musicGain.gain.value = MUSIC_VOLUME;
    battleGain.gain.value = battle ? 1 : 0;
    for (let i = 0; i < count; i++) {
      const t = actx.currentTime + 0.01 + i * song.stepSeconds;
      playStep(song, from + i, t);
      if (battle) playBattleStep(from + i, t);
    }
  };
  0`;

const ATTACKS = ['slash', 'slash2', 'slash3', 'hit', 'heavyHit', 'bossHit'];
const QUIETEST = -40; // 任何音效都不該比這更小聲

withGamePage(async (evaluate) => {
  for (let i = 0; i < 100 && !(await evaluate("document.readyState === 'complete'")); i++) await new Promise((r) => { setTimeout(r, 100); });
  await evaluate(HELPERS);
  const measure = (seconds, play) => evaluate(`renderSound(${seconds}, () => { ${play} }).then(measure)`);
  const check = (name, ok, detail) => {
    console.log(`${ok ? '✓' : '✗'} ${name}（${detail}）`);
    if (!ok) process.exitCode = 1;
  };

  const sounds = {};
  for (const name of await evaluate('Object.keys(SFX)')) sounds[name] = await measure(1.5, `SFX.${name}(${name === 'chain' ? 5 : ''});`);
  if (process.argv.includes('--list')) for (const [k, v] of Object.entries(sounds)) console.log(k.padEnd(14), JSON.stringify(v));
  const loudestMusic = async (id, battle) => {
    const starts = await evaluate(`SONGS.${id}.steps.flatMap((s, i) => (s.first ? [i] : []))`);
    let max = null;
    for (const from of starts) {
      const v = await measure(4, `playBars('${id}', ${from}, 16, ${battle});`);
      if (!max || v.mid > max.mid) max = v;
    }
    return max;
  };
  const field = await loudestMusic('field', true);
  const boss = await loudestMusic('boss', false);
  const rage = await loudestMusic('rage', false);

  const quiet = Object.entries(sounds).filter(([, v]) => v.left < QUIETEST).map(([k]) => k);
  check('沒有聽不見的音效', !quiet.length, quiet.join('、') || `都高於 ${QUIETEST} dB`);
  const loudest = Math.max(field.mid, boss.mid, rage.mid);
  const masked = ATTACKS.filter((k) => sounds[k].mid < loudest + 3);
  check('手機喇叭上，揮刀與命中都比配樂清楚', !masked.length, masked.join('、') || `一般曲加鼓點 ${field.mid}，饕餮 ${boss.mid}，狂怒 ${rage.mid}，揮刀 ${sounds.slash.mid}，命中 ${sounds.hit.mid}`);
  check('命中比揮空有力、重擊比命中有力', sounds.hit.left > sounds.slash.left + 3 && sounds.heavyHit.left > sounds.hit.left, `揮刀 ${sounds.slash.left}，命中 ${sounds.hit.left}，重擊 ${sounds.heavyHit.left}`);

  const busy = await measure(3, "playBars('rage', 0, 16); SFX.slash3(200); SFX.heavyHit(220); SFX.bossHit(240); SFX.bossSlam(240); SFX.bossRoar(240); SFX.guardBreak(200); SFX.chain(10);");
  check('最吵的時候也不破音', busy.peak <= -0.3, `峰值 ${busy.peak} dB，狂怒配樂 ${rage.left}`);
  // 只播一個持續音當配樂，量壓低期間與之後的響度
  const [ducked, recovered] = await evaluate(`renderSound(3, () => {
    musicGain.gain.value = MUSIC_VOLUME;
    const o = actx.createOscillator();
    o.connect(musicGain);
    o.start();
    duckMusic(0.4);
  }).then((b) => [[0.7, 0.85], [2.5, 3]].map(([from, to]) => loudest(b.getChannelData(0).slice(from * RATE, to * RATE))))`);
  check('重擊時配樂壓低，之後回復', recovered - ducked > 4, `壓低時 ${ducked}，回復後 ${recovered}`);
  const side = await measure(1, 'SFX.hit(20);');
  check('左邊的敵人聲音偏左', side.left > side.right + 3, `左 ${side.left}，右 ${side.right}`);
  const pitches = await evaluate("(async () => { const list = []; for (let i = 0; i < 4; i++) { await renderSound(0.1, () => SFX.hit()); list.push(voice.pitch.toFixed(3)); } return list; })()");
  check('同一音效每次音高略有不同', new Set(pitches).size === pitches.length, pitches.join('、'));

  const errors = await evaluate('pageErrors');
  if (errors.length) check('頁面沒有錯誤', false, errors.join('；'));
}).catch((err) => { console.error(err); process.exitCode = 1; });
