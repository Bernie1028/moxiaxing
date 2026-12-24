// ===== 主角的臉部貼圖與表情 =====
// 五官畫在一張貼圖上（模型的「臉皮」網格展開成 0～1），依動作切換表情：
// 平常（濃眉壓眼、冷視）、出招（怒目咬牙吼）、受傷（緊閉雙眼、咬牙）、眨眼、倒地（失神）。
// 底色透明，皮膚的明暗由底下的頭部模型負責；這裡只畫線條與眼睛。
import * as THREE from 'three';
import { makeCanvas } from '../util.js';

const SIZE = 512;
const INK = '#1c1412';
const IRIS = '#3a2417';
const WHITE = '#efe3cf';
const CREASE = 'rgba(70, 34, 20, 0.75)'; // 法令紋、眉間、顴骨下的皺摺
const MOUTH = '#6a2a22';
// 版面（貼圖座標 0～1；畫布的 y 由上往下）。臉皮範圍見 tools/blender/hero_head.py 的 FACE_YAW、FACE_Z
const EYE_Y = 0.36;
const EYE_DX = 0.185;
const EYE_W = 0.098;
const MOUTH_Y = 0.795;

const px = (u) => u * SIZE;

function line(ctx, pts, width, color = INK) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(px(x), px(y)) : ctx.moveTo(px(x), px(y))));
  ctx.stroke();
}

function shape(ctx, pts, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(px(x), px(y)) : ctx.moveTo(px(x), px(y))));
  ctx.closePath();
  ctx.fill();
}

// 劍眉：內端壓到眼頭、外端揚起成尖（side：-1 畫面左、+1 畫面右）；press 越大眉頭壓得越低
function brow(ctx, side, press) {
  const at = (dx, y) => [0.5 + side * dx, y];
  const inner = EYE_Y - 0.075 + press;
  shape(ctx, [at(0.062, inner - 0.028), at(0.17, EYE_Y - 0.132), at(0.265, EYE_Y - 0.158), at(0.335, EYE_Y - 0.128),
    at(0.262, EYE_Y - 0.108), at(0.17, EYE_Y - 0.075), at(0.07, inner + 0.03)], INK);
}

// 細長的眼：上緣是一道往內下壓的直線（被眉骨蓋住），下緣微彎；瞳孔小、上半被遮，眼神才銳利
function eye(ctx, side, open) {
  const at = (dx, y) => [px(0.5 + side * dx), px(y)];
  const inner = EYE_DX - EYE_W;
  const outer = EYE_DX + EYE_W;
  const top = EYE_Y - 0.052 * open;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...at(inner, EYE_Y + 0.022));
  ctx.lineTo(...at(EYE_DX + 0.03, top));
  ctx.lineTo(...at(outer, EYE_Y - 0.028));
  ctx.quadraticCurveTo(...at(EYE_DX + 0.02, EYE_Y + 0.062 * open), ...at(inner, EYE_Y + 0.022));
  ctx.closePath();
  ctx.fillStyle = WHITE;
  ctx.fill();
  ctx.clip();
  const [cx, cy] = at(EYE_DX - 0.004, EYE_Y - 0.006);
  for (const [r, color] of [[0.047, IRIS], [0.024, '#0d0807']]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, px(r), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - px(0.014), cy - px(0.012), px(0.01), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // 上眼線粗、眼尾上挑；下眼線細
  const p = (dx, y) => [0.5 + side * dx, y];
  line(ctx, [p(inner - 0.012, EYE_Y + 0.03), p(EYE_DX + 0.03, top), p(outer + 0.022, EYE_Y - 0.045)], px(0.021));
  line(ctx, [p(inner + 0.02, EYE_Y + 0.034), p(EYE_DX + 0.02, EYE_Y + 0.046 * open), p(outer - 0.015, EYE_Y + 0.004)], px(0.007));
}

// 閉眼：'line' 平閉、'squeeze' 緊閉（眨眼與倒地）
function closedEye(ctx, side, kind) {
  const p = (dx, y) => [0.5 + side * dx, y];
  if (kind === 'squeeze') {
    line(ctx, [p(EYE_DX + 0.09, EYE_Y - 0.04), p(EYE_DX - 0.07, EYE_Y + 0.012), p(EYE_DX + 0.08, EYE_Y + 0.042)], px(0.02));
  } else {
    line(ctx, [p(EYE_DX - 0.09, EYE_Y + 0.022), p(EYE_DX, EYE_Y + 0.024), p(EYE_DX + 0.1, EYE_Y - 0.012)], px(0.02));
  }
}

// 臉上的歲月與殺氣：眉間直紋、眼下與法令紋、顴骨下的陰影、左頰一道舊刀疤
function creases(ctx, tense) {
  for (const s of [-1, 1]) {
    const p = (dx, y) => [0.5 + s * dx, y];
    line(ctx, [p(0.026, EYE_Y - 0.13), p(0.02, EYE_Y - 0.06)], px(0.009), CREASE);
    line(ctx, [p(0.1, EYE_Y + 0.085), p(0.2, EYE_Y + 0.1)], px(0.007), CREASE);
    line(ctx, [p(0.115, 0.6), p(0.165 + tense, 0.7), p(0.16 + tense, 0.77)], px(0.009), CREASE);
    shape(ctx, [p(0.44, 0.54), p(0.29, 0.64), p(0.25, 0.8), p(0.36, 0.72)], 'rgba(74, 38, 24, 0.32)');
  }
  line(ctx, [[0.755, 0.49], [0.70, 0.665]], px(0.014), 'rgba(120, 48, 34, 0.95)');
}

// 鬍碴、唇上短鬚與下巴的山羊鬚
function beard(ctx, drop) {
  ctx.fillStyle = 'rgba(34, 24, 22, 0.3)';
  ctx.beginPath();
  ctx.ellipse(px(0.5), px(0.93), px(0.3), px(0.15), 0, 0, Math.PI * 2);
  ctx.fill();
  for (const s of [-1, 1]) {
    const p = (dx, y) => [0.5 + s * dx, y];
    shape(ctx, [p(0.012, MOUTH_Y - 0.052), p(0.075, MOUTH_Y - 0.042), p(0.125, MOUTH_Y + 0.02 + drop), p(0.06, MOUTH_Y - 0.018)], INK);
  }
  shape(ctx, [[0.455, MOUTH_Y + 0.075 + drop], [0.545, MOUTH_Y + 0.075 + drop], [0.535, 0.96], [0.5, 1], [0.465, 0.96]], INK);
}

function mouth(ctx, kind) {
  beard(ctx, kind === 'shout' ? 0.03 : 0);
  if (kind === 'shout') { // 齜牙怒吼：方口、上下排牙
    shape(ctx, [[0.405, MOUTH_Y - 0.012], [0.595, MOUTH_Y - 0.012], [0.575, MOUTH_Y + 0.08], [0.425, MOUTH_Y + 0.08]], MOUTH);
    shape(ctx, [[0.42, MOUTH_Y - 0.01], [0.58, MOUTH_Y - 0.01], [0.565, MOUTH_Y + 0.018], [0.435, MOUTH_Y + 0.018]], WHITE);
    shape(ctx, [[0.445, MOUTH_Y + 0.076], [0.555, MOUTH_Y + 0.076], [0.545, MOUTH_Y + 0.058], [0.455, MOUTH_Y + 0.058]], WHITE);
  } else if (kind === 'grit') {
    shape(ctx, [[0.41, MOUTH_Y + 0.01], [0.43, MOUTH_Y - 0.012], [0.57, MOUTH_Y - 0.012], [0.59, MOUTH_Y + 0.01], [0.57, MOUTH_Y + 0.036], [0.43, MOUTH_Y + 0.036]], WHITE);
    line(ctx, [[0.41, MOUTH_Y + 0.012], [0.59, MOUTH_Y + 0.012]], px(0.009));
  } else if (kind === 'open') {
    shape(ctx, [[0.45, MOUTH_Y], [0.55, MOUTH_Y], [0.53, MOUTH_Y + 0.045], [0.47, MOUTH_Y + 0.045]], MOUTH);
  } else { // 緊抿、嘴角下拉
    line(ctx, [[0.405, MOUTH_Y + 0.024], [0.45, MOUTH_Y + 0.004], [0.55, MOUTH_Y + 0.004], [0.595, MOUTH_Y + 0.024]], px(0.014));
  }
}

function features(ctx, { press, eyes, lips, tense = 0 }) {
  creases(ctx, tense);
  for (const s of [-1, 1]) {
    if (typeof eyes === 'number') eye(ctx, s, eyes);
    else closedEye(ctx, s, eyes);
    brow(ctx, s, press);
  }
  mouth(ctx, lips);
}

const EXPRESSIONS = {
  calm: (ctx) => features(ctx, { press: 0.012, eyes: 0.85, lips: 'flat' }),
  fierce: (ctx) => features(ctx, { press: 0.03, eyes: 1.05, lips: 'shout', tense: 0.02 }),
  hurt: (ctx) => features(ctx, { press: 0.02, eyes: 'squeeze', lips: 'grit', tense: 0.02 }),
  blink: (ctx) => features(ctx, { press: 0.012, eyes: 'line', lips: 'flat' }),
  down: (ctx) => features(ctx, { press: -0.02, eyes: 'line', lips: 'open' }),
};

function draw(fn) {
  const { c, ctx } = makeCanvas(SIZE, SIZE);
  ctx.clearRect(0, 0, SIZE, SIZE);
  fn(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.flipY = false; // glTF 的貼圖座標原點在左上
  return tex;
}

const BLINK_EVERY = [150, 270]; // 兩次眨眼間隔（格）
const BLINK_FRAMES = 7;

// 回傳 { material, update(表情名, t) }：update 依動作決定表情，平常會自動眨眼
export function createFace(materialFactory) {
  const textures = {};
  for (const [name, fn] of Object.entries(EXPRESSIONS)) textures[name] = draw(fn);
  const material = materialFactory(textures.calm);
  let blinkAt = BLINK_EVERY[0]; // 下一次眨眼開始的格數
  let current = 'calm';
  return {
    material,
    update(expr, t) {
      if (t >= blinkAt + BLINK_FRAMES) blinkAt = t + BLINK_EVERY[0] + Math.random() * (BLINK_EVERY[1] - BLINK_EVERY[0]);
      const blinking = t >= blinkAt && t < blinkAt + BLINK_FRAMES;
      const name = expr === 'calm' && blinking ? 'blink' : expr;
      if (name === current) return;
      current = name;
      material.map = textures[name];
      material.needsUpdate = true;
    },
  };
}
