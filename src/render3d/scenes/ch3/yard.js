// ===== 官倉的院子：從走道後緣緩緩斜下去的地面、殘雪與車轍、外圍牆與院門、望樓、枯樹、最前方的草影 =====
// 近、中、遠三層都站在同一片地面（yardY）上，越遠越靠近霧色，前後景才接得起來。
import * as THREE from 'three';
import { createSky } from '../../scenery.js';
import { SetKit } from '../../sets/kit.js';
import { grassBladeTexture } from '../../textures.js';
import { addWind, inkWash, toonGradient } from '../../toon.js';
import { bareTree, instanced } from '../../trees.js';
import { makeCanvas, smoothTexture } from '../../util.js';
import { crossQuad } from '../../vegetation.js';
import { FLOOR_Y as PATH_Y, INDOOR, W } from './floors.js';
import { createSkyline } from './skyline.js';

const HIDE_MARGIN = 26; // 走進倉內這麼深之後，倉外完全被牆擋住，整組不畫
const LOW_Y = 0.4; // 院子最低處
const EDGE_Z = -1.35; // 走道後緣
const FLAT_Z = -36; // 斜坡在這裡到底
const FAR_Z = -125; // 地面鋪到霧裡
const WALL_AT = -27; // 外圍牆
const SNOW = '#8f9db8';

// 頭尾兩個院子：cx 中心、road 車轍由近到遠、gate 院門
const END = INDOOR.to; // 關尾的院子跟著倉庫的長度移動
const YARDS = [
  { cx: 14, gate: 17, road: [[25, -1.4], [24.6, -6], [20.4, -12], [17.6, -19], [17, -27], [15, -40], [6, -62]], tower: -7, side: -1 },
  { cx: END + 18, gate: END + 8, road: [[4, -1.4], [4.4, -7], [6.6, -14], [8, -21], [8, -27], [10, -42], [22, -64]].map(([x, z]) => [END + x, z]), tower: END + 26, side: 1 },
];

// 院子在這個深度的高度：近處和走道齊平，往後緩緩降低
export const yardY = (z) => lerp(PATH_Y - 0.05, LOW_Y, THREE.MathUtils.clamp((EDGE_Z - z) / (EDGE_Z - FLAT_Z), 0, 1));
const hazeAt = (z) => ({ color: '#2a3a58', mix: THREE.MathUtils.clamp(0.12 + (-z / 62) * 0.72, 0, 0.84) });

// ---------- 地面 ----------
// 貼圖近處密、遠處疏（和透視一致），所以座標要經過同一組換算
const TEX = { w: 2048, h: 1024 };
const GRID = { x: 48, z: 44 };
const halfWidth = (z) => 40 + (EDGE_Z - z) * 0.62;
const depthOf = (z) => Math.sqrt((EDGE_Z - z) / (EDGE_Z - FAR_Z));
const toPixel = (yard, x, z) => [(0.5 + (x - yard.cx) / (2 * halfWidth(z))) * TEX.w, depthOf(z) * TEX.h];

// 在地上抹一塊橢圓，大小隨深度換算
function blot(ctx, yard, x, z, r, color, alpha) {
  const [px, py] = toPixel(yard, x, z);
  const rx = (r / (2 * halfWidth(z))) * TEX.w;
  const ry = Math.max(1.5, (depthOf(z - r * 0.5) - depthOf(Math.min(EDGE_Z, z + r * 0.5))) * TEX.h * 0.5);
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(0.55, color);
  g.addColorStop(1, `${color}00`);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

// 兩道車轍，中間踩實的土比較深
function paintRoad(ctx, yard) {
  const curve = new THREE.CatmullRomCurve3(yard.road.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const pts = curve.getPoints(160);
  for (const p of pts) blot(ctx, yard, p.x, p.z, 1.9, '#4c4a4c', 0.22);
  for (const side of [-0.62, 0.62]) for (const p of pts) blot(ctx, yard, p.x + side, p.z, 0.24, '#2f2f36', 0.6);
}

function yardTexture(yard) {
  const { c, ctx } = makeCanvas(TEX.w, TEX.h);
  ctx.fillStyle = '#66645f';
  ctx.fillRect(0, 0, TEX.w, TEX.h);
  const spot = (i, seed) => {
    const z = EDGE_Z - hash2(i, seed) ** 2 * 90;
    return [yard.cx + (hash2(seed, i) - 0.5) * 2 * halfWidth(z), z];
  };
  const soil = ['#75726b', '#585753', '#6e6a5c', '#5e6066'];
  for (let i = 0; i < 1500; i++) { const [x, z] = spot(i, 401); blot(ctx, yard, x, z, 0.4 + hash2(i, 402) * 1.8, soil[i % 4], 0.35); }
  // 殘雪：一灘由好幾塊疊成，邊緣不規則
  for (let i = 0; i < 130; i++) {
    const [x, z] = spot(i, 411);
    const size = 0.5 + hash2(i, 412) * 1.5;
    for (let k = 0; k < 14; k++) blot(ctx, yard, x + (hash2(k, i) - 0.5) * size * 3.4, z + (hash2(i, k + 3) - 0.5) * size * 1.3, size * (0.18 + hash2(k, i + 5) * 0.4), '#98a5bd', 0.55);
  }
  paintRoad(ctx, yard);
  const tex = smoothTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function groundMesh(yard) {
  const pos = [];
  const uv = [];
  const index = [];
  for (let j = 0; j <= GRID.z; j++) {
    const v = j / GRID.z;
    const z = EDGE_Z - v * v * (EDGE_Z - FAR_Z);
    for (let i = 0; i <= GRID.x; i++) {
      const u = i / GRID.x;
      const bump = (hash2(i, j + 430) - 0.5) * 0.12 * Math.min(1, v * 6); // 走道邊接平，往後才有起伏
      pos.push(yard.cx + (u * 2 - 1) * halfWidth(z), yardY(z) + bump, z);
      uv.push(u, 1 - v);
      if (i < GRID.x && j < GRID.z) {
        const a = j * (GRID.x + 1) + i;
        index.push(a, a + 1, a + GRID.x + 1, a + 1, a + GRID.x + 2, a + GRID.x + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: yardTexture(yard) }));
  m.receiveShadow = true;
  return m;
}

// ---------- 中景 ----------
// 一段沿 x 走的夯土牆：瓦頂積雪
function wallAlong(kit, x0, x1, z, h) {
  const y = yardY(z);
  for (let x = x0; x < x1; x += 4) {
    const w = Math.min(4, x1 - x);
    for (let k = 0; k * 0.7 < h; k++) kit.box(w, 0.68, 0.8, k === 0 ? '#565b66' : (k + x) % 2 ? W.earth : W.earthDark, [x + w / 2, y + 0.3 + k * 0.7, z]);
  }
  const mid = (x0 + x1) / 2;
  kit.box(x1 - x0 + 0.2, 0.22, 1.5, W.cap, [mid, y + h + 0.14, z]);
  kit.box(x1 - x0, 0.16, 0.9, SNOW, [mid, y + h + 0.3, z]);
}

// 往深處走的矮牆：把走道旁的夯土牆接到外圍牆，順著地勢往下
function wallInto(kit, x, z0, z1, h) {
  const step = 2.4;
  for (let z = z0; z > z1; z -= step) {
    const y = yardY(z - step / 2);
    kit.box(0.7, h, step, Math.round(z) % 2 ? W.earth : W.earthDark, [x, y + h / 2 - 0.1, z - step / 2]);
    kit.box(1.15, 0.16, step + 0.1, W.cap, [x, y + h, z - step / 2]);
    kit.box(0.6, 0.12, step, SNOW, [x, y + h + 0.13, z - step / 2]);
  }
}

// 院門：兩柱一頂，門敞著，車轍從中間穿出去
function yardGate(kit, x, z) {
  const y = yardY(z);
  for (const s of [-1, 1]) {
    kit.box(0.5, 4.4, 0.6, '#3d2f26', [x + s * 2.1, y + 2.2, z]);
    kit.box(1.7, 3.3, 0.14, '#33271f', [x + s * 1.75, y + 1.7, z + 0.9], [0, s * 1.05, 0]);
  }
  kit.box(5.4, 0.42, 0.5, '#3d2f26', [x, y + 3.9, z]);
  kit.roof(6.6, 2.8, 1.3, '#4a5260', [x, y + 4.4, z], { curl: 0.4 });
}

// 望樓：四腳木架撐著小亭，沒有人在上面
function watchtower(kit, x, z) {
  const y = yardY(z);
  const wood = '#40342c';
  const H = 6.2;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      kit.beam([x + sx * 1.5, y - 0.2, z + sz * 1.5], [x + sx * 1.05, y + H, z + sz * 1.05], 0.16, wood, 6);
      kit.box(0.16, 1.9, 0.16, wood, [x + sx * 1.15, y + H + 1, z + sz * 1.15]);
    }
    kit.beam([x - sx * 1.4, y + 1, z + 1.4], [x + sx * 1.15, y + 4.6, z + 1.15], 0.08, wood, 5);
  }
  kit.box(2.9, 0.24, 2.9, wood, [x, y + H, z]);
  for (const h of [0.55, 0.95]) kit.box(2.8, 0.12, 0.12, wood, [x, y + H + h, z + 1.25]);
  kit.hip(4, 1.5, '#4a5260', [x, y + H + 1.95, z], { ribs: false });
}

// 院外更遠的圓倉：只剩剪影
const FAR_SILOS = [[-26, -40, 3], [-13, -52, 3.2], [2, -44, 2.8], [13, -58, 3.4], [27, -46, 3], [39, -60, 3.4]];
function farSilo(kit, x, z, r) {
  const y = yardY(z);
  const h = r * 1.7;
  kit.cyl(r, r * 1.05, h, '#5c6272', [x, y + h / 2, z], [0, 0, 0], 16);
  kit.lathe([[r * 1.38, -0.15], [r * 0.8, r * 0.52], [r * 0.3, r * 1.02], [0, r * 1.25]], '#59647c', [x, y + h, z], 16);
}

function createMiddle(group, yard) {
  const part = (z, build) => { const kit = new SetKit(hazeAt(z)); build(kit); group.add(kit.build()); };
  part(WALL_AT, (k) => {
    wallAlong(k, yard.cx - 46, yard.gate - 2.4, WALL_AT, 2.7);
    wallAlong(k, yard.gate + 2.4, yard.cx + 46, WALL_AT, 2.7);
    yardGate(k, yard.gate, WALL_AT);
  });
  part(-31, (k) => watchtower(k, yard.tower, -31));
  for (const [dx, z, r] of FAR_SILOS) part(z, (k) => farSilo(k, yard.cx + dx, z, r));
  if (yard.side < 0) {
    part(-12, (k) => { wallInto(k, 9.6, -8.2, WALL_AT, 1.5); wallInto(k, 17.2 - 4.4, -20.5, WALL_AT, 1.5); });
  }
}

// 枯樹：院內兩三棵、院外一排，越遠越淡
const TREES = [[-19, -16, 6.2], [-8.5, -24, 5.4], [21, -23.5, 5.8], [-31, -33, 8], [-20, -38, 7.6], [-4, -36, 7], [9, -35, 7.4], [22, -39, 8], [33, -34, 7.6]];
function createTrees(group) {
  const fog = new THREE.Color('#2a3a58');
  const list = YARDS.flatMap((yard) => TREES.map(([dx, z, s], i) => {
    const color = new THREE.Color('#3a3638').lerp(fog, hazeAt(z).mix);
    return { x: yard.cx + dx, y: yardY(z) - 0.1, z, s, sx: i % 2 ? s : -s, ry: (hash2(i, 471) - 0.5) * 0.9, color: `#${color.getHexString()}` };
  }).filter((t) => t.x < INDOOR.from - 1 || t.x > INDOOR.to + 2));
  group.add(instanced(bareTree(), inkWash(new THREE.MeshToonMaterial({ gradientMap: toonGradient(), side: THREE.DoubleSide })), list, true));
}

// ---------- 地面細節 ----------
// 走道後緣兩側：枯草與小雪堆壓住接縫
const SEAM = { from: -18, to: 31, per: 3 };
const covered = (x) => (x > 8.6 && x < 11.4) || (x > 14.6 && x < 19.4); // 夯土牆的位置
function createSeam(group) {
  const grass = [];
  const snow = [];
  const add = (x, i) => {
    if (covered(x)) return;
    const z = EDGE_Z + 0.25 - hash2(i, 441) ** 1.6 * 7;
    const y = yardY(z);
    if (hash2(i, 442) < 0.62) grass.push({ x, y: y - 0.03, z, s: 0.55 + hash2(442, i) * 0.55, ry: hash2(i, 443) * 3, color: i % 3 ? '#6f7686' : '#8a8a86' });
    else {
      for (let k = 0; k < 4; k++) { // 一堆由大小不一的幾團疊成
        const s = 0.2 + hash2(i, 444 + k) * 0.34;
        snow.push({ x: x + (hash2(k, i) - 0.5) * 1.3, y: y - 0.05, z: z - hash2(i, k + 447) * 0.6, s, sx: s * 1.5, sy: s * (0.26 + hash2(k, i + 1) * 0.2), sz: s, ry: k, color: k % 2 ? '#7886a4' : '#8794b2' });
      }
    }
  };
  for (let i = 0; i < (SEAM.to - SEAM.from) * SEAM.per; i++) add(SEAM.from + i / SEAM.per + hash2(i, 440) * 0.4, i);
  for (let i = 0; i < 34 * SEAM.per; i++) add(END + 2.5 + i / SEAM.per + hash2(i, 445) * 0.4, i + 500);
  const grassMat = addWind(new THREE.MeshLambertMaterial({ map: grassBladeTexture(), alphaTest: 0.4, side: THREE.DoubleSide }), 0.12, 1.6);
  group.add(instanced(crossQuad(0.9, 0.6), grassMat, grass, false));
  group.add(instanced(new THREE.SphereGeometry(1, 14, 8), new THREE.MeshLambertMaterial({ color: '#ffffff' }), snow, false));
}

// 最前方：低低的雪坡、枯草與斷木柵的暗影。頂端壓在走道以下，不擋主角與敵人
const FRONT = { z: 5.4, top: 2.45 };
function createForeground(group) {
  const ranges = [[-16, 29.5], [END + 2, END + 38]];
  const snow = [];
  const grass = [];
  const kit = new SetKit();
  ranges.forEach(([a, b], r) => {
    for (let x = a; x < b; x += 0.9) {
      const i = Math.round(x * 10);
      const s = 1 + hash2(i, 451) * 0.9;
      snow.push({ x, y: FRONT.top - 0.75 + (hash2(451, i) - 0.5) * 0.3, z: FRONT.z, s, sx: s * 1.5, sy: 0.55, sz: 0.8, color: i % 2 ? '#2c3850' : '#344059' });
      if (hash2(i, 452) < 0.6) grass.push({ x: x + hash2(i, 453), y: FRONT.top - 0.5, z: FRONT.z + 0.5, s: 0.9 + hash2(453, i) * 0.7, ry: hash2(i, 454) * 3, color: '#4a5468' });
    }
    for (let x = a + 3 + r; x < b; x += 11) {
      for (let k = 0; k < 4; k++) kit.beam([x + k * 0.55, 0.6, FRONT.z - 0.4], [x + k * 0.55 + (hash2(k, x) - 0.5) * 0.3, FRONT.top + 0.35 + hash2(x, k) * 0.35, FRONT.z - 0.4], 0.09, '#23232c', 6);
      kit.beam([x - 0.4, FRONT.top - 0.1, FRONT.z - 0.3], [x + 2.1, FRONT.top + 0.1, FRONT.z - 0.3], 0.06, '#23232c', 5);
    }
  });
  group.add(instanced(new THREE.SphereGeometry(1, 14, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), snow, false));
  group.add(instanced(crossQuad(0.9, 0.6), addWind(new THREE.MeshLambertMaterial({ map: grassBladeTexture(), alphaTest: 0.4, side: THREE.DoubleSide }), 0.16, 1.6), grass, false));
  group.add(kit.build());
}

// 倉外整組：天、遠山與霧、兩個院子
export function createNightYard(group, land) {
  const sky = createSky();
  const far = new THREE.Group();
  const skyline = createSkyline(far, land.width / 2, YARDS.map((yard) => yard.cx));
  const yards = YARDS.map((yard) => {
    const g = new THREE.Group();
    g.add(groundMesh(yard));
    createMiddle(g, yard);
    far.add(g);
    return g;
  });
  createTrees(far);
  createSeam(far);
  createForeground(far);
  group.add(far);
  return {
    sky: sky.tex,
    update(t, camera, mood) {
      sky.update(mood.sky);
      const { x } = camera.position;
      const nearStart = x < INDOOR.from + HIDE_MARGIN;
      far.visible = nearStart || x > INDOOR.to - HIDE_MARGIN;
      yards[0].visible = nearStart;
      yards[1].visible = !nearStart;
      if (far.visible) skyline.update(t, x, mood);
    },
  };
}
