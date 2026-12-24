// ===== 立體近山：取代原本畫在平面上的近山層 =====
// 一大片起伏的地形網格（越往後越高）＋散佈在坡上的秋色樹叢。鏡頭左右移動時和遠景貼圖有視差，
// 高度霧會讓山腳沉進暮色，層次比平面貼圖立體得多。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonGradient } from './toon.js';
import { zoneIndexAt } from './zones.js';
import { instanced } from './trees.js';

const FLOOR_Y = 0.4;
const DEPTH = 30; // 由前緣往後延伸的深度
const SEG = 2; // 每幾個單位一格網格
const LOW = new THREE.Color('#8a6a40');
const HIGH = new THREE.Color('#4e4032');
const PATCH = new THREE.Color('#a8703a');
// 坡上樹叢依段落換色：楓林、溪谷、驛站、竹海（青綠）、荒村（灰褐）、古廟（暗紅）
const TREE_COLORS = [
  ['#a8583a', '#b87a40', '#bc9448', '#94503a', '#7a6a3a'],
  ['#a88048', '#8a8450', '#b89458', '#6e7850', '#98703e'],
  ['#a8583a', '#b87a40', '#bc9448', '#94503a', '#7a6a3a'],
  ['#6e8248', '#809050', '#5c7446', '#98984e', '#66804a'],
  ['#6e5a50', '#7c6654', '#5e5048', '#86684e', '#68584e'],
  ['#803a30', '#944a34', '#6a3430', '#a05a3a', '#5a3834'],
];
const TREES_PER_UNIT = 1.9; // 每單位寬度大約幾棵

function ridge(x, d) {
  // d：0 在前緣、1 在最後面；越往後越高，並疊兩層正弦雜訊做出山頭
  const rise = Math.pow(d, 1.4) * (7 + 5 * Math.sin(x * 0.035 + 1.3) + 3 * Math.sin(x * 0.09));
  const bumps = (Math.sin(x * 0.21 + d * 4) + Math.sin(x * 0.13 - d * 3)) * 0.6 * d;
  return FLOOR_Y + Math.max(0, rise + bumps);
}

export function createHills3D(group, frontZ, width, cx) {
  const geo = new THREE.PlaneGeometry(width, DEPTH, Math.round(width / SEG), Math.round(DEPTH / SEG));
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cx;
    const d = (DEPTH / 2 - pos.getZ(i)) / DEPTH; // 0 前、1 後
    const y = ridge(x, d);
    pos.setY(i, y);
    const k = Math.min(1, (y - FLOOR_Y) / 10);
    c.copy(LOW).lerp(HIGH, k);
    if (hash2(Math.floor(x / 3), Math.floor(d * 8)) < 0.3) c.lerp(PATCH, 0.35);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  ground.position.set(cx, 0, frontZ - DEPTH / 2);
  ground.receiveShadow = true;
  group.add(ground);
  group.add(slopeTrees(frontZ, width, cx));
}

// 一叢樹：五團高低不一的樹冠併在一起，輪廓像蓬鬆的樹叢而不是一顆球
function groveGeometry() {
  const lumps = [[0, 0.35, 0, 0.72], [0.62, 0, 0.1, 0.56], [-0.6, 0.05, 0.05, 0.6], [0.2, -0.05, 0.5, 0.52], [-0.22, 0.75, -0.1, 0.42]];
  return mergeGeometries(lumps.map(([x, y, z, r]) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.translate(x, y, z);
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) { // 平滑法線：明暗沿樹冠轉折，不露出多面體的稜面
      const d = new THREE.Vector3(pos.getX(i) - x, pos.getY(i) - y, pos.getZ(i) - z).normalize();
      nor.setXYZ(i, d.x, d.y, d.z);
    }
    return g;
  }));
}

function pickGroveColor(x, i) {
  const colors = TREE_COLORS[zoneIndexAt(x + (hash2(i, 85) - 0.5) * 16)]; // 交界處混色
  return colors[Math.floor(hash2(i, 83) * colors.length)];
}

// 坡上的樹叢：大小、方向隨機
function slopeTrees(frontZ, width, cx) {
  const count = Math.round(width * TREES_PER_UNIT);
  const list = [];
  for (let i = 0; i < count; i++) {
    const x = cx - width / 2 + hash2(i, 81) * width;
    const d = 0.08 + hash2(81, i) * 0.85;
    const r = 0.75 + hash2(i, 82) * 0.85;
    list.push({
      x, y: ridge(x, d) + r * 0.6, z: frontZ - d * DEPTH, s: r, sy: r * (0.8 + hash2(82, i) * 0.4), ry: hash2(i, 84) * 6.3, color: pickGroveColor(x, i),
    });
  }
  return instanced(groveGeometry(), new THREE.MeshToonMaterial({ gradientMap: toonGradient() }), list, false);
}
