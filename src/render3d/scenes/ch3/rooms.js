// ===== 倉內陳設：糧囤、木架、帳冊架、書案、被塗黑的名冊掛軸、空官袍、牆上的墨痕。都退在走道後方 =====
import * as THREE from 'three';
import { SetKit } from '../../sets/kit.js';
import { makeCanvas, smoothTexture } from '../../util.js';
import { createFire, flicker } from '../../fire.js';
import { FLOOR_Y, W, WALL_Z } from './floors.js';

const HAZE = { color: '#1d1613', mix: 0.22 };
const R = { reed: '#8d7448', reedDark: '#6d5836', grain: '#c79f4a', shelf: '#4a3828', paper: '#c9bb99', paperOld: '#a89a7a', ink: '#0d0b10', cover: ['#4c5a68', '#5a5148', '#3f4c58', '#6a5a44'], jar: '#5b4c42', robe: '#2c5a63', robeDark: '#1f434b', trim: '#a8873c' };

// 糧囤：蘆席圍成的大圓桶；tipped 倒在地上，空的
function bin(kit, x, z, r, h, { tipped = false, full = false } = {}) {
  const turn = tipped ? [0, 0.35, Math.PI / 2] : [0, 0, 0];
  const at = tipped ? [x, FLOOR_Y + r, z] : [x, FLOOR_Y + h / 2, z];
  kit.add(new THREE.CylinderGeometry(r * 1.04, r, h, 22, 1, true), R.reed, at, turn);
  const n = Math.round(h / 0.36);
  for (let i = 0; i <= n; i++) {
    const d = -h / 2 + (h * i) / n;
    const spin = tipped ? [at[0] - Math.cos(0.35) * d, at[1], at[2] + Math.sin(0.35) * d] : [x, at[1] + d, z];
    kit.add(new THREE.TorusGeometry(r * (1.03 + (i % 2) * 0.01), 0.055, 5, 26), i % 2 ? R.reed : R.reedDark, spin, tipped ? [0, Math.PI / 2 + 0.35, 0] : [Math.PI / 2, 0, 0]);
  }
  if (full) kit.lathe([[r * 0.98, 0], [r * 0.6, 0.28], [0, 0.5]], R.grain, [x, FLOOR_Y + h - 0.12, z], 20);
  else if (!tipped) kit.lathe([[0, 0], [r, 0]], '#120d09', [x, FLOOR_Y + h - 0.35, z], 18);
}

// 散落的穀粒：貼地的小堆
const spill = (kit, x, z, r) => kit.lathe([[r, 0], [r * 0.55, r * 0.16], [0, r * 0.36]], R.grain, [x, FLOOR_Y, z], 16);

function jars(kit, x, z) {
  for (const [dx, dz, s] of [[0, 0, 1], [0.85, 0.15, 0.8], [0.4, -0.6, 1.15]]) kit.lathe([[0.2, 0], [0.4, 0.3], [0.38, 0.7], [0.18, 0.95], [0.23, 1.05]].map(([r, y]) => [r * s, y * s]), R.jar, [x + dx, FLOOR_Y, z + dz], 14);
}

function ladder(kit, x, z, h) {
  const lean = 0.9;
  for (const s of [-0.3, 0.3]) kit.beam([x + s, FLOOR_Y, z + lean], [x + s, FLOOR_Y + h, z], 0.06, W.timber, 6);
  for (let y = 0.5; y < h; y += 0.55) kit.beam([x - 0.3, FLOOR_Y + y, z + lean * (1 - y / h)], [x + 0.3, FLOOR_Y + y, z + lean * (1 - y / h)], 0.04, W.timber, 5);
}

// 吊在樑下的大秤：官倉收糧時用的
function scale(kit, x, z) {
  const y = 9.6;
  kit.beam([x, 12, z], [x, y, z], 0.03, W.rope, 5);
  kit.beam([x - 1.6, y + 0.24, z], [x + 1.6, y - 0.24, z], 0.06, W.timber, 6);
  for (const [dx, drop, dy] of [[-1.5, 2.2, 0.22], [1.3, 1.1, -0.2]]) {
    for (const s of [-0.4, 0.4]) kit.beam([x + dx, y + dy, z], [x + dx + s, y + dy - drop, z], 0.016, W.rope, 4);
    kit.lathe([[0, 0], [0.4, 0.04], [0.52, 0.16]], '#6b5a3c', [x + dx, y + dy - drop - 0.1, z], 16);
  }
}

// 帳冊架：一格格塞滿帳冊與卷軸
function ledgerShelf(kit, x, w, rows = 4) {
  const z = WALL_Z + 0.75;
  const h = rows * 1.05 + 0.15;
  for (const s of [-1, 1]) kit.box(0.14, h, 0.8, R.shelf, [x + (s * w) / 2, FLOOR_Y + h / 2, z]);
  for (let r = 0; r <= rows; r++) kit.box(w, 0.1, 0.8, R.shelf, [x, FLOOR_Y + 0.1 + r * 1.05, z]);
  for (let r = 0; r < rows; r++) {
    const y = FLOOR_Y + 0.15 + r * 1.05;
    let cx = x - w / 2 + 0.14;
    for (let i = 0; cx < x + w / 2 - 0.35; i++) {
      const seed = Math.round(x * 7) + r * 31;
      if (hash2(i, seed) < 0.16) { cx += 0.3; continue; } // 抽走的空位
      if (hash2(seed, i) < 0.3) { // 平放的一疊
        const n = 2 + Math.floor(hash2(i, seed + 3) * 4);
        for (let k = 0; k < n; k++) kit.box(0.6, 0.11, 0.5, k % 2 ? R.paperOld : R.cover[(i + k) % 4], [cx + 0.3, y + 0.06 + k * 0.12, z + 0.08]);
        cx += 0.68;
      } else {
        const tall = 0.62 + hash2(i, seed + 5) * 0.2;
        kit.box(0.13, tall, 0.5, R.cover[Math.floor(hash2(seed + 1, i) * 4)], [cx + 0.07, y + tall / 2, z + 0.08], [0, 0, hash2(i, seed + 8) < 0.12 ? -0.2 : 0]);
        cx += 0.16;
      }
    }
  }
}

// 名冊掛軸：上面一行行名字，全被墨塗掉
function register(kit, x, y, w, h) {
  const z = WALL_Z + 0.32;
  kit.box(w, h, 0.03, R.paper, [x, y, z]);
  for (const s of [-1, 1]) kit.beam([x - w / 2 - 0.12, y + (s * h) / 2, z + 0.03], [x + w / 2 + 0.12, y + (s * h) / 2, z + 0.03], 0.06, R.shelf, 7);
  const cols = Math.round(w / 0.26);
  for (let c = 0; c < cols; c++) {
    const cx = x - w / 2 + (w * (c + 0.5)) / cols;
    let cy = y + h / 2 - 0.25;
    for (let i = 0; cy > y - h / 2 + 0.3; i++) {
      const len = 0.32 + hash2(c, i + Math.round(x)) * 0.3;
      kit.box(0.13 + hash2(i, c) * 0.05, len, 0.03, R.ink, [cx, cy - len / 2, z + 0.025], [0, 0, (hash2(c, i) - 0.5) * 0.08]);
      cy -= len + 0.1;
    }
    if (hash2(c, Math.round(x)) < 0.4) kit.box(0.05, 0.5 + hash2(c, 3) * 0.8, 0.03, R.ink, [cx, y - h / 2 - 0.1, z + 0.02]); // 墨往下淌
  }
}

function desk(kit, x) {
  const z = -3.5;
  kit.box(3.2, 0.14, 1.1, '#6a4c34', [x, FLOOR_Y + 1.35, z]);
  for (const s of [-1, 1]) {
    kit.box(0.7, 1.2, 0.95, R.shelf, [x + s * 1.15, FLOOR_Y + 0.65, z]);
    for (const y of [0.4, 0.9]) kit.box(0.56, 0.36, 0.05, '#5e4631', [x + s * 1.15, FLOOR_Y + y, z + 0.49]);
  }
  kit.box(1.1, 0.05, 0.6, R.paper, [x - 0.2, FLOOR_Y + 1.46, z + 0.1], [0.12, 0, 0]); // 攤開的名冊
  for (let i = 0; i < 7; i++) kit.box(0.07, 0.03, 0.4, R.ink, [x - 0.62 + i * 0.14, FLOOR_Y + 1.5, z + 0.1], [0.12, 0, 0]);
  kit.lathe([[0.2, 0], [0.24, 0.08], [0.16, 0.06], [0, 0.05]], R.ink, [x + 0.75, FLOOR_Y + 1.42, z + 0.15], 12); // 硯
  for (let i = 0; i < 4; i++) kit.box(0.7, 0.12, 0.45, R.cover[i % 4], [x + 1.2, FLOOR_Y + 1.48 + i * 0.12, z - 0.15], [0, i * 0.2, 0]);
  kit.cyl(0.05, 0.06, 0.4, '#d8c9a4', [x - 1.25, FLOOR_Y + 1.62, z], [0, 0, 0], 8);
  kit.lathe([[0.18, 0], [0.2, 0.06], [0.06, 0.08]], W.iron, [x - 1.25, FLOOR_Y + 1.42, z], 10);
}

// 空官袍：端坐在椅上，領口裡沒有人，烏紗帽浮在上面；墨從袖口與下襬流出來
const ROBE_HAT = 3.95; // 帽子浮在領口上方多高
const ROBE = { x: 148.4, z: -2.9 };
function robe(kit) {
  const { x, z } = ROBE;
  const at = (dx, dy, dz) => [x + dx, FLOOR_Y + dy, z + dz];
  const wood = '#4a3324';
  for (const s of [-1, 1]) { // 官帽椅
    kit.beam(at(s * 1.15, 0, -0.5), at(s * 1.1, 4.1, -0.7), 0.09, wood, 8);
    kit.beam(at(s * 1.15, 0, 0.6), at(s * 1.15, 2.2, 0.6), 0.08, wood, 8);
    kit.beam(at(s * 1.12, 2.2, -0.6), at(s * 1.15, 2.2, 0.75), 0.08, wood, 8);
  }
  kit.tube([at(-1.5, 3.98, -0.7), at(-0.7, 4.12, -0.7), at(0, 4.3, -0.7), at(0.7, 4.12, -0.7), at(1.5, 3.98, -0.7)], 0.11, 0.11, wood, 8, 16);
  kit.box(2.4, 0.16, 1.3, wood, at(0, 1.25, 0));
  // 身軀：兩肩平、胸前塌，坐姿的膝與垂下的前襬
  for (let i = 0; i < 9; i++) {
    const k = i / 8;
    kit.box(1.24 + Math.sin(k * 2.4) * 0.36, 0.27, 0.74 - k * 0.14, i % 2 ? R.robe : R.robeDark, at(0, 1.5 + k * 1.75, 0.02 - k * 0.12), [-0.05, 0, 0]);
  }
  kit.box(1.75, 0.42, 1.15, R.robe, at(0, 1.5, 0.45), [0.08, 0, 0]);
  for (let i = 0; i < 9; i++) kit.box(0.215, 1.42, 0.12, i % 2 ? R.robe : R.robeDark, at((i - 4) * 0.2, 0.74, 1.02 + (i % 2) * 0.04), [-0.06, 0, (i - 4) * 0.012]);
  // 大袖垂在扶手外，袖口是空的
  for (const s of [-1, 1]) {
    kit.tube([at(s * 0.62, 3.12, -0.05), at(s * 1.05, 2.85, 0.05), at(s * 1.32, 2.45, 0.4), at(s * 1.3, 2.3, 0.85)], 0.27, 0.3, R.robe, 10, 12);
    kit.box(0.62, 1.15, 0.2, R.robeDark, at(s * 1.32, 1.88, 0.86), [0, 0, s * 0.06]);
    kit.box(0.66, 0.16, 0.24, R.trim, at(s * 1.36, 1.32, 0.86), [0, 0, s * 0.06]);
    kit.tube([at(s * 1.34, 1.3, 0.88), at(s * 1.38, 0.7, 0.92), at(s * 1.42, 0, 1)], 0.16, 0.06, R.ink, 7, 8);
  }
  for (const s of [-1, 1]) kit.box(0.13, 0.95, 0.06, R.paper, at(s * 0.17, 3, 0.36), [-0.12, 0, s * 0.42]); // 交領
  kit.lathe([[0.25, 0], [0.3, 0.13], [0.24, 0.14], [0, 0.02]], R.ink, at(0, 3.32, -0.08), 16); // 空空的領口
  kit.box(0.8, 0.8, 0.06, R.trim, at(0, 2.42, 0.42), [-0.06, 0, 0]); // 胸前的補子
  kit.box(0.64, 0.64, 0.06, '#5d6f66', at(0, 2.42, 0.45), [-0.06, 0, 0]);
  kit.add(new THREE.TorusGeometry(0.17, 0.045, 6, 18), R.trim, at(0, 2.42, 0.49));
  kit.box(1.42, 0.17, 0.12, '#8f7b48', at(0, 1.84, 0.47)); // 玉帶
  kit.lathe([[1.9, 0], [1.4, 0.04], [0, 0.05]], R.ink, at(0.1, 0, 0.9), 24);
}

// 烏紗帽另外做：會在空領口上方微微浮動
function hat() {
  const kit = new SetKit();
  kit.lathe([[0.3, 0], [0.34, 0.12], [0.33, 0.34], [0.2, 0.42], [0, 0.44]], '#1b191d', [0, 0, 0], 18);
  kit.lathe([[0.24, 0], [0.24, 0.2], [0.12, 0.3], [0, 0.32]], '#1b191d', [0, 0.36, -0.1], 14);
  for (const s of [-1, 1]) kit.box(0.78, 0.14, 0.03, '#1b191d', [s * 0.72, 0.14, -0.12], [0, 0, s * -0.08]);
  return kit.build();
}

// 牆上往下淌的墨痕：畫成貼在牆上的薄片。越靠近墨潮的起點越多
const STAIN = { w: 3.2, h: 6.4, kinds: 3 };
const STAINS = [156.5, 162, 167.2, 174, 180.5, 186, 193.4, 199, 206.5, 216, 225.2, 233, 241.3, 248, 256.4, 263, 271.2, 279.6, 287, 296.5, 302.4, 310, 318.6, 325, 333.2, 341, 349.5, 357];
function stainTexture(seed) {
  const { c, ctx } = makeCanvas(256, 512);
  ctx.fillStyle = '#08070b';
  for (let i = 0; i < 26; i++) { // 上方潑開的墨
    const r = 14 + hash2(i, seed) * 34;
    ctx.beginPath();
    ctx.ellipse(128 + (hash2(seed, i) - 0.5) * 150, 74 + (hash2(i, seed + 2) - 0.5) * 80, r, r * 0.8, i, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 17; i++) { // 往下流的墨線，末端聚成一滴
    const x = 40 + hash2(i, seed + 4) * 176;
    const end = 150 + hash2(seed + 4, i) ** 1.5 * 340;
    const w = 3 + hash2(i, seed + 5) * 7;
    ctx.beginPath();
    ctx.moveTo(x - w * 1.6, 80);
    ctx.quadraticCurveTo(x - w * 0.5, 140, x - w * 0.4, end);
    ctx.arc(x, end, w * 0.75, Math.PI, 0, true);
    ctx.quadraticCurveTo(x + w * 0.5, 140, x + w * 1.6, 80);
    ctx.fill();
  }
  return smoothTexture(c);
}
function createStains(group) {
  const mats = Array.from({ length: STAIN.kinds }, (_, i) => new THREE.MeshBasicMaterial({ map: stainTexture(501 + i * 7), transparent: true, opacity: 0.88, depthWrite: false }));
  const geo = new THREE.PlaneGeometry(STAIN.w, STAIN.h);
  STAINS.forEach((x, i) => {
    const m = new THREE.Mesh(geo, mats[i % STAIN.kinds]);
    m.position.set(x, 7.7 + hash2(i, 62) * 2, WALL_Z + 0.42);
    m.scale.setScalar(0.8 + hash2(62, i) * 0.5);
    if (i % 2) m.scale.x *= -1;
    mats[i % STAIN.kinds].side = THREE.DoubleSide;
    group.add(m);
  });
}

// 空木架：架上只剩幾只倒掉的斗
function emptyRack(kit, x, w) {
  const z = WALL_Z + 1;
  for (const s of [-1, 1]) for (const dz of [-0.5, 0.5]) kit.box(0.16, 3.4, 0.16, R.shelf, [x + (s * w) / 2, FLOOR_Y + 1.7, z + dz]);
  for (const y of [1.1, 2.3, 3.4]) kit.box(w + 0.2, 0.12, 1.2, '#584330', [x, FLOOR_Y + y, z]);
  kit.box(0.7, 0.45, 0.6, R.reedDark, [x - w * 0.25, FLOOR_Y + 1.4, z], [0, 0.3, 0]);
  kit.box(0.7, 0.45, 0.6, R.reedDark, [x + w * 0.2, FLOOR_Y + 2.62, z], [0.2, 0.2, 0.5]);
}

const ROOMS = [
  // 糧倉：囤是空的、架是空的，只有近門處擺了幾袋做樣子
  (k) => { bin(k, 45, -4, 1.35, 2.7); bin(k, 49.3, -3.9, 1.2, 2.3, { tipped: true }); spill(k, 47.4, -2.6, 0.5); ladder(k, 42.4, -4.2, 4.6); },
  (k) => { emptyRack(k, 64.5, 4.4); scale(k, 70, -3.6); bin(k, 73.4, -4, 1.3, 2.6); jars(k, 68, -4); },
  (k) => { bin(k, 78.4, -4.1, 1.2, 2.4); emptyRack(k, 91.5, 3.6); jars(k, 85.5, -4.3); },
  // 帳房：帳冊架、名冊掛軸、書案
  (k) => { ledgerShelf(k, 101.5, 4.4); register(k, 107.4, 7.1, 3.4, 3.5); desk(k, 107.4); },
  (k) => { ledgerShelf(k, 112.6, 4); register(k, 117.6, 7.3, 2.6, 3.2); ledgerShelf(k, 121.4, 2.6, 5); },
  // 藏糧：滿囤與灑出來的穀子，盡頭是空官袍
  (k) => { spill(k, 125.2, -2.3, 0.9); spill(k, 144.4, -2.2, 0.8); bin(k, 153, -4.1, 1.25, 2.5, { full: true }); },
  // 墨潮一路追過的長廊：牆上淌著墨
  (k) => { emptyRack(k, 162.5, 4); bin(k, 170.5, -4.1, 1.2, 2.4, { full: true }); },
  (k) => { bin(k, 187.6, -4.1, 1.3, 2.5, { tipped: true }); spill(k, 189.6, -3, 0.7); jars(k, 191, -4.2); },
  (k) => { emptyRack(k, 208, 4.4); scale(k, 219, -3.8); },
  (k) => { bin(k, 234.6, -4.1, 1.3, 2.6, { full: true }); bin(k, 238, -4.2, 1.2, 2.3, { full: true }); ladder(k, 251, -4.3, 5); },
  (k) => { emptyRack(k, 264, 4.4); bin(k, 277, -4.1, 1.3, 2.6); jars(k, 287.6, -4.1); },
  (k) => { ladder(k, 303, -4.3, 5); bin(k, 316.4, -4.1, 1.3, 2.5, { tipped: true }); spill(k, 318.4, -3, 0.7); },
  (k) => { scale(k, 333, -3.8); emptyRack(k, 346, 4.4); jars(k, 355, -4.1); },
];

export function createRooms(group) {
  for (const furnish of ROOMS) {
    const kit = new SetKit(HAZE);
    furnish(kit);
    group.add(kit.build());
  }
  createStains(group);
  const seat = new SetKit(); // 官袍不混霧色，從暗處跳出來
  robe(seat);
  group.add(seat.build());
  // 書案上的燭火
  const candle = createFire({ w: 0.16, h: 0.36, sparks: 0, smoke: false, flat: true, seed: 6 });
  const wick = new THREE.Vector3(107.4 - 1.25, FLOOR_Y + 1.8, -3.5);
  candle.group.position.copy(wick);
  const cap = hat();
  cap.position.set(ROBE.x, FLOOR_Y + ROBE_HAT, ROBE.z - 0.05);
  cap.scale.setScalar(1.25);
  group.add(candle.group, cap);
  const light = { pos: wick.clone().add(new THREE.Vector3(0, 0.4, 0.8)), color: '#ffab58', intensity: 9, range: 7, phase: 4 };
  // 官袍前方一點冷光，從暗處浮出來
  const chill = { pos: new THREE.Vector3(149.6, FLOOR_Y + 3.6, 0.6), color: '#a9bcdc', intensity: 13, range: 7, phase: 9 };
  return {
    lights: [light, chill],
    update(t) {
      candle.update(t);
      light.intensity = 9 * flicker(t, 6);
      cap.position.y = FLOOR_Y + ROBE_HAT + Math.sin(t * 0.025) * 0.07;
      cap.rotation.z = Math.sin(t * 0.018) * 0.06;
    },
  };
}
