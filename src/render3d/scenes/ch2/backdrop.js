// ===== 第二章的背景：月夜、三層水墨遠山（山腳留白成霧）、江霧、飄飛的蘆絮 =====
import * as THREE from 'three';
import { addMountainLayer, backdrop, createSky } from '../../scenery.js';
import { makeCanvas, radialGlowTexture, smoothTexture } from '../../util.js';
import { createRiver, sail, updateSail } from './river.js';

const MOON = { x: 40, y: 24, z: -300, r: 6.5, follow: 0.95 };
const HAZE = '255,255,255'; // 霧的貼圖是白的，顏色跟著當下的天色

// 遠山：越遠越淡；底色往下化成透明，露出後面的霧（水墨的留白）
const FAR = { seed: 41, spacing: 170, hMin: 18, hMax: 58, base: 236, top: '#6d879c', bottom: 'rgba(160,182,196,0)', rim: 'rgba(240,248,255,0.10)', cun: '#71889c' };
const MID = { seed: 57, spacing: 120, hMin: 14, hMax: 50, base: 240, top: '#48627a', bottom: 'rgba(130,156,174,0)', rim: 'rgba(230,242,250,0.10)', cun: '#4a6076', pagodas: [1180], pagodaColor: '#4a6075' };
const NEAR = { seed: 73, spacing: 210, hMin: 12, hMax: 46, base: 244, top: '#2c4258', bottom: 'rgba(100,128,148,0)', rim: 'rgba(220,234,244,0.08)', cun: '#2c3e50', trees: ['#34495c', '#2e4254'] };

const WHITE = new THREE.Color('#ffffff');

// 一條橫向的霧：兩端與上下都淡出，中間濃淡不均
function mistBandTexture(seed) {
  const { c, ctx } = makeCanvas(512, 96);
  for (let i = 0; i < 34; i++) {
    const x = 60 + hash2(i, seed) * 392;
    const y = 48 + (hash2(seed, i) - 0.5) * 26;
    const r = 26 + hash2(i, seed + 3) * 40;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(2.2, 0.55);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(${HAZE},0.22)`);
    g.addColorStop(1, `rgba(${HAZE},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
  return smoothTexture(c);
}

// 江霧：三個深度各幾條，慢慢飄；船走時跟著往後退。以鏡頭為中心循環，走到哪都有
const MIST_ROWS = [
  { z: -9, y: 2.0, w: 26, h: 2.6, n: 4, opacity: 0.3 },
  { z: -26, y: 3.4, w: 46, h: 5, n: 4, opacity: 0.5 },
  { z: -60, y: 4.5, w: 90, h: 7, n: 4, opacity: 0.6 },
];
function createMist(group) {
  const textures = [0, 1, 2].map((k) => mistBandTexture(300 + k));
  const bands = MIST_ROWS.flatMap((row, r) => Array.from({ length: row.n }, (_, i) => {
    const m = backdrop(textures[(i + r) % 3], row.w, row.h * (0.8 + hash2(i, r) * 0.5), 0, row.y + hash2(r, i) * row.h * 0.3, row.z, { opacity: row.opacity });
    group.add(m);
    return { m, row, base: (i + hash2(i, r + 9) * 0.5) * row.w * 0.8, speed: 0.004 + hash2(r + 4, i) * 0.004 };
  }));
  const tint = (fog) => bands.forEach(({ m }) => m.material.color.copy(fog).lerp(WHITE, 0.08));
  const update = (t, camX) => {
    for (const { m, row, base, speed } of bands) {
      const span = row.n * row.w * 0.8;
      const x = base - t * speed - sail.x * 0.8;
      m.position.x = camX - span / 2 + ((((x - camX) % span) + span) % span);
    }
  };
  return { update, tint };
}

// 蘆絮：細小的白點，緩緩橫飄
const FLUFF = { count: 110, span: 44 };
function createFluff(group) {
  const pos = new Float32Array(FLUFF.count * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: '#f2f7fa', size: 0.13, map: radialGlowTexture(), transparent: true, depthWrite: false, opacity: 0.4 });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  group.add(points);
  return (t, camX) => {
    const left = camX - FLUFF.span / 2;
    for (let i = 0; i < FLUFF.count; i++) {
      const x = hash2(i, 191) * FLUFF.span - t * (0.008 + hash2(i, 192) * 0.01) - sail.x;
      pos[i * 3] = left + ((((x - left) % FLUFF.span) + FLUFF.span) % FLUFF.span);
      pos[i * 3 + 1] = 2.2 + hash2(193, i) * 9 + Math.sin(t * 0.012 + i * 1.7) * 0.7;
      pos[i * 3 + 2] = -9 + hash2(i, 194) * 12;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

function createMoon(group) {
  const moon = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(MOON.r, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color('#f6fafc').multiplyScalar(3), fog: false }));
  const halo = (size, opacity) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialGlowTexture(), color: '#cfe2f0', transparent: true, opacity, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    s.scale.set(size, size, 1);
    return s;
  };
  moon.add(halo(110, 0.42), halo(34, 0.45), disc);
  group.add(moon);
  // 橫過月亮下緣的薄雲
  const veil = backdrop(mistBandTexture(320), 60, 5, 0, 0, 0, { opacity: 0.7, color: '#8ea6b6' });
  veil.position.set(8, -MOON.r * 0.75, 3);
  moon.add(veil);
  return (camX) => moon.position.set(camX * MOON.follow + MOON.x, MOON.y, MOON.z);
}

export function createNight(group, land, level) {
  const sky = createSky();
  const cx = land.width / 2;
  const hills = [];
  const moveMoon = createMoon(group);
  addMountainLayer(group, hills, FAR, { w: 900, h: 120, z: -235, mist: [HAZE, 0.8, 16] }, cx);
  addMountainLayer(group, hills, MID, { w: 620, h: 84, z: -165, mist: [HAZE, 0.85, 11] }, cx);
  addMountainLayer(group, hills, NEAR, { w: 420, h: 46, z: -112, mist: [HAZE, 0.95, 7] }, cx);
  const updateRiver = createRiver(group, land, level);
  const { update: updateMist, tint: tintMist } = createMist(group);
  const updateFluff = createFluff(group);
  return {
    sky: sky.tex,
    update(t, camera, mood) {
      const camX = camera.position.x;
      updateSail(t);
      sky.update(mood.sky);
      hills.forEach((m, i) => m.material.color.copy(i % 2 ? mood.fog : mood.backdrop)); // 山與山腳的霧交錯排列
      tintMist(mood.fog);
      moveMoon(camX);
      updateRiver(mood.fog, (camX * MOON.follow + MOON.x - camX) / (camera.position.z - MOON.z));
      updateMist(t, camX);
      updateFluff(t, camX);
    },
  };
}
