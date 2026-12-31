// ===== 浮雲平台：祥雲造型（圓潤雲團＋墨線＋前緣捲雲紋），可站立的頂面平整 =====
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonMat, part } from './toon.js';
import { disposeTree, wx, wy } from './util.js';
import { sceneOf } from './scenes/index.js';

const OUTLINE = 0.011;
const TOP = 0.45; // 模型原點到可站立頂面的距離
// 雲團：x、y、半徑、前後位置；頂端都壓在同一高度，看得出站得住
const PUFFS = [
  [0.3, 0, 0.42, 0], [0.85, 0.02, 0.5, 0.12], [1.5, 0.04, 0.56, 0], [2.15, 0.02, 0.5, 0.12], [2.7, 0, 0.42, 0],
  [0.65, -0.26, 0.36, 0.2], [1.25, -0.34, 0.44, 0.15], [1.9, -0.32, 0.4, 0.2], [2.4, -0.22, 0.32, 0.1], [1.5, 0.02, 0.5, -0.45], [0.8, 0, 0.42, -0.4], [2.2, 0, 0.42, -0.4],
];
const TAIL = [[3.0, -0.12, 0.24], [3.32, -0.16, 0.15], [-0.05, -0.14, 0.24], [-0.36, -0.2, 0.14]];
const CURLS = [[0.62, -0.14, 0.3, 1], [1.5, -0.08, 0.36, -1], [2.36, -0.14, 0.3, 1]];

function bodyGeometry() {
  const ball = (x, y, r, z) => {
    const g = new THREE.SphereGeometry(r, 18, 12);
    g.scale(1, 0.8, 1.15);
    g.translate(x, y, z);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) > TOP - 0.08) pos.setY(i, TOP - 0.08 + (pos.getY(i) - TOP + 0.08) * 0.15);
    return g;
  };
  return mergeGeometries([...PUFFS.map(([x, y, r, z]) => ball(x, y, r, z)), ...TAIL.map(([x, y, r]) => ball(x, y, r, 0))]);
}

// 捲雲紋：貼在雲前緣的螺旋線，尾端拖出一道弧
function curlGeometry([x, y, r, dir]) {
  const pts = [];
  for (let i = 0; i <= 22; i++) {
    const k = i / 22;
    const a = k * Math.PI * 3.1;
    const rr = r * (0.16 + k * 0.84);
    pts.push(new THREE.Vector3(x + Math.cos(a) * rr * dir, y + Math.sin(a) * rr * 0.72, 0.72 - k * 0.1));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.026, 5);
}

export function createClouds(scene) {
  const body = bodyGeometry();
  const curls = mergeGeometries(CURLS.map(curlGeometry));
  const bodyMat = toonMat('#e6e9f2', { emissive: new THREE.Color('#58607c'), emissiveIntensity: 0.45 });
  const curlMat = new THREE.MeshBasicMaterial({ color: '#5a6a94' });
  const groups = new Map();

  function buildCloud() {
    const g = new THREE.Group();
    g.add(part(body, bodyMat, { outline: OUTLINE }), new THREE.Mesh(curls, curlMat));
    return { group: g, cloud: true };
  }
  // 景色可以自帶平台造型（look.platform，原點在板面中央）；沒有就是祥雲
  function build(pl) {
    const { platform } = sceneOf(level);
    const item = platform ? { group: platform(pl.w / TILE), cloud: false } : buildCloud();
    scene.add(item.group);
    return item;
  }
  function remove(item) {
    scene.remove(item.group);
    if (!item.cloud) disposeTree(item.group); // 雲共用同一份幾何，不釋放
  }

  return {
    update(alpha, t, glows) {
      for (const pl of G.platforms) {
        let item = groups.get(pl);
        if (!item) {
          item = build(pl);
          groups.set(pl, item);
        }
        const g = item.group;
        const x = lerp(pl.prevX, pl.x, alpha);
        if (!item.cloud) {
          const shake = pl.worn > 0 && !pl.gone ? Math.sin(t * 1.9) * 0.04 : 0; // 快垮的雪簷會抖
          g.position.set(wx(x + pl.w / 2) + shake, wy(pl.y) + shake * 0.5, 0);
          continue;
        }
        g.position.set(wx(x), wy(pl.y) - TOP + Math.sin(t * 0.05 + pl.phase) * 0.04, 0);
        glows.add(x + pl.w / 2, pl.y + 4, -0.6, 22, '170,200,255', 0.16);
      }
      for (const [pl, item] of groups) {
        if (!G.platforms.includes(pl)) { remove(item); groups.delete(pl); }
      }
    },
  };
}
