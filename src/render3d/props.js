// ===== 場景道具：紅燈籠、石燈籠、驛站旗、劍塚；並登記點光源 =====
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { signTexture } from './textures.js';
import { toonMat, part, inkWash } from './toon.js';
import { SetKit } from './sets/kit.js';

const PROP_Z = -0.9;
const OUTLINE = 0.009;
const BEVEL = 0.03;
const mat = (color, extra = {}) => inkWash(toonMat(color, extra));
// 各關共用，換關時不釋放
const shared = (material) => { material.userData.shared = true; return material; };
const MATS = {
  ink: shared(mat('#1e1b1a')),
  wood: shared(mat('#3a2c22')),
  stone: shared(mat('#8e8b85')),
  stoneDark: shared(mat('#6c6a65')),
  gold: shared(mat('#b8943a', { emissive: '#3a2a08' })),
  lantern: shared(mat('#d8442e', { emissive: '#e03a14', emissiveIntensity: 0.9 })),
  lanternWarm: shared(mat('#ffc060', { emissive: '#ff8a1c', emissiveIntensity: 0.42 })),
  warmLight: shared(mat('#ffd890', { emissive: '#ff9a30', emissiveIntensity: 1.3 })),
};

function box(w, h, d, material, x, y, z) {
  const m = part(new RoundedBoxGeometry(w, h, d, 1, Math.min(BEVEL, w / 3, h / 3, d / 3)), material, { outline: OUTLINE });
  m.position.set(x, y, z);
  return m;
}

function cyl(rt, rb, h, seg, material, x, y, z) {
  const m = part(new THREE.CylinderGeometry(rt, rb, h, seg), material, { outline: OUTLINE });
  m.position.set(x, y, z);
  return m;
}

function baseOf(p) {
  return { x: p.tx + 0.5, y: LH - p.ty - 1 };
}

// 紅燈籠：木桿＋橫桿＋會搖晃的燈籠
// warm：暖黃燈籠（夜景；紅色留給危險與能斬的東西）
function makeLamp(p, lights, warm) {
  const paperMat = warm ? MATS.lanternWarm : MATS.lantern;
  const { x, y } = baseOf(p);
  const g = new THREE.Group();
  g.add(box(0.12, 2.3, 0.12, MATS.wood, x, y + 1.15, PROP_Z));
  g.add(box(0.6, 0.08, 0.08, MATS.wood, x + 0.26, y + 2.26, PROP_Z));
  const swing = new THREE.Group();
  swing.position.set(x + 0.5, y + 2.22, PROP_Z);
  const paper = part(new THREE.SphereGeometry(0.29, 14, 10), paperMat, { outline: OUTLINE });
  paper.scale.y = 0.95;
  paper.position.y = -0.42;
  swing.add(paper);
  for (const [ry, r] of [[-0.28, 0.255], [-0.42, 0.295], [-0.56, 0.255]]) { // 竹篾骨架
    const rib = new THREE.Mesh(new THREE.TorusGeometry(r, 0.011, 4, 18), MATS.ink);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = ry;
    swing.add(rib);
  }
  swing.add(cyl(0.13, 0.13, 0.06, 10, MATS.gold, 0, -0.15, 0));
  swing.add(cyl(0.13, 0.13, 0.06, 10, MATS.gold, 0, -0.69, 0));
  swing.add(box(0.03, 0.25, 0.03, paperMat, 0, -0.84, 0));
  g.add(swing);
  const pos = new THREE.Vector3(x + 0.5, y + 1.8, PROP_Z + (warm ? 1.1 : 0.4)); // 夜裡的燈光往前移，燈紙才不會被自己照成白球
  lights.push({ pos, color: warm ? '#ffb060' : '#ff8050', intensity: 14, range: 8, phase: x });
  return { group: g, update: (t) => { swing.rotation.z = Math.sin(t * 0.03 + x) * 0.08; } };
}

// 石燈籠：台座、柱、火袋（發光）、四角屋頂
function makeStoneLantern(x, y, z, lights) {
  const g = new THREE.Group();
  g.add(box(0.75, 0.18, 0.75, MATS.stoneDark, x, y + 0.09, z));
  g.add(cyl(0.13, 0.16, 0.8, 8, MATS.stone, x, y + 0.58, z));
  g.add(box(0.7, 0.14, 0.7, MATS.stoneDark, x, y + 1.05, z));
  g.add(box(0.46, 0.4, 0.46, MATS.warmLight, x, y + 1.32, z));
  // 火袋的四根石柱與起翹的石頂
  for (const [cx, cz] of [[-0.21, -0.21], [0.21, -0.21], [-0.21, 0.21], [0.21, 0.21]]) g.add(box(0.09, 0.42, 0.09, MATS.stone, x + cx, y + 1.32, z + cz));
  const roof = new SetKit().hip(1.15, 0.42, '#8e8b85', [0, 0, 0], { curl: 0.14, ribs: false }).build();
  roof.position.set(x, y + 1.55, z);
  g.add(roof);
  lights.push({ pos: new THREE.Vector3(x, y + 1.32, z + 0.5), color: '#ffb060', intensity: 10, range: 7, phase: x * 1.7 });
  return { group: g, update: () => {} };
}

// 驛站旗：抵達後旗面轉紅、燈點亮
function makeCheckpoint(p, order, lights, warm) {
  const { x, y } = baseOf(p);
  const g = new THREE.Group();
  g.add(box(0.1, 3.4, 0.1, MATS.wood, x, y + 1.7, PROP_Z));
  g.add(box(1.0, 0.08, 0.08, MATS.wood, x + 0.45, y + 3.3, PROP_Z));
  // 抵達前、後各一面旗，切換顯示
  const [offFlag, onFlag] = [
    signTexture('驛', '#e8e0cc', '#2a2622', 24, 36),
    signTexture('驛', warm ? '#e0a040' : '#b8432f', warm ? '#2a2622' : '#f4efe2', 24, 36, '#2a2622'),
  ].map((map) => {
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.2), new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }));
    flag.position.set(x + 0.5, y + 2.66, PROP_Z);
    flag.castShadow = true;
    g.add(flag);
    return flag;
  });
  const reached = () => G.checkpointReached && G.station >= order;
  const lampMat = mat('#55504a', { emissive: '#ffb050', emissiveIntensity: 0 });
  g.add(box(0.3, 0.32, 0.3, lampMat, x, y + 3.6, PROP_Z));
  const light = { pos: new THREE.Vector3(x, y + 3.5, PROP_Z + 0.5), color: '#ff9a50', intensity: 16, range: 9, phase: 3, active: reached };
  lights.push(light);
  return {
    group: g,
    update: (t) => {
      offFlag.visible = !reached();
      onFlag.visible = reached();
      lampMat.emissiveIntensity = reached() ? 2.2 : 0;
      offFlag.rotation.y = Math.sin(t * 0.04) * 0.15;
      onFlag.rotation.y = offFlag.rotation.y;
    },
  };
}

// 劍塚：土丘、石碑「劍塚」、插地長劍；解封後劍身發光、金色光柱
function makeGoal(p, lights) {
  const { x, y } = baseOf(p);
  const z = -0.7;
  const g = new THREE.Group();
  g.add(cyl(1.3, 1.7, 0.45, 14, MATS.stoneDark, x, y + 0.22, z));
  g.add(box(1.4, 0.3, 0.7, MATS.stone, x - 0.2, y + 0.5, z - 0.3), box(1.25, 0.2, 0.55, MATS.stoneDark, x - 0.2, y + 2.48, z - 0.3));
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

export function createProps(group, level, look) {
  const lights = [];
  const items = [];
  // lamps：這件擺設自己的光源與原來的位置，擺設移動時一起移
  const placed = (tx, make) => {
    const first = lights.length;
    const item = make();
    items.push({ ...item, tx, lamps: lights.slice(first).map((light) => ({ light, x: light.pos.x })) });
  };
  for (const pr of level.props) {
    if (pr.type === 'stone') {
      const { x, y } = baseOf(pr);
      placed(pr.tx, () => makeStoneLantern(x, y, -1.0, lights));
    } else {
      placed(pr.tx, () => makeLamp(pr, lights, look.warmLamps));
    }
  }
  level.checkpoints.forEach((p, i) => placed(p.tx, () => makeCheckpoint(p, i, lights, look.warmLamps)));
  placed(level.goal.tx, () => (look.goal || makeGoal)(level.goal, lights));
  items.forEach((it) => group.add(it.group));
  // look.drift(tx)：這一格的擺設目前要往旁邊移多遠（渡船離岸時，岸上的燈跟著退）
  const { drift } = look;
  return {
    lights,
    update: (t) => items.forEach((it) => {
      it.update(t);
      if (!drift) return;
      const dx = drift(it.tx);
      it.group.position.x = dx;
      it.lamps.forEach(({ light, x }) => { light.pos.x = x + dx; });
    }),
  };
}
