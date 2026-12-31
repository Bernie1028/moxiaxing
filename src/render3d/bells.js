// ===== 可以敲響的銅鐘、冰柱與冰簾（灰盒）。規則在 js/bells.js =====
// 鐘還在搖晃就代表敲不響；能敲的鐘繫著朱紅布條，和斬索同一套語彙。
import * as THREE from 'three';
import { part, toonMat } from './toon.js';
import { disposeTree, wx, wy } from './util.js';

const Z = -0.15; // 鐘在主角身後一點，不擋住人
const SWAY = { angle: 0.42, speed: 0.13, fade: 60 }; // 最後 fade 格慢慢停下
const FRAME = { half: 1.15, above: 1.15 }; // 木架半寬、比鐘高多少
const ICICLES_PER_TILE = 2;

const mats = {
  bronze: () => toonMat('#8a6a34'),
  band: () => toonMat('#b8924c'),
  wood: () => toonMat('#4a3226'),
  ribbon: () => toonMat('#d8301e', { emissive: new THREE.Color('#a01808'), emissiveIntensity: 0.9 }),
  ice: () => toonMat('#cfe8f8', { emissive: new THREE.Color('#5a86a8'), emissiveIntensity: 0.5 }),
};

// 鐘身：原點在掛點，往下垂
function bellBody(height) {
  const g = new THREE.Group();
  const outline = [[0.02, 0], [0.42, -0.06], [0.6, -0.3], [0.64, -0.75 * height], [0.78, -height]].map(([r, y]) => new THREE.Vector2(r, y));
  const body = part(new THREE.LatheGeometry(outline, 20), mats.bronze());
  body.material.side = THREE.DoubleSide;
  g.add(body);
  for (const [r, y] of [[0.63, -0.45 * height], [0.77, -0.95 * height]]) {
    const ring = part(new THREE.TorusGeometry(r, 0.05, 6, 22), mats.band(), { outline: 0 });
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    g.add(ring);
  }
  const ribbon = part(new THREE.BoxGeometry(0.3, 0.7, 0.06), mats.ribbon(), { outline: 0.01 });
  ribbon.position.set(0, 0.12, 0.3);
  g.add(ribbon);
  return g;
}

function bellFrame(bottom, top) {
  const g = new THREE.Group();
  const height = top - bottom;
  for (const s of [-1, 1]) {
    const post = part(new THREE.BoxGeometry(0.22, height, 0.22), mats.wood());
    post.position.set(s * FRAME.half, bottom + height / 2, -0.35);
    g.add(post);
  }
  const beam = part(new THREE.BoxGeometry(FRAME.half * 2 + 0.7, 0.26, 0.34), mats.wood());
  beam.position.set(0, top, -0.2);
  g.add(beam);
  return g;
}

// 一排長短不一的冰錐；原點在上緣左端
function icicleRow(width, seed) {
  const g = new THREE.Group();
  const mat = mats.ice();
  const n = width * ICICLES_PER_TILE;
  for (let i = 0; i < n; i++) {
    const length = 0.9 + hash2(seed, i) * 0.6;
    const cone = part(new THREE.ConeGeometry(0.2, length, 6), mat, { outline: 0.012 });
    cone.rotation.x = Math.PI;
    cone.position.set((i + 0.5) / ICICLES_PER_TILE, -length / 2, (hash2(seed + 1, i) - 0.5) * 0.4);
    g.add(cone);
  }
  return g;
}

function curtainWall({ x: [x0, x1], y: [y0, y1] }) {
  const g = new THREE.Group();
  const mat = mats.ice();
  mat.transparent = true;
  mat.opacity = 0.86;
  const height = y1 - y0 + 1;
  const n = (x1 - x0 + 1) * ICICLES_PER_TILE;
  for (let i = 0; i < n; i++) {
    const r = 0.3 + hash2(91, i) * 0.1;
    const column = part(new THREE.CylinderGeometry(r, r * 0.8, height, 7), mat, { outline: 0.014 });
    column.position.set(x0 + (i + 0.5) / ICICLES_PER_TILE, LH - y0 - height / 2, 0.1 + (hash2(92, i) - 0.5) * 0.3);
    g.add(column);
  }
  return g;
}

function buildBell(bell, group) {
  const x = wx(bell.box.x + bell.box.w / 2);
  const bottom = wy(bell.box.y + bell.box.h);
  const top = wy(bell.box.y) + FRAME.above;
  const height = 1.7;
  const frame = bellFrame(bottom, top);
  frame.position.set(x, 0, Z - 0.3);
  const body = bellBody(height);
  body.position.set(x, top - 0.25, Z);
  group.add(frame, body);
  const rows = bell.icicles.map((ice, i) => {
    const row = icicleRow(ice.w / TILE, bell.x + i);
    group.add(row);
    return row;
  });
  const wall = bell.curtain ? curtainWall(bell.curtain) : null;
  if (wall) group.add(wall);

  return (t) => {
    const k = Math.min(1, bell.swing / SWAY.fade);
    body.rotation.z = bell.broken ? 0.9 : bell.dir * Math.sin((t + 6) * SWAY.speed) * SWAY.angle * k;
    if (bell.broken) body.position.set(x + 0.5, bottom + 1.3, Z);
    frame.rotation.z = bell.broken ? 0.12 : 0;
    rows.forEach((row, i) => {
      const ice = bell.icicles[i];
      row.position.set(wx(ice.x), wy(ice.y), Z + 0.2);
      row.scale.y = ice.state === 'hang' ? Math.max(0.05, Math.min(1, ice.t / ICE.regrow)) : 1;
    });
    if (wall) wall.visible = !bell.open;
  };
}

export function createBells(scene) {
  const views = new Map();
  return {
    update(t) {
      for (const bell of G.bells) {
        if (!views.has(bell)) {
          const group = new THREE.Group();
          scene.add(group);
          views.set(bell, { group, update: buildBell(bell, group) });
        }
        views.get(bell).update(t);
      }
      for (const [bell, { group }] of views) {
        if (G.bells.includes(bell)) continue;
        scene.remove(group);
        disposeTree(group);
        views.delete(bell);
      }
    },
  };
}
