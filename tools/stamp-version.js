// ===== 為 index.html 載入的程式檔加上版本號（依檔案內容計算），避免瀏覽器與手機快取到舊版 =====
// 由 npm run build 在打包後自動執行；只改 js/ 時也可單獨執行：npm run stamp
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.resolve(__dirname, '..');
const hashOf = (file) => crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 8);

// 需要時才載入的資源包：版本號與大小寫進 js/resourceList.js
const packs = path.join(root, 'resources');
const list = {};
for (const file of fs.readdirSync(packs).filter((f) => f.endsWith('.js')).sort()) {
  const full = path.join(packs, file);
  list[path.basename(file, '.js')] = { v: hashOf(full), size: fs.statSync(full).size };
}
fs.writeFileSync(path.join(root, 'js/resourceList.js'), `'use strict';
// ===== 資源包清單（版本號、位元組數）：由 tools/stamp-version.js 產生，請勿手動修改 =====
const RESOURCE_LIST = ${JSON.stringify(list, null, 2)};
`);

const htmlPath = path.join(root, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

let count = 0;
const stamped = html.replace(/<script src="((?:js|dist)\/[^"?]+\.js)(?:\?v=[0-9a-f]+)?"><\/script>/g, (tag, src) => {
  const file = path.join(root, src);
  if (!fs.existsSync(file)) throw new Error(`找不到 ${src}`);
  count++;
  return `<script src="${src}?v=${hashOf(file)}"></script>`;
});

if (stamped !== html) fs.writeFileSync(htmlPath, stamped);
console.log(`已為 ${count} 個程式檔加上版本號`);
