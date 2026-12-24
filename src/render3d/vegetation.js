// ===== 植被：草叢、彼岸花、楓樹／銀杏、松、竹林、金色稻田、山石、前景枝葉（全部隨風擺動） =====
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { grassBladeTexture, flowerTexture, leafTexture, bambooLeafTexture } from './textures.js';
import { addWind, inkWash, toonGradient } from './toon.js';
import { buildMapleTrees, buildPines, buildBareTrees, instanced, leafCards, leafCardMaterial } from './trees.js';
import { zoneAt } from './zones.js';
import { behindSets } from './sets/index.js';
import { inStream } from './sets/stream.js';
import { bankY, groundAt, nearPit, pits, FALL, RIM_Z } from './pits.js';

const AUTUMN = ['#d2452a', '#e06a2c', '#e8903a', '#f0b84a', '#e8cf5a', '#c8402a', '#a8321e'];

// 可玩平面後方的樹冠：降低彩度與明度並混一點暮色霧氣，最鮮豔的橘紅留給前景；
// 銅錢（金）、朱紅方塊與角色才不會被滿版的高彩度樹冠吃掉
const BACK_TREE = { sat: 0.82, light: 0.9, haze: new THREE.Color('#d8b890'), hazeMix: 0.1 };
const hsl = { h: 0, s: 0, l: 0 };
function backTreeColor(hex) {
  const c = new THREE.Color(hex);
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s * BACK_TREE.sat, hsl.l * BACK_TREE.light);
  return `#${c.lerp(BACK_TREE.haze, BACK_TREE.hazeMix).getHexString()}`;
}

const tintA = new THREE.Color();
const tintB = new THREE.Color();
const tinted = (hex, by) => `#${tintA.set(hex).multiply(tintB.set(by)).getHexString()}`;

// 交叉的兩片面（從任何角度看都有體積），底部在 y = 0
function crossQuad(w, h) {
  const a = new THREE.PlaneGeometry(w, h);
  a.translate(0, h / 2, 0);
  const b = a.clone();
  a.rotateY(Math.PI / 4);
  b.rotateY(-Math.PI / 4);
  return mergeGeometries([a, b]);
}

// 坑後緣的矮草：蓋住斷口的稜線；比可玩地面的草暗、矮，才不會像可以踩的路面
const RIM_TUFTS = 3;
function rimGrass(grass) {
  for (const p of pits()) {
    for (let i = 0; i < (p.x1 - p.x0) * RIM_TUFTS; i++) {
      const x = p.x0 + (i + hash2(i, 321)) / RIM_TUFTS;
      const z = RIM_Z - 0.05 - hash2(321, i) * 0.7;
      if (Math.abs(x - FALL.x) < FALL.half + 0.35) continue;
      grass.push({ x, y: groundAt(x, z) - 0.1, z, s: 0.42 + hash2(i, 322) * 0.2, ry: hash2(i, 323) * 3, color: tinted('#b8a888', zoneAt(x).ground) });
    }
  }
}

// 溪邊的石頭：水在石間流過，收窄處與坑緣缺口才接得自然
function streamRocks(list) {
  for (let i = 0; i < 22; i++) {
    const z = RIM_Z - 0.35 - (i / 22) ** 1.3 * 13;
    const side = i % 2 ? 1 : -1;
    let x = FALL.x;
    while (inStream(x, z, 0.12) && Math.abs(x - FALL.x) < 12) x += side * 0.15;
    const s = 0.26 + hash2(i, 331) * 0.34;
    list.push({ x: x + side * s * 0.4, y: groundAt(x, z) + 0.04, z, s, sy: s * 0.7, ry: hash2(331, i) * 3, color: hash2(i, 332) < 0.5 ? '#7a7c74' : '#6c7a64' });
  }
}

// 地面上的草叢與花（依關卡地形）
function groundFlora(group, tops) {
  const grass = [];
  const flowers = [];
  tops.forEach((top, x) => {
    if (top < 0) return;
    const y = LH - top;
    const zone = zoneAt(x);
    for (let k = 0; k < 5; k++) {
      const front = k === 4;
      grass.push({
        x: x + hash2(x, k) * 1.0, y: y - 0.02,
        z: front ? 0.34 + hash2(k, x) * 0.12 : -1.35 + hash2(k, x) * 1.05,
        s: front ? 0.45 : 0.7 + hash2(x + k, 5) * 0.5, ry: hash2(x, k + 9) * 3,
        color: tinted(hash2(x, k + 3) < 0.25 ? '#e8d880' : '#ffffff', zone.ground),
      });
    }
    if (hash2(x, 77) < 0.28 + zone.bare * 0.5) flowers.push({ x: x + hash2(x, 78), y: y - 0.02, z: -1.2 + hash2(78, x) * 0.6, s: 0.55 });
  });
  rimGrass(grass);
  const grassMat = addWind(new THREE.MeshLambertMaterial({ map: grassBladeTexture(), alphaTest: 0.4, side: THREE.DoubleSide }), 0.16, 1.6);
  group.add(instanced(crossQuad(0.9, 0.6), grassMat, grass, false));
  const flowerMat = addWind(new THREE.MeshLambertMaterial({ map: flowerTexture(), alphaTest: 0.4, side: THREE.DoubleSide, emissive: '#3a0a06' }), 0.12, 1.6);
  group.add(instanced(crossQuad(0.6, 0.6), flowerMat, flowers, false));
}

// 楓樹／銀杏：樹幹、分枝、內層樹冠＋楓葉卡片（見 trees.js）
function trees(group) {
  buildMapleTrees(group, (k) => backTreeColor(AUTUMN[k]));
}

// 竹林：平時零星幾叢，竹海段（四）種成一大片；竹節與竹葉分開繪製
const BAMBOO_CLUMPS = 9;
const GROVE = { from: 97, to: 135, clumps: 30 };
function bamboo(group) {
  const clumps = [];
  for (let g = 0; g < BAMBOO_CLUMPS; g++) clumps.push([8 + g * (level.width / BAMBOO_CLUMPS) + hash2(g, 41) * 6, -6.5 - hash2(41, g) * 4, 5]);
  for (let g = 0; g < GROVE.clumps; g++) {
    const deep = g % 4 !== 0;
    clumps.push([GROVE.from + (g + hash2(g, 44)) * ((GROVE.to - GROVE.from) / GROVE.clumps), deep ? -14 - hash2(44, g) * 11 : -7 - hash2(44, g) * 3, deep ? 9 : 5]);
  }
  const stalks = [];
  const joints = [];
  const leaves = [];
  clumps.forEach(([gx, gz0, count], g) => {
    const zone = zoneAt(gx);
    if (zone.bare >= 0.5) return;
    const gz = behindSets(gx, gz0, 1);
    if (inStream(gx, gz, 2)) return;
    for (let k = 0; k < count; k++) {
      const x = gx + (hash2(g, k) - 0.5) * (count > 5 ? 3.6 : 2);
      const z = gz + (hash2(k, g) - 0.5) * 1.6;
      const h = 9 + hash2(g + k, 42) * 5;
      const rz = (hash2(k, g + 43) - 0.5) * 0.1;
      const color = ['#86ac4c', '#7a9c48', '#9ab458'][(g + k) % 3];
      stalks.push({ x, y: bankY(x, z), z, sx: 1, sy: h, sz: 1, rz, color });
      for (let j = 1; j < 9; j++) joints.push({ x: x - Math.sin(rz) * h * (j / 9), y: bankY(x, z) + h * (j / 9), z, s: 1, rz, color: '#c8cc84' });
      for (let j = 0; j < 9; j++) {
        const up = 0.42 + j * 0.065;
        leaves.push({
          x: x - Math.sin(rz) * h * up + (hash2(j, k + g) - 0.5) * 1.1, y: bankY(x, z) + h * up, z: z + (hash2(g, j) - 0.5) * 0.9,
          s: 1.15 + hash2(j, k) * 0.6, ry: hash2(j, g + k) * 6, rz: (hash2(k, j) - 0.5) * 0.5, color: ['#7c9c40', '#8eac4a', '#6a8a38'][(j + k) % 3],
        });
      }
    }
  });
  const stalkGeo = new THREE.CylinderGeometry(0.055, 0.085, 1, 7);
  stalkGeo.translate(0, 0.5, 0);
  const toonMat = (extra) => new THREE.MeshToonMaterial({ gradientMap: toonGradient(), ...extra });
  group.add(instanced(stalkGeo, inkWash(toonMat({})), stalks, true));
  group.add(instanced(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 7), toonMat({}), joints, false));
  group.add(instanced(new THREE.PlaneGeometry(1, 1), addWind(toonMat({ map: bambooLeafTexture(), alphaTest: 0.45, side: THREE.DoubleSide }), 0.08, 1), leaves, true));
}

// 金色稻田與芒草：各段遠處地坪上成片的長草；農舍段是稻田，其餘段落顏色隨之改變
const FIELDS = [
  { x: 1, w: 16, z: -14, color: '#f0c860' }, { x: 19, w: 15, z: -13.5, color: '#f4cc64' }, { x: 33, w: 13, z: -14.5, color: '#ecc058' },
  { x: 49, w: 8, z: -13, color: '#d8c890' }, { x: 70, w: 5, z: -12, color: '#d8c080' }, { x: 98, w: 10, z: -12, color: '#a8b060' },
  { x: 122, w: 11, z: -13, color: '#b0b068' }, { x: 134, w: 18, z: -11, color: '#a89080' }, { x: 155, w: 10, z: -12, color: '#b07860' }, { x: 182, w: 14, z: -11, color: '#b07860' },
];
const STALKS_PER_UNIT = 15;
function ricePaddies(group) {
  const stalks = [];
  FIELDS.forEach((f, p) => {
    for (let i = 0; i < f.w * STALKS_PER_UNIT; i++) {
      const x = f.x + hash2(i, p) * f.w;
      const z = f.z - hash2(p, i) * 5;
      if (inStream(x, z, 0.6)) continue;
      stalks.push({ x, y: bankY(x, z), z, s: 0.9 + hash2(i, p + 1) * 0.4, ry: hash2(i, 52) * 3, color: f.color });
    }
  });
  const mat = addWind(new THREE.MeshLambertMaterial({ map: grassBladeTexture(), alphaTest: 0.4, side: THREE.DoubleSide }), 0.2, 1.4);
  group.add(instanced(crossQuad(0.8, 0.9), mat, stalks, false));
}

// 岩石：細分的多面體加上多層雜訊起伏，底部壓平；面片保留硬邊（flatShading），像刀削的山石
const ROCK_DETAIL = 2;
function rockGeometry() {
  const geo = new THREE.IcosahedronGeometry(1, ROCK_DETAIL);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * 3.1 + v.y * 1.7) * 0.12 + Math.sin(v.z * 4.3 - v.x * 2.2) * 0.08 + Math.sin(v.y * 7.0 + v.z * 5.0) * 0.04;
    v.multiplyScalar(1 + n);
    if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.2;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function rocks(group) {
  const list = [];
  for (let i = 0; i < 40; i++) {
    const x = hash2(i, 61) * level.width;
    const z = -3 - hash2(61, i) * 12;
    if (inStream(x, z, 0.4) || nearPit(x, 1)) continue; // 坑緣中央不放大石，免得像落腳點
    list.push({
      x, y: bankY(x, z) + 0.2, z, s: 0.4 + hash2(i, 62) * 0.8,
      sy: 0.3 + hash2(i, 63) * 0.4, ry: hash2(i, 64) * 3, color: hash2(i, 65) < 0.5 ? '#8a8a7c' : '#7a8a68',
    });
  }
  streamRocks(list);
  group.add(instanced(rockGeometry(), new THREE.MeshLambertMaterial({ flatShading: true }), list, true));
}

// 前景：鏡頭前方失焦的枝葉（移軸景深會將其模糊），顏色跟著各段的樹種
const FOREGROUND_COUNT = 18;
const FOREGROUND_CLEAR = 3;
function foreground(group) {
  const cards = [];
  for (let i = 0; i < FOREGROUND_COUNT; i++) {
    const x = (i + hash2(i, 71)) * (level.width / FOREGROUND_COUNT);
    const zone = zoneAt(x);
    if (hash2(i, 77) > 0.35 + zone.maple) continue;
    const low = hash2(i, 72) < 0.6;
    if (low && nearPit(x, FOREGROUND_CLEAR)) continue; // 不擋坑口：起跳點與落點要看得清楚
    const center = { x, y: low ? -1.6 + hash2(71, i) : 16 + hash2(73, i) * 2, z: 8 + hash2(i, 74) * 3, s: 1.3 + hash2(i, 75) };
    cards.push(...leafCards(center, AUTUMN[zone.leaves[i % zone.leaves.length]], i * 13 + 900, 40, 1));
  }
  group.add(instanced(new THREE.PlaneGeometry(1, 1), leafCardMaterial(), cards, false));
}

// 落葉：土坡頂面平鋪的楓葉，顏色深淺不一；只鋪在草叢後方與縫隙，不擋住角色腳下的判讀
const LITTER_PER_COLUMN = 4;
function leafLitter(group, tops) {
  const list = [];
  tops.forEach((top, x) => {
    if (top < 0) return;
    const zone = zoneAt(x);
    for (let k = 0; k < LITTER_PER_COLUMN; k++) {
      list.push({
        x: x + hash2(x, k + 40), y: LH - top + 0.015 + k * 0.002, z: -1.35 + hash2(k + 40, x) * 1.5,
        rx: -Math.PI / 2, rz: hash2(x, k + 41) * 6.3, s: 0.22 + hash2(k + 41, x) * 0.14,
        color: AUTUMN[zone.leaves[Math.floor(hash2(x, k + 42) * zone.leaves.length)]],
      });
    }
  });
  const mat = new THREE.MeshLambertMaterial({ map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide });
  const mesh = instanced(new THREE.PlaneGeometry(1, 1), mat, list, false);
  group.add(mesh);
}

export function createVegetation(scene, tops) {
  const group = new THREE.Group();
  groundFlora(group, tops);
  leafLitter(group, tops);
  trees(group);
  buildPines(group);
  buildBareTrees(group);
  bamboo(group);
  ricePaddies(group);
  rocks(group);
  foreground(group);
  scene.add(group);
}
