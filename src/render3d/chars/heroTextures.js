// ===== 主角的材質貼圖：粗麻布、纏布、草編、舊皮革、麻繩、鍛鐵、頭髮、皮膚 =====
// 全部用程式畫（不需圖檔），疊成一張「多層貼圖」，整個角色仍是同一個材質、不增加繪製次數。
// 貼圖是明暗與髒污的倍率：128 為不變，較暗／較亮會壓暗／提亮模型頂點上的底色。
// 模型的貼圖座標把層編號藏在縱座標裡（tools/blender/creature_kit.py 的 Kit.add）。
import * as THREE from 'three';
import { makeCanvas } from '../util.js';

const SIZE = 256;
const CONTRAST = 1.6; // 貼圖深淺的強度：太低時在遊玩距離看不出材質
const ink = (a) => `rgba(22, 16, 14, ${a})`;
const light = (a) => `rgba(255, 246, 226, ${a})`;
const mud = (a) => `rgba(92, 56, 30, ${a})`;

// 固定種子的亂數：每次開啟畫出來都一樣
function seeded(seed) {
  let s = seed;
  return (a = 0, b = 1) => {
    s = (s * 16807) % 2147483647;
    return a + (b - a) * (s / 2147483647);
  };
}

// 讓超出邊界的筆觸從另一側接回來，貼圖才能無縫重複
function wrapped(ctx, fn) {
  for (const dx of [-SIZE, 0, SIZE]) {
    for (const dy of [-SIZE, 0, SIZE]) {
      ctx.save();
      ctx.translate(dx, dy);
      fn();
      ctx.restore();
    }
  }
}

function stroke(ctx, pts, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

function blotches(ctx, r, count, size, color) {
  for (let i = 0; i < count; i++) {
    const [x, y, w] = [r(0, SIZE), r(0, SIZE), r(size * 0.5, size)];
    wrapped(ctx, () => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, w);
      g.addColorStop(0, color);
      g.addColorStop(0.6, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - w, y - w, w * 2, w * 2);
    });
  }
}

// 經緯線：粗細不一的手織布
function weave(ctx, r, step, strength) {
  for (let i = 0; i < SIZE; i += step) {
    ctx.fillStyle = ink(r(0.15, 1) * strength);
    ctx.fillRect(i, 0, step * 0.45, SIZE);
    ctx.fillStyle = ink(r(0.15, 1) * strength);
    ctx.fillRect(0, i, SIZE, step * 0.45);
    ctx.fillStyle = light(r(0, 0.8) * strength);
    ctx.fillRect(i + step * 0.5, 0, step * 0.35, SIZE);
  }
}

function cloth(ctx, r) {
  blotches(ctx, r, 7, 70, mud(0.2));
  blotches(ctx, r, 5, 60, ink(0.2));
  blotches(ctx, r, 5, 46, light(0.1));
  weave(ctx, r, 4, 0.26);
  for (let i = 0; i < 16; i++) { // 乾筆皴出的直向布摺
    const [x, y, h] = [r(0, SIZE), r(0, SIZE), r(40, 130)];
    const lean = r(-10, 10);
    wrapped(ctx, () => stroke(ctx, [[x, y], [x + lean * 0.4, y + h * 0.5], [x + lean, y + h]], r(1.5, 4), ink(0.28)));
  }
  for (let i = 0; i < 3; i++) { // 縫補的針腳
    const [x, y] = [r(20, 200), r(20, 230)];
    for (let k = 0; k < 7; k++) stroke(ctx, [[x + k * 9, y - 4], [x + k * 9 + 2, y + 4]], 2, light(0.4));
    stroke(ctx, [[x - 4, y], [x + 60, y]], 1.5, ink(0.45));
  }
}

function wrap(ctx, r) {
  blotches(ctx, r, 6, 55, mud(0.24));
  weave(ctx, r, 5, 0.2);
  for (let y = 0; y < SIZE; y += 32) { // 一圈圈布條的疊邊
    stroke(ctx, [[0, y], [SIZE, y]], 3.5, ink(0.4));
    stroke(ctx, [[0, y + 5], [SIZE, y + 5]], 2.5, light(0.3));
  }
  for (let i = 0; i < 26; i++) { // 毛邊
    const [x, y] = [r(0, SIZE), Math.floor(r(0, 8)) * 32];
    stroke(ctx, [[x, y], [x + r(-6, 6), y + r(5, 14)]], 1.3, ink(0.4));
  }
}

function straw(ctx, r) {
  for (let x = 0; x < SIZE; x += 8) { // 一根根草莖，長短深淺不一
    for (let y = 0; y < SIZE; y += 64) {
      const off = (x / 8) % 2 ? 32 : 0;
      ctx.fillStyle = r() < 0.5 ? ink(r(0.04, 0.32)) : light(r(0.04, 0.3));
      ctx.fillRect(x, (y + off) % SIZE, 7, 62);
      if (y + off + 62 > SIZE) ctx.fillRect(x, 0, 7, y + off + 62 - SIZE);
    }
    stroke(ctx, [[x, 0], [x, SIZE]], 1.6, ink(0.5));
  }
  for (let y = 16; y < SIZE; y += 64) { // 壓編的橫篾，一上一下穿過
    for (let x = 0; x < SIZE; x += 32) {
      ctx.fillStyle = light(0.34);
      ctx.fillRect(x + 1, y, 15, 7);
      ctx.fillStyle = ink(0.42);
      ctx.fillRect(x + 17, y, 14, 7);
    }
    stroke(ctx, [[0, y + 9], [SIZE, y + 9]], 2, ink(0.4));
  }
}

function leather(ctx, r) {
  blotches(ctx, r, 8, 50, ink(0.24));
  blotches(ctx, r, 6, 36, light(0.14));
  for (let i = 0; i < 420; i++) { // 皮紋
    const [x, y, a] = [r(0, SIZE), r(0, SIZE), r(0, 6.28)];
    stroke(ctx, [[x, y], [x + Math.cos(a) * 5, y + Math.sin(a) * 5]], 1, ink(0.3));
  }
  for (let i = 0; i < 16; i++) { // 刮痕
    const [x, y, l] = [r(0, SIZE), r(0, SIZE), r(12, 46)];
    wrapped(ctx, () => stroke(ctx, [[x, y], [x + l, y - l * 0.6]], 1.6, light(0.36)));
  }
}

function rope(ctx) {
  for (let i = -SIZE; i < SIZE * 2; i += 16) { // 斜絞的麻股
    stroke(ctx, [[i, 0], [i + SIZE, SIZE]], 5, ink(0.5));
    stroke(ctx, [[i + 7, 0], [i + 7 + SIZE, SIZE]], 4, light(0.3));
  }
}

function metal(ctx, r) {
  blotches(ctx, r, 6, 40, ink(0.2));
  for (let i = 0; i < 70; i++) { // 沿刀身的磨痕
    const [x, y] = [r(0, SIZE), r(0, SIZE)];
    wrapped(ctx, () => stroke(ctx, [[x, y], [x + r(20, 90), y + r(-3, 3)]], r(0.8, 2), i % 2 ? ink(0.2) : light(0.35)));
  }
  for (let i = 0; i < 9; i++) { // 缺口與刮痕
    const [x, y] = [r(0, SIZE), r(0, SIZE)];
    stroke(ctx, [[x, y], [x + r(4, 12), y + r(8, 18)]], 1.8, ink(0.5));
  }
}

function hair(ctx, r) {
  for (let i = 0; i < 90; i++) {
    const x = r(0, SIZE);
    const sway = r(-6, 6);
    const color = i % 4 ? ink(0.4) : light(0.12);
    wrapped(ctx, () => stroke(ctx, [[x, 0], [x + sway, SIZE / 2], [x, SIZE]], r(1, 3), color));
  }
}

function skin(ctx, r) {
  blotches(ctx, r, 6, 60, 'rgba(120, 58, 34, 0.12)');
  blotches(ctx, r, 4, 40, light(0.07));
  for (let i = 0; i < 9; i++) { // 淡淡的乾筆排線
    const [x, y] = [r(0, SIZE), r(0, SIZE)];
    for (let k = 0; k < 4; k++) wrapped(ctx, () => stroke(ctx, [[x + k * 7, y], [x + k * 7 - 9, y + 24]], 1.5, 'rgba(84, 38, 24, 0.2)'));
  }
}

// 順序必須和 tools/blender/hero_palette.py 的 SURFACES 相同
const LAYERS = [cloth, wrap, straw, leather, rope, metal, hair, skin];

let shared = null;
function surfaceTexture() {
  if (shared) return shared;
  const data = new Uint8Array(SIZE * SIZE * 4 * LAYERS.length);
  LAYERS.forEach((paint, i) => {
    const { c, ctx } = makeCanvas(SIZE, SIZE);
    ctx.fillStyle = 'rgb(128, 128, 128)';
    ctx.fillRect(0, 0, c.width, c.height);
    paint(ctx, seeded(101 + i * 37));
    data.set(ctx.getImageData(0, 0, SIZE, SIZE).data, SIZE * SIZE * 4 * i);
  });
  shared = new THREE.DataArrayTexture(data, SIZE, SIZE, LAYERS.length);
  shared.wrapS = shared.wrapT = THREE.RepeatWrapping;
  shared.minFilter = THREE.LinearMipmapLinearFilter;
  shared.magFilter = THREE.LinearFilter;
  shared.generateMipmaps = true;
  shared.anisotropy = 4;
  shared.userData.shared = true; // 重來重建場景時不釋放
  shared.needsUpdate = true;
  return shared;
}

/** 在卡通材質上疊材質貼圖（保留原本的輪廓光與溶解） */
export function withSurfaces(material) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.uSurfaces = { value: surfaceTexture() };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying highp vec2 vSurface;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSurface = vec2(uv.x, 1.0 - uv.y);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying highp vec2 vSurface;\nuniform mediump sampler2DArray uSurfaces;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 surfaceTone = texture(uSurfaces, vec3(vSurface, floor(vSurface.y / 64.0))).rgb * 2.0 - 1.0;
  diffuseColor.rgb *= max(vec3(0.12), 1.0 + surfaceTone * ${CONTRAST.toFixed(2)});`);
  };
  material.customProgramCacheKey = () => `surface|${key}`;
  return material;
}
