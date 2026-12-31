// ===== 糧袋：關卡裡的方塊（B）畫成層層錯疊的麻袋；藏糧那一段後方的糧袋一路堆到屋頂 =====
import * as THREE from 'three';
import { makeCanvas, smoothTexture } from '../../util.js';
import { normalMapFrom } from '../../textures.js';
import { FLOOR_Y } from './floors.js';

const SACK = { h: 0.52, depth: 1.02 };
const TINTS = ['#c2a675', '#b3976a', '#ceb282', '#a88d60'];
const SPAN = 24; // 幾格的糧袋併成一組，離開畫面就不畫
const ROWS_Z = [0.08, -0.92];
// 背景的糧袋牆：從後往前三排，越後面堆得越高
const STORE = [{ x0: 122.5, x1: 150, z: -4.4, top: 15 }, { x0: 124.5, x1: 148.5, z: -3.2, top: 11.5 }];
const STORE_SCALE = 1.35;
const STORE_TINTS = ['#6f5d42', '#63533a', '#7a674a'];

// 麻袋：四角鼓鼓的扁方形，兩端收口
function sackGeometry() {
  const geo = new THREE.SphereGeometry(1, 20, 12);
  const pos = geo.attributes.position;
  const puff = (v, k) => Math.sign(v) * Math.abs(v) ** k;
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const wrinkle = 1 + Math.sin(x * 9 + z * 5) * 0.018 + Math.sin(z * 11 - y * 6) * 0.014;
    pos.setXYZ(i, puff(x, 0.5) * 0.5 * wrinkle, puff(y, 0.62) * 0.5 * (1 - 0.14 * Math.abs(x) ** 3), puff(z, 0.55) * 0.5 * wrinkle);
  }
  geo.computeVertexNormals();
  return geo;
}

// 麻布：經緯交錯的粗紋，邊緣與縫線較深
function burlapTexture() {
  const { c, ctx } = makeCanvas(256, 128);
  ctx.fillStyle = '#d8ccb4';
  ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 2600; i++) {
    const wide = i % 2;
    ctx.fillStyle = hash2(i, 5) < 0.5 ? '#a8987a' : '#efe6d2';
    ctx.globalAlpha = 0.18 + hash2(5, i) * 0.25;
    ctx.fillRect(Math.floor(hash2(i, 6) * 85) * 3, Math.floor(hash2(6, i) * 43) * 3, wide ? 9 : 2, wide ? 2 : 9);
  }
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#6d5c40';
  for (let x = 0; x < 256; x += 9) ctx.fillRect(x, 62 + (x % 2) * 2, 5, 2); // 縫線
  const shade = ctx.createLinearGradient(0, 0, 0, 128);
  shade.addColorStop(0, 'rgba(60,44,26,0)');
  shade.addColorStop(0.62, 'rgba(60,44,26,0.05)');
  shade.addColorStop(1, 'rgba(40,28,16,0.85)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 256, 128);
  return smoothTexture(c);
}

const m4 = new THREE.Matrix4();
const quat = new THREE.Quaternion();
const euler = new THREE.Euler();

function pile(group, geo, mat, sacks, tints) {
  if (!sacks.length) return;
  const mesh = new THREE.InstancedMesh(geo, mat, sacks.length);
  const color = new THREE.Color();
  sacks.forEach(({ x, y, z, w, h, d }, i) => {
    const tilt = (hash2(i, 41) - 0.5) * 0.05;
    m4.compose(new THREE.Vector3(x, y, z), quat.setFromEuler(euler.set(0, (hash2(41, i) - 0.5) * 0.1, tilt)), new THREE.Vector3(w, h, d));
    mesh.setMatrixAt(i, m4);
    mesh.setColorAt(i, color.set(tints[Math.floor(hash2(i, 43) * tints.length)]));
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

// 一列糧袋：奇數層錯半袋，兩端補半袋，才會是整齊的直邊
function courses(x0, x1, y, size, z, odd) {
  const out = [];
  const add = (a, b) => out.push({ x: (a + b) / 2, y, z, w: (b - a) * 1.03, h: size.h * 1.1, d: size.d });
  if (!odd) { for (let x = x0; x < x1 - 0.01; x += size.w) add(x, Math.min(x1, x + size.w)); return out; }
  add(x0, x0 + size.w / 2);
  for (let x = x0 + size.w / 2; x < x1 - 0.01; x += size.w) add(x, Math.min(x1, x + size.w));
  return out;
}

function tileSacks(grid) {
  const out = [];
  grid.forEach((row, ty) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== 'B' || row[x - 1] === 'B') continue;
      let end = x;
      while (row[end + 1] === 'B') end++;
      for (const layer of [0, 1]) {
        const y = LH - ty - 0.24 - layer * 0.5;
        for (const z of ROWS_Z) out.push(...courses(x, end + 1, y, { w: 1, h: SACK.h, d: SACK.depth }, z, (ty * 2 + layer) % 2 === 1));
      }
    }
  });
  return out;
}

function storeSacks() {
  const size = { w: STORE_SCALE, h: SACK.h * STORE_SCALE, d: SACK.depth * STORE_SCALE };
  return STORE.flatMap(({ x0, x1, z, top }) => {
    const out = [];
    for (let i = 0; FLOOR_Y + i * size.h < top; i++) {
      const slope = i * 0.16; // 兩側往內收，堆得住
      out.push(...courses(x0 + slope, x1 - slope, FLOOR_Y + (i + 0.5) * size.h, size, z, i % 2 === 1));
    }
    return out;
  });
}

export function createSacks(group, land, level) {
  const geo = sackGeometry();
  const map = burlapTexture();
  const mat = new THREE.MeshLambertMaterial({ map, normalMap: normalMapFrom(map, 2.2) });
  const front = tileSacks(level.grid);
  for (let x = 0; x < level.width; x += SPAN) pile(group, geo, mat, front.filter((s) => s.x >= x && s.x < x + SPAN), TINTS);
  pile(group, geo, mat, storeSacks(), STORE_TINTS);
  return {};
}
