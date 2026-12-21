// ===== 立體近山：取代原本畫在平面上的近山層 =====
// 一大片起伏的地形網格（越往後越高）＋散佈在坡上的秋色樹叢。鏡頭左右移動時和遠景貼圖有視差，
// 高度霧會讓山腳沉進暮色，層次比平面貼圖立體得多。
import * as THREE from 'three';
import { toonGradient } from './toon.js';

const FLOOR_Y = 0.4;
const DEPTH = 30; // 由前緣往後延伸的深度
const SEG = 2; // 每幾個單位一格網格
const LOW = new THREE.Color('#8a6a40');
const HIGH = new THREE.Color('#4e4032');
const PATCH = new THREE.Color('#a8703a');
const TREE_COLORS = ['#b0583a', '#c07a3a', '#c89a48', '#9a4a30', '#7a6a3a'];
const TREES_PER_UNIT = 1.6; // 每單位寬度大約幾棵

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

// 坡上的樹叢：一團團卡通明暗的圓球，大小隨機、顏色取秋色
function slopeTrees(frontZ, width, cx) {
  const count = Math.round(width * TREES_PER_UNIT);
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshToonMaterial({ gradientMap: toonGradient() }), count);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const x = cx - width / 2 + hash2(i, 81) * width;
    const d = 0.08 + hash2(81, i) * 0.85;
    const r = 0.7 + hash2(i, 82) * 1.1;
    p.set(x, ridge(x, d) + r * 0.6, frontZ - d * DEPTH);
    s.set(r, r * (0.8 + hash2(82, i) * 0.4), r);
    m4.compose(p, q, s);
    mesh.setMatrixAt(i, m4);
    mesh.setColorAt(i, c.set(TREE_COLORS[Math.floor(hash2(i, 83) * TREE_COLORS.length)]));
  }
  mesh.receiveShadow = true;
  return mesh;
}
