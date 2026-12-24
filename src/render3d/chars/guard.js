// ===== 3D 小怪：持盾墨俑（Blender 製作，tools/blender/build_guard.py 產生 guard.glb） =====
// 部件都是剛性、直接掛在骨頭節點上，所以可以直接複製節點樹；幾何全部墨俑共用，材質各自一份（白閃、溶解互不影響）。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import guardGlb from '../../../assets/models/guard.glb';
import { riseAmount } from './creature.js';
import { toonMat, outlineMat, collectMaterials, setFlash, setDissolve } from '../toon.js';
import { disposeTree } from '../util.js';

const SCALE = 1.28;
const YAW = Math.PI / 2 - 0.6;
const ATTACK_YAW = Math.PI / 2 - 0.12; // 出招時轉成正側面，矛才會沿著攻擊方向刺出去
const LUNGE = 0.3; // 突刺時整個身體往前送
const OUTLINE = 0.014;
const FADE = 0.08;
const ONCE = ['Wind', 'Thrust', 'Stagger', 'Flinch', 'Dead'];
const DEAD_FRAMES = 24;
const DISSOLVE_START = 12;
const DISSOLVE_FRAMES = 26;
const WALK_RATE = 0.04; // 每前進一格動畫推進的秒數
const BLOCK_JOLT = 0.012;

let source = null;
export function preloadGuard() {
  const bytes = guardGlb.buffer.slice(guardGlb.byteOffset, guardGlb.byteOffset + guardGlb.byteLength);
  new GLTFLoader().parse(bytes, '', (gltf) => { source = gltf; }, (err) => console.warn('持盾墨俑模型載入失敗：', err));
}

function toonify(model) {
  const cache = new Map();
  const meshes = [];
  model.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const mesh of meshes) {
    const src = mesh.material;
    const glow = src.name === 'Glow';
    if (!cache.has(src.name)) {
      const color = `#${src.color.getHexString()}`;
      cache.set(src.name, toonMat(color, glow ? { emissive: new THREE.Color(color), emissiveIntensity: 1.6 } : {}));
    }
    mesh.material = cache.get(src.name);
    mesh.geometry.userData.shared = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (!glow) mesh.add(new THREE.Mesh(mesh.geometry, outlineMat(OUTLINE)));
  }
}

// 依狀態決定動作片段與時間軸進度（0～1）；progress 為 null 表示照時間循環播放
function pickClip(e) {
  if (e.dead) return ['Dead', e.dead / DEAD_FRAMES];
  if (e.state === 'wind') return ['Wind', e.t / GUARD.wind];
  if (e.state === 'thrust') return ['Thrust', e.t / (GUARD.thrust + GUARD.recover)];
  if (e.state === 'recover') return ['Thrust', (e.t + GUARD.thrust) / (GUARD.thrust + GUARD.recover)];
  if (e.state === 'stagger') return ['Stagger', e.t / GUARD.stagger];
  if (e.state === 'flinch') return ['Flinch', e.t / GUARD.flinch];
  return [e.moving ? 'Walk' : 'Idle', null];
}

function buildBody(root) {
  const model = source.scene.clone(true);
  model.scale.setScalar(SCALE);
  toonify(model);
  root.add(model);
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of source.animations) actions[clip.name] = mixer.clipAction(clip);
  ONCE.forEach((n) => { actions[n].setLoop(THREE.LoopOnce, 1); actions[n].clampWhenFinished = true; });

  return { model, mixer, actions, materials: collectMaterials(root), current: null };
}

export function createGuard(scene) {
  const root = new THREE.Group();
  scene.add(root);
  let body = null;
  let yaw = null;
  let lunge = 0;
  let last = performance.now();
  let lastAnim = 0;
  const eyeSpot = new THREE.Object3D();
  eyeSpot.position.set(0, 1.03 * SCALE, 0.2);
  root.add(eyeSpot);
  const marker = { obj: eyeSpot, r: 0.3, rgb: '255,80,40', a: 0.55 };
  let markers = [marker];

  function animate(e, dt) {
    const [name, progress] = pickClip(e);
    const act = body.actions[name];
    if (body.current !== name) {
      act.reset().play();
      if (body.current) body.actions[body.current].crossFadeTo(act, FADE, false);
      body.current = name;
    }
    // 走路依遊戲裡實際前進的格數推進，腳步不打滑；先推進時間讓淡化權重更新，再對齊時間軸
    act.timeScale = name === 'Walk' ? 0 : 1;
    if (name === 'Walk') act.time = (act.time + (e.anim - lastAnim) * WALK_RATE) % act.getClip().duration;
    lastAnim = e.anim;
    body.mixer.update(dt);
    if (progress === null) return;
    act.paused = false;
    act.time = Math.min(0.999, progress) * act.getClip().duration;
    body.mixer.update(0);
  }

  return {
    root,
    markers: () => markers,
    update(e) {
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const striking = !e.dead && (e.state === 'wind' || e.state === 'thrust');
      const target = e.dir * (striking ? ATTACK_YAW : YAW);
      yaw = yaw === null ? target : lerp(yaw, target, 0.2);
      root.rotation.y = yaw;
      if (!body && source) body = buildBody(root);
      if (!body) return;
      animate(e, dt);
      // 盾被斬中：整個身體往後震一下
      lunge = lerp(lunge, e.state === 'thrust' && !e.dead ? LUNGE : 0, 0.45);
      body.model.position.z = lunge - e.blockT * BLOCK_JOLT;
      // 出矛前眼光轉亮，提示要攻擊了
      const k = e.state === 'wind' ? e.t / GUARD.wind : 0;
      marker.a = 0.45 + 0.55 * k;
      marker.r = 0.28 + 0.5 * k;
      if (e.dead) markers = [];
      setFlash(body.materials, e.flash > 0);
      setDissolve(root, body.materials, e.dead ? Math.min(1, Math.max(0, (e.dead - DISSOLVE_START) / DISSOLVE_FRAMES)) : riseAmount(e));
    },
    dispose() { scene.remove(root); disposeTree(root); },
  };
}
