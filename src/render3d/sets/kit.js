// ===== 佈景工具：把許多部件（樑柱、屋頂、石塊）併成一個網格，頂點著色＋墨線，一組佈景只需幾次繪製 =====
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonMat, outlineMat, lineGeometry, inkWash } from '../toon.js';

const LINE = 0.0085; // 佈景墨線：比角色細，角色才是主角
const BOX_BEVEL = 0.045;
const TILE_GAP = 0.34; // 瓦壟間距

let washMat = null;
// 佈景共用材質：分階明暗＋水墨暈染（近看有筆觸般的濃淡，不是一整片平塗）
function setMaterial() {
  if (washMat) return washMat;
  washMat = inkWash(toonMat('#ffffff', { vertexColors: true, side: THREE.DoubleSide }));
  washMat.userData.shared = true;
  return washMat;
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const V = (a) => new THREE.Vector3(...a);

const STRAW = ['#a8823e', '#8c6a34', '#b89450']; // 茅草梗的顏色

export class SetKit {
  // haze：空氣感 { color, mix }，顏色往霧色混一點，佈景退到角色後面
  constructor(haze = null) {
    this.haze = haze;
    this.parts = [];
    this.glows = new Map(); // 發光色 → 幾何（窗、燈）
    this.base = new THREE.Matrix4();
  }

  // 之後加入的部件都以 (x, y, z) 為原點、繞 y 轉 ry、放大 s
  at(x, y, z, ry = 0, s = 1) {
    this.base.compose(new THREE.Vector3(x, y, z), tmpQ.setFromEuler(tmpE.set(0, ry, 0)).clone(), new THREE.Vector3(s, s, s));
    return this;
  }

  add(geo, color, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], { glow = false } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    tmpM.compose(new THREE.Vector3(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(tmpM.premultiply(this.base));
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    if (glow) {
      this.glows.set(color, [...(this.glows.get(color) || []), g]);
      return this;
    }
    const n = g.attributes.position.count;
    const c = new THREE.Color(color);
    // 同色部件之間略有深淺，木板、石塊才不會連成一片
    c.offsetHSL(0, 0, (hash2(this.parts.length, 17) - 0.5) * 0.035);
    if (this.haze) c.lerp(new THREE.Color(this.haze.color), this.haze.mix);
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(g);
    return this;
  }

  box(w, h, d, color, pos, rot, opts) {
    const r = Math.min(BOX_BEVEL, w / 3, h / 3, d / 3);
    return this.add(new RoundedBoxGeometry(w, h, d, 1, r), color, pos, rot, opts);
  }

  cyl(rTop, rBottom, h, color, pos, rot, seg = 10) {
    return this.add(new THREE.CylinderGeometry(rTop, rBottom, h, seg), color, pos, rot);
  }

  // 兩點之間的圓木
  beam(a, b, r, color, seg = 6) {
    const from = V(a);
    const dir = V(b).sub(from);
    const len = dir.length();
    const g = new THREE.CylinderGeometry(r * 0.9, r, len, seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    const mid = V(a).add(V(b)).multiplyScalar(0.5);
    return this.add(g, color, mid.toArray());
  }

  // 沿曲線的管（繩索、彎角、枝幹），半徑由粗到細
  tube(points, r0, r1, color, seg = 6, steps = 12) {
    const curve = new THREE.CatmullRomCurve3(points.map(V));
    const g = new THREE.TubeGeometry(curve, steps, 1, seg);
    const pos = g.attributes.position;
    const p = new THREE.Vector3();
    const c = new THREE.Vector3();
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
    return this.add(g, color);
  }

  // 旋轉體（鼎、甕、石柱礎）：profile 為 [半徑, 高度]
  lathe(profile, color, pos, seg = 16) {
    return this.add(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg), color, pos);
  }

  rock(r, color, pos, seed = 1, flat = 0.75) {
    const g = new THREE.IcosahedronGeometry(r, 1);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = 1 + Math.sin(v.x * 3.7 / r + seed) * 0.13 + Math.sin(v.y * 4.9 / r + v.z * 3.1 / r + seed * 2) * 0.12;
      p.setXYZ(i, v.x * n, v.y * n * flat, v.z * n);
    }
    g.computeVertexNormals();
    return this.add(g, color, pos, [0, seed, 0]);
  }

  // 雙坡屋頂：坡面內凹、屋角起翹，鋪瓦壟並收脊；thatch 為茅草頂（外凸、無瓦壟）
  roof(w, d, h, color, pos, { curl = 0.35, thatch = false, ridge = color, ribs = !thatch, straw = STRAW } = {}) {
    const height = (v) => (thatch ? h * (1 - v ** 1.6) : h * (1 - v) ** 1.45);
    const at = (u, v, side) => [u * (w / 2) * (1 + 0.05 * v), height(v) + curl * Math.abs(u) ** 5 * v * v, side * v * (d / 2)];
    const [px, py, pz] = pos;
    for (const side of [1, -1]) {
      this.add(slab((u, v) => at(u, v, side), thatch ? 0.32 : 0.12, side), color, pos);
      if (thatch) this.thatchStrands(at, side, w, pos, straw);
      if (!ribs) continue;
      const n = Math.round(w / TILE_GAP);
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * 2 - 1;
        const line = [0, 0.33, 0.66, 1].map((v) => { const [x, y, z] = at(u, v, side); return [x + px, y + py + 0.03, z + pz]; });
        this.tube(line, 0.05, 0.055, color, 4, 5);
      }
    }
    if (thatch) {
      this.beam([px - w / 2, py + h + 0.04, pz], [px + w / 2, py + h + 0.04, pz], 0.16, ridge, 7);
      return this;
    }
    this.tube([[px - w / 2 - 0.12, py + h + curl * 0.8, pz], [px - w * 0.36, py + h + 0.1, pz], [px, py + h + 0.06, pz], [px + w * 0.36, py + h + 0.1, pz], [px + w / 2 + 0.12, py + h + curl * 0.8, pz]], 0.1, 0.1, ridge, 6, 14);
    return this;
  }

  // 茅草：一束束草梗順著坡面垂下，屋簷長短不齊
  thatchStrands(at, side, w, [px, py, pz], straw) {
    const n = Math.round(w / 0.24);
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1;
      const line = [0.05, 0.4, 0.75, 1.02 + hash2(i, 12) * 0.05].map((v) => { const [x, y, z] = at(u, v, side); return [x + px + (hash2(i, v * 9) - 0.5) * 0.08, y + py + 0.015, z + pz]; });
      this.tube(line, 0.05, 0.075, straw[Math.floor(hash2(i, 13) * 3)], 4, 5);
    }
  }

  // 四角攢尖頂（亭、石燈籠）：四面坡、角翹起、中央寶頂
  hip(size, h, color, pos, { curl = 0.3, ribs = true, knob = color } = {}) {
    const [px, py, pz] = pos;
    const at = (u, v) => [u * v * (size / 2), h * (1 - v) ** 1.4 + curl * Math.abs(u) ** 4 * v * v, v * (size / 2)];
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      this.add(slab(at, 0.1 * Math.min(1, size), 1), color, pos, [0, a, 0]);
      if (!ribs) continue;
      const turn = ([x, y, z]) => [x * Math.cos(a) + z * Math.sin(a) + px, y + py + 0.03, -x * Math.sin(a) + z * Math.cos(a) + pz];
      const n = Math.round(size / TILE_GAP / 1.4);
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * 2 - 1;
        this.tube([0.1, 0.4, 0.7, 1].map((v) => turn(at(u, v))), 0.02, i === 0 ? 0.08 : 0.045, color, 4, 5);
      }
    }
    const r = size * 0.05;
    this.lathe([[0, r * 4], [r, r * 2.6], [r * 0.6, r * 1.6], [r * 1.5, r * 0.6], [r * 0.9, -r]], knob, [px, py + h, pz], 8);
    return this;
  }

  // 併成網格：本體、墨線殼、發光部件
  build() {
    const group = new THREE.Group();
    if (this.parts.length) {
      const geo = mergeGeometries(this.parts);
      const mesh = new THREE.Mesh(geo, setMaterial());
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh, new THREE.Mesh(lineGeometry(geo), outlineMat(LINE)));
    }
    for (const [color, list] of this.glows) {
      group.add(new THREE.Mesh(mergeGeometries(list), new THREE.MeshBasicMaterial({ color })));
    }
    this.parts = [];
    this.glows = new Map();
    return group;
  }
}

// 有厚度的曲面板：fn(u, v) 給上表面座標（u 為 -1～1、v 為 0～1），往下長出厚度
function slab(fn, thick, side) {
  const NU = 12;
  const NV = 5;
  const pos = [];
  const quad = (a, b, c, d) => (side > 0 ? pos.push(...a, ...b, ...c, ...a, ...c, ...d) : pos.push(...a, ...c, ...b, ...a, ...d, ...c));
  const P = (i, j, low) => {
    const [x, y, z] = fn((i / NU) * 2 - 1, j / NV);
    return [x, low ? y - thick : y, z];
  };
  for (let i = 0; i < NU; i++) {
    for (let j = 0; j < NV; j++) {
      quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j));
      quad(P(i + 1, j, true), P(i + 1, j + 1, true), P(i, j + 1, true), P(i, j, true));
    }
    quad(P(i, NV), P(i, NV, true), P(i + 1, NV, true), P(i + 1, NV));
  }
  for (let j = 0; j < NV; j++) {
    quad(P(0, j), P(0, j, true), P(0, j + 1, true), P(0, j + 1));
    quad(P(NU, j + 1), P(NU, j + 1, true), P(NU, j, true), P(NU, j));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}
