// ===== 衝刺斬的墨影：沿路留下幾個主角當時姿勢的墨色剪影，很快淡掉 =====
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const COUNT = 5;
const SPACING = 13; // 每移動這麼多像素留下一個
const LIFE = 0.26; // 秒
const OPACITY = 0.6;
const INK = '#17131c';
const Z_BACK = 0.12; // 墨影排在主角後面

// model 為尚未換材質的主角模型；第一次衝刺時才放進場景
export function createHeroGhosts(scene, model) {
  const ghosts = Array.from({ length: COUNT }, () => {
    const copy = clone(model);
    const material = new THREE.MeshBasicMaterial({ color: INK, transparent: true, depthWrite: false });
    const bones = [];
    copy.traverse((o) => {
      if (o.isMesh) { o.material = material; o.frustumCulled = false; o.castShadow = false; }
      if (o.isBone) bones.push(o);
    });
    const root = new THREE.Group();
    root.add(copy);
    root.visible = false;
    return { root, material, bones, life: 0 };
  });
  const source = [];
  model.traverse((o) => { if (o.isBone) source.push(o); });
  let next = 0;
  let lastX = null;

  function capture(root) {
    const g = ghosts[next];
    next = (next + 1) % COUNT;
    if (!g.root.parent) scene.add(g.root);
    g.root.position.copy(root.position);
    g.root.position.z -= Z_BACK;
    g.root.rotation.copy(root.rotation);
    source.forEach((b, i) => {
      g.bones[i].position.copy(b.position);
      g.bones[i].quaternion.copy(b.quaternion);
    });
    g.life = LIFE;
  }

  return {
    update(p, root, dt) {
      const dashing = p.slash === 'dash' && steering(p);
      if (!dashing) lastX = null;
      else if (lastX === null || Math.abs(p.x - lastX) >= SPACING) { capture(root); lastX = p.x; }
      for (const g of ghosts) {
        g.life = Math.max(0, g.life - dt);
        g.root.visible = g.life > 0;
        g.material.opacity = OPACITY * (g.life / LIFE);
      }
    },
  };
}
