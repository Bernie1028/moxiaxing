// ===== 3D 小怪：骷髏鴉（依 references/骷髏鴉.jpg：鳥頭骨長喙、黃色鬼眼、亂羽直立身軀、
// 白骨翼架掛黑羽與紅符條、繩綁手腕腳踝、鳥爪） =====
// 模型面向 +z；原點在身體中心（對應碰撞框中心，碰撞範圍 12×9px）。
import * as THREE from 'three';
import { part, toonMat, collectMaterials, setFlash, setDissolve } from '../toon.js';
import { taperGeometry } from './shapes.js';
import { disposeTree } from '../util.js';

const OUT = 0.016;
const CROW_HEAD = 1.5; // 頭部放大倍率（約 3.5 頭身）
const CROW_SCALE = 1.3;

function talisman(mats, len = 0.14) {
  const pivot = new THREE.Group();
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.035, len), mats.talisman);
  paper.position.y = -len / 2;
  pivot.add(paper);
  return pivot;
}

// 翼：白骨上臂＋前臂（末端骨爪），骨下垂掛一排黑羽，綁紅符
function buildWing(mats, side) {
  const pivot = new THREE.Group();
  pivot.position.set(side * 0.13, 0.16, -0.04);
  const upper = part(new THREE.CapsuleGeometry(0.022, 0.2, 3, 6), mats.bone, { outline: 0.006 });
  upper.rotation.z = side * -Math.PI / 2 + side * 0.9;
  upper.position.set(side * 0.08, 0.07, 0);
  pivot.add(upper);
  const elbow = new THREE.Group();
  elbow.position.set(side * 0.16, 0.14, 0);
  pivot.add(elbow);
  const knob = part(new THREE.SphereGeometry(0.03, 8, 6), mats.bone, { outline: 0.006 });
  elbow.add(knob);
  const fore = part(new THREE.CapsuleGeometry(0.018, 0.3, 3, 6), mats.bone, { outline: 0.006 });
  fore.rotation.z = side * -0.25;
  fore.position.set(side * 0.04, -0.15, 0);
  elbow.add(fore);
  const hook = part(new THREE.ConeGeometry(0.018, 0.08, 5), mats.bone, { outline: 0.005 });
  hook.position.set(0, 0.04, 0);
  hook.rotation.z = side * 0.6;
  elbow.add(hook);
  for (let k = 0; k < 8; k++) {
    // 飛羽用壓扁的錐體：任何角度都看得到，不會像平面一樣側看變成一條線
    const len = 0.22 + k * 0.03;
    const hang = new THREE.Group();
    hang.position.set(side * (0.0 + k * 0.016), 0.02 - k * 0.04, -0.008 * k);
    hang.rotation.z = side * (-0.15 + k * 0.07);
    const f = part(new THREE.ConeGeometry(0.055, len, 5), k % 2 ? mats.feather : mats.featherLight, { outline: 0.004 });
    f.scale.z = 0.3;
    f.rotation.x = Math.PI;
    f.position.y = -len / 2;
    hang.add(f);
    elbow.add(hang);
  }
  const tag = talisman(mats);
  tag.position.set(side * 0.03, -0.04, 0.03);
  elbow.add(tag);
  return { pivot, tag };
}

function buildHead(mats) {
  const head = new THREE.Group();
  head.position.set(0, 0.26, 0.05);
  const skull = part(new THREE.SphereGeometry(0.085, 14, 10), mats.bone, { outline: 0.01 });
  skull.scale.set(0.95, 0.9, 1.05);
  head.add(skull);
  const beak = part(new THREE.ConeGeometry(0.04, 0.2, 6), mats.bone, { outline: 0.008 });
  beak.position.set(0, -0.03, 0.15);
  beak.rotation.x = Math.PI / 2 + 0.35;
  beak.scale.set(1, 1, 0.7);
  head.add(beak);
  const eyes = [-1, 1].map((s) => {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), mats.void);
    socket.position.set(s * 0.045, 0.01, 0.06);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), mats.eye);
    e.position.set(s * 0.05, 0.01, 0.075);
    head.add(socket, e);
    return e;
  });
  for (let k = 0; k < 5; k++) {
    const spike = part(new THREE.ConeGeometry(0.02, 0.1 + hash2(k, 4) * 0.05, 4), mats.feather, { outline: 0.004 });
    spike.position.set((k - 2) * 0.025, 0.07, -0.04);
    spike.rotation.set(-0.7, 0, (k - 2) * 0.3);
    head.add(spike);
  }
  return { head, eyes };
}

function buildLeg(mats, side) {
  const hip = new THREE.Group();
  hip.position.set(side * 0.045, -0.15, 0);
  const shin = part(new THREE.CapsuleGeometry(0.02, 0.13, 3, 6), mats.skin, { outline: 0.006 });
  shin.position.y = -0.08;
  hip.add(shin);
  const wrap = part(new THREE.CylinderGeometry(0.026, 0.026, 0.03, 8), mats.rope, { outline: 0 });
  wrap.position.y = -0.12;
  hip.add(wrap);
  const tag = talisman(mats, 0.08);
  tag.position.set(side * 0.02, -0.12, 0.02);
  hip.add(tag);
  for (let k = 0; k < 3; k++) {
    const toe = part(new THREE.ConeGeometry(0.01, 0.07, 4), mats.claw, { outline: 0.004 });
    toe.position.set((k - 1) * 0.02, -0.18, 0.03);
    toe.rotation.set(Math.PI / 2 + 0.6, 0, (k - 1) * 0.4);
    hip.add(toe);
  }
  return hip;
}

function buildHand(mats, side) {
  const arm = new THREE.Group();
  arm.position.set(side * 0.1, 0.06, 0.04);
  const fore = part(new THREE.CapsuleGeometry(0.02, 0.08, 3, 6), mats.skin, { outline: 0.006 });
  fore.position.y = -0.05;
  arm.add(fore);
  const wrap = part(new THREE.CylinderGeometry(0.025, 0.025, 0.025, 8), mats.rope, { outline: 0 });
  wrap.position.y = -0.08;
  arm.add(wrap);
  for (let k = 0; k < 3; k++) {
    const claw = part(new THREE.ConeGeometry(0.009, 0.07, 4), mats.claw, { outline: 0.004 });
    claw.position.set((k - 1) * 0.016, -0.13, 0.01);
    claw.rotation.set(Math.PI - 0.3, 0, (k - 1) * 0.3);
    arm.add(claw);
  }
  return arm;
}

export function createCrow(scene) {
  const mats = {
    feather: toonMat('#1c1a20', { side: THREE.DoubleSide }),
    featherLight: toonMat('#2c2a32', { side: THREE.DoubleSide }),
    bone: toonMat('#e0d6be'),
    skin: toonMat('#5a5048'),
    claw: toonMat('#cfc4ae'),
    rope: toonMat('#8a6a48'),
    talisman: toonMat('#c8463a', { side: THREE.DoubleSide }),
    void: toonMat('#0a080c'),
    eye: toonMat('#ffd84a', { emissive: new THREE.Color('#ffc020'), emissiveIntensity: 1.6 }),
  };
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  // 瘦長身軀：胸口較寬、往下收窄（不用蛋形）
  const torso = part(taperGeometry([[-0.17, 0.055, 0.05], [-0.08, 0.085, 0.07], [0.05, 0.1, 0.08], [0.14, 0.11, 0.075], [0.2, 0.06, 0.055]], { power: 2.4, seg: 16 }), mats.feather, { outline: OUT });
  body.add(torso);
  // 亂羽：胸前與腹下的羽尖
  for (let k = 0; k < 7; k++) {
    const a = (k / 6 - 0.5) * 2.2;
    const tuft = part(new THREE.ConeGeometry(0.03, 0.12, 4), k % 2 ? mats.featherLight : mats.feather, { outline: 0 });
    tuft.position.set(Math.sin(a) * 0.07, -0.13, Math.cos(a) * 0.05);
    tuft.rotation.set(Math.PI + Math.cos(a) * 0.3, 0, Math.sin(a) * 0.4);
    body.add(tuft);
  }
  const { head, eyes } = buildHead(mats);
  // Q 版：頭放大、整體放大，畫面上看得清楚（碰撞範圍不變）
  head.scale.setScalar(CROW_HEAD);
  head.position.y = 0.2 + 0.06 * CROW_HEAD;
  body.add(head);
  const wings = [buildWing(mats, -1), buildWing(mats, 1)];
  wings.forEach((w) => body.add(w.pivot));
  const hands = [buildHand(mats, -1), buildHand(mats, 1)];
  hands.forEach((h) => body.add(h));
  const legs = [buildLeg(mats, -1), buildLeg(mats, 1)];
  legs.forEach((l) => body.add(l));
  // 尾羽：三根往後下方垂的壓扁錐
  for (let k = 0; k < 3; k++) {
    const hang = new THREE.Group();
    hang.position.set((k - 1) * 0.035, -0.12, -0.07);
    hang.rotation.set(-0.5, 0, (k - 1) * 0.25);
    const tf = part(new THREE.ConeGeometry(0.045, 0.24, 5), k === 1 ? mats.featherLight : mats.feather, { outline: 0.004 });
    tf.scale.z = 0.3;
    tf.rotation.x = Math.PI;
    tf.position.y = -0.12;
    hang.add(tf);
    body.add(hang);
  }
  root.scale.setScalar(CROW_SCALE);
  scene.add(root);
  const materials = collectMaterials(root);
  const markers = eyes.map((obj) => ({ obj, r: 0.09, rgb: '255,210,80', a: 0.8 }));

  return {
    root,
    markers: () => markers,
    update(e) {
      root.rotation.y = (e.facing < 0 ? -1 : 1) * (Math.PI / 2 - 0.95); // 偏正面，讓張開的翅膀看得到
      const flap = Math.sin(e.t * 0.45);
      wings.forEach((w, i) => {
        const side = i ? 1 : -1;
        w.pivot.rotation.z = side * (flap * 0.6 - 0.1);
        w.pivot.rotation.y = side * 0.35;
        w.tag.rotation.x = 0.3 + flap * 0.4;
      });
      legs.forEach((l, i) => { l.rotation.x = 0.3 + Math.sin(e.t * 0.1 + i) * 0.15; });
      hands.forEach((h, i) => { h.rotation.x = -0.4 + Math.sin(e.t * 0.12 + i * 2) * 0.15; });
      body.rotation.x = 0.15 + Math.sin(e.t * 0.07) * 0.1;
      body.position.y = -flap * 0.03;
      root.rotation.z = e.dead ? Math.PI : 0;
      if (e.dead) markers.length = 0;
      setFlash(materials, e.flash > 0);
      setDissolve(root, materials, e.dead ? Math.min(1, Math.max(0, (e.dead - 6) / 28)) : 0);
    },
    dispose() { scene.remove(root); disposeTree(root); },
  };
}
