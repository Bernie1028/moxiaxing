// ===== 遠景與氛圍：黃昏天空、夕陽、積雲、空氣感遠山、暖色雲霧、地坪、光束、塵粒、飄落楓葉 =====
import * as THREE from 'three';
import { makeCanvas, smoothTexture, radialGlowTexture } from './util.js';
import { floorTexture, cloudTexture, leafTexture } from './textures.js';
import { createHills3D } from './hills3d.js';
import { FLOOR_Y } from './land.js';


// 天空漸層：五個顏色由天頂到地平線（顏色隨關卡段落改變，見 mood.js）。
// 顏色有明顯變化時才重畫這張小貼圖
const SKY_STOPS = [0, 0.36, 0.6, 0.8, 1];
const SKY_REDRAW = 0.004;
export function createSky() {
  const { c, ctx } = makeCanvas(4, 256);
  const tex = smoothTexture(c);
  let drawn = null;
  const changed = (colors) => !drawn || colors.some((col, i) => Math.abs(col.r - drawn[i].r) + Math.abs(col.g - drawn[i].g) + Math.abs(col.b - drawn[i].b) > SKY_REDRAW);
  return {
    tex,
    update(colors) {
      if (!changed(colors)) return;
      drawn = colors.map((col) => col.clone());
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      colors.forEach((col, i) => g.addColorStop(SKY_STOPS[i], `#${col.getHexString()}`));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 4, 256);
      tex.needsUpdate = true;
    },
  };
}

function peakY(x, seed, spacing, hMin, hMax, base) {
  const i0 = Math.floor(x / spacing);
  let best = base;
  for (let i = i0 - 2; i <= i0 + 2; i++) {
    const cx = i * spacing + hash2(i, seed) * spacing * 0.6;
    const h = hMin + hash2(i, seed + 1) * (hMax - hMin);
    const w = spacing * (0.35 + hash2(i, seed + 2) * 0.3);
    const d = (x - cx) / w;
    best = Math.min(best, base - h * Math.exp(-d * d * 1.2));
  }
  return best + Math.sin(x * 0.05 + seed) * 2;
}

// 皴法：沿山坡畫短斜筆，像水墨山水的皴紋，讓遠山不再是平滑色塊
function drawCun(ctx, o) {
  ctx.strokeStyle = o.cun;
  ctx.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const x = hash2(i, o.seed + 21) * 2048;
    const top = peakY(x, o.seed, o.spacing, o.hMin, o.hMax, o.base);
    const y = top + 6 + hash2(o.seed + 22, i) * 70;
    const len = 6 + hash2(i, 23) * 12;
    const lean = hash2(24, i) < 0.5 ? -1 : 1;
    ctx.globalAlpha = 0.18 + hash2(i, 25) * 0.22;
    ctx.lineWidth = 1 + hash2(i, 26) * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + lean * len * 0.6, y + len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// 空氣遠近法：越遠越淡、越偏藍紫；山頂受夕陽照亮
function mountainTexture(o) {
  const { c, ctx } = makeCanvas(2048, 256);
  const g = ctx.createLinearGradient(0, o.base - o.hMax, 0, 256);
  g.addColorStop(0, o.top);
  g.addColorStop(1, o.bottom);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 256);
  for (let x = 0; x <= 2048; x += 2) ctx.lineTo(x, peakY(x, o.seed, o.spacing, o.hMin, o.hMax, o.base));
  ctx.lineTo(2048, 256);
  ctx.fill();
  ctx.strokeStyle = o.rim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= 2048; x += 2) ctx.lineTo(x + 2, peakY(x, o.seed, o.spacing, o.hMin, o.hMax, o.base) + 1.5);
  ctx.stroke();
  if (o.trees) {
    for (let i = 0; i < 500; i++) {
      const x = hash2(i, o.seed + 9) * 2048;
      const y = peakY(x, o.seed, o.spacing, o.hMin, o.hMax, o.base) + 6 + hash2(o.seed, i) * 40;
      ctx.fillStyle = o.trees[i % o.trees.length];
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(x, y, 3 + hash2(i, 3) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (o.cun) drawCun(ctx, o);
  if (o.pagodas) {
    for (const px of o.pagodas) {
      const py = peakY(px, o.seed, o.spacing, o.hMin, o.hMax, o.base) + 4;
      ctx.fillStyle = o.pagodaColor;
      // 樓閣剪影：放大並加上翹起的簷角
      for (let k = 0; k < 6; k++) {
        const w = 22 - k * 3.2;
        const y = py - k * 11 - 8;
        ctx.fillRect(px - w / 2, y, w, 8);
        ctx.beginPath();
        ctx.moveTo(px - w / 2 - 7, y - 3);
        ctx.lineTo(px + w / 2 + 7, y - 3);
        ctx.lineTo(px + w / 2 + 3, y + 1);
        ctx.lineTo(px - w / 2 - 3, y + 1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillRect(px - 1, py - 82, 2, 14);
    }
  }
  return smoothTexture(c);
}

export function mistTexture(rgb, alpha) {
  const { c, ctx } = makeCanvas(4, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, `rgba(${rgb},0)`);
  g.addColorStop(0.55, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 128);
  return smoothTexture(c);
}

// 一條橫向的霧（白色，用的人再染色）：兩端與上下都淡出，中間濃淡不均
export function mistBandTexture(seed) {
  const { c, ctx } = makeCanvas(512, 96);
  for (let i = 0; i < 34; i++) {
    const x = 60 + hash2(i, seed) * 392;
    const y = 48 + (hash2(seed, i) - 0.5) * 26;
    const r = 26 + hash2(i, seed + 3) * 40;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(2.2, 0.55);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(255,255,255,0.22)`);
    g.addColorStop(1, `rgba(255,255,255,0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
  return smoothTexture(c);
}

// 一層遠山：把貼圖裡的山腳（base）對齊地平線，山不會一半埋在地坪下；山腳再蓋一條霧帶遮住接縫
const MOUNTAIN_TEX_H = 256;
const HORIZON_Y = FLOOR_Y - 0.6;
export function addMountainLayer(group, backdrops, o, { w, h, z, mist }, cx) {
  const y = HORIZON_Y + h * (o.base / MOUNTAIN_TEX_H - 0.5);
  const hill = backdrop(mountainTexture(o), w, h, cx, y, z);
  const [rgb, alpha, mistH] = mist;
  const haze = backdrop(mistTexture(rgb, alpha), w, mistH, cx, HORIZON_Y + mistH * 0.25, z + 4);
  group.add(hill, haze);
  backdrops.push(hill, haze);
}

// 地坪範圍：從土坡後緣鋪到近山腳下（坑洞的深淵崖壁在 chasm.js）
const FLOOR_FRONT_Z = -1.5;
const FLOOR_DEPTH = 64;

export function backdrop(tex, w, h, x, y, z, extra = {}) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, ...extra }),
  );
  m.position.set(x, y, z);
  return m;
}

// 光束：從夕陽方向斜射下來的半透明光片
function godRayTexture() {
  const { c, ctx } = makeCanvas(64, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255,230,180,0.9)');
  g.addColorStop(1, 'rgba(255,200,140,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const h = ctx.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, 'rgba(0,0,0,1)');
  h.addColorStop(0.5, 'rgba(0,0,0,0)');
  h.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = h;
  ctx.fillRect(0, 0, 64, 256);
  return smoothTexture(c);
}

function makeGodRays(group) {
  const tex = godRayTexture();
  const rays = [];
  for (let i = 0; i < 9; i++) {
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide, opacity: 0.1 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.5 + hash2(i, 81) * 4, 34), mat);
    m.userData = { offset: -40 + i * 11 + hash2(81, i) * 6, z: -6 - hash2(i, 82) * 22, phase: hash2(i, 83) * 6 };
    m.rotation.z = 0.55;
    group.add(m);
    rays.push(m);
  }
  return (t, camX) => {
    rays.forEach((m) => {
      const u = m.userData;
      m.position.set(camX + u.offset, 12, u.z);
      m.material.opacity = 0.07 + 0.05 * Math.sin(t * 0.01 + u.phase);
    });
  };
}

// 飄浮塵粒（光中閃爍）與飄落楓葉：以鏡頭為中心循環分布
function makeDrift(group) {
  const dustN = 120;
  const dustPos = new Float32Array(dustN * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: '#fff0c8', size: 0.12, map: radialGlowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8,
  }));
  dust.frustumCulled = false;
  group.add(dust);

  const leafN = 70;
  const leafGeo = new THREE.PlaneGeometry(0.28, 0.28);
  const leafMat = new THREE.MeshLambertMaterial({ map: leafTexture(), alphaTest: 0.4, side: THREE.DoubleSide });
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, leafN);
  const palette = ['#d8402a', '#e8783a', '#f0b04a', '#e8c850'];
  const c = new THREE.Color();
  for (let i = 0; i < leafN; i++) leaves.setColorAt(i, c.set(palette[i % palette.length]));
  leaves.frustumCulled = false;
  group.add(leaves);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const span = 46;
  const wrap = (val, left) => left + ((((val - left) % span) + span) % span);
  return (t, camX) => {
    const left = camX - span / 2;
    for (let i = 0; i < dustN; i++) {
      dustPos[i * 3] = wrap(hash2(i, 91) * span + Math.sin(t * 0.004 + i) * 2, left);
      dustPos[i * 3 + 1] = 3 + hash2(91, i) * 11 + Math.sin(t * 0.009 + i * 1.3) * 0.6;
      dustPos[i * 3 + 2] = -8 + hash2(i, 92) * 12;
    }
    dustGeo.attributes.position.needsUpdate = true;
    for (let i = 0; i < leafN; i++) {
      const fall = (t * (0.012 + hash2(i, 94) * 0.01) + hash2(94, i) * 20) % 20;
      const x = wrap(hash2(i, 93) * span - fall * 1.4 + Math.sin(t * 0.02 + i) * 0.8, left);
      v.set(x, 18 - fall, -6 + hash2(i, 95) * 12);
      e.set(t * 0.03 + i, t * 0.05 + i * 2, Math.sin(t * 0.04 + i));
      q.setFromEuler(e);
      m4.compose(v, q, one);
      leaves.setMatrixAt(i, m4);
    }
    leaves.instanceMatrix.needsUpdate = true;
  };
}

export function createScenery(group, land) {
  const sky = createSky();
  const cx = land.width / 2;

  // 夕陽
  const sun = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: '#fff4d8', fog: false }));
  sun.add(disc);
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialGlowTexture(), color: '#ffc880', transparent: true, opacity: 0.85, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  sunGlow.scale.set(180, 180, 1);
  sun.add(sunGlow);
  group.add(sun);

  // 積雲（緩慢漂移）
  const clouds = [0, 1, 2, 3, 4].map((k) => {
    const m = backdrop(cloudTexture(100 + k), 120, 45, 0, 40 + hash2(k, 1) * 25, -290 + k * 6);
    m.userData.base = -120 + k * 110;
    group.add(m);
    return m;
  });

  // 三層山：遠山偏藍紫、加深色階並減淡描邊（像水墨暈染而非白線）；近山是秋色樹叢坡
  const far = { seed: 11, spacing: 130, hMin: 70, hMax: 150, base: 230, top: '#4a5288', bottom: 'rgba(214,170,170,0.9)', rim: 'rgba(255,214,170,0.12)', pagodas: [700, 1500], pagodaColor: '#3e4474', cun: '#2e3258' };
  const mid = { seed: 23, spacing: 100, hMin: 50, hMax: 115, base: 238, top: '#4e5e8e', bottom: 'rgba(190,160,150,0.95)', rim: 'rgba(255,200,150,0.1)', trees: ['#8a6a8a', '#9a7a7a'] };
  const backdrops = [...clouds];
  addMountainLayer(group, backdrops, far, { w: 820, h: 110, z: -230, mist: ['255,226,200', 0.7, 40] }, cx);
  addMountainLayer(group, backdrops, mid, { w: 560, h: 70, z: -150, mist: ['255,230,205', 0.6, 26] }, cx);
  // 近山改成立體地形＋坡上樹叢（hills3d.js）；原本的平面近山層不再使用
  createHills3D(group, land, FLOOR_FRONT_Z - FLOOR_DEPTH + 1, 640, cx);

  // 地坪只鋪到近山前：原本一路鋪到遠山，中景變成一大片平坦的土色，把近山樹叢整層遮住
  const floorTex = floorTexture();
  floorTex.repeat.set(150, FLOOR_DEPTH / 4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, FLOOR_DEPTH), new THREE.MeshLambertMaterial({ map: floorTex }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, FLOOR_Y, FLOOR_FRONT_Z - FLOOR_DEPTH / 2);
  floor.receiveShadow = true;
  group.add(floor);

  const updateRays = makeGodRays(group);
  const updateDrift = makeDrift(group);

  return {
    sky: sky.tex,
    update(t, camera, mood) {
      sky.update(mood.sky);
      disc.material.color.copy(mood.disc);
      sunGlow.material.color.copy(mood.sun);
      backdrops.forEach((m) => m.material.color.copy(mood.backdrop));
      const camX = camera.position.x;
      sun.position.set(camX * 0.94 + 70, 9, -300); // 夕陽貼近山稜
      clouds.forEach((m, k) => { m.position.x = camX * 0.9 + m.userData.base + ((t * 0.01 * (1 + k * 0.2)) % 80); });
      updateRays(t, camX);
      updateDrift(t, camX);
    },
  };
}
