// ===== 岩壁貼圖：路面正面的山岩。由起伏算出稜線與陰影，凸出的稜上積著薄雪；上下左右無縫 =====
import * as THREE from 'three';
import { makeCanvas, smoothTexture } from '../../util.js';

const SIZE = 320;
const TILE_UNITS = 7; // 一張貼圖鋪幾格
const OCTAVES = [[4, 3, 0.5], [9, 7, 0.27], [19, 17, 0.14], [43, 41, 0.07]]; // 橫向幾格、直向幾格、比重
const ROCK = [64, 66, 78];
const SNOW = [176, 188, 212];
const ease = (f) => f * f * (3 - 2 * f);

// 邊緣相接的雜訊：格點在貼圖邊界繞回開頭
function tiledNoise(u, v, nx, ny, seed) {
  const [x, y] = [u * nx, v * ny];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const at = (a, b) => hash2((a % nx) + 13, (b % ny) * 7 + seed);
  const [fx, fy] = [ease(x - i), ease(y - j)];
  return lerp(lerp(at(i, j), at(i + 1, j), fx), lerp(at(i, j + 1), at(i + 1, j + 1), fx), fy);
}

function relief() {
  const h = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [u, v] = [x / SIZE, y / SIZE];
      let sum = 0;
      OCTAVES.forEach(([nx, ny, amp], o) => { sum += (1 - Math.abs(tiledNoise(u, v, nx, ny, 811 + o * 17) * 2 - 1)) * amp; });
      h[y * SIZE + x] = sum;
    }
  }
  return h;
}

export function rockTexture() {
  const { c, ctx } = makeCanvas(SIZE, SIZE);
  const img = ctx.createImageData(SIZE, SIZE);
  const h = relief();
  const at = (x, y) => h[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const slopeY = at(x, y + 2) - at(x, y - 2); // 往下變高＝朝上的面，積得住雪
      const slopeX = at(x - 2, y) - at(x + 2, y);
      const light = clamp(0.62 + (slopeY * 0.8 - slopeX * 0.6) * 4.5 + (at(x, y) - 0.6) * 0.9, 0.22, 1.5);
      const snow = clamp((slopeY - 0.055) * 14, 0, 0.7);
      const i = (y * SIZE + x) * 4;
      for (let k = 0; k < 3; k++) img.data[i + k] = lerp(ROCK[k] * light, SNOW[k], snow);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = smoothTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1 / TILE_UNITS, 1 / TILE_UNITS);
  return tex;
}
