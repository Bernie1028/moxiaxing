// ===== 饕餮部件：依 references/饕餮.jpg —— 人身獸軀（前為人形上身、後為四足獸身＋長尾）、青銅甲與雲雷紋 =====
// 模型面向 +z；單位未含 root 縮放。各 build 函式回傳可動畫的節點。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { part, toonMat } from '../toon.js';
import { taperGeometry } from './shapes.js';

export const OUT = 0.022;

// 設定圖是暗銅綠盔甲、暗金鑲邊、深褐獸皮。黃昏的暖色主光很強，底色要壓暗、偏冷，
// 遊戲裡才不會被洗成淺薄荷綠與橘紅；輪廓光也比一般角色弱，避免邊緣泛白像塑膠
const BOSS_RIM = {
  uRimColor: { value: new THREE.Color('#ffcf9a') },
  uRimStrength: { value: 0.22 },
};
export function createMaterials() {
  const mat = (color, extra = {}) => toonMat(color, extra, BOSS_RIM);
  return {
    flesh: mat('#22170f'),
    fleshDark: mat('#170f0a'),
    bronze: mat('#183a2e', { emissive: new THREE.Color('#04100b'), emissiveIntensity: 1 }),
    bronzeDark: mat('#0f241d'),
    gold: mat('#a8843c', { emissive: new THREE.Color('#2a1c06'), emissiveIntensity: 1 }),
    claw: mat('#c8b07a'),
    fang: mat('#e8dcc0'),
    maw: toonMat('#ff8a2a', { emissive: new THREE.Color('#ff6a10'), emissiveIntensity: 1.6 }),
    eye: toonMat('#ffd040', { emissive: new THREE.Color('#ffaa20'), emissiveIntensity: 3.4 }),
    pupil: toonMat('#c81e10'),
  };
}

const sphere = (r, mat, out = OUT, seg = 16) => part(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), mat, { outline: out });
const capsule = (r, len, mat, out = OUT) => part(new THREE.CapsuleGeometry(r, len, 4, 12), mat, { outline: out });

// 雲雷紋：兩圈不閉合的環，貼在甲片表面
export function spiral(mat, r = 0.09, dir = 1) {
  const g = new THREE.Group();
  for (let k = 0; k < 2; k++) {
    const ring = part(new THREE.TorusGeometry(r - k * r * 0.45, r * 0.16, 4, 16, Math.PI * 1.6), mat, { outline: 0 });
    ring.rotation.z = dir * k * 1.3;
    g.add(ring);
  }
  return g;
}

function spike(mat, r, h, out = 0.01) {
  return part(new THREE.ConeGeometry(r, h, 6), mat, { outline: out });
}

// 金邊青銅甲片：圓角板＋金色描邊條
function plate(mats, w, h, d) {
  const g = new THREE.Group();
  g.add(part(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.3), mats.bronze, { outline: OUT }));
  const rim = part(new THREE.BoxGeometry(w * 0.98, h * 0.14, d * 1.08), mats.gold, { outline: 0 });
  rim.position.y = -h * 0.43;
  g.add(rim);
  return g;
}

// ---------- 牛角：由頭側往外、再向上向內彎 ----------
class HornCurve extends THREE.Curve {
  constructor(side) {
    super();
    this.side = side;
  }

  getPoint(t, target = new THREE.Vector3()) {
    const a = t * Math.PI * 0.62;
    return target.set(this.side * (0.16 + Math.sin(a) * 0.4 - t * t * 0.2), 0.06 + (1 - Math.cos(a)) * 0.34 + t * 0.1, -0.04 - t * 0.1);
  }
}

function buildHorn(mats, side) {
  const curve = new HornCurve(side);
  const SEG = 32;
  const RAD = 10;
  const geo = new THREE.TubeGeometry(curve, SEG, 0.095, RAD);
  const pos = geo.attributes.position;
  const c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.floor(i / (RAD + 1)) / SEG;
    curve.getPoint(t, c);
    const k = 1 - 0.9 * t;
    pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * k, c.y + (pos.getY(i) - c.y) * k, c.z + (pos.getZ(i) - c.z) * k);
  }
  geo.computeVertexNormals();
  return part(geo, mats.bronze, { outline: 0.014 });
}

function maskShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.2, 0.17);
  s.lineTo(0.2, 0.17);
  s.quadraticCurveTo(0.27, 0.02, 0.22, -0.1);
  s.quadraticCurveTo(0.14, -0.2, 0, -0.22);
  s.quadraticCurveTo(-0.14, -0.2, -0.22, -0.1);
  s.quadraticCurveTo(-0.27, 0.02, -0.2, 0.17);
  return s;
}

// 沿 z 方向（由後往前）疊截面的形體：用於頭顱、口鼻、獸軀
function lengthwise(levels, mat, opts = {}, out = OUT) {
  const geo = taperGeometry(levels, opts);
  geo.rotateX(Math.PI / 2); // 截面的 y 換成往前的 z
  return part(geo, mat, { outline: out });
}

// ---------- 頭：青銅獸面盔＋往前突出的口鼻（側面有深度）、怒目、牛角、火喉巨口、可開合下顎 ----------
function buildSnout(mats, head) {
  const cranium = lengthwise([[-0.2, 0.14, 0.13], [-0.06, 0.21, 0.19], [0.08, 0.22, 0.18], [0.18, 0.19, 0.15]], mats.bronze);
  cranium.position.y = 0.04;
  head.add(cranium);
  const muzzle = lengthwise([[0.1, 0.17, 0.12], [0.28, 0.145, 0.1], [0.42, 0.11, 0.075]], mats.bronze);
  muzzle.position.y = -0.06;
  head.add(muzzle);
  const ridge = part(new THREE.BoxGeometry(0.06, 0.05, 0.32), mats.bronzeDark, { outline: 0.008 });
  ridge.position.set(0, 0.04, 0.3);
  ridge.rotation.x = 0.18;
  head.add(ridge);
  [-1, 1].forEach((s) => {
    const nostril = part(new THREE.SphereGeometry(0.03, 8, 6), mats.bronzeDark, { outline: 0.006 });
    nostril.position.set(s * 0.045, -0.03, 0.46);
    nostril.scale.set(1.2, 0.8, 0.8);
    head.add(nostril);
  });
  // 額前獸面紋板，往後仰貼在頭頂
  const plate = part(new THREE.ExtrudeGeometry(maskShape(), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 }), mats.bronzeDark, { outline: 0.01 });
  plate.scale.setScalar(0.62);
  plate.position.set(0, 0.17, 0.12);
  plate.rotation.x = -0.75;
  head.add(plate);
}

function buildFace(mats, head) {
  const crest = spike(mats.bronzeDark, 0.05, 0.22);
  crest.position.set(0, 0.24, -0.02);
  crest.rotation.x = -0.6;
  head.add(crest);
  [-1, 1].forEach((s) => {
    const brow = part(new THREE.BoxGeometry(0.16, 0.05, 0.1), mats.gold, { outline: 0.008 });
    brow.position.set(s * 0.1, 0.13, 0.24);
    brow.rotation.set(0.2, s * 0.25, s * -0.45);
    head.add(brow);
    const sp = spiral(mats.gold, 0.05, s);
    sp.position.set(s * 0.17, -0.05, 0.2);
    sp.rotation.y = s * 0.75;
    head.add(sp);
    const fin = spike(mats.bronzeDark, 0.045, 0.2);
    fin.position.set(s * 0.22, -0.02, -0.04);
    fin.rotation.set(-0.5, 0, s * -1.9);
    head.add(fin);
    const whisker = spike(mats.gold, 0.018, 0.18, 0);
    whisker.position.set(s * 0.12, -0.1, 0.36);
    whisker.rotation.set(0.6, 0, s * -2.2);
    head.add(whisker);
    head.add(buildHorn(mats, s));
  });
  return [-1, 1].map((s) => {
    const e = part(new THREE.SphereGeometry(0.058, 12, 8), mats.eye, { outline: 0.008 });
    e.position.set(s * 0.115, 0.07, 0.22);
    e.scale.set(1.3, 0.7, 0.8);
    e.rotation.set(0, s * 0.45, s * -0.4);
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.055, 0.01), mats.pupil);
    pupil.position.z = 0.04;
    e.add(pupil);
    head.add(e);
    return e;
  });
}

function buildMouth(mats, head) {
  // 上排獠牙沿口鼻前緣排成 U 形
  [[-0.1, 0.27, 1], [-0.055, 0.37, 0], [0, 0.4, 0], [0.055, 0.37, 0], [0.1, 0.27, 1]].forEach(([x, z, big]) => {
    const f = spike(mats.fang, big ? 0.026 : 0.016, big ? 0.15 : 0.07);
    f.position.set(x, -0.14 - (big ? 0.04 : 0.01), z);
    f.rotation.x = Math.PI;
    head.add(f);
  });
  const throat = sphere(0.11, mats.maw, 0, 12);
  throat.position.set(0, -0.15, 0.2);
  throat.scale.set(1.1, 0.5, 1.6);
  head.add(throat);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.15, 0.0);
  const jawMesh = lengthwise([[-0.02, 0.15, 0.045], [0.2, 0.14, 0.045], [0.38, 0.1, 0.04]], mats.bronze);
  jawMesh.position.y = -0.04;
  jaw.add(jawMesh);
  const beard = spike(mats.bronzeDark, 0.06, 0.18);
  beard.position.set(0, -0.12, 0.26);
  beard.rotation.x = Math.PI - 0.5;
  jaw.add(beard);
  [[-0.09, 0.28, 1], [-0.035, 0.35, 0], [0.035, 0.35, 0], [0.09, 0.28, 1]].forEach(([x, z, big]) => {
    const f = spike(mats.fang, big ? 0.022 : 0.015, big ? 0.13 : 0.06);
    f.position.set(x, 0.01 + (big ? 0.04 : 0), z);
    jaw.add(f);
  });
  head.add(jaw);
  return jaw;
}

export function buildHead(mats) {
  const head = new THREE.Group();
  buildSnout(mats, head);
  const eyes = buildFace(mats, head);
  const jaw = buildMouth(mats, head);
  return { head, eyes, jaw };
}

// ---------- 上身：肌肉腹部、青銅胸甲、腰帶與獸面腰牌、前垂甲片 ----------
export function buildTorso(mats, torso) {
  // 倒三角上身：窄腰、寬胸
  const trunk = part(taperGeometry([[-0.05, 0.24, 0.18], [0.15, 0.25, 0.19], [0.32, 0.34, 0.22], [0.5, 0.44, 0.24], [0.62, 0.42, 0.21], [0.7, 0.28, 0.16], [0.74, 0.13, 0.11]], { power: 2.6 }), mats.flesh, { outline: OUT });
  torso.add(trunk);
  for (let r = 0; r < 3; r++) {
    [-1, 1].forEach((s) => {
      const pack = part(new RoundedBoxGeometry(0.1, 0.07, 0.05, 2, 0.02), mats.fleshDark, { outline: 0 });
      pack.position.set(s * 0.06, 0.08 + r * 0.08, 0.19 + r * 0.008);
      torso.add(pack);
    });
  }
  const chest = part(taperGeometry([[0.33, 0.36, 0.235], [0.5, 0.46, 0.258], [0.62, 0.44, 0.228], [0.7, 0.3, 0.175]], { power: 3 }), mats.bronze, { outline: OUT });
  torso.add(chest);
  [-1, 1].forEach((s) => {
    const sp = spiral(mats.gold, 0.08, s);
    sp.position.set(s * 0.17, 0.52, 0.262);
    sp.rotation.x = -0.25;
    torso.add(sp);
  });
  const ridge = part(new THREE.BoxGeometry(0.5, 0.035, 0.06), mats.gold, { outline: 0 });
  ridge.position.set(0, 0.35, 0.24);
  torso.add(ridge);
  const belt = part(taperGeometry([[-0.065, 0.27, 0.2], [0.065, 0.265, 0.198]], { power: 3 }), mats.bronze, { outline: OUT });
  torso.add(belt);
  const beltRim = part(new THREE.TorusGeometry(0.272, 0.014, 4, 26), mats.gold, { outline: 0 });
  beltRim.rotation.x = Math.PI / 2;
  beltRim.scale.y = 0.75;
  beltRim.position.y = -0.06;
  torso.add(beltRim);
  const plaque = part(new THREE.ExtrudeGeometry(maskShape(), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 1 }), mats.bronzeDark, { outline: 0.01 });
  plaque.scale.setScalar(0.62);
  plaque.position.set(0, -0.02, 0.2);
  torso.add(plaque);
  const plaqueEyes = [-1, 1].map((s) => {
    const e = part(new THREE.SphereGeometry(0.022, 8, 6), mats.eye, { outline: 0 });
    e.position.set(s * 0.06, 0.0, 0.265);
    torso.add(e);
    return e;
  });
  [-0.17, 0, 0.17].forEach((x) => {
    const f = plate(mats, 0.17, 0.26, 0.04);
    f.position.set(x, -0.2, 0.21);
    f.rotation.set(-0.12, x * -0.9, 0);
    torso.add(f);
  });
  return { plaqueEyes };
}

// ---------- 手臂：帶眼肩甲（腋下之目）、粗臂、刺護腕、利爪 ----------
export function buildArm(mats, side) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.48, 0.58, 0);
  // 肩甲：三層往外下斜的稜角甲片（不用圓殼，避免肩膀顯得臃腫）
  [[0.36, 0.12, 0.38], [0.32, 0.03, 0.34], [0.27, -0.06, 0.3]].forEach(([w, y, d], k) => {
    const pl = plate(mats, w, 0.07, d);
    pl.position.set(side * (0.05 + k * 0.045), y, 0);
    pl.rotation.z = side * -(0.4 + k * 0.12);
    shoulder.add(pl);
  });
  [[0.1, 0.25, -0.05], [0.18, 0.15, -0.12]].forEach(([x, h, z]) => {
    const sp = spike(mats.bronzeDark, 0.045, h);
    sp.position.set(side * x, 0.2, z);
    sp.rotation.z = side * -0.35;
    shoulder.add(sp);
  });
  const ring = spiral(mats.gold, 0.08, side);
  ring.position.set(side * 0.12, 0.04, 0.18);
  ring.rotation.y = side * 0.5;
  shoulder.add(ring);
  const eye = part(new THREE.SphereGeometry(0.04, 10, 8), mats.eye, { outline: 0.006 });
  eye.position.set(side * 0.12, 0.04, 0.2);
  shoulder.add(eye);
  const upper = capsule(0.14, 0.22, mats.flesh);
  upper.position.y = -0.24;
  shoulder.add(upper);
  const elbow = new THREE.Group();
  elbow.position.y = -0.42;
  shoulder.add(elbow);
  const fore = capsule(0.12, 0.2, mats.flesh);
  fore.position.y = -0.16;
  elbow.add(fore);
  const bracer = part(new THREE.CylinderGeometry(0.14, 0.13, 0.22, 12), mats.bronze, { outline: OUT });
  bracer.position.y = -0.18;
  elbow.add(bracer);
  const bracerSpike = spike(mats.bronzeDark, 0.04, 0.2);
  bracerSpike.position.set(side * 0.14, -0.12, -0.02);
  bracerSpike.rotation.z = side * -1.3;
  elbow.add(bracerSpike);
  const hand = new THREE.Group();
  hand.position.y = -0.36;
  elbow.add(hand);
  const palm = sphere(0.1, mats.flesh, 0.012, 12);
  palm.scale.set(1, 0.9, 0.85);
  hand.add(palm);
  for (let k = 0; k < 4; k++) {
    const claw = spike(mats.claw, 0.022, 0.16);
    const a = (k - 1.5) * 0.35;
    claw.position.set(Math.sin(a) * 0.08, -0.1, Math.cos(a) * 0.05 + 0.02);
    claw.rotation.set(Math.PI - 0.5, 0, a * 0.4);
    hand.add(claw);
  }
  return { shoulder, elbow, eye };
}

// ---------- 腿：前腿（人形巨足）與後腿（獸足），青銅脛甲、三爪 ----------
export function buildLeg(mats, x, y, z, front) {
  const hipPivot = new THREE.Group();
  hipPivot.position.set(x, y, z);
  const thigh = capsule(front ? 0.15 : 0.16, 0.26, mats.flesh);
  thigh.position.y = -0.2;
  hipPivot.add(thigh);
  const knee = new THREE.Group();
  knee.position.y = front ? -0.4 : -0.36;
  hipPivot.add(knee);
  const shin = capsule(front ? 0.11 : 0.1, 0.24, mats.fleshDark);
  shin.position.y = -0.2;
  knee.add(shin);
  const greave = part(new THREE.CylinderGeometry(front ? 0.15 : 0.13, front ? 0.13 : 0.11, 0.26, 12), mats.bronze, { outline: OUT });
  greave.position.y = -0.18;
  greave.scale.z = 0.9;
  knee.add(greave);
  const gs = spiral(mats.gold, 0.05, x > 0 ? 1 : -1);
  gs.position.set(0, -0.17, front ? 0.15 : 0.13);
  knee.add(gs);
  const foot = sphere(0.12, mats.fleshDark, OUT, 12);
  foot.position.set(0, -0.4, 0.05);
  foot.scale.set(1.1, 0.55, 1.3);
  knee.add(foot);
  for (let k = 0; k < 3; k++) {
    const claw = spike(mats.claw, 0.03, 0.14);
    claw.position.set((k - 1) * 0.07, -0.42, 0.2);
    claw.rotation.x = Math.PI / 2 + 0.5;
    knee.add(claw);
  }
  return { hipPivot, knee };
}

// ---------- 後身：獸軀、背甲、臀部雲雷紋盾 ----------
export function buildHindBody(mats, body) {
  // 獸軀：臀部厚、腰身收窄的長形軀幹（不用橢球）
  const barrel = lengthwise([[-1.0, 0.18, 0.18], [-0.86, 0.29, 0.29], [-0.62, 0.31, 0.3], [-0.38, 0.24, 0.25], [-0.12, 0.23, 0.26], [0.15, 0.21, 0.24]], mats.flesh, { power: 2.6 });
  barrel.position.y = 0.88;
  body.add(barrel);
  for (let i = 0; i < 5; i++) {
    const z = 0.02 - i * 0.2;
    const k = Math.sin(((i + 0.5) / 5) * Math.PI);
    const pl = plate(mats, 0.34 + k * 0.1, 0.07, 0.2);
    pl.position.set(0, 1.1 + k * 0.06, z);
    pl.rotation.x = -0.15;
    body.add(pl);
    const sp = spike(mats.bronzeDark, 0.035, 0.12);
    sp.position.set(0, 1.18 + k * 0.06, z);
    sp.rotation.x = -0.5;
    body.add(sp);
  }
  [-1, 1].forEach((s) => {
    const disc = part(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 20), mats.bronze, { outline: OUT });
    disc.rotation.z = Math.PI / 2;
    disc.position.set(s * 0.32, 0.9, -0.66);
    body.add(disc);
    const sp = spiral(mats.gold, 0.15, s);
    sp.position.set(s * 0.35, 0.9, -0.66);
    sp.rotation.y = s * Math.PI / 2;
    body.add(sp);
  });
}

// ---------- 長尾：一節節帶背甲與棘刺，末端上翹 ----------
export function buildTail(mats, body) {
  const segs = [];
  let parent = body;
  const start = new THREE.Group();
  start.position.set(0, 1.0, -0.95);
  body.add(start);
  parent = start;
  for (let i = 0; i < 7; i++) {
    const seg = new THREE.Group();
    if (i > 0) seg.position.z = -0.2;
    const r = 0.13 * (1 - i * 0.11);
    const m = sphere(r, mats.flesh, OUT, 12);
    m.scale.set(1, 0.9, 1.6);
    m.position.z = -0.1;
    seg.add(m);
    const pl = part(new RoundedBoxGeometry(r * 1.8, r * 0.5, 0.18, 2, r * 0.2), mats.bronze, { outline: 0.01 });
    pl.position.set(0, r * 0.8, -0.1);
    seg.add(pl);
    const sp = spike(mats.bronzeDark, r * 0.35, r * 1.4);
    sp.position.set(0, r * 1.3, -0.1);
    sp.rotation.x = -0.5;
    seg.add(sp);
    parent.add(seg);
    segs.push(seg);
    parent = seg;
  }
  return segs;
}
