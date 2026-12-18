// ===== 為 index.html 載入的程式檔加上版本號（依檔案內容計算），避免瀏覽器與手機快取到舊版 =====
// 由 npm run build 在打包後自動執行；只改 js/ 時也可單獨執行：npm run stamp
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.resolve(__dirname, '..');
const htmlPath = path.join(root, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

let count = 0;
const stamped = html.replace(/<script src="((?:js|dist)\/[^"?]+\.js)(?:\?v=[0-9a-f]+)?"><\/script>/g, (tag, src) => {
  const file = path.join(root, src);
  if (!fs.existsSync(file)) throw new Error(`找不到 ${src}`);
  const hash = crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 8);
  count++;
  return `<script src="${src}?v=${hash}"></script>`;
});

if (stamped !== html) fs.writeFileSync(htmlPath, stamped);
console.log(`已為 ${count} 個程式檔加上版本號`);
