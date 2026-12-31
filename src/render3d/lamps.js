// ===== 斬燈的畫面：吊著的油燈或大火盆、落地的火、墨牆。規則在 js/lamps.js =====
import * as THREE from 'three';
import { part, toonMat } from './toon.js';
import { wx, wy } from './util.js';

const HANG = 5; // 吊燈的繩子往上畫多長（格），上端在畫面外
const FLAME = { count: 7, small: 1.7, big: 4.6, rise: 26 };
const LIGHT = { hanging: { intensity: 16, range: 9 }, burning: { intensity: 46, range: 13 } };
// 墨牆與墨潮共用：邊緣只留一圈冷光，看起來是墨而不是一顆顆的球
export const inkRim = { uRimColor: { value: new THREE.Color('#5a6a9a') }, uRimStrength: { value: 0.32 } };
const INK = { blobs: 5, reach: 1.25 }; // 墨牆每格幾團、鼓起多大

function lantern(big) {
  const g = new THREE.Group();
  const glow = toonMat('#ffb050', { emissive: new THREE.Color('#ff7a18'), emissiveIntensity: 1.1 });
  const iron = toonMat('#3a3438');
  const s = big ? 2.6 : 1;
  const body = big ? new THREE.CylinderGeometry(0.62, 0.34, 0.5, 14) : new THREE.CylinderGeometry(0.34, 0.28, 0.62, 10);
  g.add(part(body, big ? iron : glow, { outline: 0.012 }));
  for (const y of big ? [0.26] : [-0.34, 0.34]) {
    const rim = part(new THREE.CylinderGeometry(big ? 0.56 : 0.3, big ? 0.56 : 0.3, 0.1, 12), big ? glow : iron, { outline: 0.01 });
    rim.position.y = y;
    g.add(rim);
  }
  g.scale.setScalar(s);
  return g;
}

// 墨牆：一團團疊起來的墨，緩緩蠕動；燒開時縮小消失
function inkWall({ x: [x0, x1], y: [y0, y1] }) {
  const g = new THREE.Group();
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const mat = toonMat('#0e0c13', {}, inkRim);
  const count = w * h * INK.blobs;
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 2), mat, count);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const s = INK.reach * (0.8 + hash2(i, 5) * 0.6);
    m.makeScale(s, s, s * 1.3).setPosition(x0 + (0.15 + 0.7 * hash2(i, 1)) * w, LH - y0 - hash2(i, 2) * h, -0.3 + (hash2(i, 3) - 0.5) * 0.9);
    mesh.setMatrixAt(i, m);
  }
  mesh.castShadow = true;
  g.add(mesh);
  return g;
}

// 火焰本體：幾片往上竄的火舌，光暈另外疊上去
const TONGUES = 7;
function flameTongues(big) {
  const g = new THREE.Group();
  const outer = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff6a18').multiplyScalar(1.5) });
  const inner = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd070').multiplyScalar(1.6) });
  const size = big ? FLAME.big : FLAME.small;
  const tongues = Array.from({ length: big ? TONGUES * 2 : TONGUES }, (_, i) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1, 7), i % 3 ? outer : inner);
    m.position.set((hash2(i, 21) - 0.5) * size * 1.5, 0, 0.2 + (hash2(i, 22) - 0.5) * 0.8);
    g.add(m);
    return m;
  });
  return { group: g, update(t, k) {
    tongues.forEach((m, i) => {
      const edge = 1 - Math.abs(m.position.x) / size; // 中間高、兩側低
      const h = Math.max(0.05, k * (big ? 3 : 1.6) * edge * (0.7 + 0.3 * Math.sin(t * 0.35 + i * 2.1)));
      m.scale.set(big ? 1.8 : 1, h, big ? 1.8 : 1);
      m.position.y = h / 2;
      m.rotation.z = Math.sin(t * 0.2 + i) * 0.12;
    });
  } };
}

function drawFlames(r, t, glows) {
  const size = r.big ? FLAME.big : FLAME.small;
  const fade = Math.min(1, (LAMP.burn - r.fire) / 50);
  for (let i = 0; i < FLAME.count * (r.big ? 3 : 1); i++) {
    const k = (t / 26 + hash2(i, 9)) % 1;
    const x = r.lampX + (hash2(i, 4) - 0.5) * size * 2 * TILE;
    glows.add(x, r.lampY + LAMP.h - 3 - k * FLAME.rise * (r.big ? 1.8 : 1), 0.3, (r.big ? 17 : 11) * (1.1 - k), k < 0.35 ? '255,205,110' : '255,95,25', (1 - k) * fade);
  }
}

// cuttable：建立綁紅布條的繩索；link：從斬索頂端連到燈
export function buildLamp(rope, group, { line, link, hanger }) {
  const lamp = lantern(rope.big);
  const top = new THREE.Vector3(wx(rope.lampX), wy(rope.hang * TILE) + (rope.big ? 0.4 : 0), 0);
  const hang = hanger(top.clone().setY(top.y + HANG), top);
  const tie = link(rope, top.clone().setY(top.y + HANG * 0.55));
  const wall = rope.burns ? inkWall(rope.burns) : null;
  const flames = flameTongues(rope.big);
  flames.group.position.x = wx(rope.lampX);
  group.add(lamp, hang, tie, line, flames.group);
  if (wall) group.add(wall);
  let shrink = rope.melted ? 0 : 1;
  const light = { pos: new THREE.Vector3(), color: '#ff9a48', intensity: 0, range: 9, phase: rope.lampX, active: () => !rope.landed || lampBurning(rope) };
  return {
    light,
    update(t, glows) {
      const x = wx(rope.lampX);
      const y = wy(rope.lampY + LAMP.h / 2);
      lamp.position.set(x, y, 0);
      lamp.rotation.z = rope.cut ? rope.vy * 0.05 : Math.sin(t * 0.03 + rope.lampX) * 0.06;
      hang.visible = !rope.cut;
      tie.visible = !rope.cut;
      line.visible = !rope.cut;
      line.rotation.z = Math.sin(t * 0.06 + rope.x) * 0.05;
      const burning = lampBurning(rope);
      Object.assign(light, burning ? LIGHT.burning : LIGHT.hanging);
      light.pos.set(x, y + (burning ? 1 : -0.2), 1.3);
      if (!rope.landed) glows.add(rope.lampX, rope.lampY + LAMP.h / 2, 0.3, rope.big ? 34 : 15, '255,150,60', 0.7);
      flames.group.visible = burning;
      if (burning) {
        flames.group.position.y = wy(rope.lampY + LAMP.h);
        flames.update(t, Math.min(1, rope.fire / 8, (LAMP.burn - rope.fire) / 50));
        drawFlames(rope, t, glows);
      }
      if (!wall) return;
      shrink = rope.melted ? Math.max(0, shrink - 0.06) : 1 + Math.sin(t * 0.05) * 0.012;
      wall.visible = shrink > 0;
      wall.position.y = (1 - shrink) * wy(rope.burns.y[1] * TILE);
      wall.scale.set(1, Math.max(0.01, shrink), 1);
    },
  };
}
