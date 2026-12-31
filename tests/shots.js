// ===== 截圖檢查：在固定位置、固定時間點截圖，和基準圖逐像素比對 =====
//   node tests/shots.js            比對；不同時把新圖存到 tests/output/
//   node tests/shots.js --update   刻意改了畫面後，重新產生基準圖
const fs = require('fs');
const path = require('path');
const { withGamePage } = require('./chrome.js');

const BASE = path.join(__dirname, 'baseline');
const OUT = path.join(__dirname, 'output');
const PIXEL_TOLERANCE = 24; // 單一像素的色差超過這個值才算不同
const MAX_DIFF = 0.001; // 不同的像素超過這個比例就算失敗

// 主角站在第 tx 格（ty 為腳下那一列）的畫面；敵人先移走，只比場景
const at = (tx, ty = 13, siege = false) => `startNewRun(); G.toast = null; G.enemies = [];
  ${siege ? '' : 'level.ambushes.forEach((a) => G.ambushCleared.add(a.id));'}
  Object.assign(G.player, { x: ${tx} * TILE, prevX: ${tx} * TILE, y: ${ty + 1} * TILE - G.player.h, prevY: ${ty + 1} * TILE - G.player.h });
  G.camX = clamp(G.player.x - VW * 0.4, 0, level.width * TILE - VW); testStep(40);`;
// 新的截圖加在最後：每張的亂數種子依順序決定
const SHOTS = {
  title: 'testStep(30);',
  'zone1-farm': at(12),
  'zone2-gorge': at(57),
  'zone3-town': at(83),
  'zone4-bamboo': at(110, 9),
  'zone5-village': at(147),
  'zone6-temple': at(160, 6),
  'boss-intro': `${at(168)} testStep(90);`,
  clear: `${at(184)} G.bossDefeated = true; G.boss.state = 'dead'; G.arenaLock = false; G.bossTitle = 0; reachGoal(); testStep(260);`,
  siege: `${at(142, 13, true)} testStep(90);`,
  // 衝刺斬結束後刀光、墨影都要消失，不能黏在身上
  'after-dash': `${at(12)} G.enemies = [{ ...makeEnemy({ type: 'blob', tx: 15, ty: 13 }), active: true }];
    G.player.vx = PHYS.run; Input.pressed.KeyX = true; testStep(1); if (G.player.slash !== 'dash') throw new Error('沒有衝刺');
    testStep(110); G.particles = []; G.pickups = []; testStep(1);`,
  // 解鎖第二章後的標題：章名、評等與換章箭頭
  chapters: `saveRecord('ch1', { bestTime: 90, bestScore: 0, bestGrade: '甲' }); testStep(30);`,
  'ch2-reeds': `G.levelId = 'ch2'; backToTitle(); ${at(12)}`,
  'ch2-village': `G.levelId = 'ch2'; ${at(45)}`,
  'ch2-port': `G.levelId = 'ch2'; ${at(112)}`,
  // 斬斷船纜開戰，敵船帶著鉤索靠過來
  'ch2-ferry': `G.levelId = 'ch2'; ${at(130, 13, true)} cutRope(G.ropes.find((r) => r.type === 'boat')); testStep(5);
    G.ambush.wave = 2; G.ambush.delay = 1; for (let i = 0; i < 200; i++) { G.player.inv = 9; testStep(1); }`,
  // 第三章：吊燈落地的火燒開墨牆、帳房、墨潮追來、大火盆落下
  'ch3-burn': `G.levelId = 'ch3'; backToTitle(); ${at(24)} cutRope(G.ropes.find((r) => r.x === 26)); testStep(36);`,
  'ch3-office': `G.levelId = 'ch3'; ${at(110)}`,
  'ch3-tide': `G.levelId = 'ch3'; ${at(176)} G.tide = { x: G.player.x - 5 * TILE, t: 60, wait: 999, ended: false, fade: 0, held: false }; testStep(30);`,
  'ch3-brazier': `G.levelId = 'ch3'; ${at(354)} cutRope(G.ropes.find((r) => r.x === 362)); testStep(50);`,
  // 第四章（灰盒）：崖邊棧道的雲海、窮奇飛在半空
  'ch4-planks': `G.levelId = 'ch4'; backToTitle(); ${at(61, 2)}`,
  'ch4-boss': `G.levelId = 'ch4'; ${at(200, -25)} startBossFight(); G.boss.t = 169; testStep(3); G.bossTitle = 0; Object.assign(G.boss, { x: 204 * TILE, y: -32 * TILE, facing: -1 });
    G.boss.targetX = G.boss.x; setBossState(G.boss, 'windBlade'); for (let i = 0; i < 20; i++) { G.player.inv = 9; testStep(1); }`,
};

// 頁面裡的輔助函式：等模型與字型就緒、合成場景與介面、計算差異
const HELPERS = `
  window.testReady = async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await document.fonts.ready;
    for (let i = 0; i < 100; i++) {
      testStep();
      let skinned = 0;
      Render3D.debugScene().traverse((o) => { if (o.isSkinnedMesh) skinned++; });
      if (skinned > 4) break;
      await wait(100);
    }
    await wait(1500);
  };
  window.testCapture = () => {
    const c = Object.assign(document.createElement('canvas'), { width: 960, height: 540 });
    const x = c.getContext('2d', { willReadFrequently: true });
    render(1);
    x.drawImage(gl, 0, 0, c.width, c.height);
    x.drawImage(screen, 0, 0, c.width, c.height);
    return c;
  };
  // 兩張都是壓縮後的圖，壓縮誤差相同，畫面沒變就是零差異
  const pixels = async (url) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const x = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    return x.getImageData(0, 0, img.width, img.height).data;
  };
  window.testCompare = async (urlA, urlB) => {
    const [a, b] = await Promise.all([pixels(urlA), pixels(urlB)]);
    let bad = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > ${PIXEL_TOLERANCE}) bad++;
    }
    return bad / (a.length / 4);
  };`;

const decode = (url) => Buffer.from(url.split(',')[1], 'base64');

async function check(evaluate, name, update) {
  const order = Object.keys(SHOTS).indexOf(name);
  await evaluate(`testReset(${order}); backToTitle(); ${SHOTS[name]} window.shot = testCapture().toDataURL('image/webp', 0.92); 0`);
  const url = await evaluate('shot');
  const file = path.join(BASE, `${name}.webp`);
  if (update) { fs.writeFileSync(file, decode(url)); return ''; }
  if (!fs.existsSync(file)) return '沒有基準圖，請先執行 --update';
  const base = `data:image/webp;base64,${fs.readFileSync(file).toString('base64')}`;
  const diff = await evaluate(`testCompare(shot, ${JSON.stringify(base)})`);
  if (diff <= MAX_DIFF) return '';
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `${name}.webp`), decode(url));
  return `${(diff * 100).toFixed(2)}% 的像素不同（新圖在 tests/output/${name}.webp）`;
}

withGamePage(async (evaluate) => {
  const update = process.argv.includes('--update');
  for (let i = 0; i < 100 && !(await evaluate("document.readyState === 'complete'")); i++) await new Promise((r) => { setTimeout(r, 100); });
  await evaluate(HELPERS);
  await evaluate('testReady()');
  for (const name of Object.keys(SHOTS)) {
    const diff = await check(evaluate, name, update);
    console.log(diff ? `✗ ${name}：${diff}` : `✓ ${name}${update ? '（已更新基準）' : ''}`);
    if (diff) process.exitCode = 1;
  }
  const errors = await evaluate('pageErrors');
  if (errors.length) { console.log(`✗ 頁面有錯誤或警告：\n  ${errors.join('\n  ')}`); process.exitCode = 1; }
}).catch((err) => { console.error(err); process.exitCode = 1; });
