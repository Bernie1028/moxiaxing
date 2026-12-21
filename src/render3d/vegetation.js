// ===== 植被：草叢、彼岸花、楓樹／銀杏、松、竹林、金色稻田、山石、前景枝葉（全部隨風擺動） =====
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { grassBladeTexture, flowerTexture, leafTexture } from './textures.js';
import { addWind, toonGradient } from './toon.js';
import { disposeTree } from './util.js';
import { buildMapleTrees } from './trees.js';

const FLOOR_Y = 0.4;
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

// 交叉的兩片面（從任何角度看都有體積），底部在 y = 0
function crossQuad(w, h) {
  const a = new THREE.PlaneGeometry(w, h);
  a.translate(0, h / 2, 0);
  const b = a.clone();
  a.rotateY(Math.PI / 4);
  b.rotateY(-Math.PI / 4);
  return mergeGeometries([a, b]);
}

function scatterInstanced(geo, mat, items, { shadow = false } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
  mesh.count = items.length;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  items.forEach((it, i) => {
    q.setFromEuler(new THREE.Euler(it.rx || 0, it.ry || 0, it.rz || 0));
    m4.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(it.sx || it.s, it.sy || it.s, it.sz || it.s));
    mesh.setMatrixAt(i, m4);
    if (it.color) mesh.setColorAt(i, c.set(it.color));
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  return mesh;
}

// 地面上的草叢與花（依關卡地形）
function groundFlora(group, tops) {
  const grass = [];
  const flowers = [];
  tops.forEach((top, x) => {
    if (top < 0) return;
    const y = LH - top;
    for (let k = 0; k < 5; k++) {
      const front = k === 4;
      grass.push({
        x: x + hash2(x, k) * 1.0, y: y - 0.02,
        z: front ? 0.34 + hash2(k, x) * 0.12 : -1.35 + hash2(k, x) * 1.05,
        s: front ? 0.45 : 0.7 + hash2(x + k, 5) * 0.5, ry: hash2(x, k + 9) * 3,
        color: hash2(x, k + 3) < 0.25 ? '#e8d880' : '#ffffff',
      });
    }
    if (hash2(x, 77) < 0.28) flowers.push({ x: x + hash2(x, 78), y: y - 0.02, z: -1.2 + hash2(78, x) * 0.6, s: 0.55 });
  });
  const grassMat = addWind(new THREE.MeshLambertMaterial({ map: grassBladeTexture(), alphaTest: 0.4, side: THREE.DoubleSide }), 0.16, 1.6);
  group.add(scatterInstanced(crossQuad(0.9, 0.6), grassMat, grass));
  const flowerMat = addWind(new THREE.MeshLambertMaterial({ map: flowerTexture(), alphaTest: 0.4, side: THREE.DoubleSide, emissive: '#3a0a06' }), 0.12, 1.6);
  group.add(scatterInstanced(crossQuad(0.6, 0.6), flowerMat, flowers));
}

// 楓樹／銀杏：樹幹、分枝、內層樹冠＋楓葉卡片（見 trees.js）
function trees(group) {
  buildMapleTrees(group, LW, (k) => backTreeColor(AUTUMN[k]));
}

function pines(group) {
  const cones = [];
  for (let i = 0; i < 16; i++) {
    const x = -10 + (i + hash2(i, 31)) * ((LW + 20) / 16);
    const z = -20 - hash2(31, i) * 10;
    for (let k = 0; k < 3; k++) cones.push({ x, y: FLOOR_Y + 1.5 + k * 1.3, z, sx: 1.6 - k * 0.4, sy: 1.6, sz: 1.6 - k * 0.4 });
  }
  group.add(scatterInstanced(new THREE.ConeGeometry(1, 1.8, 7), new THREE.MeshLambertMaterial({ color: '#4a5a34', flatShading: true }), cones, { shadow: true }));
}

function bamboo(group) {
  const stalks = [];
  const leaves = [];
  for (let g = 0; g < 9; g++) {
    const gx = 8 + g * (LW / 9) + hash2(g, 41) * 6;
    const gz = -6.5 - hash2(41, g) * 4;
    for (let k = 0; k < 5; k++) {
      const x = gx + (hash2(g, k) - 0.5) * 2;
      const z = gz + (hash2(k, g) - 0.5) * 1.4;
      const h = 9 + hash2(g + k, 42) * 5;
      stalks.push({ x, y: FLOOR_Y + h / 2, z, sx: 1, sy: h, sz: 1, rz: (hash2(k, 43) - 0.5) * 0.08 });
      for (let j = 0; j < 7; j++) {
        leaves.push({
          x: x + (hash2(j, k + g) - 0.5) * 1.2, y: FLOOR_Y + h * (0.55 + j * 0.065), z: z + (hash2(g, j) - 0.5) * 0.6,
          s: 0.5, sy: 0.07, sz: 0.16, ry: hash2(j, g) * 6, rz: (hash2(k, j) - 0.5) * 1.2,
        });
      }
    }
  }
  const stalkMat = addWind(new THREE.MeshLambertMaterial({ color: '#86ac4c' }), 0.01, 0.6);
  group.add(scatterInstanced(new THREE.CylinderGeometry(0.07, 0.08, 1, 6), stalkMat, stalks, { shadow: true }));
  group.add(scatterInstanced(new THREE.IcosahedronGeometry(1, 0), addWind(new THREE.MeshLambertMaterial({ color: '#5e8a34', flatShading: true }), 0.08, 1), leaves));
}

// 金色稻田：背景地坪上成片的稻穗
function ricePaddies(group) {
  const stalks = [];
  for (let p = 0; p < 7; p++) {
    const px = 5 + p * (LW / 7);
    const pz = -13 - hash2(p, 51) * 3;
    for (let i = 0; i < 180; i++) {
      stalks.push({ x: px + hash2(i, p) * 14, y: FLOOR_Y, z: pz - hash2(p, i) * 5, s: 0.7 + hash2(i, p + 1) * 0.3, ry: hash2(i, 52) * 3 });
    }
  }
  const mat = addWind(new THREE.MeshLambertMaterial({ map: grassBladeTexture(), alphaTest: 0.4, side: THREE.DoubleSide, color: '#f0c860' }), 0.2, 1.4);
  group.add(scatterInstanced(crossQuad(0.8, 0.9), mat, stalks));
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
    list.push({
      x: hash2(i, 61) * LW, y: FLOOR_Y + 0.2, z: -3 - hash2(61, i) * 12, s: 0.4 + hash2(i, 62) * 0.8,
      sy: 0.3 + hash2(i, 63) * 0.4, ry: hash2(i, 64) * 3, color: hash2(i, 65) < 0.5 ? '#8a8a7c' : '#7a8a68',
    });
  }
  group.add(scatterInstanced(rockGeometry(), new THREE.MeshLambertMaterial({ flatShading: true }), list, { shadow: true }));
}

// 前景：鏡頭前方失焦的大片枝葉（景深會將其模糊）
function foreground(group) {
  const blobs = [];
  for (let i = 0; i < 18; i++) {
    const x = (i + hash2(i, 71)) * (LW / 18);
    const low = hash2(i, 72) < 0.6;
    blobs.push({
      x, y: low ? -1.6 + hash2(71, i) : 16 + hash2(73, i) * 2, z: 8 + hash2(i, 74) * 3,
      s: 1.3 + hash2(i, 75), color: AUTUMN[Math.floor(hash2(i, 76) * AUTUMN.length)],
    });
  }
  const mat = addWind(new THREE.MeshLambertMaterial({ flatShading: true }), 0.05, 1);
  group.add(scatterInstanced(new THREE.IcosahedronGeometry(1, 1), mat, blobs));
}

// 落葉：土坡頂面平鋪的楓葉，顏色深淺不一；只鋪在草叢後方與縫隙，不擋住角色腳下的判讀
const LITTER_PER_COLUMN = 4;
function leafLitter(group, tops) {
  const list = [];
  tops.forEach((top, x) => {
    if (top < 0) return;
    for (let k = 0; k < LITTER_PER_COLUMN; k++) {
      list.push({
        x: x + hash2(x, k + 40), y: LH - top + 0.015 + k * 0.002, z: -1.35 + hash2(k + 40, x) * 1.5,
        rx: -Math.PI / 2, rz: hash2(x, k + 41) * 6.3, s: 0.22 + hash2(k + 41, x) * 0.14,
        color: AUTUMN[Math.floor(hash2(x, k + 42) * AUTUMN.length)],
      });
    }
  });
  const mat = new THREE.MeshLambertMaterial({ map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide });
  const mesh = scatterInstanced(new THREE.PlaneGeometry(1, 1), mat, list);
  mesh.castShadow = false;
  group.add(mesh);
}

export function createVegetation(scene, tops) {
  const group = new THREE.Group();
  groundFlora(group, tops);
  leafLitter(group, tops);
  trees(group);
  pines(group);
  bamboo(group);
  ricePaddies(group);
  rocks(group);
  foreground(group);
  scene.add(group);
  return {
    dispose() {
      scene.remove(group);
      disposeTree(group);
    },
  };
}
