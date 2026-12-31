// ===== 第三章「空倉燈火」的景色：深夜的官倉。暖色只來自火，月光從高窗冷冷地切進來；紅色只留給危險與能斬的繩索 =====
// 欄位說明見 docs/scenes.md。
import * as THREE from 'three';
import { SetKit } from '../../sets/kit.js';
import { createFloors, W } from './floors.js';
import { createHall } from './hall.js';
import { createBraziers, createNightYard, makePyre, silo } from './outside.js';
import { createRooms } from './rooms.js';
import { createSacks } from './sacks.js';

const haze = (mix) => ({ color: '#26304a', mix });

const outside = (x, over = {}) => ({
  x, sky: ['#04070f', '#080e1e', '#101a30', '#1b2944', '#2a3a58'], fog: '#1e2a44', hemi: '#6480b8', bounce: '#1c2030', hemiI: 0.62, sun: '#9db8ec', sunI: 0.95, rim: '#a8c4f4', disc: '#f0f4fc', backdrop: '#6d80a4', lantern: 1, ...over,
});
const inside = (x, over = {}) => ({
  x, sky: ['#050508', '#07070b', '#0a090d', '#0c0b10', '#0e0c10'], fog: '#15100f', hemi: '#8a7c86', bounce: '#4a3626', hemiI: 0.9, sun: '#c0b4b4', sunI: 0.85, rim: '#4a3a30', disc: '#0c0b10', backdrop: '#1c181e', lantern: 1.45, ...over,
});

// 樑架段的吊板：鐵鍊吊著的木板，緩緩橫移。原點在板面中央上緣
function hangingBoard(width) {
  const kit = new SetKit();
  const n = Math.round(width / 0.5);
  for (let i = 0; i < n; i++) kit.box(width / n - 0.03, 0.18, 1.35, i % 2 ? W.timberTop : '#a3885f', [-width / 2 + (i + 0.5) * (width / n), -0.09, 0]);
  for (const z of [-0.5, 0.5]) kit.box(width + 0.16, 0.2, 0.16, W.timberDark, [0, -0.27, z]);
  for (const s of [-1, 1]) {
    for (const z of [-0.62, 0.62]) kit.beam([s * (width / 2 - 0.12), -0.1, z], [s * 0.35, 6.5, 0], 0.035, W.rope, 5);
    kit.beam([s * 0.35, 6.5, 0], [s * 0.35, 10, 0], 0.05, W.rope, 5);
  }
  return kit.build();
}

export default {
  water: true, // 沒有深淵：低處是地窖，由 floors.js 自己蓋
  ownBlocks: true, // 糧袋與橫樑自己畫
  platform: hangingBoard,
  warmLamps: true,
  tone: { fog: [34, 150], rim: '#d8b890', heroRim: '#ffe0b8', rimStrength: 0.24, heroRimStrength: 0.95, ambient: { color: '#b0a0a4', intensity: 0.34 }, grade: { low: [0.94, 0.98, 1.08], high: [1.05, 0.99, 0.92], saturation: 0.1 } },
  soil: { grass: '#8d9088', dry: '#a39c8a', earth: '#7d7468', face: new THREE.Color(0.75, 0.9, 1.25), fringe: { base: '#5d6458', light: '#8c9480', dark: '#474d44', edge: '#c4ccc0' } },
  zones: [{ name: '官倉', from: 0, to: Infinity, maple: 0, pine: 0, bare: 0, leaves: [1], ground: '#b4b8c4', hills: ['#2a3450'] }],
  moods: [
    outside(24), inside(36),
    inside(76, { hemiI: 0.8 }), // 樑架：下面的地窖更暗
    inside(98, { hemi: '#9a8a78', hemiI: 0.95 }), // 帳房：燭火映著抹灰牆，最亮
    inside(124),
    inside(134, { hemi: '#a89060', hemiI: 1.05 }), // 藏糧：滿倉的金黃
    inside(148, { hemi: '#7a86a4', hemiI: 0.75, lantern: 1.2 }), // 空官袍：忽然冷下來
    inside(160, { hemi: '#80809a', hemiI: 0.82 }), inside(286), outside(300),
  ],
  decks: [{ from: 9, to: 10 }, { from: 15, to: 18 }, { from: 32, to: 296 }],
  sets: [
    { x: 3, z: -13, haze: haze(0.28), half: 3, build: (k) => silo(k, 2.3, 3.8) },
    { x: 12.5, z: -17, haze: haze(0.38), half: 3, build: (k) => silo(k, 2.6, 4.2) },
    { x: 21, z: -12.5, haze: haze(0.26), half: 3, build: (k) => silo(k, 2.2, 3.6) },
    { x: 29, z: -20, haze: haze(0.45), half: 3, build: (k) => silo(k, 2.8, 4.4) },
    { x: -5, z: -20, haze: haze(0.45), half: 3, build: (k) => silo(k, 2.8, 4.6) },
    { x: 308, z: -22, haze: haze(0.45), half: 3, build: (k) => silo(k, 2.6, 4.2) },
  ],
  chasms: [], fields: [], groves: [], stream: null,
  flora: () => {}, // 官倉院裡不種樹
  extras: [createFloors, createHall, createSacks, createRooms, createBraziers],
  backdrop: createNightYard,
  goal: makePyre,
};
