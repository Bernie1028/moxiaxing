// ===== 3D 魔王：饕餮（依 references/饕餮.jpg：人身獸軀、青銅獸面盔與牛角、帶眼肩甲、火喉巨口、長尾） =====
// 《山海經》：羊身人面，其目在腋下，虎齒人爪。這裡的「腋下之目」做在肩甲上。
// 部件造型在 taotieParts.js；這裡負責組裝、動作與煙霧。碰撞範圍 52×44px，外形不可大幅超出。
import * as THREE from 'three';
import { collectMaterials, setFlash, setOpacity } from '../toon.js';
import { radialGlowTexture } from '../util.js';
import {
  createMaterials, buildHead, buildTorso, buildArm, buildLeg, buildHindBody, buildTail,
} from './taotieParts.js';

const SCALE = 1.7; // 外觀放大（碰撞範圍 52×44px 不變）；衝撞時上身前壓，跳過時不會穿過身體
const YAW = Math.PI / 2 - 0.65;
const LEG_Y = 0.84;
const HUNCH = 0.2;

function buildBody(mats, body) {
  buildHindBody(mats, body);
  const tail = buildTail(mats, body);
  const legs = [
    buildLeg(mats, -0.28, LEG_Y, -0.68, false), buildLeg(mats, 0.28, LEG_Y, -0.68, false),
    buildLeg(mats, -0.3, LEG_Y, 0.28, true), buildLeg(mats, 0.3, LEG_Y, 0.28, true),
  ];
  legs.forEach((l) => body.add(l.hipPivot));
  const torso = new THREE.Group();
  torso.position.set(0, 0.9, 0.3);
  torso.scale.setScalar(1.25);
  body.add(torso);
  const { plaqueEyes } = buildTorso(mats, torso);
  const arms = [buildArm(mats, -1), buildArm(mats, 1)];
  arms.forEach((a) => torso.add(a.shoulder));
  const { head, eyes, jaw } = buildHead(mats);
  head.position.set(0, 0.74, 0.12);
  torso.add(head);
  return { tail, legs, torso, arms, head, eyes, jaw, plaqueEyes };
}

export function createTaotie(scene) {
  const mats = createMaterials();
  const root = new THREE.Group();
  root.scale.setScalar(SCALE);
  const body = new THREE.Group();
  root.add(body);
  const { tail, legs, torso, arms, head, eyes, jaw, plaqueEyes } = buildBody(mats, body);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.material.userData.keepOpacity = true;
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.02, -0.3);
  shadow.scale.set(0.8, 1.5, 1);
  root.add(shadow);
  const nostril = new THREE.Object3D();
  nostril.position.set(0, -0.03, 0.48);
  head.add(nostril);
  scene.add(root);
  const smokeTex = radialGlowTexture();
  const smoke = Array.from({ length: 10 }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: '#4a4440', transparent: true, depthWrite: false, opacity: 0 }));
    scene.add(sp);
    return { sp, life: 0, vel: new THREE.Vector3() };
  });
  const miasma = Array.from({ length: 8 }, (_, k) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: k % 2 ? '#2a1838' : '#140c1a', transparent: true, depthWrite: false, opacity: 0.4 }));
    scene.add(sp);
    return sp;
  });
  function updateMiasma(t, visible) {
    miasma.forEach((sp, k) => {
      sp.visible = visible;
      if (!visible) return;
      const a = t * 0.012 + (k / miasma.length) * Math.PI * 2;
      sp.position.set(root.position.x + Math.cos(a) * 1.7, root.position.y + 0.5 + Math.sin(t * 0.03 + k) * 0.3 + (k % 3) * 0.35, root.position.z + Math.sin(a) * 0.9);
      const sc = 1.4 + Math.sin(t * 0.04 + k * 1.7) * 0.4;
      sp.scale.set(sc, sc, 1);
    });
  }
  let smokeIdx = 0;
  const tmpV = new THREE.Vector3();
  function puffSmoke(t, active) {
    if (active && t % 34 === 0) {
      for (let k = 0; k < 2; k++) {
        const p = smoke[smokeIdx++ % smoke.length];
        nostril.getWorldPosition(p.sp.position);
        p.life = 1;
        tmpV.set(Math.cos(root.rotation.y) * 0 + Math.sin(root.rotation.y) * 0.03, 0.02 + k * 0.01, 0.01);
        p.vel.copy(tmpV);
      }
    }
    for (const p of smoke) {
      if (p.life <= 0) { p.sp.visible = false; continue; }
      p.life -= 0.02;
      p.sp.visible = root.visible;
      p.sp.position.add(p.vel);
      const sc = 0.4 + (1 - p.life) * 1.2;
      p.sp.scale.set(sc, sc, 1);
      p.sp.material.opacity = p.life * 0.55;
    }
  }
  const materials = collectMaterials(root);
  const glowMarkers = [
    ...eyes.map((obj) => ({ obj, r: 0.4, rgb: '255,180,50', a: 0.9 })),
    ...arms.map((a) => ({ obj: a.eye, r: 0.25, rgb: '255,190,60', a: 0.7 })),
    ...plaqueEyes.map((obj) => ({ obj, r: 0.12, rgb: '255,190,60', a: 0.5 })),
  ];
  const mouthMarker = { obj: jaw, r: 0.7, rgb: '255,150,60', a: 0.6 };

  // 手臂姿勢：[肩 x, 肩 z（往外張）, 肘 x]
  function armPose(s, b, t) {
    if (s === 'windCharge' || s === 'charge') return [0.9, 0.25, -0.5];
    if (s === 'inhale' || s === 'windSpit' || s === 'spit') return [-0.5, 0.9, -0.6];
    if (s === 'bite') return [-1.1, 0.2, -0.3];
    if (s === 'leap' || s === 'windLeap') return [-2.3, 0.4, -0.4];
    if (s === 'land') return [-0.3, 0.6, -1.0];
    if (s === 'stunned') return [0.2, 0.05, -0.1 + Math.sin(t * 0.1) * 0.1];
    return [-0.15 + Math.sin(t * 0.04) * 0.05, 0.2, -0.5];
  }

  function torsoPose(s, t) {
    if (s === 'windCharge' || s === 'charge') return { lean: 0.55, headX: -0.3 };
    if (s === 'inhale' || s === 'windSpit' || s === 'spit') return { lean: -0.12, headX: -0.25 };
    if (s === 'bite') return { lean: 0.5, headX: 0.15 };
    if (s === 'land') return { lean: 0.45, headX: -0.1 };
    if (s === 'stunned') return { lean: 0.35 + Math.sin(t * 0.1) * 0.05, headX: 0.35 };
    return { lean: HUNCH + Math.sin(t * 0.04) * 0.02, headX: 0 };
  }

  function legPose(s, b) {
    const air = s === 'leap';
    const crouch = s === 'land' || s === 'windLeap';
    const gait = s === 'charge' ? b.anim * 0.55 : s === 'idle' && Math.abs(b.vx) > 0 ? b.anim * 0.2 : 0;
    legs.forEach((l, i) => {
      const phase = gait + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0);
      const swing = gait ? Math.sin(phase) * 0.5 : 0;
      if (air) {
        l.hipPivot.rotation.x = i > 1 ? -0.9 : 0.8;
        l.knee.rotation.x = i > 1 ? 1.2 : -1.0;
      } else {
        const bend = crouch ? 0.5 : 0;
        l.hipPivot.rotation.x = swing - bend * (i > 1 ? 1 : -1);
        l.knee.rotation.x = (Math.max(0, -Math.sin(phase)) * 0.6 * (gait ? 1 : 0) + bend * 1.4) * (i > 1 ? 1 : -1);
      }
    });
    body.position.y = crouch ? -0.12 : 0;
  }

  function pose(b, t) {
    const s = b.state;
    const open = s === 'inhale' || s === 'windSpit' || s === 'spit' || (s === 'bite' && b.t < 3);
    const stunned = s === 'stunned';
    legPose(s, b);
    const { lean, headX } = torsoPose(s, t);
    torso.rotation.x = lerp(torso.rotation.x, lean, 0.25);
    head.rotation.x = lerp(head.rotation.x, headX - lean * 0.6, 0.25);
    head.rotation.z = stunned ? Math.sin(t * 0.15) * 0.18 : 0;
    const [sx, sz, ex] = armPose(s, b, t);
    arms.forEach((a, i) => {
      const side = i ? 1 : -1;
      a.shoulder.rotation.x = lerp(a.shoulder.rotation.x, sx, 0.3);
      a.shoulder.rotation.z = lerp(a.shoulder.rotation.z, -side * sz, 0.3);
      a.elbow.rotation.x = lerp(a.elbow.rotation.x, ex, 0.3);
    });
    jaw.rotation.x = lerp(jaw.rotation.x, open ? 0.7 : 0, 0.35);
    const whip = s === 'charge' ? 0.35 : 0.12;
    tail.forEach((seg, k) => {
      seg.rotation.y = Math.sin(t * 0.06 - k * 0.6) * whip;
      seg.rotation.x = k === 0 ? -0.55 : k < 3 ? 0.05 : 0.32;
    });
    const glow = stunned ? 0.2 : 3.4;
    eyes.forEach((e) => { e.material.emissiveIntensity = glow; });
    return open;
  }

  return {
    root,
    markers(b) {
      if (b.state === 'dying') return [];
      const list = b.state === 'stunned' ? glowMarkers.slice(2) : glowMarkers.slice();
      if (b.state === 'inhale' || b.state === 'spit' || b.state === 'windSpit') list.push(mouthMarker);
      return list;
    },
    update(b, t) {
      root.rotation.y = b.facing * YAW;
      const flash = b.flash > 0 || (b.state === 'dying' && b.t < 40 && b.t % 8 < 4);
      setFlash(materials, flash);
      pose(b, t);
      setOpacity(root, b.state === 'dying' ? Math.max(0, 1 - b.t / 160) : 1);
      shadow.visible = b.state !== 'dying';
      updateMiasma(t, root.visible && b.state !== 'dying' && b.state !== 'intro');
      puffSmoke(t, b.state === 'idle' || b.state === 'windCharge' || b.state === 'stunned' || b.state === 'land');
    },
  };
}
