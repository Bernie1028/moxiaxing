// ===== 聲音檢查：離線算出音效與配樂，量響度、頻率、左右聲道與是否破音 =====
//   node tests/audio.js          檢查
//   node tests/audio.js --list   另外列出每個音效的數值，調音時使用
const { withAudioPage } = require('./audioPage.js');

const ATTACKS = ['slash', 'slash2', 'slash3', 'hit', 'heavyHit', 'bossHit'];
// 需要參數的音效
const ARGS = { chain: '5', step: "undefined, { surface: 'grass', run: true }", land: "undefined, { surface: 'stone', force: 1 }" };
const LONG_SOUNDS = { omen: 4 }; // 過一會兒才響的音效要錄久一點（秒）
const ATTACK_TAKES = 12; // 音高與雜訊每次隨機，單量一次會差 1 dB 以上，取多次平均才準
const MAX_CENTS = 25; // 樂器音高與正確音高最多差幾音分（100 = 半音）
const NOTES = { zheng: [57, 64, 69, 76, 81, 88], dizi: [69, 72, 76, 81, 84, 88], suona: [67, 69, 72, 76, 79, 81, 86] };
const QUIETEST = -40; // 任何音效都不該比這更小聲

withAudioPage(async (evaluate) => {
  const measure = (seconds, play) => evaluate(`renderSound(${seconds}, () => { ${play} }).then(measure)`);
  const check = (name, ok, detail) => {
    console.log(`${ok ? '✓' : '✗'} ${name}（${detail}）`);
    if (!ok) process.exitCode = 1;
  };

  const sounds = {};
  for (const name of await evaluate('Object.keys(SFX)')) sounds[name] = await measure(LONG_SOUNDS[name] || 1.5, `SFX.${name}(${ARGS[name] || ''});`);
  if (process.argv.includes('--list')) for (const [k, v] of Object.entries(sounds)) console.log(k.padEnd(14), JSON.stringify(v));
  const loudestMusic = async (id, battle) => {
    const starts = await evaluate(`songOf('${id}').steps.flatMap((s, i) => (s.first || (s.at !== undefined && i % 64 === 0) ? [i] : []))`);
    let max = null;
    for (const from of starts) {
      const v = await measure(4, `playBars('${id}', ${from}, 16, ${battle});`);
      if (!max || v.mid > max.mid) max = v;
    }
    return max;
  };
  const title = await loudestMusic('title', false);
  const calm = await loudestMusic('field', false);
  const field = await loudestMusic('field', true);
  const boss = await loudestMusic('boss', false);
  const rage = await loudestMusic('rage', false);

  const quiet = Object.entries(sounds).filter(([, v]) => v.left < QUIETEST).map(([k]) => k);
  check('沒有聽不見的音效', !quiet.length, quiet.join('、') || `都高於 ${QUIETEST} dB`);
  const loudest = Math.max(field.mid, boss.mid, rage.mid);
  const attackMid = {};
  for (const k of ATTACKS) {
    let sum = 0;
    for (let i = 0; i < ATTACK_TAKES; i++) sum += (await measure(1.5, `SFX.${k}();`)).mid;
    attackMid[k] = Math.round((sum / ATTACK_TAKES) * 10) / 10;
  }
  const masked = ATTACKS.filter((k) => attackMid[k] < loudest + 3);
  check('手機喇叭上，揮刀與命中都比配樂清楚', !masked.length, masked.map((k) => `${k} ${attackMid[k]}，至少要 ${(loudest + 3).toFixed(1)}`).join('、') || `一般曲加鼓點 ${field.mid}，饕餮 ${boss.mid}，狂怒 ${rage.mid}，揮刀 ${attackMid.slash}，命中 ${attackMid.hit}`);
  check('命中比揮空有力、重擊比命中有力', sounds.hit.left > sounds.slash.left + 3 && sounds.heavyHit.left > sounds.hit.left, `揮刀 ${sounds.slash.left}，命中 ${sounds.hit.left}，重擊 ${sounds.heavyHit.left}`);

  // 環境聲：聽得到，但不蓋過配樂；腳步比環境聲清楚、比揮刀小聲
  const places = {};
  for (const [name, tile] of Object.entries({ 農舍: 12, 瀑布: 65, 驛站: 84, 竹海: 110, 荒村: 142, 古廟: 160 })) places[name] = await measure(6, `playAmbience(${tile});`);
  if (process.argv.includes('--list')) console.log({ title, calm, field, boss, rage, places });
  const levels = Object.entries(places).map(([k, v]) => `${k} ${v.left}`).join('，');
  check('每一區都有環境聲，且不蓋過配樂', Object.values(places).every((v) => v.left > -52 && v.left < calm.left - 6), `${levels}；配樂 ${calm.left}`);
  check('腳步、落地與收刀聽得到，但比揮刀小聲', [sounds.step, sounds.land, sounds.sheath].every((v) => v.left > QUIETEST && v.left < sounds.slash.left - 2), `腳步 ${sounds.step.left}，落地 ${sounds.land.left}，收刀 ${sounds.sheath.left}，揮刀 ${sounds.slash.left}`);

  const offKey = [];
  const worst = {};
  for (const [name, notes] of Object.entries(NOTES)) {
    worst[name] = 0;
    for (const midi of notes) {
      const cents = await evaluate(`centsOff('${name}', ${midi})`);
      worst[name] = Math.max(worst[name], Math.abs(cents));
      if (!(Math.abs(cents) <= MAX_CENTS)) offKey.push(`${name} ${midi} 差 ${cents}`);
    }
  }
  check('樂器音準正確', !offKey.length, offKey.join('、') || `最多差 ${Object.entries(worst).map(([k, v]) => `${k} ${v}`).join('、')} 音分`);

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
  const pitches = await evaluate("(async () => { const list = []; for (let i = 0; i < 4; i++) { await renderSound(0.1, () => SFX.hit()); list.push(voice.pitch.toFixed(5)); } return list; })()");
  check('同一音效每次音高略有不同', new Set(pitches).size === pitches.length, pitches.join('、'));

  const errors = await evaluate('pageErrors');
  if (errors.length) check('頁面沒有錯誤', false, errors.join('；'));
}).catch((err) => { console.error(err); process.exitCode = 1; });
