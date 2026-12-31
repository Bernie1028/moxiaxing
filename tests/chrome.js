// ===== 以無視窗的 Chrome 直接開啟 index.html（file://，等同雙擊），並在頁面裡執行程式 =====
// 使用獨立的暫存設定檔，不會動到平常使用的 Chrome；結束時關閉並刪除。
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
const { ROOT } = require('./game.js');

const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const START_TIMEOUT_MS = 20000;
const SIZE = { width: 960, height: 540 };

// 時間與亂數改由測試控制，主迴圈不自動跑：每次執行畫出的畫面才會相同
const TAKE_CONTROL = `(() => {
  let now = 1000;
  performance.now = () => now;
  let a = 7;
  Math.random = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  window.requestAnimationFrame = () => 0;
  window.pageErrors = [];
  addEventListener('error', (e) => pageErrors.push(e.message));
  const warn = console.warn;
  console.warn = (...args) => { pageErrors.push(args.join(' ')); warn(...args); };
  // 每張截圖前呼叫：時鐘、格數與亂數都回到固定值、預設不播劇情，不受載入快慢影響（時鐘只往後，動畫才不會倒轉）
  window.testReset = (k, story = false) => { Story.on = story; now = (k + 1) * 1e6; a = 7 + k; G.frame = (k + 1) * 1000; };
  // 先把所有章節的資源載完、模型解析完，畫面才不受載入快慢影響
  window.testLoad = async () => {
    const wait = () => new Promise((r) => setTimeout(r, 50));
    while (document.readyState !== 'complete') await wait();
    const names = Object.keys(RESOURCE_LIST);
    requestResources(names);
    const models = names.filter((n) => n.startsWith('model-')).map((n) => n.slice(6));
    while (!names.every((n) => Resources.done[n]) || !Render3D.modelsReady(models)) await wait();
  };
  window.testStep = (n = 1) => { for (let i = 0; i < n; i++) { now += 1000 / 60; update(); render(1); } };
})()`;

function launch() {
  const base = path.join(os.homedir(), 'tmp');
  fs.mkdirSync(base, { recursive: true });
  const profile = fs.mkdtempSync(path.join(base, 'moxia-chrome-'));
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', '--hide-scrollbars', 'about:blank']);
  const url = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Chrome 啟動逾時')), START_TIMEOUT_MS);
    proc.on('error', (err) => reject(new Error(`無法啟動 Chrome（可用 CHROME_PATH 指定位置）：${err.message}`)));
    let log = '';
    proc.stderr.on('data', (d) => {
      log += d;
      const m = log.match(/DevTools listening on (ws:\S+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
  });
  const close = async () => {
    const gone = new Promise((r) => { proc.on('exit', r); });
    if (proc.exitCode === null) { proc.kill(); await gone; }
    for (const pipe of [proc.stdin, proc.stdout, proc.stderr]) pipe.destroy(); // Chrome 的子程序偶爾晚一步結束，管線沒關會讓測試停不下來
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  return { url, close };
}

async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error('無法連上 Chrome')); });
  const waiting = new Map();
  let id = 0;
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    const w = waiting.get(msg.id);
    if (!w) return;
    waiting.delete(msg.id);
    if (msg.error) w.reject(new Error(msg.error.message)); else w.resolve(msg.result);
  };
  return (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    waiting.set(++id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
}

// 開啟遊戲頁面，把 evaluate(程式碼) 交給 job 使用；不論成敗都會關閉 Chrome
async function withGamePage(job, { loaded = true } = {}) {
  const chrome = launch();
  try {
    const send = await connect(await chrome.url);
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const page = (method, params) => send(method, params, sessionId);
    await page('Page.enable');
    await page('Emulation.setDeviceMetricsOverride', { ...SIZE, deviceScaleFactor: 1, mobile: false });
    await page('Page.addScriptToEvaluateOnNewDocument', { source: TAKE_CONTROL });
    await page('Page.navigate', { url: pathToFileURL(path.join(ROOT, 'index.html')).href });
    const evaluate = async (expression) => {
      const r = await page('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    if (loaded) {
      while (!(await evaluate("document.readyState === 'complete'"))) await new Promise((r) => { setTimeout(r, 50); });
      await evaluate('testLoad()');
    }
    await job(evaluate);
  } finally {
    await chrome.close();
  }
}

module.exports = { withGamePage };
