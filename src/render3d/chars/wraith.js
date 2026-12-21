// ===== 3D 小怪：墨魘（依 references/墨魘.jpg：鬼角骷髏頭、披散長髮、殘破墨紅長袍、外露血色肋骨、雙骨爪、紅綠鬼火） =====
// 模型面向 +z；飄浮無腳，下擺碎成布條。碰撞範圍 12×15px。
import * as THREE from 'three';
import { part, toonMat, collectMaterials, setFlash, setDissolve } from '../toon.js';
import { makeCanvas, smoothTexture, disposeTree } from '../util.js';
import { taperGeometry, tornJag } from './shapes.js';

const OUT = 0.018;
const WRAITH_HEAD = 1.45; // 頭部放大倍率（約 3.5 頭身）
const WRAITH_SCALE = 1.15;
const v2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
const JAW_TEETH = 6;
// 被打倒後幾格開始墨散溶解、幾格散完（踩扁的會在 40 格時移除，斬飛的飛出畫面才移除）
const DISSOLVE_START = 6;
const DISSOLVE_FRAMES = 28;
const deathDissolve = (e) => (e.dead ? Math.min(1, Math.max(0, (e.dead - DISSOLVE_START) / DISSOLVE_FRAMES)) : 0);
const WISP_COLORS = ['200,40,40', '255,70,60', '90,208,160', '170,30,30'];
// 碎布條：[繞身角度, 長度, 材質]
const RAGS = [[-0.9, 0.34, 'robe'], [-0.25, 0.26, 'robeRed'], [0.4, 0.38, 'robe'], [1.1, 0.28, 'robeRed']];

// 骷髏臉貼圖（u=0.25 為正面）：深眼窩、倒心鼻孔、上排牙
function skullTexture() {
  const { c, ctx } = makeCanvas(256, 128);
  ctx.fillStyle = '#e2d8c2';
  ctx.fillRect(0, 0, 256, 128);
  const cx = 64;
  ctx.fillStyle = 'rgba(120,100,80,0.35)';
  ctx.fillRect(cx - 34, 30, 68, 6);
  ctx.fillStyle = '#140a0a';
  [-1, 1].forEach((s) => {
    ctx.beginPath();
    ctx.ellipse(cx + s * 15, 56, 11, 12, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.beginPath();
  ctx.moveTo(cx, 70);
  ctx.lineTo(cx - 5, 80);
  ctx.lineTo(cx + 5, 80);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(cx - 18, 88, 36, 10);
  ctx.fillStyle = '#e8dfca';
  for (let k = 0; k < 6; k++) ctx.fillRect(cx - 17 + k * 6, 88, 4, 6);
  ctx.strokeStyle = '#6a5a48';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + 6, 16);
  ctx.lineTo(cx + 1, 36);
  ctx.lineTo(cx + 6, 44);
  ctx.stroke();
  return smoothTexture(c);
}

// 長袍：瘦長、窄腰寬肩，下擺碎成長短不一的長條（往上的鋸齒）
function robeGeometry() {
  const SEG = 30;
  const jag = tornJag(SEG, 0.3, 15, 2.1);
  const geo = taperGeometry([[0.0, 0.24, 0.17], [0.2, 0.2, 0.14], [0.45, 0.16, 0.11], [0.66, 0.15, 0.105], [0.82, 0.19, 0.115], [0.92, 0.2, 0.11], [0.98, 0.12, 0.08], [1.0, 0.04, 0.04]], {
    seg: SEG, power: 2.4, cap: false, jag: (i) => -jag(i) - 0.04,
  });
  geo.userData.base = geo.attributes.position.array.slice();
  return geo;
}

function buildHead(mats) {
  const head = new THREE.Group();
  head.position.set(0, 1.1, 0.04);
  const skull = part(new THREE.SphereGeometry(0.15, 18, 14), mats.skull, { outline: 0.012 });
  skull.scale.set(0.9, 1.1, 0.9);
  head.add(skull);
  // 下顎：往前突出的骨顎，前緣一排尖牙（設定圖的骷髏張口露齒）
  const jaw = part(new THREE.SphereGeometry(0.085, 12, 8), mats.bone, { outline: 0.01 });
  jaw.position.set(0, -0.12, 0.06);
  jaw.scale.set(1, 0.6, 1);
  head.add(jaw);
  for (let k = 0; k < JAW_TEETH; k++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.035, 4), mats.bone);
    const a = (k / (JAW_TEETH - 1) - 0.5) * 1.6;
    tooth.position.set(Math.sin(a) * 0.06, -0.085, 0.07 + Math.cos(a) * 0.055);
    head.add(tooth);
  }
  const eyes = [-1, 1].map((s) => {
    // 深眼窩：紅眼嵌在一圈墨黑凹陷裡，骷髏臉才有立體感，不像平面面具
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), mats.socket);
    socket.position.set(s * 0.048, 0.012, 0.112);
    socket.scale.set(1, 1.1, 0.5);
    head.add(socket);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), mats.eye); // 紅眼加大：遊玩距離下也看得到
    e.position.set(s * 0.048, 0.01, 0.125);
    head.add(e);
    const horn = part(new THREE.ConeGeometry(0.045, 0.26, 6), mats.horn, { outline: 0.008 }); // 鬼角加大：剪影一看就是鬼
    horn.position.set(s * 0.075, 0.15, -0.01);
    horn.rotation.set(-0.3, 0, s * -0.35);
    head.add(horn);
    const ear = part(new THREE.ConeGeometry(0.02, 0.08, 4), mats.horn, { outline: 0.006 });
    ear.position.set(s * 0.12, 0.02, -0.02);
    ear.rotation.z = s * -1.3;
    head.add(ear);
    return e;
  });
  // 披散長髮：後腦髮團＋往下垂的髮束
  const hairCap = part(new THREE.SphereGeometry(0.14, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.hair, { outline: OUT });
  hairCap.position.set(0, 0.02, -0.03);
  hairCap.rotation.x = -0.6;
  head.add(hairCap);
  const hair = [];
  for (let k = 0; k < 9; k++) {
    const a = (k / 8 - 0.5) * 3.2;
    const pivot = new THREE.Group();
    pivot.position.set(Math.sin(a) * 0.12, 0.06, -Math.cos(a) * 0.09);
    const len = 0.3 + hash2(k, 9) * 0.22;
    const strand = part(new THREE.ConeGeometry(0.035, len, 5), mats.hair, { outline: 0.006 });
    strand.position.y = -len / 2;
    strand.rotation.x = Math.PI;
    pivot.add(strand);
    pivot.rotation.set(0.25, 0, Math.sin(a) * 0.3);
    head.add(pivot);
    hair.push(pivot);
  }
  return { head, eyes, hair };
}

// 袍擺的長條碎布：從下擺垂下、隨風飄動（設定圖下擺是一條條撕裂的長布）
function buildRags(mats, body) {
  return RAGS.map(([a, len, mat]) => {
    const pivot = new THREE.Group();
    pivot.position.set(Math.sin(a) * 0.2, 0.06, Math.cos(a) * 0.13);
    const strip = part(new THREE.PlaneGeometry(0.06, len), mats[mat], { outline: 0.006 });
    strip.position.y = -len / 2;
    pivot.add(strip);
    pivot.rotation.y = a;
    body.add(pivot);
    return pivot;
  });
}

function buildChest(mats, body) {
  const gap = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.28), mats.flesh);
  gap.position.set(0, 0.8, 0.118);
  gap.rotation.x = -0.15;
  body.add(gap);
  for (let k = 0; k < 4; k++) {
    const rib = part(new THREE.TorusGeometry(0.07 - k * 0.006, 0.008, 4, 10, Math.PI), mats.ribs, { outline: 0 });
    rib.position.set(0, 0.88 - k * 0.055, 0.122);
    rib.rotation.set(-0.15, 0, Math.PI);
    body.add(rib);
  }
  [-1, 1].forEach((s) => {
    const lapel = part(new THREE.BoxGeometry(0.05, 0.36, 0.02), mats.robeRed, { outline: 0 });
    lapel.position.set(s * 0.075, 0.8, 0.118);
    lapel.rotation.set(-0.15, 0, s * 0.3);
    body.add(lapel);
  });
  const sash = part(taperGeometry([[0.6, 0.158, 0.112], [0.66, 0.155, 0.11]]), mats.sash, { outline: 0.01 });
  body.add(sash);
}

// 骨爪：細長骨臂＋四根彎曲長指
function buildClawArm(mats, side) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.2, 0.9, 0.0);
  const sleeve = part(new THREE.LatheGeometry(v2([[0.1, -0.3], [0.07, -0.12], [0.06, 0.04]]), 12), mats.robe, { outline: OUT });
  shoulder.add(sleeve);
  const fore = new THREE.Group();
  fore.position.y = -0.24;
  shoulder.add(fore);
  [-1, 1].forEach((k) => {
    const bone = part(new THREE.CapsuleGeometry(0.014, 0.22, 3, 6), mats.bone, { outline: 0.006 });
    bone.position.set(k * 0.012, -0.12, 0);
    fore.add(bone);
  });
  const hand = new THREE.Group();
  hand.position.y = -0.26;
  fore.add(hand);
  const fingers = [];
  for (let k = 0; k < 4; k++) {
    const knuckle = new THREE.Group();
    knuckle.position.set((k - 1.5) * 0.022, 0, 0.01);
    const seg1 = part(new THREE.CapsuleGeometry(0.008, 0.07, 2, 5), mats.bone, { outline: 0.005 });
    seg1.position.y = -0.045;
    const tip = new THREE.Group();
    tip.position.y = -0.09;
    const seg2 = part(new THREE.ConeGeometry(0.008, 0.09, 5), mats.claw, { outline: 0.005 });
    seg2.position.y = -0.04;
    seg2.rotation.x = Math.PI;
    tip.add(seg2);
    knuckle.add(seg1, tip);
    hand.add(knuckle);
    fingers.push(tip);
  }
  return { shoulder, fore, fingers };
}

export function createWraith(scene) {
  const mats = {
    robe: toonMat('#231a1e', { side: THREE.DoubleSide }),
    robeRed: toonMat('#6e1c22', { side: THREE.DoubleSide }),
    sash: toonMat('#3a2a22'),
    skull: toonMat('#ffffff', { map: skullTexture() }),
    bone: toonMat('#d8ccb2'),
    claw: toonMat('#b8a890'),
    horn: toonMat('#7a2a26'),
    hair: toonMat('#18121a'),
    flesh: toonMat('#8a2a34', { side: THREE.DoubleSide }),
    ribs: toonMat('#c87a7a'),
    eye: toonMat('#ff3020', { emissive: new THREE.Color('#ff2010'), emissiveIntensity: 1.6 }),
    socket: new THREE.MeshBasicMaterial({ color: '#160a0a' }),
  };
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const robe = part(robeGeometry(), mats.robe, { outline: OUT });
  body.add(robe);
  // 內層血紅破袍：比外袍略長，從碎布縫隙透出
  const inner = new THREE.Mesh(robeGeometry(), mats.robeRed);
  inner.scale.set(0.9, 0.92, 0.9);
  inner.position.y = -0.04;
  body.add(inner);
  buildChest(mats, body);
  const rags = buildRags(mats, body);
  const { head, eyes, hair } = buildHead(mats);
  // Q 版：頭放大、整體放大，畫面上看得清楚（碰撞範圍不變）
  head.scale.setScalar(WRAITH_HEAD);
  head.position.y = 1.02 + 0.13 * WRAITH_HEAD;
  body.add(head);
  const arms = [buildClawArm(mats, -1), buildClawArm(mats, 1)];
  arms.forEach((a) => body.add(a.shoulder));
  // 鬼火：繞身飄動的妖氣（以光暈呈現）：暗紅為主、少量青綠，和設定圖一致，不再是青藍光暈
  const wisps = WISP_COLORS.map(() => {
    const o = new THREE.Object3D();
    root.add(o);
    return o;
  });
  root.scale.setScalar(WRAITH_SCALE);
  scene.add(root);
  const materials = collectMaterials(root);
  const markers = [
    ...eyes.map((obj) => ({ obj, r: 0.17, rgb: '255,40,30', a: 0.9 })),
    ...wisps.map((obj, k) => ({ obj, r: 0.3, rgb: WISP_COLORS[k], a: 0.5 })),
  ];

  function animateRobe(t) {
    const pos = robe.geometry.attributes.position;
    const base = robe.geometry.userData.base;
    for (let i = 0; i < pos.count; i++) {
      const y = base[i * 3 + 1];
      if (y > 0.4) continue;
      const w = (0.4 - y) / 0.4;
      const a = Math.atan2(base[i * 3 + 2], base[i * 3]);
      pos.setX(i, base[i * 3] * (1 + Math.sin(t * 0.15 + a * 3) * 0.1 * w));
      pos.setZ(i, base[i * 3 + 2] * (1 + Math.cos(t * 0.13 + a * 2) * 0.1 * w) - w * w * 0.16);
    }
    pos.needsUpdate = true;
  }

  function animateAlive(e, t) {
    body.scale.set(1, 1, 1);
    body.position.y = Math.sin(e.anim * 0.12) * 0.05 + 0.08;
    body.rotation.x = 0.08 + Math.sin(e.anim * 0.1) * 0.05;
    arms.forEach((a, i) => {
      a.shoulder.rotation.x = -0.3 + Math.sin(e.anim * 0.08 + i * 1.5) * 0.15;
      a.shoulder.rotation.z = (i ? 1 : -1) * 0.25;
      a.fore.rotation.x = -0.3;
      a.fingers.forEach((f, k) => { f.rotation.x = -0.6 + Math.sin(e.anim * 0.1 + k + i) * 0.3; });
    });
    hair.forEach((h, k) => { h.rotation.x = 0.25 + Math.sin(t * 0.08 + k) * 0.08; });
    rags.forEach((r, k) => {
      r.rotation.x = 0.35 + Math.sin(t * 0.11 + k * 1.7) * 0.25;
      r.rotation.z = Math.sin(t * 0.09 + k) * 0.15;
    });
    wisps.forEach((o, k) => {
      const a = t * 0.03 + (k / wisps.length) * Math.PI * 2;
      o.position.set(Math.cos(a) * 0.45, 0.15 + k * 0.16 + Math.sin(t * 0.07 + k) * 0.08, Math.sin(a) * 0.25);
    });
    root.rotation.z = e.flip ? Math.PI : 0;
    animateRobe(t);
  }

  return {
    root,
    markers: () => markers,
    update(e, t) {
      root.rotation.y = (e.dir < 0 ? -1 : 1) * (Math.PI / 2 - 0.5);
      if (e.dead && !e.flip) {
        // 被踩扁：攤成一灘墨
        const k = Math.min(1, e.dead / 8);
        body.scale.set(1 + k * 0.6, Math.max(0.12, 1 - k), 1 + k * 0.6);
        body.position.y = 0;
        markers.length = 0;
      } else {
        animateAlive(e, t);
      }
      setFlash(materials, e.flash > 0);
      setDissolve(root, materials, deathDissolve(e));
    },
    dispose() { scene.remove(root); disposeTree(root); },
  };
}
