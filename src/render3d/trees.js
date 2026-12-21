// ===== 楓樹：樹幹＋分枝＋內層暗色樹冠＋外層大量楓葉卡片 =====
// 原本樹冠是幾顆多面體圓球，輪廓一看就是幾何體。改成風格化樹木常見的做法：
// 內層用暗色圓球撐出體積、擋住縫隙，外層在球面上鋪滿楓葉叢卡片（鏤空、隨風顫動），
// 輪廓變得蓬鬆不規則、近看有一片片葉子，遠看仍是一團團色塊。
import * as THREE from 'three';
import { toonGradient, windUniforms } from './toon.js';
import { leafClusterTexture } from './textures.js';

const FLOOR_Y = 0.4;
const TREE_COUNT = 34;
const CROWNS_PER_TREE = 7;
const CARDS_PER_CROWN = 26;
const CARD_SIZE = 1.15;
const INNER_SCALE = 0.78; // 內層暗色樹冠相對大小
const INNER_DARKEN = 0.55;
const BRANCHES_PER_TREE = 3;

const tmp = { m4: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), s: new THREE.Vector3(), c: new THREE.Color() };

function instanced(geo, mat, items, shadow) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
  mesh.count = items.length;
  items.forEach((it, i) => {
    tmp.e.set(it.rx || 0, it.ry || 0, it.rz || 0);
    tmp.q.setFromEuler(tmp.e);
    tmp.v.set(it.x, it.y, it.z);
    tmp.s.set(it.sx || it.s, it.sy || it.s, it.sz || it.s);
    tmp.m4.compose(tmp.v, tmp.q, tmp.s);
    mesh.setMatrixAt(i, tmp.m4);
    if (it.color) mesh.setColorAt(i, tmp.c.set(it.color));
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  return mesh;
}

// 葉片卡隨風顫動：整片位移（依世界位置錯開相位），不彎折
function leafFlutter(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vec3 leafBase = vec3(0.0);
  #ifdef USE_INSTANCING
    leafBase = instanceMatrix[3].xyz;
  #endif
  float ph = leafBase.x * 0.9 + leafBase.y * 1.7 + leafBase.z * 0.6;
  transformed += vec3(sin(uTime * 2.1 + ph), sin(uTime * 2.7 + ph * 1.3) * 0.6, cos(uTime * 1.8 + ph)) * 0.06;`);
  };
  material.customProgramCacheKey = () => 'leafFlutter';
  return material;
}

// 一棵樹的樹冠中心位置（同一棵樹的 7 團圍成一圈、中間一團略高）
function crownCenters(x, z, h, i) {
  const out = [];
  for (let k = 0; k < CROWNS_PER_TREE; k++) {
    const a = (k / CROWNS_PER_TREE) * Math.PI * 2;
    const r = k === 0 ? 0 : 0.9 + hash2(i, k) * 0.7;
    out.push({
      x: x + Math.cos(a) * r,
      y: FLOOR_Y + h + 0.3 + hash2(k, i) * 1.2 + (k === 0 ? 0.6 : 0),
      z: z + Math.sin(a) * r * 0.6,
      s: 1.1 + hash2(i + k, 6) * 0.7,
    });
  }
  return out;
}

// 樹冠表面鋪葉片卡：卡片位置在球面上（偏上半部，底部稀疏），朝外並隨機翻轉
function leafCards(center, color, seed) {
  const cards = [];
  for (let n = 0; n < CARDS_PER_CROWN; n++) {
    const u = hash2(seed, n);
    const v = hash2(n, seed + 1);
    const theta = u * Math.PI * 2;
    const phi = Math.acos(1 - 1.7 * v); // 偏向上半球
    const r = center.s * (0.82 + hash2(seed + 2, n) * 0.25);
    const dx = Math.sin(phi) * Math.cos(theta);
    const dy = Math.cos(phi);
    const dz = Math.sin(phi) * Math.sin(theta);
    tmp.c.set(color).offsetHSL((hash2(n, seed + 3) - 0.5) * 0.04, 0, (hash2(seed + 4, n) - 0.5) * 0.12);
    cards.push({
      x: center.x + dx * r, y: center.y + dy * r * 0.85, z: center.z + dz * r * 0.7,
      rx: hash2(n, seed + 5) * 6.3, ry: theta, rz: hash2(seed + 6, n) * 6.3,
      s: CARD_SIZE * (0.8 + hash2(n, seed + 7) * 0.5), color: `#${tmp.c.getHexString()}`,
    });
  }
  return cards;
}

export function buildMapleTrees(group, LW, pickColor) {
  const trunks = [];
  const branches = [];
  const inner = [];
  const cards = [];
  for (let i = 0; i < TREE_COUNT; i++) {
    const x = -15 + (i + hash2(i, 1)) * ((LW + 30) / TREE_COUNT);
    const z = -9 - hash2(1, i) * 16;
    const h = 3 + hash2(i, 2) * 3;
    trunks.push({ x, y: FLOOR_Y + h / 2, z, sx: 1, sy: h, sz: 1, rz: (hash2(i, 3) - 0.5) * 0.15 });
    for (let b = 0; b < BRANCHES_PER_TREE; b++) {
      const side = b % 2 ? 1 : -1;
      const len = 1.2 + hash2(i, b + 20) * 0.8;
      branches.push({
        x: x + side * len * 0.35, y: FLOOR_Y + h * (0.6 + b * 0.12), z: z + (hash2(b, i) - 0.5) * 0.6,
        sx: 0.6, sy: len, sz: 0.6, rz: side * -(0.7 + hash2(i, b + 30) * 0.4),
      });
    }
    const palette = hash2(i, 4) < 0.5 ? 0 : hash2(i, 5) < 0.5 ? 3 : 5;
    crownCenters(x, z, h, i).forEach((c, k) => {
      const color = pickColor((palette + Math.floor(hash2(k, i + 7) * 2)) % 7);
      tmp.c.set(color).multiplyScalar(INNER_DARKEN);
      inner.push({ ...c, s: c.s * INNER_SCALE, color: `#${tmp.c.getHexString()}` });
      cards.push(...leafCards(c, color, i * 31 + k * 7));
    });
  }
  const bark = new THREE.MeshLambertMaterial({ color: '#4a3020' });
  group.add(instanced(new THREE.CylinderGeometry(0.12, 0.22, 1, 7), bark, trunks, true));
  const branchGeo = new THREE.CylinderGeometry(0.05, 0.1, 1, 5);
  branchGeo.translate(0, 0.5, 0);
  group.add(instanced(branchGeo, bark, branches, true));
  group.add(instanced(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshToonMaterial({ gradientMap: toonGradient() }), inner, true));
  const leafMat = leafFlutter(new THREE.MeshToonMaterial({
    map: leafClusterTexture(), alphaTest: 0.5, side: THREE.DoubleSide, gradientMap: toonGradient(),
  }));
  group.add(instanced(new THREE.PlaneGeometry(1, 1), leafMat, cards, true));
}
