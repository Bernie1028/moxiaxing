// ===== 倉外的物件：一座座圓倉、火盆，與焚燒名冊的終點（院子、圍牆在 yard.js，天空與遠山在 skyline.js） =====
import * as THREE from 'three';
import { SetKit } from '../../sets/kit.js';
import { createFire, flicker } from '../../fire.js';
import { INDOOR, W } from './floors.js';

const SNOW = '#8f9db8';
// 倉腳：一圈石基、靠牆的草捆、積雪，讓圓倉長在地上
function siloFoot(kit, r) {
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    kit.rock(0.34 + hash2(i, 462) * 0.12, i % 3 ? '#5b5f69' : '#4d515b', [Math.cos(a) * r * 1.08, 0.06, Math.sin(a) * r * 1.08], i + 1, 0.7);
  }
  for (const [a, s] of [[0.55, 1.1], [2.5, 1.5], [1.2, 0.8]]) kit.lathe([[s, 0], [s * 0.7, s * 0.14], [0, s * 0.24]], SNOW, [Math.cos(a) * r * 1.25, -0.04, Math.sin(a) * r * 1.25], 14);
  for (const [dx, dy, rz] of [[0, 0.3, 0], [0.62, 0.3, 0], [0.3, 0.82, 0.1]]) kit.cyl(0.3, 0.3, 1.1, '#7d7258', [-r * 0.72 + dx, dy, r * 0.95], [Math.PI / 2, 0, rz], 9);
}

// 圓倉：夯土圓筒、尖頂茅草；原點在地面
export function silo(kit, r = 2, h = 3.4) {
  kit.cyl(r, r * 1.05, h, '#6f675c', [0, h / 2, 0], [0, 0, 0], 22);
  for (const y of [0.25, h * 0.5, h - 0.15]) kit.add(new THREE.TorusGeometry(r * 1.03, 0.07, 5, 28), '#5d4d3a', [0, y, 0], [Math.PI / 2, 0, 0]);
  kit.lathe([[r * 1.38, -0.15], [r * 0.8, r * 0.52], [r * 0.3, r * 1.02], [0, r * 1.25]], '#6f6552', [0, h, 0], 24);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    kit.beam([Math.cos(a) * r * 0.25, h + r * 1.05, Math.sin(a) * r * 0.25], [Math.cos(a) * r * 1.4, h - 0.18, Math.sin(a) * r * 1.4], 0.05, i % 3 ? '#786d58' : '#5f5645', 4);
  }
  kit.box(0.9, 1.5, 0.2, '#3a2c22', [0, 0.85, r]);
  // 屋頂背風面的積雪
  for (let i = 0; i < 9; i++) {
    const a = 2.3 + i * 0.2;
    const low = 0.45 + hash2(i, 461) * 0.5;
    kit.beam([Math.cos(a) * r * 0.2, h + r * 1.12, Math.sin(a) * r * 0.2], [Math.cos(a) * r * 1.4 * low, h + r * 1.2 * (1 - low * 0.86), Math.sin(a) * r * 1.4 * low], 0.13, SNOW, 5);
  }
  siloFoot(kit, r);
}

// 三腳鐵火盆
function tripod(kit, x, y, z) {
  kit.lathe([[0, 0], [0.34, 0.05], [0.5, 0.34], [0.44, 0.34], [0.3, 0.16]], W.iron, [x, y + 1.05, z], 16);
  for (let i = 0; i < 3; i++) {
    const a = 0.5 + (i * Math.PI * 2) / 3;
    kit.beam([x + Math.cos(a) * 0.34, y + 1.25, z + Math.sin(a) * 0.34], [x + Math.cos(a + 2.6) * 0.42, y, z + Math.sin(a + 2.6) * 0.42], 0.045, W.iron, 6);
  }
  for (let i = 0; i < 4; i++) kit.beam([x - 0.32, y + 1.36, z - 0.2 + i * 0.13], [x + 0.32, y + 1.42, z + 0.2 - i * 0.13], 0.055, '#2a1a12', 6);
}

const BRAZIERS = [{ x: 6.4, y: 3, z: -1 }, { x: 21.6, y: 3, z: -1 }, { x: INDOOR.to + 6.2, y: 3, z: -1 }];
export function createBraziers(group) {
  const kit = new SetKit();
  const items = BRAZIERS.map(({ x, y, z }, i) => {
    tripod(kit, x, y, z);
    const fire = createFire({ w: 0.95, h: 1.35, sparks: 10, seed: 20 + i });
    fire.group.position.set(x, y + 1.3, z);
    group.add(fire.group);
    return { fire, light: { pos: new THREE.Vector3(x, y + 2.3, z + 1.3), color: '#ff8c3a', intensity: 20, range: 10, phase: x }, seed: 30 + i };
  });
  group.add(kit.build());
  return {
    lights: items.map((it) => it.light),
    update(t) {
      items.forEach(({ fire, light, seed }) => {
        fire.update(t);
        light.intensity = 20 * flicker(t, seed);
      });
    },
  };
}

// 終點：石砌火池，裡面堆著假名冊；抵達後點燃，紙頁帶著火星往上飛
const PAGES = 12;
export function makePyre(p, lights) {
  const x = p.tx + 0.5;
  const y = LH - p.ty - 1;
  const z = -0.9;
  const group = new THREE.Group();
  const kit = new SetKit();
  kit.lathe([[1.5, 0], [1.55, 0.2], [1.3, 0.25], [1.25, 0.7], [1.45, 0.78], [1.45, 0.95], [1.1, 0.95], [1.05, 0.6], [0, 0.55]], '#55514e', [x, y, z], 26);
  for (let i = 0; i < 9; i++) {
    const a = hash2(i, 71) * Math.PI * 2;
    const r = hash2(71, i) * 0.55;
    kit.box(0.75, 0.13, 0.52, i % 3 ? '#b9aa86' : '#4c5a68', [x + Math.cos(a) * r, y + 0.72 + i * 0.085, z + Math.sin(a) * r * 0.6], [0.1 * (i % 2), a, (hash2(i, 73) - 0.5) * 0.35]);
  }
  group.add(kit.build());
  const fire = createFire({ w: 2.7, h: 3, sparks: 44, seed: 41 });
  fire.group.position.set(x, y + 0.75, z);
  const pages = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.46), new THREE.MeshLambertMaterial({ color: '#d8c49a', emissive: '#ff6a1c', emissiveIntensity: 0.5, side: THREE.DoubleSide }), PAGES);
  pages.frustumCulled = false;
  group.add(fire.group, pages);
  const light = { pos: new THREE.Vector3(x, y + 2.4, z + 1.8), color: '#ff8c3a', intensity: 0, range: 15, phase: 1, active: () => G.goalLit };
  lights.push(light);
  const m4 = new THREE.Matrix4();
  const [pos, quat, euler, scale] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3()];
  let power = 0;
  return {
    group,
    update(t) {
      power = G.goalLit ? Math.min(1, power + 0.025) : 0;
      fire.update(t, power);
      light.intensity = 44 * power * flicker(t, 41);
      pages.visible = power > 0;
      for (let i = 0; i < PAGES; i++) {
        const k = (t / 150 + hash2(i, 81)) % 1;
        const s = power * (1 - k);
        pos.set(x + (hash2(i, 82) - 0.5) * 1.6 + Math.sin(t * 0.03 + i * 2) * k * 0.9, y + 1.4 + k * 6, z + (hash2(82, i) - 0.5) * 0.8);
        m4.compose(pos, quat.setFromEuler(euler.set(t * 0.05 + i, t * 0.04 + i * 2, i)), scale.set(s, s, s));
        pages.setMatrixAt(i, m4);
      }
      pages.instanceMatrix.needsUpdate = true;
    },
  };
}
