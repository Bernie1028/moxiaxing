// ===== 場景道具：紅燈籠、石燈籠、驛站旗、劍塚；並登記點光源 =====
import * as THREE from 'three';
import { signTexture } from './textures.js';
import { disposeTree } from './util.js';

const PROP_Z = -0.9;
const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const MATS = {
  ink: mat('#1e1b1a'),
  wood: mat('#3a2c22'),
  stone: mat('#8e8b85'),
  stoneDark: mat('#6c6a65'),
  gold: mat('#b8943a', { emissive: '#3a2a08' }),
  lantern: mat('#d8442e', { emissive: '#ff5a2a', emissiveIntensity: 1.3 }),
  warmLight: mat('#ffd890', { emissive: '#ffb050', emissiveIntensity: 2.2 }),
};

function box(w, h, d, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cyl(rt, rb, h, seg, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function baseOf(p) {
  return { x: p.tx + 0.5, y: LH - p.ty - 1 };
}

// 紅燈籠：木桿＋橫桿＋會搖晃的燈籠
function makeLamp(p, lights) {
  const { x, y } = baseOf(p);
  const g = new THREE.Group();
  g.add(box(0.12, 2.3, 0.12, MATS.wood, x, y + 1.15, PROP_Z));
  g.add(box(0.6, 0.08, 0.08, MATS.wood, x + 0.26, y + 2.26, PROP_Z));
  const swing = new THREE.Group();
  swing.position.set(x + 0.5, y + 2.22, PROP_Z);
  swing.add(cyl(0.22, 0.22, 0.48, 12, MATS.lantern, 0, -0.42, 0));
  swing.add(cyl(0.13, 0.13, 0.06, 10, MATS.gold, 0, -0.15, 0));
  swing.add(cyl(0.13, 0.13, 0.06, 10, MATS.gold, 0, -0.69, 0));
  swing.add(box(0.03, 0.25, 0.03, MATS.lantern, 0, -0.84, 0));
  g.add(swing);
  const pos = new THREE.Vector3(x + 0.5, y + 1.8, PROP_Z + 0.4);
  lights.push({ pos, color: '#ff8050', intensity: 14, range: 8, phase: x });
  return { group: g, update: (t) => { swing.rotation.z = Math.sin(t * 0.03 + x) * 0.08; } };
}

// 石燈籠：台座、柱、火袋（發光）、四角屋頂
function makeStoneLantern(x, y, z, lights) {
  const g = new THREE.Group();
  g.add(box(0.75, 0.18, 0.75, MATS.stoneDark, x, y + 0.09, z));
  g.add(cyl(0.13, 0.16, 0.8, 8, MATS.stone, x, y + 0.58, z));
  g.add(box(0.7, 0.14, 0.7, MATS.stoneDark, x, y + 1.05, z));
  g.add(box(0.46, 0.4, 0.46, MATS.warmLight, x, y + 1.32, z));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.42, 4), MATS.stone);
  roof.position.set(x, y + 1.73, z);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);
  g.add(cyl(0.07, 0.07, 0.14, 6, MATS.stone, x, y + 2.0, z));
  lights.push({ pos: new THREE.Vector3(x, y + 1.32, z + 0.5), color: '#ffb060', intensity: 10, range: 7, phase: x * 1.7 });
  return { group: g, update: () => {} };
}

// 驛站旗：抵達後旗面轉紅、燈點亮
function makeCheckpoint(p, lights) {
  const { x, y } = baseOf(p);
  const g = new THREE.Group();
  g.add(box(0.1, 3.4, 0.1, MATS.wood, x, y + 1.7, PROP_Z));
  g.add(box(1.0, 0.08, 0.08, MATS.wood, x + 0.45, y + 3.3, PROP_Z));
  const offTex = signTexture('驛', '#e8e0cc', '#2a2622', 24, 36);
  const onTex = signTexture('驛', '#b8432f', '#f4efe2', 24, 36, '#2a2622');
  const flagMat = new THREE.MeshLambertMaterial({ map: offTex, side: THREE.DoubleSide });
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.2), flagMat);
  flag.position.set(x + 0.5, y + 2.66, PROP_Z);
  flag.castShadow = true;
  g.add(flag);
  const lampMat = mat('#55504a', { emissive: '#ffb050', emissiveIntensity: 0 });
  g.add(box(0.3, 0.32, 0.3, lampMat, x, y + 3.6, PROP_Z));
  const light = { pos: new THREE.Vector3(x, y + 3.5, PROP_Z + 0.5), color: '#ff9a50', intensity: 16, range: 9, phase: 3, active: () => G.checkpointReached };
  lights.push(light);
  return {
    group: g,
    update: (t) => {
      flagMat.map = G.checkpointReached ? onTex : offTex;
      lampMat.emissiveIntensity = G.checkpointReached ? 2.2 : 0;
      flag.rotation.y = Math.sin(t * 0.04) * 0.15;
    },
  };
}

// 劍塚：土丘、石碑「劍塚」、插地長劍；解封後劍身發光、金色光柱
function makeGoal(p, lights) {
  const { x, y } = baseOf(p);
  const z = -0.7;
  const g = new THREE.Group();
  g.add(cyl(1.3, 1.7, 0.45, 14, MATS.stoneDark, x, y + 0.22, z));
  const steleTex = signTexture('劍塚', '#a8a397', '#2a2622', 28, 56, '#55524c');
  const steleMats = [MATS.stone, MATS.stone, MATS.stone, MATS.stone, new THREE.MeshLambertMaterial({ map: steleTex }), MATS.stone];
  const stele = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.0, 0.35), steleMats);
  stele.position.set(x - 0.2, y + 1.4, z - 0.3);
  stele.castShadow = true;
  g.add(stele);
  const bladeMat = mat('#c9ced4', { emissive: '#fff0c0', emissiveIntensity: 0 });
  g.add(box(0.1, 1.7, 0.04, bladeMat, x + 0.85, y + 1.2, z + 0.4));
  g.add(box(0.45, 0.08, 0.12, MATS.gold, x + 0.85, y + 2.08, z + 0.4));
  g.add(box(0.09, 0.42, 0.09, MATS.ink, x + 0.85, y + 2.33, z + 0.4));
  const beamMat = new THREE.MeshBasicMaterial({ color: '#ffe0a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 16, 16, 1, true), beamMat);
  beam.position.set(x + 0.85, y + 8, z + 0.4);
  g.add(beam);
  const left = makeStoneLantern(x - 2.2, y, -0.9, lights);
  const right = makeStoneLantern(x + 2.6, y, -0.9, lights);
  g.add(left.group, right.group);
  lights.push({ pos: new THREE.Vector3(x + 0.85, y + 2.2, z + 1.2), color: '#ffd890', intensity: 30, range: 12, phase: 1, active: () => G.goalLit });
  return {
    group: g,
    update: (t) => {
      bladeMat.emissiveIntensity = G.goalLit ? 2.5 : 0.15 + 0.1 * Math.sin(t * 0.05);
      beamMat.opacity = G.goalLit ? 0.22 + 0.06 * Math.sin(t * 0.1) : 0;
    },
  };
}

export function createProps(scene) {
  const lights = [];
  const items = [];
  for (const pr of level.props) {
    if (pr.type === 'stone') {
      const { x, y } = baseOf(pr);
      items.push(makeStoneLantern(x, y, -1.0, lights));
    } else {
      items.push(makeLamp(pr, lights));
    }
  }
  items.push(makeCheckpoint(level.checkpoint, lights));
  items.push(makeGoal(level.goal, lights));
  const group = new THREE.Group();
  items.forEach((it) => group.add(it.group));
  scene.add(group);
  return {
    lights,
    update: (t) => items.forEach((it) => it.update(t)),
    dispose: () => {
      scene.remove(group);
      disposeTree(group);
    },
  };
}
