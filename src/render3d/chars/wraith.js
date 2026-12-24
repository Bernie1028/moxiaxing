// ===== 3D 小怪：墨魘（Blender 製作，tools/blender/build_wraith.py 產生 wraith.glb） =====
// 鬼面骷髏、破袍、白骨利爪，飄浮無腳。模型面向 +z；碰撞範圍 12×15px，外觀較大。
import * as THREE from 'three';
import wraithGlb from '../../../assets/models/wraith.glb';
import { setFlash, setDissolve } from '../toon.js';
import { disposeTree } from '../util.js';
import { loadCreature, buildCreature, createClock, dissolveAmount, GAME_FPS } from './creature.js';

const SCALE = 1.2;
const YAW = Math.PI / 2 - 0.6;
const HOVER = 0.1; // 袍擺末端離地高度
const CENTER = 0.9; // 被斬飛時繞身體中心翻滾
const SPIN = 0.07;
const HIT_FRAMES = 40;
const DISSOLVE_START = 6;
const DISSOLVE_FRAMES = 28;
// 繞身飄動的鬼火：暗紅為主、少量青綠，和設定圖一致
const WISP_COLORS = ['200,40,40', '255,70,60', '90,208,160', '170,30,30'];

let source = null;
export function preloadWraith() { source = loadCreature(wraithGlb, '墨魘'); }

export function createWraith(scene) {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  pivot.position.y = CENTER;
  root.add(pivot);
  scene.add(root);
  const wisps = WISP_COLORS.map(() => {
    const o = new THREE.Object3D();
    root.add(o);
    return o;
  });
  const wispMarkers = wisps.map((obj, k) => ({ obj, r: 0.3, rgb: WISP_COLORS[k], a: 0.32 }));
  const clock = createClock();
  let body = null;
  let markers = [];
  let lastAnim = 0;
  let yaw = null;

  function build(e) {
    body = buildCreature(source, { scale: SCALE, glow: { Glow: 1.5 } });
    body.model.position.y = HOVER - CENTER;
    pivot.add(body.model);
    lastAnim = e.anim - (e.anim % 1);
    const eyes = ['eyeL', 'eyeR'].map((n) => ({ obj: body.bone(n), r: 0.16, rgb: '255,20,10', a: 0.28 }));
    markers = [...eyes, ...wispMarkers];
  }

  function animate(e, dt) {
    if (e.dead && e.flip) {
      body.play('Hit', dt, { progress: e.dead / HIT_FRAMES, fade: 0.03 });
      pivot.rotation.z = -(Math.sign(e.kx) || e.dir) * e.dead * SPIN;
      return;
    }
    if (e.dead) {
      // 被踩扁：攤成一灘墨
      const k = Math.min(1, e.dead / 8);
      root.scale.set(1 + k * 0.6, Math.max(0.12, 1 - k), 1 + k * 0.6);
      return;
    }
    body.play('Float', dt, { advance: (e.anim - lastAnim) / GAME_FPS });
    lastAnim = e.anim;
  }

  return {
    root,
    markers: () => markers,
    update(e, t) {
      const dt = clock();
      yaw = yaw === null ? e.dir * YAW : lerp(yaw, e.dir * YAW, 0.15);
      root.rotation.y = 0;
      pivot.rotation.order = 'ZYX'; // 翻滾沿畫面平面，不受面向影響
      pivot.rotation.y = yaw;
      if (!body && source.gltf) build(e);
      if (!body) return;
      animate(e, dt);
      wisps.forEach((o, k) => {
        const a = t * 0.03 + (k / wisps.length) * Math.PI * 2;
        o.position.set(Math.cos(a) * 0.55, 0.3 + k * 0.22 + Math.sin(t * 0.07 + k) * 0.08, Math.sin(a) * 0.3);
      });
      if (e.dead) markers = [];
      setFlash(body.toonMaterials, e.flash > 0);
      setDissolve(root, body.toonMaterials, dissolveAmount(e.dead, DISSOLVE_START, DISSOLVE_FRAMES));
    },
    dispose() { scene.remove(root); disposeTree(root); },
  };
}
