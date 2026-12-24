// ===== 3D 小怪：墨魘與放大的厲魘（Blender 製作，tools/blender/build_wraith.py 產生 wraith.glb） =====
// 鬼面骷髏、破袍、白骨利爪，飄浮無腳。模型面向 +z；墨魘碰撞範圍 12×15px、厲魘 16×26px，外觀較大。
import * as THREE from 'three';
import wraithGlb from '../../../assets/models/wraith.glb';
import { setFlash, setDissolve } from '../toon.js';
import { disposeTree } from '../util.js';
import { loadCreature, buildCreature, createClock, dissolveAmount, riseAmount, GAME_FPS } from './creature.js';

const YAW = Math.PI / 2 - 0.6;
const HOVER = 0.1; // 袍擺末端離地高度
const CENTER = 0.75; // 被斬飛時繞身體中心翻滾（乘上體型）
const SPIN = 0.07;
const HIT_FRAMES = 40;
const DISSOLVE_START = 6;
const DISSOLVE_FRAMES = 28;
// 繞身飄動的鬼火：暗紅為主、少量青綠，和設定圖一致
const WISP_COLORS = ['200,40,40', '255,70,60', '90,208,160', '170,30,30'];
const BRUTE_WISPS = ['255,90,30', '255,50,20', '255,140,50', '220,40,20'];
// 厲魘：大一號、暗赤色、鬼火更旺
const KINDS = {
  blob: { scale: 1.2, tint: '#ffffff', wisps: WISP_COLORS, eye: 0.16 },
  brute: { scale: 1.95, tint: '#ff8a70', wisps: BRUTE_WISPS, eye: 0.26 },
};
const CLAW_UP = 0.6; // Claw 動作裡舉爪蓄勢佔的比例，之後是揮下
const WARN = { r: 2.2, a: 0.95 }; // 蓄勢時雙眼亮起的倍率與亮度

// 出招的進度（0～1）；沒在出招時為 null。墨魘用 PACK、厲魘用 BRUTE 的格數
function clawProgress(e) {
  const k = e.type === 'brute' ? BRUTE : PACK;
  if (e.state === 'wind') return (e.t / k.wind) * CLAW_UP;
  if (e.state === 'pounce') return CLAW_UP + Math.min(1, e.t / 10) * 0.25;
  if (e.state === 'thrust') return CLAW_UP + (e.t / k.thrust) * 0.25;
  if (e.state === 'recover') return 0.85 + Math.min(1, e.t / k.recover) * 0.15;
  return null;
}

let source = null;
export function preloadWraith() { source = loadCreature(wraithGlb, '墨魘'); }

export const createWraith = (scene) => createKind(scene, KINDS.blob);
export const createBrute = (scene) => createKind(scene, KINDS.brute);

function createKind(scene, kind) {
  const center = CENTER * kind.scale;
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  pivot.position.y = center;
  root.add(pivot);
  scene.add(root);
  const wisps = kind.wisps.map(() => {
    const o = new THREE.Object3D();
    root.add(o);
    return o;
  });
  const wispMarkers = wisps.map((obj, k) => ({ obj, r: 0.3, rgb: kind.wisps[k], a: 0.32 }));
  const clock = createClock();
  let body = null;
  let markers = [];
  let eyes = [];
  let lastAnim = 0;
  let yaw = null;

  function build(e) {
    body = buildCreature(source, { scale: kind.scale, glow: { Glow: 1.5 } });
    body.model.position.y = HOVER - center;
    Object.entries(body.materials).forEach(([name, m]) => { if (name !== 'Glow') m.color.set(kind.tint); });
    pivot.add(body.model);
    lastAnim = e.anim - (e.anim % 1);
    eyes = ['eyeL', 'eyeR'].map((n) => ({ obj: body.bone(n), r: kind.eye, rgb: '255,20,10', a: 0.28 }));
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
    if (e.state === 'stagger' || e.state === 'flinch') { body.play('Hit', dt, { progress: Math.sin(Math.min(1, e.t / BRUTE[e.state]) * Math.PI) * 0.35 }); lastAnim = e.anim; return; }
    const claw = clawProgress(e);
    if (claw !== null) { body.play('Claw', dt, { progress: claw, fade: 0.05 }); lastAnim = e.anim; return; }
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
        o.position.set(Math.cos(a) * 0.46 * kind.scale, (0.25 + k * 0.18 + Math.sin(t * 0.07 + k) * 0.07) * kind.scale, Math.sin(a) * 0.25 * kind.scale);
      });
      const warn = e.state === 'wind';
      eyes.forEach((m) => { m.r = kind.eye * (warn ? WARN.r : 1); m.a = warn ? WARN.a : 0.28; });
      if (e.dead) markers = [];
      setFlash(body.toonMaterials, e.flash > 0);
      setDissolve(root, body.toonMaterials, e.rise ? riseAmount(e) : dissolveAmount(e.dead, DISSOLVE_START, DISSOLVE_FRAMES));
    },
    dispose() { scene.remove(root); disposeTree(root); },
  };
}
