// ===== 3D 主角：斗笠刀客（依 references/主角刀客.jpg，5～6 頭身；卡通渲染、分節骨架動畫） =====
// 模型面向 +z；依朝向轉成 3/4 側面。單位：1 = 一格（16px），身高約 1.45（含斗笠）。
// 部件造型在 heroParts.js；這裡負責組裝與動作。
import * as THREE from 'three';
import { part } from '../toon.js';
import {
  createMaterials, buildHead, buildHat, buildTorso, buildSkirt, buildLeg, buildArm, buildSword, buildBackSword,
} from './heroParts.js';

const YAW = Math.PI / 2 - 0.5;
const HIP_Y = 0.57;

export function createHero(scene) {
  const mats = createMaterials();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const hip = new THREE.Group();
  hip.position.y = HIP_Y;
  body.add(hip);
  const legs = [buildLeg(mats, -1), buildLeg(mats, 1)];
  legs.forEach((l) => hip.add(l.thigh));
  buildSkirt(mats, hip);
  const torso = new THREE.Group();
  hip.add(torso);
  const { tails } = buildTorso(mats, torso);
  const neck = part(new THREE.CylinderGeometry(0.045, 0.052, 0.1, 10), mats.skin, { outline: 0 });
  neck.position.y = 0.52;
  torso.add(neck);
  const { head, strands } = buildHead(mats);
  head.position.y = 0.64;
  torso.add(head);
  const { hat, strips } = buildHat(mats);
  head.add(hat);
  const arms = [buildArm(mats, -1), buildArm(mats, 1)];
  arms.forEach((a) => torso.add(a.shoulder));
  const { back, sheathed } = buildBackSword(mats);
  torso.add(back);
  const sword = buildSword(mats);
  arms[0].hand.add(sword);
  scene.add(root);

  let yaw = YAW;
  const markers = [];

  function attackPose(p, legRot, armRot) {
    const atk = p.attack;
    const k = atk < ATTACK.activeStart ? 'windup' : atk <= ATTACK.activeEnd ? 'active' : 'recover';
    let twist = -0.2;
    let lean = 0.1;
    if (k === 'windup') {
      armRot[0] = [-3.3, -0.4, 0.1];
      armRot[1] = [0.4, -0.6, 0.3];
      twist = 0.35;
      lean = -0.05;
    } else if (k === 'active') {
      const prog = (atk - ATTACK.activeStart) / (ATTACK.activeEnd - ATTACK.activeStart);
      armRot[0] = [lerp(-3.0, -0.45, Math.min(1, prog * 1.6)), 0, 0];
      armRot[1] = [0.6, -0.3, 0.5];
      twist = -0.45;
      lean = 0.22;
    } else {
      armRot[0] = [-0.6, -0.25, 0];
    }
    if (p.onGround) {
      legRot[0] = [-0.7, 0.45];
      legRot[1] = [0.55, 0.15];
    }
    return { twist, lean };
  }

  function pose(p, t, dyingT) {
    const run = p.onGround && Math.abs(p.vx) > 0.2 && !p.attack;
    const speed = Math.min(1, Math.abs(p.vx) / 2.4);
    const ph = p.anim * 0.42;
    const sw = run ? Math.sin(ph) : 0;
    const air = !p.onGround;
    let bob = 0;
    let lean = run ? 0.12 + speed * 0.1 : 0;
    let twist = 0;
    const legRot = [[0, 0.05], [0, 0.05]];
    const armRot = [[0, -0.25, 0], [0, -0.25, 0]];
    if (run) {
      bob = Math.abs(Math.cos(ph)) * 0.035;
      legs.forEach((_, i) => {
        const s = i ? 1 : -1;
        legRot[i] = [-s * sw * 0.75, 0.15 + Math.max(0, s * Math.cos(ph)) * 1.0];
        armRot[i] = [s * sw * 0.6, -0.45, 0];
      });
    } else if (air) {
      const up = p.vy < 0;
      legRot[0] = up ? [-0.9, 1.5] : [-0.3, 0.4];
      legRot[1] = up ? [0.35, 0.6] : [0.15, 0.2];
      armRot[0] = [-0.4, -0.6, -0.5];
      armRot[1] = [0.3, -0.4, 0.5];
    } else {
      bob = Math.sin(t * 0.05) * 0.006;
      armRot[1] = [0.05, -0.2, 0.08];
    }
    if (p.attack) ({ twist, lean } = attackPose(p, legRot, armRot));
    legs.forEach((l, i) => {
      l.thigh.rotation.x = legRot[i][0];
      l.knee.rotation.x = legRot[i][1];
    });
    arms.forEach((a, i) => {
      a.shoulder.rotation.x = armRot[i][0];
      a.elbow.rotation.x = armRot[i][1];
      a.shoulder.rotation.z = armRot[i][2];
    });
    body.position.y = bob;
    torso.rotation.set(lean, twist, 0);
    head.rotation.set(-lean * 0.5, -twist * 0.4, 0);
    animateCloth(t, speed, air);
    sword.visible = !!p.attack;
    sheathed.visible = !p.attack;
    const sqx = 1 + 0.16 * p.squash - 0.1 * p.stretch;
    const sqy = 1 - 0.16 * p.squash + 0.12 * p.stretch;
    body.scale.set(sqx, sqy, sqx);
    root.rotation.z = dyingT > 20 ? -p.facing * Math.min(1, (dyingT - 20) / 18) * 1.4 : 0;
  }

  // 布條、散髮隨速度往後飄，並帶一點風擺
  function animateCloth(t, speed, air) {
    const drag = speed + (air ? 0.4 : 0);
    strands.forEach((s, k) => { s.rotation.x = -0.1 - drag * 0.5 + Math.sin(t * 0.12 + k) * 0.06; });
    tails.forEach((tl, k) => { tl.rotation.x = -0.1 - drag * 0.9 + Math.sin(t * 0.2 + k * 1.3) * 0.15; });
    strips.forEach((st, k) => { st.rotation.x = -drag * 0.7 + Math.sin(t * 0.15 + k * 0.9) * 0.12; });
  }

  return {
    root,
    markers,
    update(p, t, dyingT) {
      yaw = lerp(yaw, p.facing * YAW, 0.28);
      root.rotation.y = yaw;
      pose(p, t, dyingT);
    },
  };
}
