// ===== 可以斬斷的繩索與箭：吊橋、懸木、船纜、敵船鉤索。規則在 js/ropes.js、js/archer.js =====
// 能斬的繩索一律綁朱紅布條並輕輕晃動，和背景裝飾的繩索分得開。
import * as THREE from 'three';
import { part, toonMat } from './toon.js';
import { disposeTree, wx, wy } from './util.js';
import { SetKit } from './sets/kit.js';
import { buildLamp } from './lamps.js';

const Z = 0.25;
const ROPE_R = 0.075;
const RIBBON = { w: 0.52, h: 0.26, gap: 0.85 };
const POST_GAP = 0.75; // 木柱離繩索多遠，兩者才不會黏成一根
const ARROW_POOL = 10;
const HOOK_REACH = { x: 5, y: 3.5 }; // 鉤索往船外、往上拉多遠（格）

const mats = {
  rope: () => toonMat('#c8a868'),
  ribbon: () => toonMat('#d8301e', { emissive: new THREE.Color('#a01808'), emissiveIntensity: 0.9 }),
  wood: () => toonMat('#6e4e32'),
  iron: () => toonMat('#44444c'),
};

// 兩點之間的一段圓柱
function bar(from, to, r, mat) {
  const length = from.distanceTo(to);
  const mesh = part(new THREE.CylinderGeometry(r, r, length, 8), mat, { outline: 0.012 });
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  return mesh;
}

// 綁著紅布條的繩索；原點在可斬範圍的中央
function cuttable(rope, from, to) {
  const g = new THREE.Group();
  g.add(bar(from, to, ROPE_R, mats.rope()));
  const ribbon = mats.ribbon();
  const n = Math.max(1, Math.floor(rope.box.h / TILE / RIBBON.gap));
  for (let i = 0; i < n; i++) {
    const m = part(new THREE.BoxGeometry(RIBBON.w, RIBBON.h, 0.1), ribbon, { outline: 0.01 });
    const y = (i - (n - 1) / 2) * RIBBON.gap;
    m.position.set(lerp(from.x, to.x, (y - from.y) / (to.y - from.y)), y, 0.08);
    m.rotation.z = i % 2 ? 0.4 : -0.4;
    g.add(m);
  }
  g.position.set(wx(rope.box.x + rope.box.w / 2), wy(rope.box.y + rope.box.h / 2), Z);
  return g;
}

const upright = (rope) => {
  const half = rope.box.h / TILE / 2;
  return cuttable(rope, new THREE.Vector3(0, -half, 0), new THREE.Vector3(0, half, 0));
};

// 從斬索頂端連到它吊著的東西：一眼看出斬了會動到什麼
const link = (rope, to) => bar(new THREE.Vector3(wx(rope.box.x + rope.box.w / 2), wy(rope.box.y), 0), to, ROPE_R, mats.rope());

const post = (x, y0, y1) => bar(new THREE.Vector3(x, y0, -0.3), new THREE.Vector3(x, y1, -0.3), 0.12, mats.wood());

// 吊橋：一片片橋板釘在兩道縱樑上，立起來時看得出是橋
const BOARDS = ['#7a6450', '#6c5745', '#857059'];
function bridgeDeck(length) {
  const kit = new SetKit();
  for (let i = 0; i < length * 2; i++) kit.box(0.4, 0.12, 1.4, BOARDS[Math.floor(hash2(71, i) * 3)], [i / 2 + 0.25, -0.06, 0]);
  for (const z of [-0.72, 0.72]) kit.box(length, 0.24, 0.14, '#40322a', [length / 2, -0.08, z]);
  kit.box(length, 0.16, 0.2, '#40322a', [length / 2, -0.2, 0]);
  for (const x of [0.12, length / 2, length - 0.12]) kit.box(0.2, 0.3, 1.66, '#3c3d45', [x, -0.1, 0]);
  return kit.build();
}

// 懸木：帶樹節的粗原木，兩端是年輪，包著鐵箍
function trunk(w) {
  const kit = new SetKit();
  kit.cyl(0.42, 0.42, w, '#6b5240', [0, 0, 0], [0, 0, Math.PI / 2], 14);
  for (let i = 0; i < 9; i++) kit.beam([-w / 2 + 0.1, Math.cos(i * 0.7) * 0.41, Math.sin(i * 0.7) * 0.41], [w / 2 - 0.1, Math.cos(i * 0.7 + 0.12) * 0.41, Math.sin(i * 0.7 + 0.12) * 0.41], 0.025, '#4c3a2e', 4);
  for (const s of [-1, 1]) {
    kit.cyl(0.46, 0.46, 0.16, '#55555e', [s * w * 0.36, 0, 0], [0, 0, Math.PI / 2], 14);
    [[0.38, '#c0a27c', 0.01], [0.26, '#a58660', 0.02], [0.13, '#c0a27c', 0.03]].forEach(([r, color, out]) => kit.cyl(r, r, 0.03, color, [s * (w / 2 + out), 0, 0], [0, 0, Math.PI / 2], 14));
  }
  return kit.build();
}

function buildBridge(rope, group) {
  const [x0, x1] = rope.span;
  const floor = wy(GROUND_TOP * TILE);
  const hinge = new THREE.Group();
  hinge.position.set(x0, floor, -0.2);
  hinge.add(bridgeDeck(x1 - x0 + 1));
  group.add(hinge);
  const line = rope.box ? upright(rope) : null;
  const tie = line ? link(rope, new THREE.Vector3(x0 + 0.6, floor + (x1 - x0 + 1) * 0.92, -0.2)) : null;
  if (line) group.add(line, tie, post(wx(rope.box.x) - POST_GAP, floor, floor + 3.2));
  return (t) => {
    const k = rope.cut ? Math.min(1, rope.t / ROPE.bridgeFall) : 0;
    hinge.rotation.z = (Math.PI / 2) * 0.96 * (1 - k * k);
    if (!line) return;
    tie.visible = !rope.cut;
    sway(line, rope, t);
  };
}

function buildLog(rope, group) {
  const w = rope.w / TILE;
  const log = trunk(w);
  const line = upright(rope);
  const beamY = wy(rope.hang * TILE) + 1;
  const hangers = [0.12, 0.88].map((k) => bar(new THREE.Vector3(wx(rope.x0) + w * k, beamY - 1, 0), new THREE.Vector3(wx(rope.x0) + w * k, beamY, 0), ROPE_R, mats.rope()));
  hangers.push(link(rope, new THREE.Vector3(wx(rope.x0) + w * 0.12, beamY, 0)));
  group.add(log, line, ...hangers);
  return (t) => {
    log.position.set(wx(rope.x0) + w / 2, wy(rope.logY + ROPE.logH / 2), 0);
    hangers.forEach((h) => { h.visible = !rope.cut; });
    sway(line, rope, t);
  };
}

function buildBoat(rope, group) {
  const line = upright(rope);
  const deck = wy(GROUND_TOP * TILE);
  const mast = wx(rope.box.x) + POST_GAP + 0.4;
  const tie = link(rope, new THREE.Vector3(mast, deck + 4.6, -0.3));
  group.add(line, tie, post(mast, deck, deck + 4.7));
  return (t) => {
    tie.visible = !rope.cut;
    sway(line, rope, t);
  };
}

function buildHook(rope, group) {
  const half = rope.box.h / TILE / 2;
  const line = cuttable(rope, new THREE.Vector3(0, -half, 0), new THREE.Vector3(rope.side * HOOK_REACH.x * 0.2, half, 0));
  const top = new THREE.Vector3(line.position.x + rope.side * HOOK_REACH.x * 0.2, line.position.y + half, Z);
  const far = new THREE.Vector3(line.position.x + rope.side * HOOK_REACH.x, top.y + HOOK_REACH.y, Z - 1.5);
  const iron = part(new THREE.TorusGeometry(0.22, 0.06, 6, 12, Math.PI * 1.4), mats.iron());
  iron.position.set(line.position.x, line.position.y - half, Z);
  const reach = new THREE.Group();
  reach.add(bar(top, far, ROPE_R, mats.rope()), line, iron);
  group.add(reach);
  return (t) => {
    // 從船外飛進來勾住；斬斷後往外抽走
    const k = rope.cut ? Math.min(1, rope.t / HOOK.fly) : 1 - Math.min(1, rope.t / HOOK.fly);
    reach.position.set(rope.side * k * 6, k * 3, 0);
    reach.visible = !(rope.cut && k >= 1);
    if (!rope.cut) line.rotation.z = Math.sin(t * 0.12 + rope.x) * 0.04;
  };
}

function sway(line, rope, t) {
  line.visible = !rope.cut;
  line.rotation.z = Math.sin(t * 0.06 + rope.x) * 0.05;
}

// 吊燈（lamps.js）：回傳的 light 是它自己的光源
const buildLampRope = (rope, group) => buildLamp(rope, group, { line: upright(rope), link, hanger: (a, b) => bar(a, b, ROPE_R, mats.rope()) });

const BUILDERS = { lamp: buildLampRope, bridge: buildBridge, log: buildLog, boat: buildBoat, hook: buildHook };

function createArrows(scene) {
  const shaft = toonMat('#e8dcc0', { emissive: new THREE.Color('#8a7040'), emissiveIntensity: 0.6 });
  const tip = toonMat('#d8301e', { emissive: new THREE.Color('#ff5030'), emissiveIntensity: 1.4 });
  const pool = Array.from({ length: ARROW_POOL }, () => {
    const g = new THREE.Group();
    const body = part(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6), shaft, { outline: 0.012 });
    body.rotation.z = Math.PI / 2;
    const head = part(new THREE.ConeGeometry(0.16, 0.36, 6), tip, { outline: 0.012 });
    head.rotation.z = -Math.PI / 2;
    head.position.x = 0.6;
    g.add(body, head);
    g.visible = false;
    scene.add(g);
    return g;
  });
  return (glows) => {
    pool.forEach((g, i) => {
      const s = G.arrows[i];
      g.visible = !!s;
      if (!s) return;
      const x = s.x + s.w / 2;
      const y = s.y + s.h / 2;
      g.position.set(wx(x), wy(y), Z);
      g.rotation.z = Math.atan2(-s.vy, s.vx);
      const rgb = s.reflected ? '255,240,190' : '255,70,40';
      // 亮色拖尾：夜色裡也看得出飛行方向
      for (let k = 0; k < 4; k++) glows.add(x - s.vx * k * 2, y - s.vy * k * 2, Z, 7 - k, rgb, 0.7 - k * 0.15);
    });
  };
}

export function createRopes(scene) {
  const views = new Map();
  const drawArrows = createArrows(scene);
  const lights = [];
  function update(t, glows) {
    for (const rope of G.ropes) {
      if (!views.has(rope)) {
        const group = new THREE.Group();
        scene.add(group);
        const view = BUILDERS[rope.type](rope, group);
        views.set(rope, { group, light: view.light, update: view.update || view });
      }
      views.get(rope).update(t, glows);
    }
    for (const [rope, { group }] of views) {
      if (G.ropes.includes(rope)) continue;
      scene.remove(group);
      disposeTree(group);
      views.delete(rope);
    }
    lights.length = 0;
    for (const { light } of views.values()) if (light) lights.push(light);
    drawArrows(glows);
  }
  return { update, lights };
}
