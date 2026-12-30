// ===== 3D 小怪：墨弩手（Blender 製作，tools/blender/build_archer.py 產生 archer.glb） =====
// 平時弩口朝下站著；瞄準時沉成弓步、弩身舉平，箭頭越來越亮；放箭後往上彈。
import * as THREE from 'three';
import archerGlb from '../../../assets/models/archer.glb';
import { riseAmount, dissolveAmount, createClock } from './creature.js';
import { buildRigid, loadRigid } from './rigid.js';
import { collectMaterials, setFlash, setDissolve } from '../toon.js';
import { disposeTree } from '../util.js';

const SCALE = 1.14;
const OUTLINE = 0.013;
const YAW = Math.PI / 2 - 0.5; // 略朝鏡頭，看得到臉
const AIM_YAW = Math.PI / 2 - 0.16; // 瞄準時轉成側面，弩口才會指向箭飛出去的方向
const TURN = 0.2;
const FADE = 0.08;
const DEAD_FRAMES = 22;
const DISSOLVE = { start: 10, frames: 26 };
const SPIN = 0.12; // 被擊飛時翻轉的速度
const TIP = [0, 0.82, 0.85]; // 舉平時箭頭的位置

let source = null;
export function preloadArcher() { source = loadRigid(archerGlb, '墨弩手'); }

// 依狀態決定動作片段與時間軸進度（0～1）；progress 為 null 表示照時間循環播放
function pickClip(e) {
  if (e.dead) return ['Dead', e.dead / DEAD_FRAMES];
  if (e.state === 'aim') return ['Aim', e.t / ARCHER.aim];
  if (e.state === 'recover') return ['Shoot', e.t / ARCHER.recover];
  return ['Idle', null];
}

function animate(body, e, dt) {
  const [name, progress] = pickClip(e);
  const act = body.actions[name];
  if (body.current !== name) {
    act.reset().play();
    if (body.current) body.actions[body.current].crossFadeTo(act, FADE, false);
    body.current = name;
  }
  body.mixer.update(dt);
  if (progress === null) return;
  act.paused = false;
  act.time = Math.min(0.999, progress) * act.getClip().duration;
  body.mixer.update(0);
}

export function createArcher(scene) {
  const root = new THREE.Group();
  const turn = new THREE.Group(); // 轉向；root 只負責位置與被擊飛的翻轉
  const tip = new THREE.Object3D();
  tip.position.set(...TIP);
  turn.add(tip);
  root.add(turn);
  scene.add(root);
  const clock = createClock();
  const marker = { obj: tip, r: 0.2, rgb: '255,90,50', a: 0 };
  let markers = [marker];
  let body = null;
  let materials = [];
  let yaw = null;
  return {
    root,
    markers: () => markers,
    update(e) {
      const dt = clock();
      const target = e.dir * (e.state === 'watch' ? YAW : AIM_YAW);
      yaw = yaw === null ? target : lerp(yaw, target, TURN);
      turn.rotation.y = yaw;
      if (!body && source.gltf) {
        body = buildRigid(source, { scale: SCALE, outline: OUTLINE, once: ['Aim', 'Shoot', 'Dead'] });
        turn.add(body.model);
        materials = collectMaterials(root);
      }
      if (!body) return;
      animate(body, e, dt);
      const aim = e.state === 'aim' ? e.t / ARCHER.aim : 0;
      marker.a = aim * 0.9;
      marker.r = 0.2 + aim * 0.5;
      root.rotation.z = e.dead && e.flip ? -(Math.sign(e.kx) || 1) * e.dead * SPIN : 0;
      if (e.dead) markers = [];
      setFlash(materials, e.flash > 0);
      setDissolve(root, materials, e.rise ? riseAmount(e) : dissolveAmount(e.dead, DISSOLVE.start, DISSOLVE.frames));
    },
    dispose() { scene.remove(root); disposeTree(root); },
  };
}
