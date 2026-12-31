// ===== 第四章的遠近景：路後的雪坡 → 雲海與露頭的山脊 → 立體雪嶺 → 星月。敲響最後一鐘後轉成日出 =====
// 雲海以外的遠景隨高度上升（CLIMB 小於 1），爬得越高，雲與山越落到腳下。
import * as THREE from 'three';
import { backdrop, createSky } from '../../scenery.js';
import { radialGlowTexture } from '../../util.js';
import { mistUniforms } from '../../seaMist.js';
import { createPeaks } from '../ch3/peaks.js';
import { createStars, veilTexture } from '../ch3/skyline.js';
import { createSea, SEA_Y } from './sea.js';
import { createSlope } from './slope.js';
import { createPuffs } from './puffs.js';

const CLIMB = 0.86;
const CLIMB_FROM = 9; // 鏡頭高過這裡遠景才開始升
const EYE_ABOVE = 6; // 鏡頭大約比路面高多少
const MIST_SHADE = 0.92; // 山腳化進的霧色比夜霧略暗，和雲面相接
const seaRise = (camY) => Math.max(0, camY - CLIMB_FROM) * CLIMB;
const PEAKS_FOLLOW = 0.88;
const MOON = { x: -40, y: 33, z: -310, r: 5.5, follow: 0.95 };
const SUN = { x: 46, y: 25, z: -290, size: 120 };
const NIGHT_SUN = 1.05; // 夜裡與日出後的主光強度，用來推算天亮了幾成
const DAY_SUN = 2.9;
const ISLES = { halfW: 200, near: -30, far: -112, grid: { x: 260, z: 60 }, ranges: 2, height: [10, 14], sink: 3.2, air: [0.12, 0.42], valley: [3.5, 6], freq: 0.034, shift: 9.7 }; // 雲裡露頭的山脊
const VEILS = [{ z: -318, y: 16, h: 110, opacity: 0.85 }, { z: -119, y: -3, h: 20, opacity: 0.9 }]; // 山後的微光、雲海盡頭

const glow = (color, size, opacity) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialGlowTexture(), color, transparent: true, opacity, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  s.scale.set(size, size, 1);
  return s;
};

function createMoon(group) {
  const moon = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(MOON.r, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color('#f4f8ff').multiplyScalar(2.4), fog: false, transparent: true }));
  const halos = [glow('#a8c0f0', 120, 0.34), glow('#d4e2ff', 34, 0.4)];
  moon.add(...halos, disc);
  group.add(moon);
  return (camX, night) => {
    moon.position.set(camX * MOON.follow + MOON.x, MOON.y, MOON.z);
    disc.material.opacity = night;
    halos[0].material.opacity = 0.34 * night;
    halos[1].material.opacity = 0.4 * night;
  };
}

// 細雪：緩緩斜落，以鏡頭為中心循環
const SNOW = { count: 220, w: 46, h: 24, z: [-12, 5] };
function createSnowfall(group) {
  const pos = new Float32Array(SNOW.count * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#dce8fc', size: 0.12, map: radialGlowTexture(), transparent: true, opacity: 0.65, depthWrite: false }));
  points.frustumCulled = false;
  group.add(points);
  const wrap = (v, span) => ((v % span) + span) % span;
  return (t, cam) => {
    const left = cam.x - SNOW.w / 2;
    const bottom = cam.y - SNOW.h * 0.75;
    for (let i = 0; i < SNOW.count; i++) {
      const speed = 0.016 + hash2(i, 701) * 0.018;
      pos[i * 3] = left + wrap(hash2(i, 703) * SNOW.w - t * speed * 0.7 + Math.sin(t * 0.013 + i) * 0.5 - left, SNOW.w);
      pos[i * 3 + 1] = bottom + wrap(hash2(703, i) * SNOW.h - t * speed - bottom, SNOW.h);
      pos[i * 3 + 2] = lerp(SNOW.z[0], SNOW.z[1], hash2(i, 705));
    }
    geo.attributes.position.needsUpdate = true;
  };
}

export function createSummit(group, land) {
  const cx = land.width / 2;
  const far = new THREE.Group();
  const sky = createSky();
  const stars = createStars();
  const starLight = stars.material.opacity;
  const peaks = createPeaks({ height: [16, 33], air: [0.3, 0.68] });
  const isles = createPeaks(ISLES);
  isles.mesh.position.x = cx;
  const veils = VEILS.map((v) => backdrop(veilTexture(), 900, v.h, cx, v.y, v.z, { opacity: v.opacity }));
  const sun = glow('#ffb060', SUN.size, 0);
  far.add(stars, sun, peaks.mesh, isles.mesh, ...veils);
  const moveMoon = createMoon(far);
  const updateSea = createSea(far, cx);
  const updatePuffs = createPuffs(group, createSlope(group, land, (pathY) => SEA_Y + seaRise(pathY + EYE_ABOVE)));
  const updateSnow = createSnowfall(group);
  group.add(far);
  return {
    sky: sky.tex,
    update(t, camera, mood) {
      const { x, y, z } = camera.position;
      const day = clamp((mood.sunI - NIGHT_SUN) / (DAY_SUN - NIGHT_SUN), 0, 1);
      sky.update(mood.sky);
      far.position.y = seaRise(y);
      peaks.mesh.position.x = cx + (x - cx) * PEAKS_FOLLOW;
      [peaks, isles].forEach((p) => p.tint(mood.fog, mood.backdrop));
      veils.forEach((m) => m.material.color.copy(mood.fog));
      stars.position.x = x * 0.97;
      stars.material.opacity = starLight * (1 - day);
      moveMoon(x, 1 - day);
      sun.position.set(x * MOON.follow + SUN.x, SUN.y, SUN.z);
      sun.material.opacity = day;
      const shine = day > 0.5 ? SUN.x : MOON.x; // 雲海上的銀光（日出後是金光）朝著月亮或太陽
      updateSea(t, mood, x + shine * (z / (z - MOON.z)) * 4);
      mistUniforms.uSeaY.value = far.position.y + SEA_Y;
      mistUniforms.uMist.value.copy(mood.fog).multiplyScalar(MIST_SHADE);
      mistUniforms.uMistTime.value = t / 60;
      updatePuffs(t, mood, x);
      updateSnow(t, camera.position);
    },
  };
}
