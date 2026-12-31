// ===== 墨潮的畫面（灰盒版）：一片翻湧的墨，前緣浮出空白的臉。規則在 js/tide.js =====
import * as THREE from 'three';
import { part, toonMat } from './toon.js';
import { wx } from './util.js';
import { inkRim } from './lamps.js';

const BODY = { count: 90, depth: 9, height: 13, base: 1 }; // 往後多深、多高（格）；base：比地面低一點，坑裡也有墨
const FACES = [{ x: 0.1, y: 5.2, s: 0.95 }, { x: -0.8, y: 7.7, s: 1.15 }, { x: -0.4, y: 3.4, s: 0.65 }, { x: -2.9, y: 6, s: 0.75 }, { x: -3.2, y: 9.6, s: 0.9 }];
const RISE_FRAMES = 40;

export function createTide(scene) {
  const group = new THREE.Group();
  const ink = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), toonMat('#0e0c13', {}, inkRim), BODY.count);
  ink.frustumCulled = false;
  const back = new THREE.Mesh(new THREE.BoxGeometry(24, 30, 3.4), new THREE.MeshBasicMaterial({ color: '#0a090e' }));
  back.position.set(-15.4, 6, -0.6);
  const pale = toonMat('#d8d2c4', { emissive: new THREE.Color('#8a8478'), emissiveIntensity: 0.55 });
  const faces = FACES.map((f) => {
    const mesh = part(new THREE.SphereGeometry(0.62, 18, 14), pale, { outline: 0.014 });
    mesh.scale.set(f.s * 0.82, f.s * 1.15, f.s * 0.42);
    group.add(mesh);
    return mesh;
  });
  group.add(ink, back);
  group.visible = false;
  scene.add(group);

  const m = new THREE.Matrix4();
  function churn(t) {
    for (let i = 0; i < BODY.count; i++) {
      const depth = hash2(i, 1) ** 1.6;
      const y = BODY.base + hash2(i, 2) * BODY.height;
      const lean = Math.sin(y * 0.9 + t * 0.045) * 0.55; // 前緣像浪一樣起伏
      const s = 0.75 + hash2(i, 3) * 0.7 + Math.sin(t * 0.06 + i) * 0.12;
      m.makeScale(s, s, s).setPosition(-depth * BODY.depth - 0.6 + lean, y + Math.sin(t * 0.04 + i * 1.7) * 0.3, (hash2(i, 4) - 0.5) * 2.2);
      ink.setMatrixAt(i, m);
    }
    ink.instanceMatrix.needsUpdate = true;
  }

  return (t, glows) => {
    const tide = G.tide;
    group.visible = !!tide;
    if (!tide) return;
    // 湧出時由下往上，燒退時縮回地裡
    const k = tide.ended ? 1 - tide.fade / TIDE.fade : Math.min(1, tide.t / RISE_FRAMES);
    group.position.set(wx(tide.x), (k - 1) * BODY.height, 0);
    churn(t);
    faces.forEach((mesh, i) => {
      const f = FACES[i];
      mesh.position.set(f.x + Math.sin(t * 0.05 + i * 2) * 0.35, f.y + Math.sin(t * 0.037 + i) * 0.5, 0.95);
      mesh.rotation.z = -0.25 + Math.sin(t * 0.03 + i) * 0.15;
    });
    if (tide.held) glows.add(tide.x, GROUND_TOP * TILE - 20, 0.4, 40, '255,120,40', 0.5);
  };
}
