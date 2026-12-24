// ===== 主角（Blender 製作的骨架模型）：載入內嵌的 hero.glb、換成卡通材質與墨線、以動作片段驅動 =====
// 模型與動作由 tools/blender/build_hero.py 產生；打包時 glb 以二進位內嵌（雙擊 index.html 仍可離線遊玩）。
// 解析需要一點時間，完成前先顯示舊的程式組成主角，完成後無縫替換（對外介面相同：root、markers、update）。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import heroGlb from '../../../assets/models/hero.glb';
import { toonMat, outlineMat, lineGeometry, heroRimUniforms } from '../toon.js';
import { createFace } from './heroFace.js';
import { createHeroGhosts } from './heroGhosts.js';
import { withSurfaces } from './heroTextures.js';

const SCALE = 1.4; // 換算成遊戲裡的身高
const YAW = Math.PI / 2 - 0.85; // 約 40 度的 3/4 側面：Q 版臉要多朝向鏡頭，表情才讀得到
const RUN_YAW = Math.PI / 2 - 0.42; // 跑步時轉得更側面：步幅與前傾才看得出來，正對鏡頭會像快走
const OUTLINE = 0.011; // 部件比以前細（草帽、纏布、手指），墨線太粗會糊成一團
// 動作切換的交叉淡化秒數：玩家主動做的動作要快，回到站立可以慢一點
const FADE = 0.05;
const SLASH_FADE = 0.04;
const IDLE_FADE = 0.1;
const TURN_RATE = 40; // 轉身快慢（每秒；約 3 格轉到位）
const RUN_SPEED = 1.9; // 水平速度超過此值用跑步動作
const MOVE_EPS = 0.2;
const DEAD_FPS = 30;

// 換成卡通分階材質（底色寫在頂點上，再疊上布、草、皮革等材質貼圖），並加上螢幕空間固定寬度的墨線；臉皮改貼表情貼圖
function toonify(model, face) {
  const painted = withSurfaces(toonMat('#ffffff', { vertexColors: true }, heroRimUniforms));
  const meshes = [];
  model.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  for (const mesh of meshes) {
    mesh.frustumCulled = false;
    if (mesh.material.name === 'Face') {
      mesh.material = face.material;
      mesh.renderOrder = 1;
      continue;
    }
    mesh.material = painted;
    mesh.castShadow = true;
    const line = new THREE.SkinnedMesh(lineGeometry(mesh.geometry), outlineMat(OUTLINE));
    line.bind(mesh.skeleton, mesh.bindMatrix);
    line.frustumCulled = false;
    mesh.add(line);
  }
}

// 出招（p.slash：段數或絕技名稱）→ 動作片段
const SLASH_CLIPS = { 0: 'Attack', 1: 'Attack2', 2: 'Attack3', dash: 'AttackDash', riposte: 'AttackRiposte', burst: 'AttackBurst' };
const CLIP_NAMES = new Set(Object.values(SLASH_CLIPS));
const EXPRESSION = { Hurt: 'hurt', Dead: 'down' }; // 出招一律是兇狠的表情，其餘平靜
const expressionOf = (name) => (CLIP_NAMES.has(name) ? 'fierce' : EXPRESSION[name] || 'calm');

// 走跑動畫每個循環踩地兩次：開頭與正中間（見 tools/blender/hero_gait.py）
const STEPS_PER_CYCLE = 2;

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
  const ghosts = createHeroGhosts(scene, model); // 要在換材質、加墨線之前複製
  toonify(model, face);
  body.add(model);
  scene.add(root);
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  [...CLIP_NAMES, 'Dead', 'Jump', 'Fall', 'Hurt'].forEach((n) => {
    actions[n].setLoop(THREE.LoopOnce, 1);
    actions[n].clampWhenFinished = true;
  });
  const sword = model.getObjectByName('Sword');
  const backHilt = model.getObjectByName('BackHilt');
  let current = null;
  let yaw = YAW;
  let last = performance.now();
  let stepIndex = -1; // 目前循環踩到第幾步；-1 表示沒有在走跑

  function play(name) {
    if (current === name) return;
    const next = actions[name];
    next.reset().play();
    if (current) actions[current].crossFadeTo(next, CLIP_NAMES.has(name) ? SLASH_FADE : name === 'Idle' ? IDLE_FADE : FADE, false);
    current = name;
  }

  // 腳掌著地的瞬間發出腳步聲
  function trackSteps(p, name) {
    const act = actions[name];
    const index = name === 'Run' || name === 'Walk' ? Math.floor((act.time / act.getClip().duration) * STEPS_PER_CYCLE) : -1;
    if (index >= 0 && index !== stepIndex) footstep(p);
    stepIndex = index;
  }

  return {
    root,
    markers: [],
    update(p, t, dyingT) {
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const name = pickClip(p, dyingT);
      yaw = lerp(yaw, p.facing * (name === 'Run' ? RUN_YAW : YAW), 1 - Math.exp(-TURN_RATE * dt));
      root.rotation.y = yaw;
      play(name);
      face.update(expressionOf(name), t);
      const act = actions[name];
      // 斬與倒地直接對時間軸（和遊戲邏輯的出招格數同步）；其餘照時間播放，走跑依速度調整快慢
      act.timeScale = name === 'Run' ? 0.6 + Math.abs(p.vx) * 0.38 : name === 'Walk' ? 0.6 + Math.abs(p.vx) * 0.45 : 1;
      // 先照實際經過時間更新（交叉淡化的權重才會推進），斬與倒地再把時間軸對回遊戲邏輯的格數重新套用
      mixer.update(dt);
      trackSteps(p, name);
      const synced = CLIP_NAMES.has(name) ? (p.attack / slashOf(p).total) : name === 'Dead' ? Math.min(1, dyingT / DEAD_FPS / act.getClip().duration) : -1;
      if (synced >= 0) {
        act.paused = false;
        act.time = synced * act.getClip().duration;
        mixer.update(0);
      }
      sword.visible = !!p.attack;
      backHilt.visible = !p.attack;
      ghosts.update(p, root, dt);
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
