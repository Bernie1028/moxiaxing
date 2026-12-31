// ===== 第二章的植被：岸邊草、成片蘆葦（銀白蘆花）、垂柳。全部隨風擺動 =====
import * as THREE from 'three';
import { addWind, inkWash, toonGradient } from '../../toon.js';
import { instanced } from '../../trees.js';
import { makeCanvas, smoothTexture } from '../../util.js';
import { crossQuad } from '../../vegetation.js';
import { SetKit } from '../../sets/kit.js';
import { WATER_Y } from './river.js';

const REED_COLORS = ['#7d8b96', '#6c7b88', '#8f9ba3', '#5f6f7d'];
const GRASS_COLORS = ['#7f97a0', '#6e8790', '#93a8ac'];

// 蘆葦一叢：深色細莖、長葉，頂端是往一側垂的銀白蘆花
function reedTexture() {
  const { c, ctx } = makeCanvas(256, 512);
  for (let i = 0; i < 10; i++) {
    const x = 20 + hash2(i, 411) * 170;
    const top = 40 + hash2(411, i) * 170;
    const lean = 18 + hash2(i, 412) * 40;
    const stem = ctx.createLinearGradient(0, 512, 0, top);
    stem.addColorStop(0, '#4c5a62');
    stem.addColorStop(1, '#aab6b8');
    ctx.strokeStyle = stem;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, 512);
    ctx.quadraticCurveTo(x, 280, x + lean * 0.5, top);
    ctx.stroke();
    for (let k = 0; k < 3; k++) { // 長葉
      const y = 470 - k * 92 - hash2(i, k) * 40;
      const dir = hash2(k, i) < 0.5 ? -1 : 1;
      ctx.fillStyle = k === 2 ? '#8e9ea4' : '#66767e';
      ctx.beginPath();
      ctx.moveTo(x - 3, y);
      ctx.quadraticCurveTo(x + dir * 22, y - 74, x + dir * 58, y - 56);
      ctx.quadraticCurveTo(x + dir * 22, y - 58, x + 3, y);
      ctx.fill();
    }
    for (let k = 0; k < 22; k++) { // 蘆花：細長的穗，順著花軸彎垂，邊緣散出短毛
      const u = k / 21;
      const px = x + lean * (0.5 + Math.sin(u * 1.7) * 0.55);
      const py = top - Math.sin(u * 2.4) * 34 + u * u * 40;
      const half = 2 + Math.sin(Math.min(1, u * 1.15) * Math.PI) * 6.5;
      ctx.fillStyle = k % 3 ? '#fbfcf8' : '#cdd4d2';
      ctx.beginPath();
      ctx.ellipse(px, py, half, 6, 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e8ece8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + half * 1.3, py + 13);
      ctx.stroke();
    }
  }
  return smoothTexture(c);
}

// 草葉：中性灰白，顏色由每叢決定
function bladeTexture() {
  const { c, ctx } = makeCanvas(128, 128);
  for (let i = 0; i < 24; i++) {
    const x = 10 + hash2(i, 421) * 108;
    const h = 56 + hash2(421, i) * 66;
    const lean = (hash2(i, 422) - 0.4) * 44;
    const g = ctx.createLinearGradient(0, 128, 0, 128 - h);
    g.addColorStop(0, '#4e565a');
    g.addColorStop(1, '#f0f4f2');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 4, 128);
    ctx.quadraticCurveTo(x + lean * 0.3, 128 - h * 0.6, x + lean, 128 - h);
    ctx.quadraticCurveTo(x + lean * 0.3 + 3, 128 - h * 0.6, x + 4, 128);
    ctx.fill();
  }
  return smoothTexture(c);
}

// 柳條一束：細長、葉小
function willowTexture() {
  const { c, ctx } = makeCanvas(128, 512);
  for (let i = 0; i < 7; i++) {
    const x = 14 + i * 16;
    const len = 330 + hash2(i, 431) * 170;
    ctx.strokeStyle = '#8b999a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 512);
    ctx.lineTo(x, 512 - len);
    ctx.stroke();
    for (let y = 512; y > 512 - len; y -= 15) {
      const dir = hash2(y, i) < 0.5 ? -1 : 1;
      ctx.fillStyle = hash2(i, y) < 0.4 ? '#ffffff' : '#c4cfcd';
      ctx.beginPath();
      ctx.ellipse(x + dir * 5, y, 3.6, 13, dir * -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return smoothTexture(c);
}

const cutout = (map, extra = {}) => new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide, ...extra });

// 可走土坡上的草：前緣一排矮、後面一排略高
function bankGrass(group, land) {
  const list = [];
  land.tops.forEach((top, x) => {
    if (top === null) return;
    for (let k = 0; k < 6; k++) {
      const front = k > 3;
      list.push({
        x: x + hash2(x, k + 440), y: LH - top - 0.02, z: front ? 0.36 + hash2(k, x) * 0.14 : -1.35 + hash2(k, x) * 1.0,
        s: front ? 0.42 : 0.65 + hash2(x + k, 5) * 0.45, ry: hash2(x, k + 9) * 3, color: GRASS_COLORS[Math.floor(hash2(k, x + 3) * 3)],
      });
    }
  });
  group.add(instanced(crossQuad(0.9, 0.6), addWind(cutout(bladeTexture()), 0.16, 1.6), list, false));
}

/**
 * 成片蘆葦。beds：{ from, to, z: [近, 遠], n 叢數, h: [最矮, 最高], y 根的高度 }，不寫 y 就長在水裡。
 * z > 0 的是前景，h 要低於可走的高度，不擋住角色。
 */
function reeds(group, beds) {
  const list = [];
  beds.forEach((b, p) => {
    for (let i = 0; i < b.n; i++) {
      const h = lerp(b.h[0], b.h[1], hash2(i, p + 450));
      list.push({
        x: lerp(b.from, b.to, hash2(p + 451, i)), y: b.y ?? WATER_Y - 0.35, z: lerp(b.z[0], b.z[1], hash2(i, p + 452)),
        sx: h * 0.62, sy: h, sz: h * 0.62, s: h, ry: (hash2(i, p + 453) - 0.5) * 1.2, color: REED_COLORS[Math.floor(hash2(p, i + 7) * 4)],
      });
    }
  });
  group.add(instanced(crossQuad(1, 1), addWind(cutout(reedTexture()), 0.1, 1), list, false));
}

// 垂柳：彎曲的樹幹＋由樹冠垂下的柳條（倒置的擺動卡片：根在上、梢在下）
function willows(group, spots) {
  const kit = new SetKit();
  const strands = [];
  spots.forEach(({ x, y, z, s = 1, lean = 1 }, g) => {
    kit.at(x, y, z, 0, s);
    kit.tube([[0, -0.3, 0], [0.15 * lean, 1.6, 0], [0.7 * lean, 3.2, 0.1], [0.9 * lean, 4.6, 0]], 0.34, 0.16, '#39434b', 8);
    // 枝條先往上再往外彎垂，梢端藏在柳條裡
    [[-2.0, 5.0, 0.3], [3.2, 5.1, -0.2], [1.3, 6.0, 0.2], [2.3, 5.7, 0.4], [-0.9, 5.7, -0.4]].forEach(([bx, by, bz]) => kit.tube([[0.75 * lean, 3.4, 0], [(0.8 + (bx - 0.8) * 0.35) * lean, by + 0.1, bz * 0.5], [(0.8 + (bx - 0.8) * 0.7) * lean, by + 0.35, bz], [bx * lean, by - 0.2, bz]], 0.15, 0.03, '#39434b', 6));
    for (let i = 0; i < 120; i++) {
      const a = hash2(i, g + 461) * Math.PI * 2;
      const r = Math.sqrt(hash2(g + 462, i)) * 3.3;
      const h = (1.5 + r * 0.75 + hash2(i, g + 463) * 1.4) * s;
      strands.push({
        x: x + (0.8 * lean + Math.cos(a) * r) * s, y: y + (6.7 - r * r * 0.13 + hash2(i, 464) * 0.3) * s, z: z + Math.sin(a) * r * 0.35 * s,
        sx: 0.9 * s, sy: h, sz: 0.9 * s, s, rz: Math.PI, ry: (hash2(464, i) - 0.5) * 0.8, color: ['#5f7378', '#4d6168', '#6f8286'][i % 3],
      });
    }
  });
  group.add(kit.build());
  const card = new THREE.PlaneGeometry(1, 1);
  card.translate(0, 0.5, 0);
  const tex = willowTexture();
  tex.flipY = false; // 卡片倒掛：貼圖跟著翻面，粗的一端仍在上
  group.add(instanced(card, addWind(cutout(tex), 0.16, 1), strands, true));
}

// 江中小石與水邊碎石
function stones(group, land) {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const list = [];
  for (let i = 0; i < 46; i++) {
    const near = i % 3 === 0;
    const s = near ? 0.3 + hash2(i, 471) * 0.35 : 0.5 + hash2(i, 471) * 1.1;
    list.push({ x: hash2(471, i) * land.width, y: WATER_Y - 0.05, z: near ? 1.2 + hash2(i, 472) * 1.4 : -9 - hash2(i, 472) * 22, s, sy: s * 0.5, ry: i, color: i % 2 ? '#51626e' : '#61727c' });
  }
  group.add(instanced(geo, inkWash(new THREE.MeshToonMaterial({ gradientMap: toonGradient() })), list, false));
}

export function createRiverFlora(group, land, { beds, willows: spots }) {
  bankGrass(group, land);
  reeds(group, beds);
  willows(group, spots);
  stones(group, land);
}
