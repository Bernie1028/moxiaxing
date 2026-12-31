// ===== 第四章「雪嶺曉鐘」的景色：月夜的雪嶺，越往上天邊越亮，敲響最後一鐘後日出。遠近景在 backdrop.js、sea.js、slope.js =====
// 欄位說明見 docs/scenes.md。
import * as THREE from 'three';
import { createSummit } from './backdrop.js';
import { rockTexture } from './rock.js';
import { part, toonMat } from '../../toon.js';

const PEEL = 1 / 200; // 碑上的墨每格剝落多少
const NAMES = { rows: 8, cols: 5 }; // 四十個名字

// 從深夜走到天將亮：越往上爬，天邊越透出一線微光
const beforeDawn = (x, over = {}) => ({
  x, sky: ['#040816', '#081024', '#0f1b38', '#1a2a4c', '#263a5e'], fog: '#22345a', hemi: '#5c7ab8', bounce: '#1a2238', hemiI: 0.5, sun: '#a4bef2', sunI: 1.05, rim: '#b0ccfa', disc: '#f2f6fd', backdrop: '#7b90c0', lantern: 1.25, ...over,
});

// 無名碑：四十道刻痕被墨蓋住，日出時墨一片片剝落
function makeStele({ tx, ty }) {
  const group = new THREE.Group();
  const x = tx + 0.9;
  const y = LH - ty - 1;
  const slab = part(new THREE.BoxGeometry(2, 3.1, 0.45), toonMat('#9aa2ac'));
  slab.position.set(x, y + 1.75, -1.1);
  const base = part(new THREE.BoxGeometry(2.7, 0.3, 0.9), toonMat('#6d7580'));
  base.position.set(x, y + 0.15, -1.1);
  group.add(slab, base);
  const gold = toonMat('#f2cf7a', { emissive: new THREE.Color('#ffc860'), emissiveIntensity: 1.1 });
  const ink = toonMat('#0a0a0e');
  const flakes = [];
  for (let i = 0; i < NAMES.rows * NAMES.cols; i++) {
    const px = x + ((i % NAMES.cols) - (NAMES.cols - 1) / 2) * 0.36;
    const py = y + 2.95 - Math.floor(i / NAMES.cols) * 0.34;
    const name = part(new THREE.BoxGeometry(0.1, 0.24, 0.03), gold, { outline: 0 });
    name.position.set(px, py, -0.87);
    const flake = part(new THREE.BoxGeometry(0.37, 0.35, 0.04), ink, { outline: 0 });
    flake.position.set(px, py, -0.83);
    flakes.push({ mesh: flake, y: py, wait: hash2(i, 77) * 0.6 });
    group.add(name, flake);
  }
  let peeled = 0;
  return {
    group,
    update() {
      peeled = G.goalLit ? Math.min(1, peeled + PEEL) : 0;
      for (const { mesh, y: y0, wait } of flakes) {
        const k = clamp((peeled - wait) / 0.4, 0, 1);
        mesh.visible = k < 1;
        mesh.position.y = y0 - k * k * 1.6;
        mesh.rotation.z = k * 1.4;
        mesh.scale.setScalar(1 - k * 0.7);
      }
    },
  };
}

// 雪簷：木架上積著厚雪，快垮時會抖
function snowLedge(width) {
  const g = new THREE.Group();
  const snow = part(new THREE.BoxGeometry(width, 0.34, 1.3), toonMat('#f2f7fb', { emissive: new THREE.Color('#5a74a8'), emissiveIntensity: 0.16 }));
  snow.position.y = -0.17;
  const wood = part(new THREE.BoxGeometry(width - 0.3, 0.14, 1), toonMat('#5a4334'));
  wood.position.y = -0.41;
  g.add(snow, wood);
  for (let i = 0; i < 5; i++) {
    const icicle = part(new THREE.ConeGeometry(0.08, 0.3 + hash2(i, 3) * 0.3, 5), toonMat('#cfe8f8'), { outline: 0 });
    icicle.rotation.x = Math.PI;
    icicle.position.set((i / 4 - 0.5) * (width - 0.4), -0.6, 0.45);
    g.add(icicle);
  }
  return g;
}

export default {
  water: true, // 不畫坑壁：崖下是雲海
  platform: snowLedge,
  backdrop: createSummit,
  tone: { fog: [40, 190], rim: '#b8d0f8', heroRim: '#dce8ff', rimStrength: 0.42, heroRimStrength: 1, ambient: { color: '#8098d0', intensity: 0.2 }, grade: { low: [0.9, 0.97, 1.12], high: [1.03, 1, 0.97], saturation: 0.12 } },
  soil: { grass: '#c8d4e8', dry: '#b8c6de', earth: '#6a7690', wall: rockTexture, mist: true, face: new THREE.Color(1.7, 1.75, 1.85), fringe: { base: '#a4b4cc', light: '#d8e4f4', dark: '#7488a4', edge: '#f0f6ff' } },
  warmLamps: true,
  zones: [{ name: '雪嶺', from: 0, to: Infinity, maple: 0, pine: 0.35, bare: 0.35, leaves: [1], ground: '#dfe8f2', hills: ['#8d9fb4', '#9eb0c4', '#7d90a8'] }],
  moods: [
    beforeDawn(20),
    beforeDawn(130, { sky: ['#050a1a', '#0b1530', '#162446', '#26385e', '#3a4c70'], fog: '#2a3e64' }),
    beforeDawn(200, { sky: ['#081026', '#142040', '#28365c', '#4c4c6c', '#7c6068'], fog: '#3a4666', backdrop: '#8c9ac4', hemiI: 0.56 }),
  ],
  dawn: beforeDawn(0, { sky: ['#3a5e9c', '#7088b8', '#d89c90', '#f8a868', '#ffcc88'], fog: '#c08c84', hemi: '#c4c8ec', bounce: '#c09a78', hemiI: 1.25, sun: '#ffc880', sunI: 2.9, rim: '#ffd9a0', disc: '#fff4d8', backdrop: '#ffd2a4', lantern: 0.3 }),
  flora: () => {}, // 雪松由 slope.js 種
  sets: [], chasms: [], fields: [], groves: [], stream: null,
  goal: makeStele,
};
