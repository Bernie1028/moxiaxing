// ===== 第三章景色（灰盒版）：只有夜色與燈火的明暗，佈景之後再做 =====
import * as THREE from 'three';
import { SetKit } from '../sets/kit.js';

const INDOOR = { from: 31, to: 296 }; // 倉內的範圍（格）
const WALL_Z = -4.5;
const BAY = 7; // 每隔幾格一根柱子

// 倉牆：木板牆、柱子與橫樑，只求看得出人在室內
function granary(group) {
  const kit = new SetKit();
  const { from, to } = INDOOR;
  const middle = (from + to) / 2;
  kit.box(to - from, 18, 0.3, '#2a221e', [middle, 8, WALL_Z]);
  // 柱子只凸出一點點：側面被背光照到就是整條白線，會和可以踩的橫樑搶眼
  for (let x = from; x <= to; x += BAY) kit.box(0.55, 18, 0.04, '#3a2e26', [x, 8, WALL_Z + 0.18]);
  for (const y of [6.4, 11.6]) kit.box(to - from, 0.45, 0.04, '#342a23', [middle, y, WALL_Z + 0.22]);
  group.add(kit.build());
  return {};
}

// 終點：燒名冊的石火盆；抵達後燒起來
function makePyre(p, lights) {
  const x = p.tx + 0.5;
  const y = LH - p.ty - 1;
  const group = new THREE.Group();
  const kit = new SetKit();
  kit.cyl(1.1, 0.7, 0.8, '#6c6a65', [x, y + 0.4, -0.8], [0, 0, 0], 14);
  kit.box(0.9, 0.16, 0.6, '#c8b890', [x, y + 0.9, -0.8], [0, 0.3, 0.1]);
  group.add(kit.build());
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.8, 9), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7a20').multiplyScalar(1.5) }));
  flame.position.set(x, y + 1.8, -0.8);
  group.add(flame);
  lights.push({ pos: new THREE.Vector3(x, y + 2, 0.8), color: '#ff9a48', intensity: 34, range: 13, phase: 1, active: () => G.goalLit });
  return { group, update: (t) => { flame.visible = G.goalLit; flame.scale.y = 1 + Math.sin(t * 0.3) * 0.15; } };
}

const OUTSIDE = { sky: ['#0c1226', '#141c36', '#202a48', '#2c3856', '#3a4660'], fog: '#222c44', hemi: '#5a6a98', bounce: '#2a2a34', hemiI: 0.75, sun: '#8ea6d8', sunI: 0.9, rim: '#8aa4e0', disc: '#dfe8ff', backdrop: '#48546c', lantern: 1 };
const INSIDE = { sky: ['#08080c', '#0c0b10', '#121016', '#18141a', '#1e181c'], fog: '#17131a', hemi: '#6a5e68', bounce: '#2c2220', hemiI: 0.55, sun: '#a08a80', sunI: 0.5, rim: '#c08a60', disc: '#0c0b10', backdrop: '#1c181e', lantern: 1.35 };

export default {
  zones: [{ name: '空倉', from: 0, to: Infinity, maple: 0, pine: 0, bare: 0, leaves: [1, 2, 3], ground: '#8a8078', hills: ['#2a2c38', '#262834', '#2e303c', '#24262e', '#2a2a32'] }],
  moods: [{ x: 24, ...OUTSIDE }, { x: 36, ...INSIDE }, { x: 290, ...INSIDE }, { x: 302, ...OUTSIDE }],
  tone: { fog: [40, 220], rim: '#c8a890', heroRim: '#ffd8b0', rimStrength: 0.8, heroRimStrength: 0.9, ambient: { color: '#b0a0a8', intensity: 0.3 } },
  warmLamps: true,
  goal: makePyre,
  flora: () => {}, // 先不種樹
  extras: [granary],
  sets: [],
  chasms: [],
  fields: [],
  groves: [],
  stream: null,
};
