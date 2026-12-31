// ===== 墨潮伸出的手：枯瘦、指節分明，從浪裡探出、張開、猛然一抓，再縮回墨裡 =====
// 手臂是墨色，到手指才泛白，和浪裡的臉同一種蒼白。
// 每隻手是一副骨架：手臂數節、掌骨四根、手指各三節。所有骨頭共用幾個 InstancedMesh，畫起來只要幾次。
// 只是畫面：碰到主角與否仍看 js/tide.js 的前緣，所以手指永遠停在主角身後一點點。
import * as THREE from 'three';
import { inkSurface } from './ink.js';

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const ARM_SEGS = 6;
const HAND_LEN = 1.35; // 大小為 1 的手由腕到指尖多長（格）
const SPARE_ARM = 2; // 手臂藏在浪裡的長度
const PLAYER_GAP = 0.45; // 指尖離主角至少多遠（格）
const HELD_REACH = 0.4; // 被燈火擋住時手縮回來

// 掌骨與手指：fan 散開的角度、len 相對長短；拇指少一根掌骨、角度大
const FINGERS = [{ fan: 0.34, len: 0.86 }, { fan: 0.12, len: 1.02 }, { fan: -0.09, len: 1.06 }, { fan: -0.3, len: 0.94 }];
const THUMB = { fan: -0.95, len: 0.8 };
const PALM = { len: 0.44, r: 0.1, wide: 0.2, thick: 0.1 };
const PHALANGES = [{ len: 0.38, r: 0.088 }, { len: 0.3, r: 0.076 }, { len: 0.3, r: 0.066 }];

// y 高度、z 前後、size 大小、reach 最遠伸到浪頭前幾格、pitch 往上（正）或往下（負）、roll 手掌翻轉、period 抓一次要幾格
const HANDS = [
  { y: 6.3, z: 0.7, size: 2.5, reach: 5.2, pitch: -0.3, roll: 0.45, period: 150, off: 0 },
  { y: 3.45, z: -0.7, size: 1.5, reach: 4.4, pitch: -0.03, roll: 0.9, period: 112, off: 0.55 },
  { y: 8.6, z: -0.3, size: 2.1, reach: 4.6, pitch: -0.42, roll: -0.35, period: 176, off: 0.4 },
  { y: 4.7, z: 0.95, size: 1.35, reach: 3.2, pitch: 0.1, roll: -0.5, period: 98, off: 0.2 },
  { y: 10.4, z: 0.6, size: 1.8, reach: 3.6, pitch: 0.3, roll: 0.3, period: 164, off: 0.75 },
  { y: 3.3, z: 1.05, size: 1.25, reach: 3, pitch: -0.05, roll: 1.2, period: 124, off: 0.05 },
  { y: 7.4, z: -0.9, size: 1.5, reach: 3.8, pitch: 0.16, roll: 0.2, period: 136, off: 0.9 },
];
// 由手臂到指尖的深淺：0 是墨、1 是蒼白
const TINT = { wrist: 0.1, palm: 0.4, finger: 0.8, claw: 0.95 };
const SKIN = '#b8ad9a';
const DRIPS = 3; // 每隻手指尖滴幾滴墨
const BONES = 1 + FINGERS.length * (1 + PHALANGES.length - 1) + PHALANGES.length - 1;
const TIPS = FINGERS.length + 1;

// 一節骨頭：沿 +x 長 1、半徑約 1，兩端是凸起的關節
const limbGeometry = () => inkSurface((a, v) => {
  const angle = a * Math.PI * 2;
  const cap = Math.sqrt(Math.max(0, 1 - Math.max(0, Math.abs(v - 0.5) * 2 - 0.82) ** 2 / 0.0324));
  const r = cap * (0.74 + 0.36 * Math.exp(-((v / 0.16) ** 2)) + 0.16 * Math.exp(-(((v - 1) / 0.16) ** 2)));
  return [v * 1.12 - 0.06, Math.cos(angle) * r, Math.sin(angle) * r];
}, 9, 12);

// 手臂的一節：兩端是半球、彼此重疊，接起來是一條光滑的手臂
const armGeometry = () => inkSurface((a, v) => {
  const angle = a * Math.PI * 2;
  const r = Math.sqrt(Math.max(0, 1 - Math.max(0, Math.abs(v - 0.5) * 2 - 0.7) ** 2 / 0.09)) * lerp(1, 0.9, v);
  return [v * 1.4 - 0.2, Math.cos(angle) * r, Math.sin(angle) * r];
}, 10, 14);

// 指尖：越來越細的爪，微微往下勾
const clawGeometry = () => inkSurface((a, v) => {
  const angle = a * Math.PI * 2;
  const r = Math.min(1, v * 9) * (1 - v) ** 0.75 * 1.1 + 0.01;
  return [v * 1.25 - 0.06, Math.cos(angle) * r, Math.sin(angle) * r - v * v * 1.6];
}, 9, 10);

const node = (parent, x = 0) => {
  const o = new THREE.Object3D();
  o.position.x = x;
  parent.add(o);
  return o;
};

function makeFinger(wrist, { fan, len }, thumb) {
  const base = node(wrist);
  const palm = thumb ? PALM.len * 0.5 : PALM.len;
  const joints = [];
  let parent = base;
  let x = palm;
  for (const p of thumb ? PHALANGES.slice(1) : PHALANGES) {
    const joint = node(parent, x);
    joints.push({ joint, len: p.len * len, r: p.r });
    parent = joint;
    x = p.len * len;
  }
  return { base, joints, fan, thumb, palm };
}

// 關節之間的皮膚凹陷處積著墨，爪尖也是黑的
function stain(geo, darkAt) {
  const { count, array } = geo.attributes.position;
  const color = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.fill(clamp(1 - darkAt(array[i * 3]), 0.05, 1), i * 3, i * 3 + 3);
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return geo;
}

// 骨架只用來算每節骨頭的位置，不加進場景
function makeHand(spec) {
  const root = new THREE.Object3D();
  const length = spec.reach + SPARE_ARM;
  const arm = [];
  let parent = root;
  for (let i = 0; i < ARM_SEGS; i++) {
    parent = node(parent, i ? length / ARM_SEGS : 0);
    arm.push(parent);
  }
  const wrist = node(parent, length / ARM_SEGS);
  wrist.scale.setScalar(spec.size);
  const fingers = [...FINGERS.map((f) => makeFinger(wrist, f, false)), makeFinger(wrist, THUMB, true)];
  return { ...spec, root, arm, wrist, fingers, length };
}

// 一次抓取：探出 → 張開 → 猛抓 → 抽搐著縮回。ext 伸出多少、curl 握得多緊
function grasp(k, t) {
  const back = smoothstep(k, 0.74, 1);
  const snap = smoothstep(k, 0.44, 0.5);
  const twitch = snap * (1 - back) * Math.sin(t * 0.9) * 0.05;
  return {
    ext: (smoothstep(k, 0, 0.36) * 0.72 + snap * 0.28) * (1 - back) + twitch * 0.3,
    curl: lerp(lerp(0.55, 0.1, smoothstep(k, 0.15, 0.42)), 0.95, smoothstep(k, 0.48, 0.58)) + twitch,
  };
}

function poseHand(h, t, front, gap, held) {
  const { ext, curl } = grasp((t / h.period + h.off) % 1, t);
  const start = front(h.y) - 0.5;
  const reach = Math.min(h.reach, Math.max(0.6, gap - PLAYER_GAP)) * (held ? HELD_REACH : 1);
  const tip = lerp(start, Math.max(start, reach), ext);
  const total = h.length + HAND_LEN * h.size;
  h.root.position.set(tip - Math.cos(h.pitch) * total, h.y - Math.sin(h.pitch) * (total - 1.5), h.z);
  h.root.rotation.z = h.pitch;
  h.arm.forEach((seg, i) => {
    if (i) seg.rotation.set(0, 0, Math.sin(t * 0.05 + i * 1.1 + h.off * 9) * 0.05);
  });
  h.wrist.rotation.set(h.roll + Math.sin(t * 0.04 + h.off * 20) * 0.15, 0, Math.sin(t * 0.07 + h.off * 12) * 0.12);
  h.fingers.forEach((f, i) => {
    const own = clamp(curl + Math.sin(t * 0.11 + i * 1.7 + h.off * 5) * 0.09, 0, 1.1);
    f.base.rotation.z = f.fan * 0.75;
    f.joints.forEach(({ joint }, j) => {
      joint.rotation.set(0, own * (f.thumb ? 0.6 : 0.95), j === 0 ? f.fan * (0.75 - own * 0.6) : 0);
    });
  });
  h.root.updateMatrixWorld(true);
}

export function createHands(front) {
  const hands = HANDS.map(makeHand);
  const skin = new THREE.MeshLambertMaterial({ color: SKIN, vertexColors: true, side: THREE.DoubleSide });
  const limbs = new THREE.InstancedMesh(stain(limbGeometry(), (x) => 0.5 * Math.exp(-(((x - 1) / 0.16) ** 2))), skin, HANDS.length * BONES);
  const arms = new THREE.InstancedMesh(stain(armGeometry(), () => 0), skin, HANDS.length * ARM_SEGS);
  const claws = new THREE.InstancedMesh(stain(clawGeometry(), (x) => smoothstep(x, 0.45, 1)), skin, HANDS.length * TIPS);
  const drips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 7, 6), new THREE.MeshBasicMaterial({ color: '#08070b' }), HANDS.length * DRIPS);
  const group = new THREE.Group();
  group.add(arms, limbs, claws, drips);
  for (const m of group.children) m.frustumCulled = false;

  const m4 = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const count = { arm: 0, limb: 0, claw: 0 };
  const shade = new THREE.Color();
  function put(mesh, key, bone, tint, [len, ry, rz = ry]) {
    const i = count[key]++;
    mesh.setMatrixAt(i, m4.makeScale(len, ry, rz).premultiply(bone.matrixWorld));
    mesh.setColorAt(i, shade.setScalar(tint));
  }

  function placeBones(h) {
    const seg = h.length / ARM_SEGS;
    h.arm.forEach((bone, i) => put(arms, 'arm', bone, lerp(0.015, TINT.wrist, (i / (ARM_SEGS - 1)) ** 4), [seg, h.size * lerp(0.24, 0.13, i / (ARM_SEGS - 1))]));
    put(limbs, 'limb', h.wrist, TINT.palm * 0.6, [PALM.len * 1.05, PALM.wide, PALM.thick]); // 手掌
    for (const f of h.fingers) {
      if (!f.thumb) put(limbs, 'limb', f.base, TINT.palm, [f.palm, PALM.r]);
      f.joints.forEach(({ joint, len, r }, j) => {
        if (j === f.joints.length - 1) put(claws, 'claw', joint, TINT.claw, [len, r]);
        else put(limbs, 'limb', joint, TINT.finger, [len, r]);
      });
    }
  }

  // 墨從指尖牽著往下滴
  function placeDrips(h, i, t) {
    for (let d = 0; d < DRIPS; d++) {
      const k = (t / 46 + hash2(i, d + 61)) % 1;
      const { joint, len } = h.fingers[(d * 2) % h.fingers.length].joints.at(-1);
      at.set(len, 0, 0).applyMatrix4(joint.matrixWorld);
      const s = 0.7 + hash2(d, i + 71) * 0.8;
      m4.makeScale(s, s * (1.3 + k * 2), s).setPosition(at.x, at.y - k * k * 3.2, at.z);
      drips.setMatrixAt(i * DRIPS + d, m4);
    }
  }

  return {
    group,
    // gap：主角在浪頭前幾格
    update(t, burn, gap, held) {
      group.visible = burn < 0.25;
      drips.visible = burn === 0;
      Object.assign(count, { arm: 0, limb: 0, claw: 0 });
      hands.forEach((h, i) => {
        poseHand(h, t, front, gap, held);
        placeBones(h);
        placeDrips(h, i, t);
      });
      for (const m of group.children) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    },
  };
}
