// ===== 光照（黃昏）：暖金主光（即時陰影）、夕陽輪廓光、天空／地面環境光、燈籠點光源池 =====
import * as THREE from 'three';

const POOL_SIZE = 6;          // 固定數量：避免光源數變動造成 shader 重新編譯

const GROUND_FOCUS = 6; // 一般關卡鏡頭看的高度

export function createLighting(scene) {
  const hemi = new THREE.HemisphereLight('#9a90c8', '#8a6a42', 1.1); // 暗部偏藍紫，和夕陽的暖色對比
  scene.add(hemi);
  const ambient = new THREE.AmbientLight();
  scene.add(ambient);

  // 主光：右前上方的暖金色陽光，負責明暗與影子
  const sun = new THREE.DirectionalLight('#ffb070', 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 16, bottom: -14, near: 1, far: 90 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  // 輪廓光：從畫面右後方（夕陽方向）打來，讓角色與樹冠邊緣發亮
  const rim = new THREE.DirectionalLight('#ff9a5a', 2.1);
  scene.add(rim, rim.target);

  const pool = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    const l = new THREE.PointLight('#ffa060', 0, 8, 1.6);
    scene.add(l);
    pool.push(l);
  }
  const hero = new THREE.PointLight('#ffc890', 2, 5, 1.6);
  const boss = new THREE.PointLight('#ff3020', 0, 9, 1.6);
  scene.add(hero, boss);

  function setAmbient({ color, intensity }) {
    ambient.color.set(color);
    ambient.intensity = intensity;
  }

  function setShadowSize(size) {
    sun.shadow.mapSize.set(size, size);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }

  // sources：props 登記的光源；選離鏡頭最近的幾盞實際點亮
  // mood：這一段的天色（見 mood.js）；燈籠在天色越暗的段落越亮
  function update(t, focus, sources, heroPos, bossInfo, mood) {
    const focusX = focus.x;
    // 往上爬的關卡：日光跟著升高，光源也依上下距離挑選
    const tall = level.top < 0;
    const lift = tall ? Math.max(0, focus.y - GROUND_FOCUS) : 0;
    hemi.color.copy(mood.hemi);
    hemi.groundColor.copy(mood.bounce);
    hemi.intensity = mood.hemiI;
    sun.color.copy(mood.sun);
    sun.intensity = mood.sunI;
    rim.color.copy(mood.rim);
    sun.position.set(focusX + 24, 13 + lift, 12); // 太陽壓低：影子拉長
    sun.target.position.set(focusX, 4 + lift, -2);
    rim.position.set(focusX + 20, 14 + lift, -24);
    rim.target.position.set(focusX, 4 + lift, 0);
    const active = sources
      .filter((s) => !s.active || s.active())
      .map((s) => ({ s, d: Math.abs(s.pos.x - focusX) + (tall ? Math.abs(s.pos.y - focus.y) : 0) }))
      .filter((o) => o.d < 26)
      .sort((a, b) => a.d - b.d);
    pool.forEach((l, i) => {
      const o = active[i];
      if (!o) { l.intensity = 0; return; }
      const flick = 0.88 + 0.08 * Math.sin(t * 0.21 + o.s.phase) + 0.04 * Math.sin(t * 0.53 + o.s.phase * 2);
      l.position.copy(o.s.pos);
      l.color.set(o.s.color);
      l.distance = o.s.range;
      l.intensity = o.s.intensity * flick * mood.lantern;
    });
    hero.position.copy(heroPos);
    hero.intensity = 2 + Math.sin(t * 0.35) * 0.2;
    if (bossInfo) {
      boss.position.copy(bossInfo.pos);
      boss.intensity = bossInfo.intensity;
    } else {
      boss.intensity = 0;
    }
  }

  return { update, setAmbient, setShadowSize };
}
