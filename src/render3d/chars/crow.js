// ===== 3D 小怪：骷髏鴉（Blender 製作，tools/blender/build_crow.py 產生 crow.glb） =====
// 鳥頭骨、白骨翼架掛黑羽、朱紅符條。模型面向 +z；原點在身體中心（碰撞範圍 12×9px，外觀較大）。
import * as THREE from 'three';
import crowGlb from '../../../assets/models/crow.glb';
import { setFlash, setDissolve } from '../toon.js';
import { disposeTree } from '../util.js';
import { loadCreature, buildCreature, createClock, dissolveAmount, riseAmount, GAME_FPS } from './creature.js';

const SCALE = 0.92;
const YAW = Math.PI / 2 - 0.85; // 偏正面，讓張開的翅膀看得到
const CENTER = 0.75; // 模型裡對準碰撞框中心的高度（胸口）
const SPIN = 0.09;
const FALL_FRAMES = 36;
const DISSOLVE_START = 8;
const DISSOLVE_FRAMES = 28;

let source = null;
export function preloadCrow() { source = loadCreature(crowGlb, '骷髏鴉'); }

export function createCrow(scene) {
  const root = new THREE.Group();
  root.rotation.order = 'ZYX';
  scene.add(root);
  const clock = createClock();
  let body = null;
  let markers = [];
  let lastT = 0;
  let yaw = null;

  function build(e) {
    body = buildCreature(source, { scale: SCALE, glow: { Glow: 1.3 } });
    body.model.position.y = -CENTER * SCALE;
    root.add(body.model);
    lastT = e.t;
    markers = ['eyeL', 'eyeR'].map((n) => ({ obj: body.bone(n), r: 0.12, rgb: '255,180,40', a: 0.22 }));
  }

  return {
    root,
    markers: () => markers,
    update(e) {
      const dt = clock();
      yaw = yaw === null ? e.facing * YAW : lerp(yaw, e.facing * YAW, 0.12);
      root.rotation.y = yaw;
      if (!body && source.gltf) build(e);
      if (!body) return;
      if (e.dead) {
        body.play('Fall', dt, { progress: e.dead / FALL_FRAMES, fade: 0.03 });
        root.rotation.z = -(Math.sign(e.kx) || e.facing) * e.dead * SPIN;
        markers = [];
      } else {
        body.play('Fly', dt, { advance: (e.t - lastT) / GAME_FPS });
        lastT = e.t;
      }
      setFlash(body.toonMaterials, e.flash > 0);
      setDissolve(root, body.toonMaterials, e.rise ? riseAmount(e) : dissolveAmount(e.dead, DISSOLVE_START, DISSOLVE_FRAMES));
    },
    dispose() { scene.remove(root); disposeTree(root); },
  };
}
