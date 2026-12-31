// ===== 第二章「寒江夜渡」的景色：深藍月夜、江上一道月光。人物身後留一層中灰的霧，靠冷色輪廓光從夜裡浮出來；紅色只留給危險與能斬的繩索 =====
// 欄位說明見 docs/scenes.md。這一章的背景、植被、可走的平台都自己做，不用共用的秋景。
import { createNight } from './backdrop.js';
import * as THREE from 'three';
import { createDecks } from './decks.js';
import { createDeparture } from './departure.js';
import { driftOf } from './river.js';
import { createRiverFlora } from './flora.js';
import { makeShore } from './goal.js';
import { createDrifters, createRaiders } from './moving.js';
import * as P from './pieces.js';

const { haze } = P;
const QUAY = 2.65; // 渡口後方埠頭的頂面

// 夜色：天空比地面暗，月亮最亮。霧不能再更暗，否則深色的主角會沉進背景
const night = (x, over = {}) => ({
  x, sky: ['#070d1a', '#0e1b2f', '#1a2f47', '#2b465d', '#3c5a70'], fog: '#2c465c', hemi: '#6d8fc4', bounce: '#1c2836', hemiI: 0.6, sun: '#a8c6f0', sunI: 1.15, rim: '#b4d4fa', disc: '#f6fafc', backdrop: '#5d7590', lantern: 0.75, ...over,
});

export default {
  water: true, // 坑裡是江水，不是深淵
  warmLamps: true,
  tone: { fog: [24, 120], rim: '#d4e6f6', heroRim: '#eaf4ff', rimStrength: 0.7, heroRimStrength: 0.9, ambient: { color: '#8fa8d0', intensity: 0.12 }, grade: { low: [0.9, 0.98, 1.1], high: [1.0, 1.01, 1.02], saturation: 0.05 } },
  // face 大於 1：把褐色的土壁貼圖染成青灰，夜裡也看得到土層
  soil: { grass: '#d5dcdc', dry: '#e6e6da', earth: '#8f9aa4', face: new THREE.Color(0.62, 1.2, 2.5), fringe: { base: '#7f8d92', light: '#b9c6c8', dark: '#66757c', edge: '#e3ebea' } },
  drift: driftOf, // 渡口的燈與驛站旗跟著石岸一起退
  zones: [{ name: '江岸', from: 0, to: Infinity, maple: 0, pine: 0, bare: 0, leaves: [1], ground: '#b9c3cc', hills: ['#5d7489'] }],
  moods: [
    night(10),
    night(50, { fog: '#34495a', lantern: 0.95 }), // 漁村：燈火把霧染得略暖
    night(68, { fog: '#30506a', hemiI: 0.5, sunI: 1.0 }), // 斷橋：最冷最暗，只有月光；霧略亮，看得清飛來的箭
    night(83, { fog: '#30506a', hemiI: 0.5, sunI: 1.0 }),
    night(98, { lantern: 0.85 }),
    night(130, { sky: ['#050a15', '#0b1728', '#15283e', '#243d53', '#345066'], fog: '#263f54', sunI: 1.25, lantern: 1 }), // 江心：天色最沉，靠船上的燈
    night(160), // 對岸：月已西斜
  ],
  decks: [{ from: 30, to: 66 }, { from: 85, to: 139 }, { from: 152, to: 157 }],
  sets: [
    // 江邊
    { x: 8, z: -12, haze: haze(0.2), half: 3, build: (k) => P.sampan(k, { l: 5.5 }) },
    { x: 25.5, z: -20, haze: haze(0.42), half: 4, build: (k) => P.islet(k, 2) },
    // 漁村：吊腳樓高高低低，前後三層
    { x: 34, z: -8, ry: 0.12, haze: haze(0.26), half: 4, light: [-1, 4.4, 2.2, '#ffb050'], build: (k) => P.stiltHouse(k, { w: 4.8, lift: 3.6 }) },
    { x: 41, z: -14, ry: -0.1, haze: haze(0.3), half: 4, build: (k) => P.stiltHouse(k, { w: 5.6, tile: true, lift: 3.4 }) },
    { x: 52, z: -10, ry: 0.08, haze: haze(0.2), half: 4, light: [-1, 4.4, 2.2, '#ffb050'], build: (k) => P.stiltHouse(k, { w: 5, lift: 2.8 }) },
    { x: 60, z: -13, ry: -0.14, haze: haze(0.3), half: 4, build: (k) => P.stiltHouse(k, { w: 6, tile: true, lift: 2.6 }) },
    { x: 48, z: -24, haze: haze(0.5), half: 4, build: (k) => { P.stiltHouse(k.at(-5, 0, 0), { w: 5, lift: 3 }); P.stiltHouse(k.at(4, 0, -3), { w: 5.5, lift: 3.8, tile: true }); } },
    { x: 38, z: -5.2, ry: 0.3, haze: haze(0.08), half: 3, build: (k) => P.sampan(k, { l: 4.6, awning: false, lamp: false }) },
    { x: 65.5, z: -6.8, ry: -0.2, haze: haze(0.12), half: 3, build: (k) => P.sampan(k, { l: 5 }) },
    // 斷橋後方只留淡影，不干擾看箭與落點
    { x: 78, z: -34, haze: haze(0.62), half: 4, build: (k) => P.islet(k, 6, { shrine: true }) },
    // 渡口
    { x: 91, z: -7.5, y: QUAY, ry: 0.1, haze: haze(0.14), half: 4, light: [-1.8, 1.6, 2.2, '#ffb050'], build: (k) => P.warehouse(k, 6) },
    { x: 96, z: -4, y: QUAY, haze: haze(0.06), half: 2, build: (k) => P.cargo(k) },
    // 對岸
    { x: 168, z: -9, haze: haze(0.2), half: 3, build: (k) => P.sampan(k, { l: 5 }) },
  ],
  flora: createRiverFlora,
  beds: [
    { from: -6, to: 21, z: [-2, -5], n: 60, h: [3.4, 5] }, { from: -8, to: 32, z: [-7, -16], n: 90, h: [3, 4.8] },
    { from: -4, to: 20, z: [1.3, 3], n: 46, h: [1.3, 2] }, { from: 31, to: 66, z: [1.6, 3.4], n: 22, h: [1, 1.6] },
    { from: 66, to: 88, z: [-14, -24], n: 34, h: [2.4, 3.4] }, { from: 36, to: 64, z: [-16, -20], n: 30, h: [2.4, 3.6] },
    { from: 148, to: 152, z: [-2, -5], n: 12, h: [3.2, 4.6] }, { from: 158, to: 180, z: [-2.2, -4.5], n: 46, h: [2.4, 3.6], y: 4 }, { from: 146, to: 182, z: [-7, -17], n: 84, h: [3, 4.8] }, { from: 147, to: 151, z: [1.3, 3], n: 9, h: [1.3, 1.9] }, { from: 159, to: 176, z: [1.3, 3], n: 34, h: [1.3, 2.2] },
  ],
  willows: [{ x: 2.5, y: 3, z: -2.6, s: 0.95 }, { x: 170, y: 5, z: -3.2, s: 1.05, lean: -1 }],
  extras: [createDecks, createDeparture, createDrifters, createRaiders],
  backdrop: createNight,
  goal: makeShore,
};
