// ===== 程式產生的手繪感材質：土壁、草地細節、石、朱漆木匣、木板、銅錢、招牌、植物 =====
import * as THREE from 'three';
import { makeCanvas, smoothTexture } from './util.js';

function painted(w, h, draw, { repeat = false } = {}) {
  const { c, ctx } = makeCanvas(w, h);
  draw(ctx, w, h);
  const tex = smoothTexture(c);
  tex.anisotropy = 4;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

// 由手繪貼圖的明暗推算法線貼圖：亮處視為凸、暗處視為凹（索貝爾運算），
// 讓土壁的地層與小石、石磚的縫、木板的接縫在光照下有立體的起伏，不再只是平面上的顏色
export function normalMapFrom(tex, strength = 2) {
  const src = tex.image;
  const w = src.width;
  const h = src.height;
  const data = src.getContext('2d').getImageData(0, 0, w, h).data;
  const height = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) height[i] = (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255;
  const at = (x, y) => height[((y + h) % h) * w + ((x + w) % w)];
  const { c, ctx } = makeCanvas(w, h);
  const out = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
      const nx = -dx * strength;
      const ny = dy * strength;
      const len = Math.hypot(nx, ny, 1);
      const o = (y * w + x) * 4;
      out.data[o] = (nx / len * 0.5 + 0.5) * 255;
      out.data[o + 1] = (ny / len * 0.5 + 0.5) * 255;
      out.data[o + 2] = (1 / len * 0.5 + 0.5) * 255;
      out.data[o + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  const n = new THREE.CanvasTexture(c);
  n.wrapS = tex.wrapS;
  n.wrapT = tex.wrapT;
  n.repeat.copy(tex.repeat);
  n.anisotropy = tex.anisotropy;
  return n;
}

// 柔和筆觸：大量半透明橢圓疊色
function brush(ctx, w, h, seed, colors, count, size) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(hash2(i, seed) * colors.length)];
    ctx.globalAlpha = 0.18 + hash2(seed, i) * 0.3;
    ctx.beginPath();
    ctx.ellipse(hash2(i * 3, seed) * w, hash2(seed, i * 5) * h, size * (0.5 + hash2(i, 7)), size * 0.4 * (0.5 + hash2(7, i)), hash2(i, i) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// 土壁：暖褐色、水平地層、小石與草根（可平鋪）
export function earthTexture() {
  return painted(256, 256, (ctx, w, h) => {
    // 底色均勻才能上下無縫重複；越深越暗由 terrain.js 的著色器依高度處理
    ctx.fillStyle = '#7a5034';
    ctx.fillRect(0, 0, w, h);
    brush(ctx, w, h, 3, ['#a87650', '#7e5038', '#94643f', '#b88a5e'], 420, 7);
    ctx.strokeStyle = 'rgba(90,56,36,0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = 20 + i * 42 + hash2(i, 5) * 10;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.05 + i) * 4);
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const x = hash2(i, 11) * w;
      const y = hash2(11, i) * h;
      const r = 3 + hash2(i, 12) * 6;
      ctx.fillStyle = '#6a6258';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,240,210,0.35)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.3, y - r * 0.3, r * 0.5, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }, { repeat: true });
}

// 灰階細節：疊在頂點色上，讓草地與崖壁有筆觸紋理
export function detailTexture() {
  return painted(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d8d8d8';
    ctx.fillRect(0, 0, w, h);
    brush(ctx, w, h, 9, ['#ffffff', '#b0b0b0', '#c8c8c8'], 220, 9);
  }, { repeat: true });
}

function framed(draw, base, rim) {
  return painted(128, 128, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    draw(ctx, w, h);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  });
}

export function blockTextures() {
  return {
    // 長青苔的石磚
    stone: framed((ctx, w, h) => {
      brush(ctx, w, h, 21, ['#a8a49a', '#8c887e', '#c4c0b4'], 120, 14);
      ctx.strokeStyle = '#5e5a52';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 64); ctx.lineTo(128, 64);
      ctx.moveTo(60, 0); ctx.lineTo(60, 64);
      ctx.moveTo(30, 64); ctx.lineTo(30, 128);
      ctx.moveTo(94, 64); ctx.lineTo(94, 128);
      ctx.stroke();
      brush(ctx, w, 30, 22, ['#6f9a48', '#8cb858'], 40, 10);
    }, '#9a968c', '#5e5a52'),
    // 朱漆木匣＋金色銅錢紋
    rune: framed((ctx, w, h) => {
      brush(ctx, w, h, 31, ['#d04a32', '#a83422', '#e06a48'], 80, 16);
      ctx.strokeStyle = '#f2c66a';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(64, 64, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(52, 52, 24, 24);
    }, '#c03e2a', '#7a2416'),
    runeGlow: painted(128, 128, (ctx) => {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(64, 64, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(52, 52, 24, 24);
    }),
    used: framed((ctx, w, h) => brush(ctx, w, h, 41, ['#9a7a5a', '#7a5c42'], 80, 14), '#8a6a4c', '#4e3a28'),
    plank: framed((ctx, w, h) => {
      brush(ctx, w, h, 51, ['#c89a62', '#a8784a'], 70, 16);
      ctx.strokeStyle = '#6a4a2c';
      ctx.lineWidth = 3;
      for (let y = 32; y < 128; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(128, y);
        ctx.stroke();
      }
    }, '#b8885a', '#5a3c22'),
  };
}

// 銅錢正面：金色圓、方孔（方孔透明）
export function coinFaceTexture() {
  return painted(64, 64, (ctx) => {
    ctx.fillStyle = '#7a5418';
    ctx.beginPath();
    ctx.arc(32, 32, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0c260';
    ctx.beginPath();
    ctx.arc(32, 32, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c8922e';
    ctx.beginPath();
    ctx.arc(32, 32, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0b8';
    ctx.fillRect(16, 10, 10, 3);
    ctx.clearRect(24, 24, 16, 16);
  });
}

// 直書招牌文字（楷書）
export function signTexture(text, bg, fg, w = 32, h = 48, border = '#2a2622') {
  const { c, ctx } = makeCanvas(w * 4, h * 4);
  ctx.fillStyle = border;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = bg;
  ctx.fillRect(6, 6, c.width - 12, c.height - 12);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = [...text];
  const size = Math.min(c.width * 0.62, (c.height - 24) / chars.length);
  ctx.font = `700 ${size}px "Kaiti TC","STKaiti","KaiTi","Songti TC",serif`;
  chars.forEach((ch, i) => ctx.fillText(ch, c.width / 2, 12 + size * (i + 0.5) + ((c.height - 24) - size * chars.length) / 2));
  return smoothTexture(c);
}

export function talismanTexture() {
  return painted(32, 80, (ctx) => {
    ctx.fillStyle = '#f0dc94';
    ctx.fillRect(0, 0, 32, 80);
    ctx.fillStyle = '#b8201a';
    ctx.fillRect(14, 8, 4, 62);
    ctx.fillRect(6, 20, 20, 4);
    ctx.fillRect(8, 36, 16, 4);
    ctx.fillRect(10, 52, 12, 4);
  });
}

// 草葉一叢（透明底，由下往上漸亮）
export function grassBladeTexture() {
  return painted(128, 128, (ctx) => {
    for (let i = 0; i < 26; i++) {
      const x = 10 + hash2(i, 61) * 108;
      const hgt = 60 + hash2(61, i) * 64;
      const lean = (hash2(i, 62) - 0.5) * 40;
      const g = ctx.createLinearGradient(0, 128, 0, 128 - hgt);
      g.addColorStop(0, '#6a5a2a');
      g.addColorStop(1, hash2(i, 63) < 0.3 ? '#e8c060' : '#d0b458');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - 4, 128);
      ctx.quadraticCurveTo(x + lean * 0.3, 128 - hgt * 0.6, x + lean, 128 - hgt);
      ctx.quadraticCurveTo(x + lean * 0.3 + 3, 128 - hgt * 0.6, x + 4, 128);
      ctx.fill();
    }
  });
}

// 竹葉叢：數片狹長的葉子由枝節散開下垂
export function bambooLeafTexture() {
  return painted(128, 128, (ctx) => {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.05 + (i / 8) * 0.9) + (hash2(i, 66) - 0.5) * 0.3;
      const len = 40 + hash2(66, i) * 22;
      const v = 175 + Math.floor(hash2(i, 67) * 80);
      ctx.save();
      ctx.translate(64, 50);
      ctx.rotate(a);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.4, -7, len, 0);
      ctx.quadraticCurveTo(len * 0.4, 7, 0, 0);
      ctx.fill();
      ctx.restore();
    }
  });
}

// 垂在崖邊的草簾（上緣實、下緣鋸齒）
const AUTUMN_FRINGE = { base: '#8a8238', light: '#b0a048', dark: '#7a6c30', edge: '#a8d060' };
export function grassFringeTexture(tint = AUTUMN_FRINGE) {
  return painted(128, 64, (ctx) => {
    ctx.fillStyle = tint.base;
    ctx.fillRect(0, 0, 128, 14);
    for (let i = 0; i < 40; i++) {
      const x = i * 3.3;
      const len = 14 + hash2(i, 71) * 40;
      ctx.fillStyle = hash2(71, i) < 0.4 ? tint.light : tint.dark;
      ctx.beginPath();
      ctx.moveTo(x - 3, 10);
      ctx.lineTo(x + 3, 10);
      ctx.lineTo(x + (hash2(i, 72) - 0.5) * 6, 10 + len);
      ctx.fill();
    }
    ctx.fillStyle = tint.edge;
    ctx.fillRect(0, 0, 128, 4);
  });
}

// 彼岸花（紅色放射花瓣）
export function flowerTexture() {
  return painted(64, 64, (ctx) => {
    ctx.strokeStyle = '#3a6a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(32, 64);
    ctx.lineTo(32, 30);
    ctx.stroke();
    for (let k = 0; k < 9; k++) {
      const a = -Math.PI / 2 + (k - 4) * 0.36;
      ctx.strokeStyle = k % 2 ? '#e83a2a' : '#ff6048';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(32, 28);
      ctx.quadraticCurveTo(32 + Math.cos(a) * 14, 28 + Math.sin(a) * 14 - 4, 32 + Math.cos(a) * 22, 28 + Math.sin(a) * 18 + 6);
      ctx.stroke();
    }
  });
}

// 一叢楓葉（樹冠用的葉片卡）：白底灰脈，顏色由每片卡的實例色決定；邊緣不規則，疊起來像真的葉叢
function mapleLeaf(ctx, x, y, r, rot, shade) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
  ctx.beginPath();
  for (let k = 0; k <= 14; k++) {
    const a = -Math.PI / 2 + (k / 14) * Math.PI * 2;
    const rr = k % 2 ? r * 0.48 : r;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.fill();
  ctx.strokeStyle = `rgba(0,0,0,0.18)`;
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k - 2) * 0.55;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.2);
    ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
    ctx.stroke();
  }
  ctx.restore();
}
export function leafClusterTexture() {
  return painted(128, 128, (ctx) => {
    ctx.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 11; i++) {
      const a = hash2(i, 61) * Math.PI * 2;
      const d = hash2(61, i) * 34;
      mapleLeaf(ctx, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 15 + hash2(i, 62) * 10, hash2(62, i) * 6.3, 175 + Math.floor(hash2(i, 63) * 80));
    }
  });
}

// 楓葉（飄落用）
export function leafTexture() {
  return painted(64, 64, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(31, 40, 2, 22);
    ctx.beginPath();
    for (let k = 0; k <= 14; k++) {
      const a = -Math.PI / 2 + (k / 14) * Math.PI * 1.7 - Math.PI * 0.35;
      const r = k % 2 ? 13 : 26;
      const px = 32 + Math.cos(a) * r;
      const py = 32 + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.fill();
  });
}

// 柔軟的積雲（受夕陽照亮的上緣、帶紫的底部）
export function cloudTexture(seed) {
  return painted(512, 192, (ctx) => {
    for (let i = 0; i < 26; i++) {
      const x = 60 + hash2(i, seed) * 392;
      const y = 80 + hash2(seed, i) * 60 - Math.sin((x / 512) * Math.PI) * 40;
      const r = 30 + hash2(i, seed + 1) * 46;
      const g = ctx.createRadialGradient(x, y - r * 0.4, r * 0.1, x, y, r);
      g.addColorStop(0, 'rgba(255,236,206,0.95)');
      g.addColorStop(0.6, 'rgba(244,190,170,0.75)');
      g.addColorStop(1, 'rgba(200,160,190,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// 地坪（遠處草原）
export function floorTexture() {
  const tex = painted(128, 128, (ctx, w, h) => {
    // 秋日枯草：枯金、赭黃、暗橘（不再是一整片黃綠）
    ctx.fillStyle = '#a8843e';
    ctx.fillRect(0, 0, w, h);
    brush(ctx, w, h, 8, ['#c09a4a', '#94642e', '#c8a050', '#7d6a3a', '#b0763a'], 240, 10);
  }, { repeat: true });
  return tex;
}
