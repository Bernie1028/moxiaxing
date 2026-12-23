// ===== 主角（Blender 製作的骨架模型）：載入內嵌的 hero.glb、換成卡通材質與墨線、以動作片段驅動 =====
// 模型與動作由 tools/blender/build_hero.py 產生；打包時 glb 以二進位內嵌（雙擊 index.html 仍可離線遊玩）。
// 解析需要一點時間，完成前先顯示舊的程式組成主角，完成後無縫替換（對外介面相同：root、markers、update）。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import heroGlb from '../../../assets/models/hero.glb';
import { toonMat, outlineMat, heroRimUniforms } from '../toon.js';
import { createFace } from './heroFace.js';

const SCALE = 1.4; // Q 版約 3 頭身後身高變矮，放大維持在畫面上的大小
const YAW = Math.PI / 2 - 0.85; // 約 40 度的 3/4 側面：Q 版臉要多朝向鏡頭，表情才讀得到
const OUTLINE = 0.014;
const FADE = 0.12; // 動作切換的交叉淡化秒數
const RUN_SPEED = 1.9; // 水平速度超過此值用跑步動作
const MOVE_EPS = 0.2;
const SWORD_PARTS = ['Blade', 'Guard', 'Hilt'];
const DEAD_FPS = 30;

// 換成卡通分階材質（保留 Blender 裡設定的底色），並加上螢幕空間固定寬度的墨線
function toonify(model, face) {
  const cache = new Map();
  const meshes = [];
  model.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const mesh of meshes) {
    const src = mesh.material;
    if (src.name === 'Face') {
      mesh.material = face.material;
      mesh.renderOrder = 1;
      continue;
    }
    if (!cache.has(src.name)) cache.set(src.name, toonMat(`#${src.color.getHexString()}`, { side: THREE.DoubleSide }, heroRimUniforms));
    mesh.material = cache.get(src.name);
    mesh.castShadow = true;
    if (src.name === 'Blade' || src.name === 'Eye') continue;
    const line = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, outlineMat(OUTLINE)) : new THREE.Mesh(mesh.geometry, outlineMat(OUTLINE));
    if (mesh.isSkinnedMesh) line.bind(mesh.skeleton, mesh.bindMatrix);
    line.frustumCulled = false;
    mesh.frustumCulled = false;
    mesh.add(line);
    if (mesh.isSkinnedMesh) { line.position.set(0, 0, 0); }
  }
}

// 每個動作對應的表情
const SLASH_CLIPS = ['Attack', 'Attack2', 'Attack3'];
const EXPRESSION = { Attack: 'fierce', Attack2: 'fierce', Attack3: 'fierce', Hurt: 'hurt', Dead: 'down' };

// 依角色狀態挑動作片段
function pickClip(p, dyingT) {
  if (dyingT > 0) return 'Dead';
  if (p.hurt > 0) return 'Hurt';
  if (p.attack) return SLASH_CLIPS[p.slash];
  if (!p.onGround) return p.vy < 0 ? 'Jump' : 'Fall';
  const speed = Math.abs(p.vx);
  if (speed > RUN_SPEED) return 'Run';
  if (speed > MOVE_EPS) return 'Walk';
  return 'Idle';
}

function buildModel(gltf, scene) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const model = gltf.scene;
  model.scale.setScalar(SCALE);
  // 動畫風五官：透明底的表情貼圖貼在臉皮上，跟頭部一起受光
  const face = createFace((map) => toonMat('#ffffff', { map, transparent: true, depthWrite: false }, heroRimUniforms));
  toonify(model, face);
  body.add(model);
  scene.add(root);
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  [...SLASH_CLIPS, 'Dead', 'Jump', 'Fall', 'Hurt'].forEach((n) => {
    actions[n].setLoop(THREE.LoopOnce, 1);
    actions[n].clampWhenFinished = true;
  });
  const sword = SWORD_PARTS.map((n) => model.getObjectByName(n)).filter(Boolean);
  const backHilt = model.getObjectByName('BackHilt');
  let current = null;
  let yaw = YAW;
  let last = performance.now();

  function play(name) {
    if (current === name) return;
    const next = actions[name];
    next.reset().play();
    if (current) actions[current].crossFadeTo(next, SLASH_CLIPS.includes(name) ? 0.04 : FADE, false);
    current = name;
  }

  return {
    root,
    markers: [],
    update(p, t, dyingT) {
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      yaw = lerp(yaw, p.facing * YAW, 0.28);
      root.rotation.y = yaw;
      const name = pickClip(p, dyingT);
      play(name);
      face.update(EXPRESSION[name] || 'calm', t);
      const act = actions[name];
      // 斬與倒地直接對時間軸（和遊戲邏輯的出招格數同步）；其餘照時間播放，走跑依速度調整快慢
      act.timeScale = name === 'Run' || name === 'Walk' ? 0.6 + Math.abs(p.vx) * 0.45 : 1;
      // 先照實際經過時間更新（交叉淡化的權重才會推進），斬與倒地再把時間軸對回遊戲邏輯的格數重新套用
      mixer.update(dt);
      const synced = SLASH_CLIPS.includes(name) ? (p.attack / slashOf(p).total) : name === 'Dead' ? Math.min(1, dyingT / DEAD_FPS / act.getClip().duration) : -1;
      if (synced >= 0) {
        act.paused = false;
        act.time = synced * act.getClip().duration;
        mixer.update(0);
      }
      sword.forEach((o) => { o.visible = !!p.attack; });
      if (backHilt) backHilt.visible = !p.attack;
      const sqx = 1 + 0.16 * p.squash - 0.1 * p.stretch;
      const sqy = 1 - 0.16 * p.squash + 0.12 * p.stretch;
      body.scale.set(sqx, sqy, sqx);
    },
  };
}

// 先回傳以舊主角為內容的外殼；glb 解析完成後換成新模型
export function createHeroWithModel(scene, createFallback) {
  let impl = createFallback(scene);
  const shell = {
    get root() { return impl.root; },
    get markers() { return impl.markers; },
    update(p, t, dyingT) { impl.update(p, t, dyingT); },
  };
  const bytes = heroGlb.buffer.slice(heroGlb.byteOffset, heroGlb.byteOffset + heroGlb.byteLength);
  new GLTFLoader().parse(bytes, '', (gltf) => {
    const next = buildModel(gltf, scene);
    next.root.position.copy(impl.root.position);
    scene.remove(impl.root);
    impl = next;
  }, (err) => console.warn('主角模型載入失敗，沿用舊模型：', err));
  return shell;
}
