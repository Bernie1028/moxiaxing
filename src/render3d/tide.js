// ===== 墨潮的畫面：一堵往前傾的墨浪，浪面浮出沒有五官的臉，前緣伸出墨鬚與手（tideHands.js），四周捲著墨霧（tideMist.js）。規則在 js/tide.js =====
import * as THREE from 'three';
import { inkMaterial, inkSurface } from './ink.js';
import { faceGeometry, faceMaterial } from './inkFace.js';
import { createHands } from './tideHands.js';
import { createMist } from './tideMist.js';
import { wx } from './util.js';

const HEIGHT = 17;
const BASE = -1; // 比地窖的地面還低，坑裡也有墨
const RISE_FRAMES = 40;
const BURN_FRAMES = 70; // 被大火盆燒開要多久
// 臉：y 離地高度、back 離浪頭多遠、s 大小
const FACES = [
  { y: 5.6, back: 0.5, s: 1.15 }, { y: 7.9, back: 1.9, s: 1.75 }, { y: 4.1, back: 1.6, s: 0.8 }, { y: 9.7, back: 0.6, s: 1.2 },
  { y: 6.1, back: 3.2, s: 1.0 }, { y: 4.6, back: 4.4, s: 1.3 }, { y: 8.8, back: 4.2, s: 1.0 },
];
const TENDRILS = [{ y: 3.05, z: 0.5, l: 2.6, r: 0.24 }, { y: 3.1, z: -0.5, l: 3.2, r: 0.28 }, { y: 4.7, z: 0.3, l: 1.7, r: 0.17 }, { y: 6.2, z: -0.2, l: 2, r: 0.2 }, { y: 8.9, z: 0.4, l: 1.6, r: 0.22 }];
const DROPS = 26;
const REACH = { x: 5.4, z: 2.1 }; // 浪身往後、往鏡頭方向鼓出多少

// 浪的側面：腳下往前攤、腰部內凹、浪頭往前撲
const front = (y) => 0.15 + 1.1 * Math.exp(-Math.max(0, y - 3) * 1.5) - 0.75 * Math.exp(-(((y - 5) / 1.8) ** 2)) + 1.5 * THREE.MathUtils.smoothstep(y, 5.5, 10.5);

function waveGeometry() {
  return inkSurface((a, v) => {
    const y = v * HEIGHT;
    const angle = (0.5 - a) * Math.PI * 1.06;
    return [front(y + BASE) - REACH.x + Math.cos(angle) * REACH.x, y, Math.sin(angle) * REACH.z - 0.2];
  }, 64, 110);
}

// 墨鬚：貼地或凌空往前探的細長墨條，尖端微微上勾
function tendrilGeometry({ l, r }) {
  return inkSurface((a, v) => {
    const angle = -a * Math.PI * 2;
    const rr = r * (1 - v) ** 0.7 * (1 + 0.25 * Math.sin(v * 9)) + 0.004;
    return [v * l - 0.5, Math.cos(angle) * rr + Math.sin(v * 2.6) * 0.3 * v, Math.sin(angle) * rr];
  }, 10, 26);
}

export function createTide(scene) {
  const group = new THREE.Group();
  const wave = inkMaterial({ amp: 1.15, freq: [0.5, 0.36, 0.5], flow: [-0.35, -0.42, 0.12], top: HEIGHT, warm: [0.5, 0.22, 0.07] });
  const arms = inkMaterial({ amp: 0.16, freq: [1.6, 1.6, 1.6], flow: [-1.4, 0, 0], top: HEIGHT });
  const body = new THREE.Mesh(waveGeometry(), wave.material);
  body.position.y = BASE;
  const back = new THREE.Mesh(new THREE.BoxGeometry(26, 32, 3.4), new THREE.MeshBasicMaterial({ color: '#050508', fog: false }));
  back.position.set(-18, 6, -0.2);
  const faceGeo = faceGeometry();
  const pale = faceMaterial();
  const faces = FACES.map((f) => {
    const mesh = new THREE.Mesh(faceGeo, pale);
    mesh.scale.setScalar(f.s);
    group.add(mesh);
    return mesh;
  });
  const tendrils = TENDRILS.map((o) => {
    const mesh = new THREE.Mesh(tendrilGeometry(o), arms.material);
    mesh.position.set(front(o.y) - 0.6, o.y, o.z);
    group.add(mesh);
    return mesh;
  });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: '#08070b' }), DROPS);
  for (const m of [body, back, drops, ...faces, ...tendrils]) m.frustumCulled = false;
  const hands = createHands(front);
  const mist = createMist();
  group.add(body, back, drops, hands.group, mist.group);
  group.visible = false;
  scene.add(group);

  const m4 = new THREE.Matrix4();
  // 浪頭甩出的墨滴，落下後重來
  function moveDrops(t, on) {
    for (let i = 0; i < DROPS; i++) {
      const k = (t / 62 + hash2(i, 31)) % 1;
      const y = 6.5 + hash2(i, 32) * 5;
      const s = on ? (0.6 + hash2(i, 33)) * (1 - k * 0.5) : 0;
      m4.makeScale(s, s * (1.2 + k * 1.5), s).setPosition(front(y) + k * (1 + hash2(i, 34) * 2.2), y + k * 1.2 - k * k * 8, (hash2(i, 35) - 0.4) * 2);
      drops.setMatrixAt(i, m4);
    }
    drops.instanceMatrix.needsUpdate = true;
  }

  return (t, glows) => {
    const tide = G.tide;
    group.visible = !!tide;
    if (!tide) return;
    const rise = Math.min(1, tide.t / RISE_FRAMES);
    const burn = tide.ended ? Math.min(1, tide.fade / BURN_FRAMES) : 0;
    group.position.set(wx(tide.x), -((1 - rise) ** 2) * HEIGHT, 0); // 由地下湧出
    wave.update(t, burn);
    arms.update(t, burn);
    hands.update(t, burn, (G.player.x - tide.x) / TILE, tide.held);
    mist.update(t, rise * (1 - burn));
    back.visible = burn < 0.35;
    faces.forEach((mesh, i) => {
      const f = FACES[i];
      // 慢慢浮出、又沉回墨裡
      const surface = Math.sin(t * 0.022 + i * 2.1) * 0.22;
      const around = Math.acos(Math.max(-1, 1 - f.back / REACH.x)); // 落在浪面的哪個方向
      mesh.visible = burn < 0.25;
      mesh.position.set(front(f.y) - f.back + surface * 0.5, f.y + Math.sin(t * 0.03 + i) * 0.3, Math.sin(around) * REACH.z - 0.1 + surface);
      mesh.rotation.set(Math.sin(t * 0.025 + i) * 0.12, Math.max(0.2, 1.1 - f.back * 0.35) + Math.sin(t * 0.02 + i * 1.3) * 0.2, -0.12 + Math.sin(t * 0.03 + i) * 0.12);
    });
    tendrils.forEach((mesh, i) => {
      mesh.visible = burn < 0.6;
      mesh.scale.x = tide.held ? 0.45 : 0.75 + 0.35 * Math.sin(t * 0.07 + i * 1.9);
      mesh.rotation.z = (i < 2 ? 0 : 0.12) + Math.sin(t * 0.05 + i) * (i < 2 ? 0.02 : 0.16);
    });
    moveDrops(t, burn === 0);
    if (tide.held) glows.add(tide.x + 12, GROUND_TOP * TILE - 14, 0.4, 30, '255,96,24', 0.3);
  };
}
