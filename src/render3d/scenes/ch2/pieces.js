// ===== 第二章的佈景部件：吊腳樓、小舟、曬網架、敵船、渡口牌樓、遠方小洲（原點在水底，正面朝 +z） =====
import * as THREE from 'three';
import { C, window3 } from '../../sets/pieces.js';

// 佈景往夜霧的顏色混多少：越遠混越多
export const haze = (mix) => ({ color: '#2f4a62', mix });
const WATER = 0.6; // 佈景原點（地坪）到水面的高度
export const N = {
  wall: '#7f8a90', wallDark: '#667278', wood: '#4c443f', woodDark: '#38322f', roof: '#434f5c', thatch: '#77786c', thatchDark: '#5c5f58',
  window: '#ffb648', glow: new THREE.Color('#ffb648').multiplyScalar(1.6), straw: ['#59626a', '#4b545c', '#69727a'], boat: '#4b4039', boatDark: '#312b29', net: '#93a0a2', enemy: '#262329', enemyTrim: '#4a4148', ink: '#1c1a20',
};

// 吊腳樓：樁柱架在水上，板牆亮窗，茅頂或瓦頂，前面一道曬台
export function stiltHouse(kit, { w = 5, h = 2.4, tile = false, lift = 2.4 } = {}) {
  const floor = WATER + lift;
  for (const x of [-w / 2, -w / 6, w / 6, w / 2]) {
    for (const z of [1.9, -1.2]) kit.beam([x, -0.4, z], [x, floor, z], 0.12, N.woodDark, 7);
  }
  kit.beam([-w / 2, WATER + 0.3, 1.9], [-w / 6, floor - 0.2, 1.9], 0.05, N.wood);
  kit.beam([w / 6, floor - 0.2, 1.9], [w / 2, WATER + 0.3, 1.9], 0.05, N.wood);
  kit.box(w + 0.8, 0.2, 4.2, N.wood, [0, floor, 0.4]);
  kit.box(w, h, 2.6, N.wall, [0, floor + h / 2, -0.2]);
  for (let i = 0; i <= 8; i++) kit.box(0.05, h, 0.06, N.wallDark, [-w / 2 + (w * i) / 8, floor + h / 2, 1.12]);
  for (const x of [-w / 2, w / 2]) kit.box(0.18, h, 0.18, N.woodDark, [x, floor + h / 2, 1.14]);
  window3(kit, 1.1, 0.85, [-w / 4, floor + 1.35, 1.14], N.glow);
  kit.box(0.9, 1.75, 0.08, N.woodDark, [w / 5, floor + 0.95, 1.13]);
  kit.roof(w + 1.5, 4.8, 1.8, tile ? N.roof : N.thatch, [0, floor + h, 0], { thatch: !tile, curl: tile ? 0.35 : 0.05, ridge: tile ? N.roof : N.thatchDark, straw: N.straw });
  for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 5) kit.box(0.08, 0.7, 0.08, N.wood, [x, floor + 0.45, 2.4]);
  kit.box(w + 0.6, 0.08, 0.1, N.wood, [0, floor + 0.8, 2.4]);
}

// 船身：兩頭翹起的木船（長 l、寬 b），原點在水面
function hull(kit, l, b, h, color, dark, y = WATER) {
  const n = 12;
  for (let i = 0; i < n; i++) {
    const u0 = (i / n) * 2 - 1;
    const u1 = ((i + 1) / n) * 2 - 1;
    const mid = (u0 + u1) / 2;
    const rise = Math.abs(mid) ** 3 * h * 0.9;
    const width = b * (1 - Math.abs(mid) ** 2.4 * 0.75);
    kit.box(l / n + 0.06, h, width, color, [(mid * l) / 2, y + h / 2 - 0.1 + rise, 0], [0, 0, Math.sign(mid) * Math.abs(mid) ** 2 * 0.42]);
    kit.box(l / n + 0.08, 0.1, width + 0.12, dark, [(mid * l) / 2, y + h - 0.08 + rise, 0], [0, 0, Math.sign(mid) * Math.abs(mid) ** 2 * 0.42]);
  }
}

// 篷船：船中一頂竹篷，船頭一盞燈
export function sampan(kit, { l = 5, lamp = true, awning = true } = {}) {
  hull(kit, l, 1.3, 0.5, N.boat, N.boatDark);
  if (awning) {
    for (let i = 0; i < 7; i++) {
      const a = ((i + 0.5) / 7) * Math.PI;
      kit.box(l * 0.38, 0.07, 0.32, i % 2 ? N.thatch : N.thatchDark, [-0.2, WATER + 0.55 + Math.sin(a) * 0.62, Math.cos(a) * 0.62], [Math.PI / 2 - a, 0, 0]);
    }
  }
  kit.beam([-l * 0.44, WATER + 0.6, 0], [-l * 0.62, WATER + 3, -0.2], 0.04, N.wood); // 船篙
  if (!lamp) return;
  kit.beam([l * 0.36, WATER + 0.6, 0], [l * 0.36, WATER + 1.7, 0], 0.04, N.woodDark);
  kit.lathe([[0, 0], [0.13, 0.05], [0.15, 0.18], [0.1, 0.32], [0, 0.34]], N.window, [l * 0.36, WATER + 1.4, 0.12], 8);
  kit.box(0.2, 0.24, 0.2, N.glow, [l * 0.36, WATER + 1.56, 0.12], [0, 0, 0], { glow: true });
}

// 曬網架：竹架上披著漁網（一格格的細線）
export function netRack(kit, w = 5, h = 3.4) {
  for (const x of [-w / 2, 0, w / 2]) kit.beam([x, -0.3, 0], [x + 0.1, h + WATER, 0], 0.07, N.wood);
  kit.beam([-w / 2 - 0.3, h + WATER, 0], [w / 2 + 0.3, h + WATER, 0], 0.05, N.wood);
  const sag = (u) => 0.35 * Math.sin(Math.abs(u * 2) * Math.PI);
  for (let i = 0; i <= 14; i++) {
    const u = i / 14 - 0.5;
    kit.beam([u * w, h + WATER, 0.04], [u * w * 0.95, h + WATER - 1.7 - sag(u), 0.12], 0.014, N.net, 4);
  }
  for (let r = 0; r < 6; r++) kit.beam([-w / 2, h + WATER - 0.25 - r * 0.28, 0.06], [w / 2, h + WATER - 0.25 - r * 0.28, 0.06], 0.013, N.net, 4);
}

// 渡口牌樓：兩柱一樓，掛匾與兩盞暖燈
export function ferryGate(kit) {
  for (const x of [-2.4, 2.4]) {
    kit.box(0.8, 0.5, 0.9, C.stone, [x, 0.25, 0]);
    kit.cyl(0.19, 0.21, 4.6, N.wood, [x, 2.6, 0]);
    kit.box(0.34, 0.5, 0.34, N.glow, [x * 0.68, 3.35, 0.2], [0, 0, 0], { glow: true });
    kit.box(0.42, 0.08, 0.42, N.woodDark, [x * 0.68, 3.63, 0.2]);
    kit.box(0.42, 0.08, 0.42, N.woodDark, [x * 0.68, 3.07, 0.2]);
    kit.beam([x * 0.68, 3.6, 0.2], [x * 0.68, 4.1, 0], 0.025, N.woodDark, 4);
  }
  kit.box(5.8, 0.32, 0.34, N.woodDark, [0, 4.1, 0]);
  kit.box(5.4, 0.26, 0.3, N.wood, [0, 5.0, 0]);
  kit.box(1.9, 0.66, 0.14, N.woodDark, [0, 4.55, 0.1]);
  kit.box(1.7, 0.48, 0.06, C.gold, [0, 4.55, 0.18]);
  kit.roof(7, 2.3, 1.05, N.roof, [0, 5.2, 0], { curl: 0.55 });
}

// 茶寮倉棧：渡口後方的瓦房
export function warehouse(kit, w = 6.5) {
  kit.box(w, 2.6, 3, N.wall, [0, 1.3, 0]);
  for (let i = 0; i <= 4; i++) kit.box(0.18, 2.6, 0.18, N.woodDark, [-w / 2 + (w * i) / 4, 1.3, 1.52]);
  window3(kit, 1.2, 0.95, [-w / 4 - 0.4, 1.5, 1.54], N.glow);
  window3(kit, 1.2, 0.95, [w / 4 + 0.4, 1.5, 1.54], N.glow);
  kit.box(1.3, 1.9, 0.08, N.woodDark, [0, 0.95, 1.54]);
  kit.roof(w + 1.4, 4.6, 1.6, N.roof, [0, 2.6, 0], { curl: 0.42 });
}

// 貨堆：木箱、酒甕
export function cargo(kit) {
  [[0, 0.45, 0, 0.9], [1.0, 0.4, 0.2, 0.8], [0.45, 1.25, 0.05, 0.7]].forEach(([x, y, z, s], i) => {
    kit.box(s, s, s, i % 2 ? '#75695d' : '#685d53', [x, y, z], [0, i * 0.3, 0]);
    kit.box(s + 0.04, 0.1, s + 0.04, N.wood, [x, y, z], [0, i * 0.3, 0]);
  });
  for (const x of [-1, -1.55]) kit.lathe([[0.18, 0], [0.34, 0.25], [0.32, 0.55], [0.15, 0.75], [0.19, 0.84]], '#59636a', [x, 0, 0.1], 11);
}

// 江上小洲：矮石與一間小亭，或一棵孤松
export function islet(kit, seed, { shrine = false } = {}) {
  for (let i = 0; i < 6; i++) kit.rock(1 + hash2(i, seed) * 1.1, i % 2 ? '#5f707b' : '#52636e', [(i - 2.5) * 1.15, WATER - 0.1, (hash2(seed, i) - 0.5) * 1.6], seed + i, 0.55);
  if (shrine) {
    for (const [x, z] of [[-0.9, 0.7], [0.9, 0.7], [-0.9, -0.7], [0.9, -0.7]]) kit.cyl(0.09, 0.1, 2.1, N.wood, [x, WATER + 1.7, z], [0, 0, 0], 7);
    kit.hip(3, 1.2, N.roof, [0, WATER + 2.8, 0], { curl: 0.45, ribs: false });
    kit.box(0.3, 0.4, 0.3, N.window, [0, WATER + 2.1, 0], [0, 0, 0], { glow: true });
    return;
  }
  kit.tube([[0, WATER + 0.3, 0], [0.4, WATER + 2, 0], [-0.1, WATER + 3.4, 0], [0.7, WATER + 4.8, 0]], 0.2, 0.07, N.woodDark, 7);
  // 松針成層：每層由幾團高低不一的葉叢併成，下緣平、上緣起伏
  [[-1.3, 3.0, 1.3], [1.5, 3.7, 1.15], [-0.7, 4.5, 1.0], [0.8, 5.2, 0.95]].forEach(([x, y, r], i) => {
    kit.beam([0.2, WATER + y - 0.7, 0], [x, WATER + y - 0.1, 0], 0.07, N.woodDark, 5);
    for (let k = 0; k < 5; k++) {
      const u = (k - 2) / 2;
      kit.rock(r * (0.62 - Math.abs(u) * 0.2), k % 2 ? '#3f5660' : '#4a626b', [x + u * r * 0.85, WATER + y + hash2(k, i + seed) * 0.16, (hash2(i, k) - 0.5) * 0.7], seed + i + k, 0.6);
    }
  });
}

// 敵船：墨黑的快船，船頭包鐵、破帆上一道朱紅墨痕（紅＝危險）
export function raider(kit) {
  hull(kit, 9, 2.2, 1.1, N.enemy, N.enemyTrim);
  kit.add(new THREE.ConeGeometry(0.4, 1.5, 6), '#5a5a64', [4.9, WATER + 1.35, 0], [0, 0, -Math.PI / 2 + 0.3]);
  kit.beam([0.4, WATER + 0.8, 0], [0.4, WATER + 8.2, 0], 0.13, N.ink, 8);
  for (let i = 0; i < 5; i++) {
    const w = 3.8 - i * 0.35;
    kit.box(w, 0.94, 0.06, i % 2 ? '#37343d' : '#2e2b33', [-0.3 + i * 0.08, WATER + 3.4 + i * 0.98, 0.2], [0, 0, 0.06]);
    kit.box(w + 0.3, 0.08, 0.1, N.ink, [-0.3 + i * 0.08, WATER + 2.92 + i * 0.98, 0.24], [0, 0, 0.06]);
  }
  kit.box(0.4, 3.6, 0.05, '#6e1f1a', [-0.5, WATER + 5.2, 0.27], [0, 0, 0.35]);
  kit.box(0.32, 2.2, 0.05, '#6e1f1a', [0.25, WATER + 5.4, 0.27], [0, 0, -0.6]);
  for (const x of [-2.6, 2.4]) { // 船上的火盆
    kit.beam([x, WATER + 0.9, 0.5], [x, WATER + 2.2, 0.5], 0.05, N.ink);
    kit.add(new THREE.IcosahedronGeometry(0.2, 0), '#ff5a24', [x, WATER + 2.35, 0.5], [0, 0, 0], { glow: true });
  }
}
