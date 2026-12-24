// ===== 重播檢查：以固定操作玩遊戲，逐格比對數值是否和基準相同 =====
//   node tests/replay.js            比對
//   node tests/replay.js --update   刻意改了手感或數值後，重新產生基準
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { loadGame } = require('./game.js');

const FILE = path.join(__dirname, 'baseline', 'replay.json');
const CHUNK = 60; // 每幾格記一次摘要；出現差異時可以指出大約在第幾格

const FINISHED = "G.state === 'clear' && G.result && G.result.saved && G.stateTimer > 100";
const SCENARIOS = {
  // 無敵機器人從頭玩到結算：涵蓋所有地形、敵人、魔王、過關與存檔
  全程過關: { seed: 1, max: 9000, before: 'G.player.inv = 2;', until: FINISHED, mustVisit: ['clear'] },
  // 只有一條命、會受傷的機器人（接關前血量很低，確保會倒下）：涵蓋受傷、死亡、遊戲結束、從驛站接關
  受傷與接關: { seed: 2, max: 9000, start: 'G.lives = 1;', until: FINISHED, mustVisit: ['gameover', 'clear'], before: "if (!G.continued) G.player.hp = Math.min(G.player.hp, 6); if (G.state === 'gameover' && G.stateTimer > 100) Input.pressed.Enter = true;" },
  // 固定種子的亂按
  亂按: { seed: 3, max: 4000, random: true },
  // 亂按時混入按住斬（墨氣加速累積，會放出墨斬）
  亂按絕技: { seed: 4, max: 4000, random: true, before: "if (Bot.tick % 150 === 0) { Input.pressed.KeyX = true; Input.down.KeyX = true; } if (Bot.tick % 150 === 30) Input.down.KeyX = false; if (G.frame % 5 === 0) gainInk(1);" },
};

const RANDOM_INPUT = `
  if (Bot.tick++ % 25 === 0) botKeys({ right: Math.random() < 0.75, left: Math.random() < 0.2, jump: Math.random() < 0.4 });
  if (Math.random() < 0.08) Input.pressed.KeyX = true;
  if (Math.random() < 0.05) Input.pressed.Space = true;`;

function play(sc) {
  const game = loadGame({ seed: sc.seed });
  game.run(`startNewRun(); ${sc.start || ''}`);
  const frame = `(() => { ${sc.random ? RANDOM_INPUT : 'botStep();'} ${sc.before || ''} update(); return [botSnapshot(), ${sc.until || 'false'}]; })()`;
  const chunks = [];
  let hash = crypto.createHash('sha1');
  let last = '';
  let n = 0;
  let ended = false;
  const visited = new Set();
  while (n < sc.max && !ended) {
    [last, ended] = game.run(frame);
    hash.update(last);
    visited.add(JSON.parse(last)[0]);
    if (++n % CHUNK === 0) {
      chunks.push(hash.digest('hex').slice(0, 10));
      hash = crypto.createHash('sha1');
    }
  }
  chunks.push(hash.digest('hex').slice(0, 10));
  const missed = (sc.mustVisit || []).filter((s) => !visited.has(s));
  if (missed.length) throw new Error(`機器人沒有走到 ${missed.join('、')}，停在：${last}`);
  return { frames: n, chunks, last: JSON.parse(last), saved: game.storage };
}

function compare(name, want, got) {
  if (!want) return `沒有「${name}」的基準，請先執行 --update`;
  const i = got.chunks.findIndex((c, k) => c !== want.chunks[k]);
  if (i >= 0) return `第 ${i * CHUNK}～${(i + 1) * CHUNK} 格開始不同`;
  if (got.frames !== want.frames) return `格數不同：${want.frames} → ${got.frames}`;
  return JSON.stringify(got) === JSON.stringify(want) ? '' : '結束時的狀態或存檔不同';
}

const results = Object.fromEntries(Object.entries(SCENARIOS).map(([name, sc]) => [name, play(sc)]));
if (process.argv.includes('--update')) {
  fs.writeFileSync(FILE, `${JSON.stringify(results)}\n`);
  for (const [name, r] of Object.entries(results)) console.log(`已記錄「${name}」${r.frames} 格，結束於 ${JSON.stringify(r.last.slice(0, 4))}`);
} else {
  const base = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
  for (const [name, r] of Object.entries(results)) {
    const diff = compare(name, base[name], r);
    console.log(diff ? `✗ ${name}：${diff}` : `✓ ${name}（${r.frames} 格）`);
    if (diff) process.exitCode = 1;
  }
}
