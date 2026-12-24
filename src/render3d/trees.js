// ===== 樹木：楓樹（彎曲樹幹＋內層樹冠＋楓葉卡片）、松樹（多層下垂枝葉）、枯樹 =====
// 樹冠是風格化樹木常見的做法：內層用暗色圓球撐出體積、擋住縫隙，外層鋪滿楓葉叢卡片（鏤空、隨風顫動），
// 輪廓蓬鬆不規則、近看有一片片葉子，遠看仍是一團團色塊。各段的樹種比例見 zones.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonGradient, windUniforms, inkWash } from './toon.js';
import { leafClusterTexture } from './textures.js';
import { zoneAt } from './zones.js';
import { behindSets } from './sets/index.js';
import { inStream } from './sets/stream.js';
import { bankY } from './pits.js';

const MAPLE_SLOTS = 46; // 可能種楓樹的位置數，實際種幾棵依各段密度
const PINE_SLOTS = 44;
const BARE_SLOTS = 60;
const CROWNS_PER_TREE = 8;
const CARDS_PER_CROWN = 34;
const CARD_SIZE = 1.1;
const INNER = { scale: 0.74, depth: 0.55, darken: 0.6 }; // 內層樹冠：相對大小、前後壓扁（才不會從葉片前面冒出來）、變暗
const HERO_ROW_Z = -9;

const tmp = { m4: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), s: new THREE.Vector3(), c: new THREE.Color() };

// 大量重複的植被：依 x 切成一段一段，畫面外的整段略過不畫（原本整關一次全畫）
const CHUNK = 24;
export function instanced(geo, mat, items, shadow) {
  const chunks = new Map();
  items.forEach((it) => {
    const key = Math.floor(it.x / CHUNK);
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push(it);
  });
  const group = new THREE.Group();
  for (const list of chunks.values()) group.add(instancedChunk(geo, mat, list, shadow));
  return group;
}

function instancedChunk(geo, mat, items, shadow) {
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  items.forEach((it, i) => {
    tmp.e.set(it.rx || 0, it.ry || 0, it.rz || 0);
    tmp.q.setFromEuler(tmp.e);
    tmp.v.set(it.x, it.y, it.z);
    tmp.s.set(it.sx || it.s, it.sy || it.s, it.sz || it.s);
    tmp.m4.compose(tmp.v, tmp.q, tmp.s);
    mesh.setMatrixAt(i, tmp.m4);
    mesh.setColorAt(i, tmp.c.set(it.color || '#ffffff'));
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  return mesh;
}

const toon = (extra = {}) => inkWash(new THREE.MeshToonMaterial({ gradientMap: toonGradient(), ...extra }));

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

export const leafCardMaterial = () => leafFlutter(new THREE.MeshToonMaterial({
  map: leafClusterTexture(), alphaTest: 0.5, side: THREE.DoubleSide, gradientMap: toonGradient(),
}));

// 沿曲線由粗到細的枝幹
function limb(points, r0, r1, steps = 7, seg = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, steps, 1, seg);
  const pos = g.attributes.position;
  const c = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    curve.getPointAt(i / steps, c);
    const r = THREE.MathUtils.lerp(r0, r1, i / steps);
    for (let j = 0; j <= seg; j++) {
      const n = i * (seg + 1) + j;
      p.fromBufferAttribute(pos, n).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(n, p.x, p.y, p.z);
    }
  }
  g.computeVertexNormals();
  return g;
}

// 樹幹原型（高 1）：微彎的主幹、外張的板根、伸進樹冠的分枝
function mapleTrunk() {
  const parts = [limb([[0, 0, 0], [0.05, 0.3, 0], [-0.03, 0.65, 0.02], [0.02, 1.08, 0]], 0.062, 0.03, 9, 7)];
  for (const [x, y, z, h] of [[0.27, 1.0, 0.05, 0.5], [-0.26, 1.05, 0.03, 0.42], [0.16, 1.12, -0.12, 0.66], [-0.13, 1.15, 0.12, 0.62]]) {
    parts.push(limb([[0, h, 0], [x * 0.45, h + (y - h) * 0.4, z * 0.4], [x, y, z]], 0.028, 0.01, 5, 5));
  }
  for (const a of [0.4, 2.3, 4.2]) parts.push(limb([[Math.cos(a) * 0.13, -0.02, Math.sin(a) * 0.13], [Math.cos(a) * 0.05, 0.04, Math.sin(a) * 0.05], [0, 0.16, 0]], 0.02, 0.035, 4, 5));
  return mergeGeometries(parts);
}

// 枯樹原型（高 1）：扭曲主幹、向上抓的禿枝與細枝
function bareTree() {
  const parts = [limb([[0, 0, 0], [0.07, 0.25, 0], [-0.05, 0.5, 0.02], [0.04, 0.78, 0], [-0.02, 1, 0]], 0.055, 0.012, 11, 7)];
  const arms = [[0.34, 0.78, 0.3], [-0.36, 0.72, 0.36], [0.28, 0.98, 0.5], [-0.24, 1.02, 0.58], [0.16, 1.12, 0.7]];
  arms.forEach(([x, y, h], i) => {
    const z = (i % 2 ? -1 : 1) * 0.08;
    parts.push(limb([[0, h, 0], [x * 0.55, h + 0.06, z], [x * 0.85, (h + y) / 2 + 0.05, z], [x, y, z]], 0.026, 0.006, 7, 5));
    parts.push(limb([[x * 0.6, h + 0.09, z], [x * 1.05, h + 0.12, z * 2], [x * 1.25, h + 0.26, z * 2]], 0.013, 0.004, 5, 4));
  });
  return mergeGeometries(parts);
}

// 松樹原型（高約 1）：五層枝葉，每層外緣高低不齊、往下垂
function pineFoliage() {
  const parts = [];
  for (let k = 0; k < 5; k++) {
    const r = 0.3 - k * 0.05;
    const g = new THREE.ConeGeometry(r, 0.3, 18, 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const d = Math.hypot(x, z) / r;
      if (d < 0.05) continue;
      const a = Math.round((Math.atan2(z, x) / (Math.PI * 2)) * 18);
      const spike = a % 2 ? 1.12 : 0.84;
      pos.setXYZ(i, x * spike, pos.getY(i) - d * d * (a % 2 ? 0.06 : 0.01), z * spike);
    }
    g.computeVertexNormals();
    g.translate(0, 0.32 + k * 0.155, 0);
    parts.push(g);
  }
  return mergeGeometries(parts);
}

function crownCenters(x, z, h, i) {
  const out = [];
  for (let k = 0; k < CROWNS_PER_TREE; k++) {
    const a = (k / (CROWNS_PER_TREE - 1)) * Math.PI * 2;
    const r = k === 0 ? 0 : 1.05 + hash2(i, k) * 0.8;
    out.push({
      x: x + Math.cos(a) * r * 1.15,
      y: bankY(x, z) + h + 0.2 + hash2(k, i) * 1.1 + (k === 0 ? 0.9 : 0),
      z: z + Math.sin(a) * r * 0.6,
      s: 0.95 + hash2(i + k, 6) * 0.7,
    });
  }
  return out;
}

// 樹冠表面鋪葉片卡：卡片位置在球面上（偏上半部，底部稀疏），朝外並隨機翻轉；上亮下暗
export function leafCards(center, color, seed, count = CARDS_PER_CROWN, size = CARD_SIZE) {
  const cards = [];
  for (let n = 0; n < count; n++) {
    const theta = hash2(seed, n) * Math.PI * 2;
    const phi = Math.acos(1 - 1.75 * hash2(n, seed + 1));
    const r = center.s * (0.82 + hash2(seed + 2, n) * 0.28);
    const dy = Math.cos(phi);
    tmp.c.set(color).offsetHSL((hash2(n, seed + 3) - 0.5) * 0.04, 0, dy * 0.045 + (hash2(seed + 4, n) - 0.5) * 0.1);
    cards.push({
      x: center.x + Math.sin(phi) * Math.cos(theta) * r, y: center.y + dy * r * 0.85, z: center.z + Math.sin(phi) * Math.sin(theta) * r * 0.8,
      rx: hash2(n, seed + 5) * 6.3, ry: theta, rz: hash2(seed + 6, n) * 6.3,
      s: size * (0.8 + hash2(n, seed + 7) * 0.5), color: `#${tmp.c.getHexString()}`,
    });
  }
  return cards;
}

// 沿關卡平均取樣的種植點：依該段密度決定要不要種，避開建築與溪流
function plant(slots, seed, kind, place) {
  for (let i = 0; i < slots; i++) {
    const x = -15 + (i + hash2(i, seed)) * ((level.width + 30) / slots);
    const zone = zoneAt(x);
    if (hash2(i, seed + 7) >= zone[kind]) continue;
    const z = behindSets(x, place.z(i), 1.5);
    if (inStream(x, z, 2)) continue;
    place.add(x, z, i, zone);
  }
}

export function buildMapleTrees(group, pickColor) {
  const trunks = [];
  const inner = [];
  const cards = [];
  plant(MAPLE_SLOTS, 1, 'maple', {
    z: (i) => HERO_ROW_Z - hash2(1, i) * 16,
    add(x, z, i, zone) {
      const h = 3 + hash2(i, 2) * 3;
      trunks.push({ x, y: bankY(x, z), z, sx: h * 1.05, sy: h, sz: h * 1.05, ry: hash2(i, 3) * 6.3 });
      const first = Math.floor(hash2(i, 4) * zone.leaves.length);
      crownCenters(x, z, h, i).forEach((c, k) => {
        const color = pickColor(zone.leaves[(first + Math.floor(hash2(k, i + 7) * 1.6)) % zone.leaves.length]);
        tmp.c.set(color).multiplyScalar(INNER.darken);
        const s = c.s * INNER.scale;
        inner.push({ ...c, sx: s, sy: s, sz: s * INNER.depth, color: `#${tmp.c.getHexString()}` });
        cards.push(...leafCards(c, color, i * 31 + k * 7));
      });
    },
  });
  group.add(instanced(mapleTrunk(), toon({ color: '#553828' }), trunks, true));
  group.add(instanced(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshToonMaterial({ gradientMap: toonGradient() }), inner, true));
  group.add(instanced(new THREE.PlaneGeometry(1, 1), leafCardMaterial(), cards, true));
}

export function buildPines(group) {
  const list = [];
  const trunks = [];
  plant(PINE_SLOTS, 31, 'pine', {
    z: (i) => -15 - hash2(31, i) * 14,
    add(x, z, i) {
      const h = 6 + hash2(i, 33) * 5;
      const it = { x, y: bankY(x, z), z, s: h, ry: hash2(i, 34) * 6 };
      list.push({ ...it, color: ['#4e6240', '#5c6c42', '#425840'][i % 3] });
      trunks.push(it);
    },
  });
  group.add(instanced(pineFoliage(), toon(), list, true));
  group.add(instanced(limb([[0, 0, 0], [0.01, 0.2, 0], [0, 0.5, 0]], 0.028, 0.015, 3, 6), toon({ color: '#4c3428' }), trunks, true));
}

export function buildBareTrees(group) {
  const list = [];
  plant(BARE_SLOTS, 131, 'bare', {
    z: (i) => (i % 3 ? -6.5 - hash2(131, i) * 5 : -13 - hash2(131, i) * 9),
    add(x, z, i) {
      const h = 5.2 + hash2(i, 132) * 3.4;
      list.push({ x, y: bankY(x, z), z, sx: h * (i % 2 ? 1 : -1) * 1.05, sy: h, sz: h, ry: (hash2(i, 133) - 0.5) * 0.9 });
    },
  });
  // 左右翻面的枯樹會把三角形正反面顛倒，因此雙面繪製
  group.add(instanced(bareTree(), toon({ color: '#443634', side: THREE.DoubleSide }), list, true));
}
