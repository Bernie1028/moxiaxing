// ===== 倉外的遠景：星空、立體的雪嶺（peaks.js，他要回去的地方）、把地面盡頭化開的夜霧 =====
// 霧的顏色跟著當下的天色，和地面的霧一致，才看不到接縫。
import * as THREE from 'three';
import { backdrop, mistBandTexture } from '../../scenery.js';
import { createPeaks } from './peaks.js';
import { makeCanvas, radialGlowTexture, smoothTexture } from '../../util.js';

const STARS = 260;
export function createStars() {
  const pos = Float32Array.from({ length: STARS * 3 }, (_, i) => {
    const k = Math.floor(i / 3);
    return [(hash2(k, 301) - 0.5) * 420, 40 + hash2(301, k) * 76, -300][i % 3];
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#cfdcff', size: 1.1, map: radialGlowTexture(), transparent: true, opacity: 0.75, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  stars.frustumCulled = false;
  return stars;
}

// 一整面霧牆：下半濃、往上慢慢淡掉。立在地面盡頭與群山後方
const VEILS = [
  { z: -320, y: 12, h: 100, opacity: 0.9 }, // 山後的微光：山稜被天色襯出來
  { z: -118, y: -4, h: 24, opacity: 1 }, // 地面到這裡已經完全是霧色
];
export function veilTexture() {
  const { c, ctx } = makeCanvas(4, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 16, `rgba(255,255,255,${THREE.MathUtils.smoothstep(i / 8, 0, 1).toFixed(3)})`);
  g.addColorStop(1, 'rgba(255,255,255,1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  return smoothTexture(c);
}

// 院子裡貼地的薄霧：以鏡頭為中心循環，慢慢飄
const BANKS = [
  { z: -24, y: 2.1, w: 34, h: 2.6, n: 4, opacity: 0.3 },
  { z: -46, y: 2.4, w: 62, h: 8, n: 4, opacity: 0.4 },
  { z: -80, y: 3.5, w: 100, h: 14, n: 4, opacity: 0.5 },
];
const DRIFT = 0.0035;
const SKY_GLOW = 0.012; // 山後的天比霧亮一點，背光的山稜才襯得出來
const MIST_LIGHT = 0.09; // 薄霧比霧色亮一點，像被月光照到

export function createSkyline(group, cx, ends) {
  const peaks = createPeaks();
  const veils = VEILS.map((v) => backdrop(veilTexture(), 900, v.h, cx, v.y, v.z, { opacity: v.opacity }));
  const textures = [0, 1].map((k) => mistBandTexture(340 + k));
  const banks = BANKS.flatMap((row, r) => Array.from({ length: row.n }, (_, i) => ({
    m: backdrop(textures[(i + r) % 2], row.w, row.h, 0, row.y, row.z, { opacity: row.opacity }), row, base: (i + hash2(i, r + 60) * 0.4) * row.w * 0.75,
  })));
  const stars = createStars();
  group.add(stars, peaks.mesh, ...veils, ...banks.map((b) => b.m));
  const white = new THREE.Color('#ffffff');
  return {
    update(t, camX, mood) {
      // 頭尾兩個院子看到同一片山，關尾是它的鏡像
      const end = camX > cx;
      peaks.mesh.position.x = end ? ends[1] : ends[0];
      peaks.mesh.scale.x = end ? -1 : 1;
      peaks.tint(mood.fog);
      veils.forEach((m, i) => m.material.color.copy(mood.fog).lerp(white, i ? 0 : SKY_GLOW));
      for (const { m, row, base } of banks) {
        const span = row.n * row.w * 0.75;
        m.position.x = camX - span / 2 + ((((base - t * DRIFT - camX) % span) + span) % span);
        m.material.color.copy(mood.fog).lerp(white, MIST_LIGHT);
      }
      stars.position.x = camX * 0.97;
    },
  };
}
