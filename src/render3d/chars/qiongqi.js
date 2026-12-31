// ===== 3D 魔王：窮奇（Blender 製作，tools/blender/build_qiongqi.py 產生 qiongqi.glb） =====
// 《山海經》：狀如虎，有翼。這裡負責依魔王狀態播放動作，加上眼、口、焰尾的光與身上飄起的餘燼。
// 碰撞範圍 54×40px，翅膀與角會超出，招式判定不看外形。
import * as THREE from 'three';
import qiongqiGlb from '../../../assets/models/qiongqi.glb';
import { createFire } from '../fire.js';
import { setFlash, setDissolve } from '../toon.js';
import { radialGlowTexture } from '../util.js';
import { loadCreature, buildCreature, createClock, dissolveAmount, GAME_FPS } from './creature.js';

const SCALE = 1.06;
const YAW = Math.PI / 2 - 0.62; // 往鏡頭側轉，看得到整張臉
const ATTACK_YAW = Math.PI / 2 - 0.34; // 撲擊時轉得更側面，攻擊方向才清楚
const SIDE_ON = new Set(['windSwoop', 'swoop', 'windWreck', 'wreck', 'skid']);
const RIM = { uRimColor: { value: new THREE.Color('#9fc0ea') }, uRimStrength: { value: 0.3 } };
const GLOW = { Eye: 2.2, Maw: 1.5, Ember: 1.5 };
// 尾巴上的火：從中段燒到末端，越外面越旺。along 是在那節骨頭上往外挪多少
const TAIL_FIRES = [
  { bone: 'tail4', along: 0.1, w: 0.42, h: 0.5, sparks: 0 }, { bone: 'tail5', along: 0.1, w: 0.55, h: 0.75, sparks: 0 },
  { bone: 'tail6', along: 0.1, w: 0.7, h: 1.05, sparks: 6 }, { bone: 'tail7', along: 0.24, w: 0.95, h: 1.6, sparks: 20 },
];
const FIRE_SINK = 0.16; // 火底略低於尾巴，把尾巴包在火裡
const FIRE_LEAN = 0.13; // 飛得越快，火越往後拖
const DIM = 0.15;
const DYING = { total: 160, dissolveStart: 70, dissolveFrames: 85, flashFrames: 40 };
const SPARKS = 14;
const MOUTH_OPEN = new Set(['swoop', 'wreck', 'blade', 'windWreck', 'whirl', 'skid']);
const DOWN = new Set(['fall', 'stunned']);

// 依魔王狀態決定動作：[片段, 進度 0～1] 或 [循環片段, null, 播放速率]
function pickClip(b) {
  const at = (key) => b.t / timing(b, key);
  switch (b.state) {
    case 'intro': return ['Intro', b.t / BOSS.introFrames];
    case 'rise': return ['Fly', null, 1.35];
    case 'whirl': return ['Fly', null, 1.6];
    case 'windSwoop': case 'windWreck': return ['DiveReady', at(b.state)];
    case 'swoop': return ['Swoop', null, 1];
    case 'wreck': return ['Wreck', null, 1];
    case 'windBlade': return ['BladeReady', at('windBlade')];
    case 'blade': return ['Blade', (b.t % timing(b, 'bladeGap')) / timing(b, 'bladeGap')];
    case 'glide': return ['Glide', null, 1];
    case 'fall': return ['Fall', null, 1];
    case 'stunned': return ['Stunned', at('stunned')];
    case 'skid': return ['Skid', at('skid')];
    case 'rest': return ['Rest', at('rest')];
    case 'dying': return ['Dying', b.t / DYING.total];
    default: return ['Idle', null, 1];
  }
}

// 餘燼：從羽翼與背上一點點飄起來
function createSparks(root) {
  const map = radialGlowTexture();
  const list = Array.from({ length: SPARKS }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: '#ff8a30', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    root.add(sp);
    return sp;
  });
  return (t, visible) => list.forEach((sp, i) => {
    sp.visible = visible;
    if (!visible) return;
    const k = (t * 0.011 + hash2(i, 3)) % 1;
    sp.position.set((hash2(i, 13) - 0.5) * 1.6, 0.8 + hash2(i, 11) * 1.6 + k * 1.8, (hash2(i, 7) - 0.5) * 3.4 + Math.sin(t * 0.04 + i) * 0.25);
    sp.scale.setScalar(0.17 * (1 - k * 0.6));
    sp.material.opacity = Math.sin(k * Math.PI) * 0.9;
  });
}

// 火苗永遠朝上、朝著鏡頭，不跟著身體轉；移動時往後拖
function createTailFire(root) {
  const fires = TAIL_FIRES.map(({ w, h, sparks }, i) => createFire({ w, h, sparks, smoke: false, flat: i < 2, seed: 60 + i }));
  root.add(...fires.map((f) => f.group));
  const at = new THREE.Vector3();
  let lean = 0;
  return (t, body, power, vx) => {
    lean = lerp(lean, clamp(vx * FIRE_LEAN, -1, 1), 0.15);
    root.updateMatrixWorld(true);
    fires.forEach((f, i) => {
      const { bone, along } = TAIL_FIRES[i];
      root.worldToLocal(body.bone(bone).localToWorld(at.set(0, along, 0)));
      f.group.position.set(at.x, at.y - FIRE_SINK, at.z);
      f.group.rotation.set(0, -root.rotation.y, lean, 'YXZ');
      f.update(t, power);
    });
  };
}

function firePower(b) {
  if (b.state === 'dying') return Math.max(0, 1 - b.t / DYING.dissolveStart);
  return DOWN.has(b.state) ? 0.55 : 1;
}

export function createQiongqi(scene) {
  const source = loadCreature(qiongqiGlb, '窮奇');
  const root = new THREE.Group();
  scene.add(root);
  const updateSparks = createSparks(root);
  const updateTailFire = createTailFire(root);
  const clock = createClock();
  let body = null;
  let marks = null;
  let yaw = -YAW;
  let lastAnim = 0;

  function build() {
    body = buildCreature(source, { scale: SCALE, glow: GLOW, rim: RIM });
    root.add(body.model);
    const glow = (r, rgb, a) => (n) => ({ obj: body.bone(n), r, rgb, a });
    marks = {
      eyes: ['eyeL', 'eyeR'].map(glow(0.15, '255,140,30', 0.3)),
      mouth: glow(0.4, '255,60,20', 0.25)('jaw'),
      tail: glow(1.3, '255,140,50', 0.35)('tail7'),
    };
  }

  function animate(b, dt) {
    const [name, progress, rate = 1] = pickClip(b);
    const steps = Math.max(0, b.anim - lastAnim);
    lastAnim = b.anim;
    body.play(name, dt, { progress, advance: (steps / GAME_FPS) * rate, fade: name === 'Swoop' || name === 'Fall' ? 0.05 : 0.14 });
  }

  function paint(b) {
    // 白閃會覆寫自發光強度，所以先處理白閃、再調整眼睛
    setFlash(body.toonMaterials, b.flash > 0 || (b.state === 'dying' && b.t < DYING.flashFrames && b.t % 8 < 4));
    if (DOWN.has(b.state) || b.state === 'dying') body.materials.Eye.emissiveIntensity = DIM;
    setDissolve(root, body.toonMaterials, b.state === 'dying' ? dissolveAmount(b.t, DYING.dissolveStart, DYING.dissolveFrames) : 0);
  }

  return {
    root,
    markers(b) {
      if (!body || b.state === 'dying') return [];
      if (DOWN.has(b.state)) return [marks.tail];
      return MOUTH_OPEN.has(b.state) ? [marks.tail, ...marks.eyes, marks.mouth] : [marks.tail, ...marks.eyes];
    },
    update(b, t) {
      const dt = clock();
      yaw = lerp(yaw, b.facing * (SIDE_ON.has(b.state) ? ATTACK_YAW : YAW), 0.2);
      root.rotation.y = yaw;
      if (!body && source.gltf) build();
      if (body) {
        animate(b, dt);
        paint(b);
        updateTailFire(t, body, firePower(b), b.vx);
      }
      updateSparks(t, !!body && b.state !== 'dying');
    },
  };
}
