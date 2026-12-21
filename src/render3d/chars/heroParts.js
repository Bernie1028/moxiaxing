// ===== 刀客部件：依 references/主角刀客.jpg（5～6 頭身折衷）用幾何體組成 =====
// 模型面向 +z、角色右手在 -x；單位 1 = 一格（16px）。各 build 函式回傳可動畫的節點。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { part, toonMat, heroRimUniforms } from '../toon.js';
import { makeCanvas, smoothTexture } from '../util.js';
import { taperGeometry, tornJag } from './shapes.js';

export const OUT = 0.014;
const v2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
// 開放外形依 y 由下往上排列，確保法線朝外
const asc = (pts) => (pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts);
const lathe = (pts, seg = 22) => new THREE.LatheGeometry(v2(asc(pts)), seg);
const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 14);
const ring = (r, tube, y, mat, tilt = 0) => {
  const m = part(new THREE.TorusGeometry(r, tube, 4, 18), mat, { outline: 0 });
  m.rotation.x = Math.PI / 2 + tilt;
  m.position.y = y;
  return m;
};

// 破邊旋轉面：最下緣一圈依角度做長短不一的鋸齒
function tornLathe(pts, seg, depth, teeth, seed) {
  const sorted = asc(pts);
  const geo = new THREE.LatheGeometry(v2(sorted), seg);
  const pos = geo.attributes.position;
  const n = sorted.length;
  for (let i = 0; i <= seg; i++) {
    const a = ((i % seg) / seg) * Math.PI * 2;
    const tooth = Math.abs(Math.sin(a * teeth * 0.5 + seed));
    const cut = depth * (0.2 + 0.8 * tooth * (0.4 + 0.6 * hash2(i % seg, seed)));
    pos.setY(i * n, pos.getY(i * n) - cut);
  }
  geo.computeVertexNormals();
  return geo;
}

// 主角配色：深靛衣袍＋朱紅腰帶作為識別色，和秋色背景（橘、黃、褐）拉開冷暖對比；
// 斗笠略壓暗，視覺重心回到人身上；全身用較強的暖色輪廓光（heroRimUniforms）
export function createMaterials() {
  const ds = { side: THREE.DoubleSide };
  const mat = (color, extra = {}) => toonMat(color, extra, heroRimUniforms);
  return {
    skin: mat('#c99a78'),
    face: mat('#ffffff', { map: faceTexture() }),
    hair: mat('#1b1a1e'),
    robe: mat('#2a3a66', ds),
    robeDark: mat('#232a40', ds),
    inner: mat('#a29f96', ds),
    sash: mat('#b8432f', ds),
    rope: mat('#9a7c58'),
    pants: mat('#25283a'),
    wrap: mat('#b8ae98'),
    leather: mat('#5e4130'),
    sandal: mat('#6a4a32'),
    hat: mat('#b48e54', ds),
    hatDark: mat('#866636', ds),
    cloth: mat('#a8967a', ds),
    steel: mat('#8e96a0'),
    scabbard: mat('#4a2e22'),
    iron: mat('#5c5f66'),
    hilt: mat('#3a2c24'),
    blade: mat('#e0e6ee', { emissive: new THREE.Color('#5a6a80'), emissiveIntensity: 0.45 }),
  };
}

// ---------- 臉部貼圖：濃眉怒目、鷹鉤鼻影、鬍渣與山羊鬚 ----------
function faceTexture() {
  const { c, ctx } = makeCanvas(512, 256);
  ctx.fillStyle = '#c99a78';
  ctx.fillRect(0, 0, 512, 256);
  const cx = 128;
  const g = ctx.createRadialGradient(cx, 118, 10, cx, 118, 110);
  g.addColorStop(0, 'rgba(255,215,180,0.3)');
  g.addColorStop(1, 'rgba(120,80,60,0.3)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  ctx.lineCap = 'round';
  // 眉：往鼻樑壓低的怒眉
  ctx.strokeStyle = '#141010';
  ctx.lineWidth = 10;
  [-1, 1].forEach((s) => {
    ctx.beginPath();
    ctx.moveTo(cx + s * 10, 96);
    ctx.quadraticCurveTo(cx + s * 28, 84, cx + s * 54, 86);
    ctx.stroke();
  });
  [-1, 1].forEach((s) => {
    const ex = cx + s * 31;
    ctx.fillStyle = '#ece2d4';
    ctx.beginPath();
    ctx.ellipse(ex, 111, 12, 4, s * -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1410';
    ctx.beginPath();
    ctx.ellipse(ex + s * 1.5, 111, 4.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#17120f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ex - 14, 108);
    ctx.quadraticCurveTo(ex, 103, ex + 14, 108);
    ctx.stroke();
    // 眼下細紋與眉間皺紋
    ctx.strokeStyle = 'rgba(110,70,50,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ex - 9, 119);
    ctx.quadraticCurveTo(ex, 122, ex + 9, 119);
    ctx.stroke();
  });
  ctx.strokeStyle = 'rgba(110,70,50,0.6)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 4, 88);
  ctx.lineTo(cx - 3, 100);
  ctx.moveTo(cx + 4, 88);
  ctx.lineTo(cx + 3, 100);
  ctx.moveTo(cx + 5, 108);
  ctx.lineTo(cx + 8, 138);
  ctx.moveTo(cx - 22, 140);
  ctx.quadraticCurveTo(cx - 27, 154, cx - 22, 166);
  ctx.moveTo(cx + 22, 140);
  ctx.quadraticCurveTo(cx + 27, 154, cx + 22, 166);
  ctx.stroke();
  // 鬍渣：沿下顎與上唇
  ctx.fillStyle = 'rgba(40,32,28,0.5)';
  for (let i = 0; i < 520; i++) {
    const a = Math.PI * (0.05 + 0.9 * hash2(i, 1));
    const r = 36 + hash2(1, i) * 30;
    ctx.fillRect(cx + Math.cos(a) * r * 1.2 - 1, 146 + Math.sin(a) * r * 0.6, 2.5, 2.5);
  }
  ctx.strokeStyle = '#211814';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx - 24, 156);
  ctx.quadraticCurveTo(cx, 148, cx + 24, 156);
  ctx.stroke();
  ctx.strokeStyle = '#5a3028';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 13, 168);
  ctx.lineTo(cx + 13, 168);
  ctx.stroke();
  ctx.fillStyle = '#1b1614';
  ctx.beginPath();
  ctx.moveTo(cx - 7, 178);
  ctx.lineTo(cx + 7, 178);
  ctx.lineTo(cx + 1, 210);
  ctx.closePath();
  ctx.fill();
  return smoothTexture(c);
}

// ---------- 頭：臉、耳、鼻、束髮、鬢角、額前散髮 ----------
export function buildHead(mats) {
  const head = new THREE.Group();
  const face = part(new THREE.SphereGeometry(0.118, 28, 22), mats.face, { outline: OUT });
  face.scale.set(0.9, 1.08, 0.96);
  head.add(face);
  const jaw = part(new THREE.SphereGeometry(0.08, 16, 10), mats.skin, { outline: 0 });
  jaw.position.set(0, -0.07, 0.02);
  jaw.scale.set(1, 0.65, 0.95);
  head.add(jaw);
  // 五官：遠看時貼圖的眼睛太小，另加立體的眼睛與怒眉（眉頭往下壓，表情剛毅）
  [-1, 1].forEach((s) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), mats.hair);
    eye.position.set(s * 0.042, 0.008, 0.104);
    eye.scale.set(1.1, 1.35, 0.5);
    head.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.013, 0.012), mats.hair);
    brow.position.set(s * 0.045, 0.04, 0.103);
    brow.rotation.z = s * 0.28;
    head.add(brow);
  });
  const nose = part(new THREE.ConeGeometry(0.02, 0.055, 6), mats.skin, { outline: 0 });
  nose.position.set(0, -0.008, 0.112);
  nose.rotation.x = Math.PI / 2 + 0.45;
  head.add(nose);
  [-1, 1].forEach((s) => {
    const ear = part(new THREE.SphereGeometry(0.026, 8, 6), mats.skin, { outline: 0.006 });
    ear.position.set(s * 0.106, 0, -0.008);
    ear.scale.set(0.5, 1, 0.8);
    head.add(ear);
    const burn = part(new THREE.BoxGeometry(0.016, 0.07, 0.03), mats.hair, { outline: 0 });
    burn.position.set(s * 0.1, 0.0, 0.03);
    head.add(burn);
  });
  const hairBack = part(new THREE.SphereGeometry(0.127, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), mats.hair, { outline: OUT });
  hairBack.position.set(0, 0.012, -0.018);
  hairBack.rotation.x = -0.5;
  head.add(hairBack);
  const bun = part(new THREE.SphereGeometry(0.038, 10, 8), mats.hair, { outline: 0.008 });
  bun.position.set(0, 0.11, -0.04);
  head.add(bun);
  // 額前兩撮散髮，可隨跑動擺動
  const strands = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.06, 0.09, 0.08);
    const len = 0.1;
    const strand = part(new THREE.ConeGeometry(0.012, len, 5), mats.hair, { outline: 0.004 });
    strand.position.y = -len / 2;
    strand.rotation.x = Math.PI;
    pivot.add(strand);
    pivot.rotation.z = s * 0.25;
    head.add(pivot);
    return pivot;
  });
  return { head, strands };
}

// ---------- 斗笠：寬簷淺錐、竹編環紋、破簷、兩側垂布條、下巴繫繩 ----------
export function buildHat(mats) {
  const hat = new THREE.Group();
  hat.position.set(0, 0.075, 0.012);
  hat.rotation.x = 0.1;
  const shell = part(tornLathe([[0.33, 0], [0.26, 0.026], [0.17, 0.066], [0.08, 0.115], [0.02, 0.145], [0, 0.15]], 36, 0.014, 23, 0.7), mats.hat, { outline: 0.005 });
  const under = part(lathe([[0.32, -0.006], [0.17, 0.058], [0.0, 0.14]], 36), mats.hatDark, { outline: 0 });
  hat.add(shell, under);
  [[0.255, 0.03], [0.16, 0.07], [0.08, 0.116]].forEach(([r, y]) => hat.add(ring(r, 0.005, y + 0.003, mats.hatDark)));
  const knob = part(new THREE.SphereGeometry(0.018, 8, 6), mats.hatDark, { outline: 0.006 });
  knob.position.y = 0.152;
  hat.add(knob);
  const strips = [];
  [-1, 1].forEach((s) => {
    [[0.23, -0.06, 0.15, 0.026], [0.25, -0.0, 0.1, 0.02]].forEach(([x, z, len, w]) => {
      const pivot = new THREE.Group();
      pivot.position.set(s * x, 0.005, z);
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, len), mats.cloth);
      strip.position.y = -len / 2;
      strip.rotation.y = s * 1.2;
      strip.castShadow = true;
      pivot.add(strip);
      hat.add(pivot);
      strips.push(pivot);
    });
    const cord = part(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 4), mats.rope, { outline: 0 });
    cord.position.set(s * 0.075, -0.1, 0.045);
    cord.rotation.set(0.25, 0, s * 0.42);
    hat.add(cord);
  });
  return { hat, strips };
}

// ---------- 上身：交領短打、淺色內襟、腰帶與繩帶、斜背繩、腰包、垂掛腰帶尾 ----------
export function buildTorso(mats, torso) {
  // 寬肩窄腰：方中帶圓的倒梯形上身
  const upper = part(taperGeometry([[0.0, 0.122, 0.088], [0.12, 0.128, 0.09], [0.26, 0.158, 0.1], [0.37, 0.198, 0.105], [0.43, 0.19, 0.095], [0.48, 0.12, 0.075], [0.5, 0.05, 0.05]]), mats.robe, { outline: OUT });
  torso.add(upper);
  // 交領：左襟（淺色）壓右襟
  [[1, 0.55, mats.inner, 0.28, 0.3], [-1, -0.42, mats.inner, 0.14, 0.35]].forEach(([s, rot, mat, len, y], i) => {
    const lapel = part(new THREE.BoxGeometry(0.05, len, 0.012), mat, { outline: 0 });
    lapel.position.set(s * 0.035, y, 0.104 + i * 0.006);
    lapel.rotation.set(-0.12, 0, rot);
    torso.add(lapel);
  });
  const sash = part(taperGeometry([[0.01, 0.132, 0.096], [0.09, 0.134, 0.097]]), mats.sash, { outline: OUT });
  torso.add(sash);
  [0.03, 0.072].forEach((y) => {
    const belt = ring(0.138, 0.009, y, mats.rope);
    belt.scale.y = 0.72;
    torso.add(belt);
  });
  const strap = part(new THREE.CylinderGeometry(0.01, 0.01, 0.4, 6), mats.rope, { outline: 0 });
  strap.position.set(0, 0.25, 0.1);
  strap.rotation.set(0.12, 0, 0.8);
  torso.add(strap);
  const knot = part(new THREE.SphereGeometry(0.03, 10, 8), mats.sash, { outline: 0.006 });
  knot.position.set(0.06, 0.05, 0.1);
  knot.scale.set(1.3, 0.8, 0.6);
  torso.add(knot);
  const tails = [[0.05, 0.25, 0.05, mats.inner], [0.09, 0.2, 0.04, mats.sash]].map(([x, len, w, mat]) => {
    const pivot = new THREE.Group();
    pivot.position.set(x * 0.85, 0.03, 0.105);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, len), mat);
    strip.position.y = -len / 2;
    strip.castShadow = true;
    pivot.add(strip);
    torso.add(pivot);
    return pivot;
  });
  const pouch = part(new RoundedBoxGeometry(0.06, 0.075, 0.05, 2, 0.018), mats.leather, { outline: 0.008 });
  pouch.position.set(-0.135, 0.0, 0.06);
  pouch.rotation.y = -0.5;
  torso.add(pouch);
  return { tails };
}

// ---------- 下襬：破爛長擺，垂到膝下 ----------
export function buildSkirt(mats, hip) {
  const skirt = part(taperGeometry([[-0.22, 0.17, 0.125], [-0.12, 0.152, 0.112], [-0.02, 0.134, 0.098], [0.06, 0.128, 0.092]], { seg: 28, cap: false, jag: tornJag(28, 0.09, 9, 1.3) }), mats.robe, { outline: OUT });
  hip.add(skirt);
  return skirt;
}

// ---------- 腿：寬褲、綁腿與繩圈、草鞋 ----------
export function buildLeg(mats, side) {
  const thigh = new THREE.Group();
  thigh.position.set(side * 0.075, 0, 0);
  thigh.add(part(lathe([[0.066, 0.02], [0.074, -0.12], [0.072, -0.27]], 14), mats.pants, { outline: OUT }));
  const knee = new THREE.Group();
  knee.position.y = -0.27;
  thigh.add(knee);
  const cuff = part(lathe([[0.072, 0.01], [0.068, -0.06], [0.052, -0.09]], 14), mats.pants, { outline: OUT });
  knee.add(cuff);
  const wrap = part(lathe([[0.056, -0.06], [0.05, -0.16], [0.044, -0.24]], 12), mats.wrap, { outline: OUT });
  knee.add(wrap);
  [0.09, 0.14, 0.19].forEach((y, i) => knee.add(ring(0.052 - i * 0.003, 0.006, -y, mats.rope, side * 0.3)));
  const foot = part(new THREE.SphereGeometry(0.045, 12, 8), mats.skin, { outline: 0.008 });
  foot.position.set(0, -0.255, 0.035);
  foot.scale.set(0.9, 0.62, 1.75);
  knee.add(foot);
  const sole = part(new RoundedBoxGeometry(0.095, 0.022, 0.18, 2, 0.01), mats.sandal, { outline: 0.008 });
  sole.position.set(0, -0.285, 0.035);
  knee.add(sole);
  const strap = ring(0.042, 0.008, -0.255, mats.sandal);
  strap.position.z = 0.06;
  strap.scale.set(1.05, 1, 1);
  knee.add(strap);
  return { thigh, knee };
}

// ---------- 手臂：破短袖、裸前臂、皮護腕、繃帶纏手 ----------
export function buildArm(mats, side) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.18, 0.42, 0);
  const upper = part(capsule(0.048, 0.12), mats.skin, { outline: OUT });
  upper.position.y = -0.1;
  shoulder.add(upper);
  const sleeve = part(tornLathe([[0.072, -0.16], [0.066, -0.06], [0.06, 0.035]], 16, 0.04, 7, 2 + side), mats.robe, { outline: OUT });
  shoulder.add(sleeve);
  const elbow = new THREE.Group();
  elbow.position.y = -0.2;
  shoulder.add(elbow);
  const fore = part(capsule(0.04, 0.11), mats.skin, { outline: OUT });
  fore.position.y = -0.09;
  elbow.add(fore);
  const bracer = part(new THREE.CylinderGeometry(0.048, 0.044, 0.1, 12), mats.leather, { outline: 0.008 });
  bracer.position.y = -0.1;
  elbow.add(bracer);
  const bandage = part(new THREE.CylinderGeometry(0.042, 0.04, 0.05, 12), mats.wrap, { outline: 0 });
  bandage.position.y = -0.17;
  elbow.add(bandage);
  const hand = new THREE.Group();
  hand.position.y = -0.21;
  elbow.add(hand);
  const palm = part(new THREE.SphereGeometry(0.042, 12, 10), mats.skin, { outline: 0.008 });
  palm.scale.set(0.8, 1.05, 0.95);
  const wrap = part(new THREE.CylinderGeometry(0.036, 0.034, 0.03, 10), mats.wrap, { outline: 0 });
  wrap.position.y = 0.01;
  const thumb = part(new THREE.SphereGeometry(0.016, 8, 6), mats.skin, { outline: 0 });
  thumb.position.set(side * -0.032, 0.005, 0.024);
  hand.add(palm, wrap, thumb);
  return { shoulder, elbow, hand };
}

// ---------- 大刀：刀背直、刀刃外弧、刀尖斜削；鐵刀鐔、纏柄、鐵環刀首、布穗 ----------
function bladeShape(len) {
  const s = new THREE.Shape();
  s.moveTo(-0.02, 0);
  s.lineTo(0.024, 0);
  s.quadraticCurveTo(0.04, -len * 0.6, 0.05, -len * 0.88);
  s.lineTo(-0.02, -len);
  s.lineTo(-0.02, 0);
  return s;
}

function buildHilt(mats) {
  const hilt = new THREE.Group();
  const guard = part(new RoundedBoxGeometry(0.11, 0.018, 0.05, 2, 0.006), mats.iron, { outline: 0.006 });
  hilt.add(guard);
  const grip = part(new THREE.CylinderGeometry(0.019, 0.02, 0.17, 8), mats.hilt, { outline: 0.006 });
  grip.position.y = 0.094;
  hilt.add(grip);
  [0.04, 0.09, 0.14].forEach((y) => hilt.add(ring(0.021, 0.005, y, mats.rope)));
  const pommel = part(new THREE.TorusGeometry(0.028, 0.007, 5, 14), mats.iron, { outline: 0.005 });
  pommel.position.y = 0.205;
  pommel.rotation.y = Math.PI / 2;
  hilt.add(pommel);
  const tassel = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.12), mats.cloth);
  tassel.position.set(0, 0.14, 0.015);
  hilt.add(tassel);
  return hilt;
}

function bladeMesh(mats, len, mat = mats.blade) {
  const geo = new THREE.ExtrudeGeometry(bladeShape(len), { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 });
  geo.translate(0, -0.01, -0.004);
  geo.rotateY(Math.PI / 2);
  return part(geo, mat, { outline: 0.006 });
}

// 手持刀：刀首朝上、刀身往 -y（沿手臂方向）
export function buildSword(mats) {
  const sword = new THREE.Group();
  const hilt = buildHilt(mats);
  hilt.position.y = -0.05;
  hilt.rotation.x = Math.PI;
  sword.add(hilt);
  const blade = bladeMesh(mats, 0.72);
  blade.position.y = -0.06;
  sword.add(blade);
  return sword;
}

// 背刀：刀柄在右肩上、刀鞘斜到左腰、露出刀尖；出刀時隱藏 sheathed
export function buildBackSword(mats) {
  const back = new THREE.Group();
  back.position.set(0.02, 0.3, -0.16);
  back.rotation.z = 0.75;
  const scab = part(new THREE.CylinderGeometry(0.03, 0.034, 0.62, 10), mats.scabbard, { outline: OUT });
  scab.scale.z = 0.45;
  scab.position.y = -0.04;
  back.add(scab);
  [0.18, -0.08].forEach((y) => {
    const band = part(new THREE.CylinderGeometry(0.036, 0.036, 0.024, 10), mats.rope, { outline: 0 });
    band.scale.z = 0.5;
    band.position.y = y;
    back.add(band);
  });
  const sheathed = new THREE.Group();
  const hilt = buildHilt(mats);
  hilt.position.y = 0.28;
  sheathed.add(hilt);
  const tip = bladeMesh(mats, 0.16, mats.steel); // 鞘外刀尖不發光，避免被泛光放大
  tip.position.y = -0.33;
  sheathed.add(tip);
  back.add(sheathed);
  return { back, sheathed };
}
