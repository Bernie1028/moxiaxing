// ===== 3D 魔王：饕餮（Blender 製作，tools/blender/build_taotie.py 產生 taotie.glb） =====
// 《山海經》：羊身人面，其目在腋下，虎齒人爪。「腋下之目」做在肩甲上。
// 這裡負責依魔王狀態播放動作，加上鼻息、瘴氣與腳下黑影。碰撞範圍 52×44px，外形不可大幅超出。
import * as THREE from 'three';
import taotieGlb from '../../../assets/models/taotie.glb';
import { setFlash, setDissolve } from '../toon.js';
import { radialGlowTexture } from '../util.js';
import { loadCreature, buildCreature, createClock, dissolveAmount, GAME_FPS } from './creature.js';

const SCALE = 1.62; // 外觀放大（碰撞範圍不變）
const YAW = Math.PI / 2 - 0.65;
const ATTACK_YAW = Math.PI / 2 - 0.4; // 往前撲的招式轉得更側面，攻擊方向才清楚
const SIDE_ON = ['windCharge', 'charge', 'bite', 'leap'];
const FORWARD = 0.45; // 獸軀在後面：往前挪，讓整隻對準碰撞框中心
// 輪廓光比一般角色弱：銅綠底色在夕陽下才不會泛白像塑膠
const RIM = { uRimColor: { value: new THREE.Color('#ffcf9a') }, uRimStrength: { value: 0.22 } };
const EYE_GLOW = 1.7;
const EYE_DIM = 0.15;
const LEAP_FRAMES = 42;
const WALK_SPEED = 0.5; // Walk 動作對應的移動速度（px／格）
const WALK_RATE = 1.2;
const CHARGE_RATE = 1.15;
const DYING = { total: 160, dissolveStart: 70, dissolveFrames: 85, flashFrames: 40 };

// 依魔王狀態決定動作：[片段, 進度 0～1] 或 [循環片段, null, 播放速率]
function pickClip(b) {
  const at = (key) => b.t / timing(b, key);
  switch (b.state) {
    case 'intro': return ['Intro', b.t / BOSS.introFrames];
    case 'windCharge': return ['WindCharge', at('windCharge')];
    case 'charge': return ['Charge', null, CHARGE_RATE];
    case 'stunned': return ['Stunned', at('stunned')];
    case 'inhale': return ['Inhale', at('inhale')];
    case 'bite': return ['Bite', at('bite')];
    case 'biteRecover': return ['BiteRecover', at('biteRecover')];
    case 'windLeap': return ['WindLeap', at('windLeap')];
    case 'leap': return ['Leap', b.t / LEAP_FRAMES];
    case 'land': return ['Land', at('land')];
    case 'windSpit': return ['WindSpit', at('windSpit')];
    case 'spit': return ['Spit', b.t / 50];
    case 'dying': return ['Dying', b.t / DYING.total];
    default: return Math.abs(b.vx) > 0 ? ['Walk', null, (Math.abs(b.vx) / WALK_SPEED) * WALK_RATE] : ['Idle', null, 1];
  }
}

function sprite(scene, map, color, opacity) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, opacity }));
  scene.add(sp);
  return sp;
}

// 繞身的瘴氣
function createMiasma(scene, map) {
  const list = Array.from({ length: 8 }, (_, k) => sprite(scene, map, k % 2 ? '#2a1838' : '#140c1a', 0.4));
  return (t, center, visible) => list.forEach((sp, k) => {
    sp.visible = visible;
    if (!visible) return;
    const a = t * 0.012 + (k / list.length) * Math.PI * 2;
    sp.position.set(center.x + Math.cos(a) * 1.7, center.y + 0.5 + Math.sin(t * 0.03 + k) * 0.3 + (k % 3) * 0.35, center.z + Math.sin(a) * 0.9);
    sp.scale.setScalar(1.4 + Math.sin(t * 0.04 + k * 1.7) * 0.4);
  });
}

// 鼻息：每隔一段時間從口鼻噴出兩團煙
function createBreath(scene, map) {
  const list = Array.from({ length: 10 }, () => ({ sp: sprite(scene, map, '#4a4440', 0), life: 0, vx: 0, vy: 0 }));
  let next = 0;
  return (t, active, visible, from, facing) => {
    if (active && from && t % 34 === 0) {
      for (let k = 0; k < 2; k++) {
        const p = list[next++ % list.length];
        from.getWorldPosition(p.sp.position);
        Object.assign(p, { life: 1, vx: facing * 0.03, vy: 0.02 + k * 0.01 });
      }
    }
    for (const p of list) {
      p.life -= 0.02;
      p.sp.visible = visible && p.life > 0;
      if (p.life <= 0) continue;
      p.sp.position.x += p.vx;
      p.sp.position.y += p.vy;
      p.sp.scale.setScalar(0.4 + (1 - p.life) * 1.2);
      p.sp.material.opacity = p.life * 0.55;
    }
  };
}

function createShadow() {
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.03, 0);
  shadow.scale.set(1.3, 2.2, 1);
  return shadow;
}

const BREATHING = ['idle', 'windCharge', 'stunned', 'land'];
const MOUTH_OPEN = ['inhale', 'windSpit', 'spit'];

export function createTaotie(scene) {
  const source = loadCreature(taotieGlb, '饕餮');
  const root = new THREE.Group();
  const shadow = createShadow();
  root.add(shadow);
  scene.add(root);
  const smoke = radialGlowTexture();
  const updateMiasma = createMiasma(scene, smoke);
  const updateBreath = createBreath(scene, smoke);
  const clock = createClock();
  let body = null;
  let marks = null;
  let yaw = -YAW;
  let lastAnim = 0;

  function build() {
    body = buildCreature(source, { scale: SCALE, glow: { Eye: EYE_GLOW, Maw: 1.3 }, rim: RIM });
    body.model.position.z = FORWARD;
    root.add(body.model);
    const glow = (r, rgb, a) => (n) => ({ obj: body.bone(n), r, rgb, a });
    marks = {
      eyes: ['eyeL', 'eyeR'].map(glow(0.3, '255,140,20', 0.3)),
      shoulders: ['sEyeL', 'sEyeR'].map(glow(0.2, '255,140,20', 0.25)),
      mouth: glow(0.6, '255,110,30', 0.5)('jaw'),
    };
  }

  function animate(b, dt) {
    const [name, progress, rate = 1] = pickClip(b);
    const steps = Math.max(0, b.anim - lastAnim);
    lastAnim = b.anim;
    body.play(name, dt, { progress, advance: (steps / GAME_FPS) * rate, fade: name === 'Bite' || name === 'Land' ? 0.03 : 0.12 });
  }

  function paint(b) {
    // 白閃會覆寫自發光強度，所以先處理白閃、再調整眼睛
    setFlash(body.toonMaterials, b.flash > 0 || (b.state === 'dying' && b.t < DYING.flashFrames && b.t % 8 < 4));
    if (b.state === 'stunned' || b.state === 'dying') body.materials.Eye.emissiveIntensity = EYE_DIM;
    setDissolve(root, body.toonMaterials, b.state === 'dying' ? dissolveAmount(b.t, DYING.dissolveStart, DYING.dissolveFrames) : 0);
  }

  return {
    root,
    risesFromGround: true, // 登場時從墨池升起
    markers(b) {
      if (!body || b.state === 'dying') return [];
      const list = b.state === 'stunned' ? [...marks.shoulders] : [...marks.eyes, ...marks.shoulders];
      return MOUTH_OPEN.includes(b.state) ? [...list, marks.mouth] : list;
    },
    update(b, t) {
      const dt = clock();
      yaw = lerp(yaw, b.facing * (SIDE_ON.includes(b.state) ? ATTACK_YAW : YAW), 0.2);
      root.rotation.y = yaw;
      if (!body && source.gltf) build();
      if (body) {
        animate(b, dt);
        paint(b);
      }
      shadow.visible = b.state !== 'dying';
      updateMiasma(t, root.position, b.state !== 'dying' && b.state !== 'intro');
      updateBreath(t, BREATHING.includes(b.state), root.visible, body && marks.mouth.obj, b.facing);
    },
  };
}
