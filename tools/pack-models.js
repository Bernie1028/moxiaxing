// ===== 把 assets/models/*.glb 轉成 resources/model-*.js（base64），遊戲需要時才載入（js/resources.js） =====
// 由 npm run build 自動執行
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const from = path.join(root, 'assets/models');
const to = path.join(root, 'resources');

fs.mkdirSync(to, { recursive: true });
for (const file of fs.readdirSync(from).filter((f) => f.endsWith('.glb'))) {
  const name = `model-${path.basename(file, '.glb')}`;
  const data = fs.readFileSync(path.join(from, file)).toString('base64');
  fs.writeFileSync(path.join(to, `${name}.js`), `putResource('${name}', '${data}');\n`);
}
