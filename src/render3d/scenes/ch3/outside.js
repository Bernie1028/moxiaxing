// ===== 倉外：深夜的天、星、覆雪的遠山（他要回去的雪嶺）、一座座圓倉、火盆，與焚燒名冊的終點 =====
import * as THREE from 'three';
import { backdrop, createSky } from '../../scenery.js';
import { SetKit } from '../../sets/kit.js';
import { floorTexture } from '../../textures.js';
import { makeCanvas, radialGlowTexture, smoothTexture } from '../../util.js';
import { createFire, flicker } from '../../fire.js';
import { FLOOR_Y as GROUND_Y } from '../../land.js';
import { INDOOR, W } from './floors.js';

const STARS = 260;
const HIDE_MARGIN = 26; // 走進倉內這麼深之後，倉外完全被牆擋住，整組不畫

// 雪山：稜線反覆折出尖峰與碎岩；向月的一面留白是雪，背月的一面與岩脈用淡墨，山腳化進夜色
const RIDGES = [
  { seed: 7, peak: 0.86, rough: 0.6, snow: '#d5e0f6', rock: '#33415f', w: 620, h: 74, z: -230, y: 27, opacity: 0.62 },
  { seed: 19, peak: 0.5, rough: 0.55, snow: '#8a9cc4', rock: '#1c263f', w: 460, h: 44, z: -150, y: 12, opacity: 0.85 },
];
const RIDGE_TEX = { w: 1024, h: 256 };
// 中點位移：每次對折都加上越來越小的起伏
function ridgeLine({ seed, peak, rough }) {
  let pts = Array.from({ length: 9 }, (_, i) => (i % 2 ? peak * (0.7 + hash2(i, seed) * 0.3) : peak * (0.2 + hash2(i, seed) * 0.35)));
  for (let pass = 0, amp = 0.17 * peak; pts.length < RIDGE_TEX.w / 4; pass++, amp *= rough) {
    pts = pts.flatMap((v, i) => (i === pts.length - 1 ? [v] : [v, (v + pts[i + 1]) / 2 + (hash2(i, seed + pass * 13 + 5) - 0.5) * amp * 2]));
  }
  return (x) => {
    const k = (x / RIDGE_TEX.w) * (pts.length - 1);
    const i = Math.max(0, Math.min(pts.length - 2, Math.floor(k)));
    return (1 - lerp(pts[i], pts[i + 1], k - i)) * RIDGE_TEX.h;
  };
}
// 平滑雜訊：岩脈順著山坡斜斜往下，不是垂直的條紋
function grain(x, y, seed) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const ease = (f) => f * f * (3 - 2 * f);
  const [u, v] = [ease(x - i), ease(y - j)];
  const at = (a, b) => hash2(a + b * 57, seed + b);
  return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
}
function ridgeTexture(o) {
  const { w, h } = RIDGE_TEX;
  const { c, ctx } = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
  const [snow, rock] = [rgb(o.snow), rgb(o.rock)];
  const top = ridgeLine(o);
  for (let x = 0; x < w; x++) {
    const y0 = top(x);
    const slope = THREE.MathUtils.clamp((top(x - 9) - top(x + 9)) / 16, -1, 1); // 正：往右升，背月
    for (let y = Math.max(0, Math.floor(y0)); y < h; y++) {
      const d = y - y0;
      const lean = x + d * slope * -0.9;
      const vein = grain(lean * 0.07, d * 0.035, o.seed) * 0.65 + grain(lean * 0.2, d * 0.1, o.seed + 9) * 0.35;
      const lit = 0.62 - slope * 0.3;
      const k = THREE.MathUtils.smoothstep(vein + lit * 0.55 - d / 130, 0.42, 0.72) * (0.55 + lit * 0.45);
      const fade = 1 - THREE.MathUtils.smoothstep(y, h * 0.5, h * 0.96); // 山腳化進夜色
      img.data.set([...rock.map((r, n) => r + (snow[n] - r) * k), 255 * fade * Math.min(1, d + 0.4)], (y * w + x) * 4);
    }
  }
  ctx.putImageData(img, 0, 0);
  return smoothTexture(c);
}

function createStars() {
  const pos = Float32Array.from({ length: STARS * 3 }, (_, i) => {
    const k = Math.floor(i / 3);
    return [(hash2(k, 301) - 0.5) * 420, 26 + hash2(301, k) * 90, -300][i % 3];
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#cfdcff', size: 1.1, map: radialGlowTexture(), transparent: true, opacity: 0.75, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  stars.frustumCulled = false;
  return stars;
}

export function createNightYard(group, land) {
  const sky = createSky();
  const far = new THREE.Group();
  const hills = [];
  const cx = land.width / 2;
  for (const o of RIDGES) {
    const m = backdrop(ridgeTexture(o), o.w, o.h, cx, o.y, o.z, { opacity: o.opacity });
    far.add(m);
    hills.push(m);
  }
  const stars = createStars();
  const tex = floorTexture();
  tex.repeat.set(150, 16);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 64), new THREE.MeshLambertMaterial({ map: tex, color: new THREE.Color(1.1, 1.3, 1.9) }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, GROUND_Y, -33.5);
  floor.receiveShadow = true;
  far.add(floor, stars);
  group.add(far);
  return {
    sky: sky.tex,
    update(t, camera, mood) {
      sky.update(mood.sky);
      const { x } = camera.position;
      far.visible = x < INDOOR.from + HIDE_MARGIN || x > INDOOR.to - HIDE_MARGIN;
      hills.forEach((m) => m.material.color.copy(mood.backdrop));
      stars.position.x = x * 0.97;
    },
  };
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

const BRAZIERS = [{ x: 6.4, y: 3, z: -1 }, { x: 21.6, y: 3, z: -1 }, { x: 302.2, y: 3, z: -1 }];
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
