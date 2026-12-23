// ===== 主角的動畫風臉部貼圖與表情 =====
// 五官畫在一張貼圖上（模型的「臉皮」網格展開成 0～1），依動作切換表情：
// 平常（沉穩、眉壓低）、出招（怒目吶喊）、受傷（緊閉雙眼、咬牙）、眨眼、倒地（失神）。
// 底色透明，皮膚的明暗由底下的頭部模型負責；這裡只畫線條與眼睛。
import * as THREE from 'three';
import { makeCanvas } from '../util.js';

const SIZE = 512;
const INK = '#1c1412';
const IRIS = '#5a3a24';
const MOUTH = '#6a2a22';
// 版面（貼圖座標 0～1；畫布的 y 由上往下）
const EYE_Y = 0.53;
const EYE_DX = 0.13; // 兩眼往臉中央集中：3/4 側面時遠側的眼睛才不會被推到輪廓邊緣
const MOUTH_Y = 0.79;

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

// 濃眉：外端高、內端低（side：-1 畫面左、+1 畫面右）；angle 越大越兇
function brow(ctx, side, lift, angle) {
  const cx = 0.5 + side * EYE_DX;
  const y = EYE_Y - 0.115 - lift;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(px(cx - side * 0.085), px(y + angle));
  ctx.quadraticCurveTo(px(cx), px(y - 0.03), px(cx + side * 0.085), px(y - angle * 0.6));
  ctx.lineTo(px(cx + side * 0.08), px(y - angle * 0.6 + 0.03));
  ctx.quadraticCurveTo(px(cx), px(y), px(cx - side * 0.075), px(y + angle + 0.035));
  ctx.closePath();
  ctx.fill();
}

// 睜開的眼：白眼、大瞳孔、雙高光、粗上眼線（內眼角往下壓，帶點兇氣）；open 0～1 控制睜開程度
function eye(ctx, side, open) {
  const cx = px(0.5 + side * EYE_DX);
  const cy = px(EYE_Y);
  const w = px(0.085);
  const h = px(0.08) * open;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#fbf6ec';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = IRIS;
  ctx.beginPath();
  ctx.arc(cx - side * px(0.012), cy, px(0.06), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx - side * px(0.012), cy, px(0.03), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - side * px(0.03), cy - px(0.026), px(0.016), 0, Math.PI * 2);
  ctx.arc(cx + side * px(0.008), cy + px(0.022), px(0.007), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // 上眼線：外眼角略上揚、內眼角往下壓
  line(ctx, [[0.5 + side * (EYE_DX + 0.085), EYE_Y - 0.035], [0.5 + side * EYE_DX, EYE_Y - 0.075 * open], [0.5 + side * (EYE_DX - 0.08), EYE_Y - 0.02]], px(0.022));
  line(ctx, [[0.5 + side * (EYE_DX + 0.06), EYE_Y + 0.05 * open], [0.5 + side * (EYE_DX - 0.05), EYE_Y + 0.055 * open]], px(0.008));
}

// 閉眼：shape 'line' 平閉、'squeeze' 緊閉成 > < 、'swirl' 失神
function closedEye(ctx, side, shape) {
  const cx = 0.5 + side * EYE_DX;
  if (shape === 'squeeze') {
    line(ctx, [[cx + side * 0.07, EYE_Y - 0.04], [cx - side * 0.05, EYE_Y], [cx + side * 0.07, EYE_Y + 0.04]], px(0.02));
  } else if (shape === 'swirl') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = px(0.012);
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.2) {
      const r = px(0.01 + a * 0.004);
      ctx.lineTo(px(cx) + Math.cos(a) * r, px(EYE_Y) + Math.sin(a) * r);
    }
    ctx.stroke();
  } else {
    line(ctx, [[cx - 0.075, EYE_Y + 0.005], [cx, EYE_Y + 0.02], [cx + 0.075, EYE_Y + 0.005]], px(0.02));
  }
}

function mouth(ctx, kind) {
  if (kind === 'shout') {
    ctx.fillStyle = MOUTH;
    ctx.beginPath();
    ctx.moveTo(px(0.44), px(MOUTH_Y - 0.03));
    ctx.lineTo(px(0.56), px(MOUTH_Y - 0.03));
    ctx.quadraticCurveTo(px(0.55), px(MOUTH_Y + 0.07), px(0.5), px(MOUTH_Y + 0.07));
    ctx.quadraticCurveTo(px(0.45), px(MOUTH_Y + 0.07), px(0.44), px(MOUTH_Y - 0.03));
    ctx.fill();
    ctx.fillStyle = '#fbf6ec';
    ctx.fillRect(px(0.448), px(MOUTH_Y - 0.03), px(0.104), px(0.022));
  } else if (kind === 'grit') {
    line(ctx, [[0.44, MOUTH_Y], [0.47, MOUTH_Y - 0.015], [0.5, MOUTH_Y + 0.005], [0.53, MOUTH_Y - 0.015], [0.56, MOUTH_Y]], px(0.012));
  } else if (kind === 'open') {
    ctx.fillStyle = MOUTH;
    ctx.beginPath();
    ctx.ellipse(px(0.5), px(MOUTH_Y + 0.01), px(0.025), px(0.03), 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    line(ctx, [[0.465, MOUTH_Y], [0.535, MOUTH_Y - 0.008]], px(0.012));
  }
  // 山羊鬚：下巴一小撮（設定圖的特徵）
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(px(0.485), px(MOUTH_Y + 0.085));
  ctx.lineTo(px(0.515), px(MOUTH_Y + 0.085));
  ctx.lineTo(px(0.5), px(MOUTH_Y + 0.15));
  ctx.closePath();
  ctx.fill();
}

const EXPRESSIONS = {
  calm: (ctx) => { [-1, 1].forEach((s) => { brow(ctx, s, 0, 0.03); eye(ctx, s, 1); }); mouth(ctx, 'flat'); },
  fierce: (ctx) => { [-1, 1].forEach((s) => { brow(ctx, s, -0.01, 0.055); eye(ctx, s, 0.75); }); mouth(ctx, 'shout'); },
  hurt: (ctx) => { [-1, 1].forEach((s) => { brow(ctx, s, 0.02, -0.03); closedEye(ctx, s, 'squeeze'); }); mouth(ctx, 'grit'); },
  blink: (ctx) => { [-1, 1].forEach((s) => { brow(ctx, s, 0, 0.03); closedEye(ctx, s, 'line'); }); mouth(ctx, 'flat'); },
  down: (ctx) => { [-1, 1].forEach((s) => { brow(ctx, s, 0.02, -0.02); closedEye(ctx, s, 'swirl'); }); mouth(ctx, 'open'); },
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
