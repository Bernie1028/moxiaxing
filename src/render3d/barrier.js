// ===== 封場的符咒光柱：魔王場地的右側、圍攻戰的兩側 =====
import * as THREE from 'three';
import { talismanTexture } from './textures.js';
import { wx, wy } from './util.js';

const HEIGHT = 14;
const TALISMANS = 4;
const DROP_FRAMES = 14; // 圍攻封場時符咒由上往下落定的格數

function createColumn(scene, texture) {
  const group = new THREE.Group();
  const light = new THREE.Mesh(
    new THREE.PlaneGeometry(0.35, HEIGHT),
    new THREE.MeshBasicMaterial({ color: '#ff2a18', transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  light.position.y = HEIGHT / 2;
  group.add(light);
  const talismans = Array.from({ length: TALISMANS }, (_, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.25), new THREE.MeshLambertMaterial({ map: texture, emissive: '#5a3010', side: THREE.DoubleSide }));
    m.position.set(0, 3.2 + k * 2.4, 0.1);
    group.add(m);
    return m;
  });
  group.visible = false;
  scene.add(group);
  // low：圍攻戰的符咒排低一點，鏡頭沒拉遠也看得到
  return (x, t, glows, drop, low) => {
    group.visible = true;
    group.position.set(wx(x), wy(arenaGround()) + (1 - drop) * HEIGHT, 0);
    talismans.forEach((m, k) => {
      m.rotation.z = Math.sin(t * 0.03 + k) * 0.08;
      m.position.y = low ? 1.2 + k * 1.7 : 3.2 + k * 2.4;
    });
    light.material.opacity = (0.18 + 0.1 * Math.sin(t * 0.2)) * (low ? 1.6 : 1);
    glows.add(x, arenaGround() - 60, 0.2, 22, '255,60,40', 0.35 * drop);
    return group;
  };
}

export function createBarriers(scene) {
  const texture = talismanTexture();
  const groups = [createColumn(scene, texture), createColumn(scene, texture)];
  let shown = [];
  return (t, glows) => {
    shown.forEach((g) => { g.visible = false; });
    if (!G.arenaLock) { shown = []; return; }
    const siege = G.ambush;
    const k = siege ? Math.min(1, siege.t / DROP_FRAMES) : 1;
    const drop = k * k;
    // 魔王場地的左側有石柱擋著，只需要右側
    const edges = siege ? [arenaLeft(), arenaRight()] : [arenaRight()];
    shown = edges.map((x, i) => groups[i](x, t, glows, drop, !!siege));
  };
}
