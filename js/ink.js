'use strict';
// ===== 介面的筆墨工具：文字、朱印、墨跡筆觸、圖示。座標一律用內部像素（高 270），由 U() 換算成實際像素 =====
const OUTLINE = '#141218';
const VERMILION = '#c8452f';
const MOONLIT = '#f1e8d2';
const EMBER = '#ffcf7a';
const HALO = 'rgba(8,10,18,0.6)'; // 文字外圍的淡墨暈：亮背景上也看得清楚
// 字型（內嵌於 fonts.js）：大字用行書、小字用楷書（好辨識）；載入前或缺字時退回系統字型
const TITLE_FONT = '"' + CALLI_FONT + '","Xingkai TC","Xingkai SC","STXingkai","華文行楷","Kaiti TC","STKaiti","KaiTi",serif';
const FONT = '"' + KAI_FONT + '","Kaiti TC","STKaiti","BiauKai","DFKai-SB","KaiTi","Songti TC","PMingLiU",serif';
const BIG_TEXT = 14; // 字級達此值以上自動改用行書
const SMALL_TEXT = 11; // 最小字級：手機上約 15 像素，再小就難讀

const U = () => screen.height / VH;

// 文字；halo 傳 null 則不加墨暈
function text(str, x, y, size, color = MOONLIT, { align = 'center', halo = HALO } = {}) {
  const u = U();
  const big = size >= BIG_TEXT;
  // 行書不做模擬加粗（筆畫會糊在一起）；楷書用粗體以便辨識
  sctx.font = `${big ? 400 : 700} ${size * u}px ${big ? TITLE_FONT : FONT}`;
  sctx.textAlign = align;
  sctx.textBaseline = 'middle';
  if (halo) {
    sctx.lineJoin = 'round';
    sctx.lineWidth = Math.min(size * 0.2, 6) * u;
    sctx.strokeStyle = halo;
    sctx.strokeText(str, x * u, y * u);
  }
  sctx.fillStyle = color;
  sctx.fillText(str, x * u, y * u);
}

// 朱印
function seal(ch, x, y, s) {
  const u = U();
  sctx.fillStyle = '#b8432f';
  sctx.fillRect((x - s / 2) * u, (y - s / 2) * u, s * u, s * u);
  sctx.strokeStyle = 'rgba(250,240,225,0.8)';
  sctx.lineWidth = Math.max(1, u * 0.6);
  sctx.strokeRect((x - s / 2 + 1.5) * u, (y - s / 2 + 1.5) * u, (s - 3) * u, (s - 3) * u);
  text(ch, x, y + 0.5, s * 0.62, '#f8efe0', { halo: null });
}

// 一筆橫向墨跡：起筆粗、收筆尖、邊緣不齊。ratio 只畫出左邊這個比例（血量用）
const STROKE_STEPS = 26;
function brush(x, y, w, h, color, { seed = 1, ratio = 1 } = {}) {
  if (ratio <= 0) return;
  const u = U();
  const half = (k) => (h / 2) * (0.42 + 0.58 * Math.sin(Math.min(1, k * 5 + 0.25) * (Math.PI / 2))) * (1 - 0.72 * k ** 5);
  const rough = (i, s) => (hash2(i, s) - 0.5) * h * 0.2;
  sctx.save();
  sctx.beginPath();
  sctx.rect((x - 1) * u, (y - h) * u, (w * ratio + 1) * u, h * 2 * u);
  sctx.clip();
  sctx.beginPath();
  for (let i = 0; i <= STROKE_STEPS; i++) {
    const k = i / STROKE_STEPS;
    sctx.lineTo((x + w * k) * u, (y - half(k) + rough(i, seed)) * u);
  }
  for (let i = STROKE_STEPS; i >= 0; i--) {
    const k = i / STROKE_STEPS;
    sctx.lineTo((x + w * k) * u, (y + half(k) + rough(i, seed + 9)) * u);
  }
  sctx.closePath();
  sctx.fillStyle = color;
  sctx.fill();
  sctx.restore();
}

// 墨跡量條：淡墨底、延遲消退的一段、目前的量（玩家與魔王共用）
function inkGauge(x, y, w, h, { ratio, trail, color }) {
  brush(x - 2, y, w + 4, h * 1.6, 'rgba(12,10,14,0.62)', { seed: 3 });
  if (trail > ratio) brush(x, y, w, h, 'rgba(232,170,120,0.75)', { seed: 5, ratio: trail });
  brush(x, y, w, h, color, { seed: 5, ratio });
}

function circle(x, y, r, color) {
  const u = U();
  sctx.fillStyle = color;
  sctx.beginPath();
  sctx.arc(x * u, y * u, r * u, 0, Math.PI * 2);
  sctx.fill();
}

// 換章的箭頭：一撇一捺，dir 為 -1 朝左、1 朝右
function arrow(x, y, s, dir) {
  const u = U();
  sctx.beginPath();
  sctx.moveTo((x - dir * s * 0.5) * u, (y - s) * u);
  sctx.lineTo((x + dir * s * 0.5) * u, y * u);
  sctx.lineTo((x - dir * s * 0.5) * u, (y + s) * u);
  sctx.lineCap = 'round';
  sctx.lineJoin = 'round';
  for (const [width, color] of [[6, HALO], [2.6, MOONLIT]]) {
    sctx.lineWidth = width * u;
    sctx.strokeStyle = color;
    sctx.stroke();
  }
}

// 主角頭像：斗笠、黑髮、臉與眉眼、朱紅領巾。旁邊接數字代表剩幾條命；s 為頭像寬度
const FACE = { skin: '#e8bd92', hair: '#1c1a22', straw: '#d9b368', strawDark: '#8f6a34' };
function heroIcon(x, y, s) {
  const u = U() * (s / 24); // 以 24 寬的格子設計
  const shape = (color, points) => {
    sctx.fillStyle = color;
    sctx.beginPath();
    points.forEach(([px, py]) => sctx.lineTo(px * u, py * u));
    sctx.closePath();
    sctx.fill();
  };
  const mirrored = (half) => [...half, ...half.map(([px, py]) => [-px, py]).reverse()];
  sctx.save();
  sctx.translate(x * U(), y * U());
  shape(OUTLINE, mirrored([[0, -12.5], [13.5, -1], [12, 1.2], [8, 1.5], [7.6, 7], [10, 12.5]])); // 整體墨線
  shape(VERMILION, mirrored([[0, 7], [6, 7], [8.4, 11.3]]));
  shape(FACE.hair, mirrored([[0, -3], [6.8, -2], [6.4, 7]]));
  shape(FACE.skin, mirrored([[0, -2], [5, -1], [4.8, 4.6], [2.4, 8], [0, 8.8]]));
  shape(OUTLINE, [[-4.4, 1.2], [-1, 2.6], [-1.2, 4.2], [-4, 3.4]]); // 壓低的眉眼
  shape(OUTLINE, [[4.4, 1.2], [1, 2.6], [1.2, 4.2], [4, 3.4]]);
  shape(FACE.straw, mirrored([[0, -11], [12, -1], [6, 0.8], [0, 1.2]]));
  shape(FACE.strawDark, mirrored([[0, -1], [6, -1.2], [12, -1], [6, 0.8], [0, 1.2]])); // 帽簷陰影
  sctx.restore();
}

// 整個畫面蓋上一層淡墨
function wash(alpha) {
  sctx.fillStyle = `rgba(8,10,18,${alpha})`;
  sctx.fillRect(0, 0, screen.width, screen.height);
}

// 在指定透明度下繪製，結束後復原
function faded(alpha, draw) {
  if (alpha <= 0) return;
  sctx.globalAlpha = Math.min(1, alpha);
  draw();
  sctx.globalAlpha = 1;
}
