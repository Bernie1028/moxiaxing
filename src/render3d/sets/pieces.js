// ===== 佈景部件庫：農舍、客棧、斷橋、涼亭、古廟、殘牆、鼎……（以 SetKit 組成，原點在地面、正面朝 +z） =====
import * as THREE from 'three';

const cone = (r, h, seg) => new THREE.ConeGeometry(r, h, seg);
const torus = (r, t) => new THREE.TorusGeometry(r, t, 6, 20);
const sphere = (r) => new THREE.SphereGeometry(r, 12, 8);

export const C = {
  wood: '#5a3e2a', woodDark: '#3a2820', woodLight: '#8a6440', plaster: '#d8c6a4', plasterOld: '#7c6e64',
  tile: '#4a505c', tileWarm: '#5c4a48', tileDark: '#3a3640', thatch: '#b08c4c', thatchDark: '#8a6a38',
  stone: '#9a968c', stoneDark: '#6e6a64', stoneMoss: '#7c8468', red: '#a8382a', redOld: '#7c3028',
  bronze: '#4e7064', bronzeDark: '#36504a', gold: '#b8943a', straw: '#cca458', rope: '#a08858',
  bamboo: '#8a9a4a', iron: '#5c5c64', cloth: '#a03a2c', char: '#3e322e', glow: '#f0902c', glowRed: '#e0481a',
};

// 格子窗：發光窗紙＋木格
export function window3(kit, w, h, [x, y, z], glow = C.glow) {
  kit.box(w, h, 0.05, glow, [x, y, z], [0, 0, 0], { glow: true });
  kit.box(w + 0.16, 0.1, 0.12, C.woodDark, [x, y + h / 2 + 0.03, z + 0.03]);
  kit.box(w + 0.16, 0.1, 0.12, C.woodDark, [x, y - h / 2 - 0.03, z + 0.03]);
  const cols = Math.max(2, Math.round(w / 0.32));
  for (let i = 0; i <= cols; i++) kit.box(0.05, h, 0.08, C.woodDark, [x - w / 2 + (w * i) / cols, y, z + 0.04]);
  kit.box(w, 0.05, 0.08, C.woodDark, [x, y + h * 0.18, z + 0.04]);
}

export function fence(kit, x0, x1, z, { broken = false, color = C.wood } = {}) {
  const n = Math.round((x1 - x0) / 0.8);
  for (let i = 0; i <= n; i++) {
    if (broken && hash2(i, x0) < 0.35) continue;
    const x = x0 + ((x1 - x0) * i) / n;
    const lean = (hash2(x0, i) - 0.5) * (broken ? 0.7 : 0.14);
    kit.beam([x, 0, z], [x + lean, 1.1 + hash2(i, 9) * 0.2, z], 0.07, color);
    if (i === n || (broken && hash2(i, 5) < 0.4)) continue;
    const x2 = x0 + ((x1 - x0) * (i + 1)) / n;
    kit.beam([x, 0.4, z + 0.06], [x2, 0.42, z + 0.06], 0.04, color);
    kit.beam([x, 0.82, z + 0.06], [x2, 0.78, z + 0.06], 0.04, color);
  }
}

// 茅草農舍：土牆、木柱、亮窗、屋簷下掛的玉米串
export function farmhouse(kit, w = 5.4) {
  const h = 2.4;
  kit.box(w + 0.6, 0.35, 3.6, C.stoneDark, [0, 0.17, 0]);
  kit.box(w, h, 2.8, C.plaster, [0, 0.35 + h / 2, 0]);
  for (const x of [-w / 2, -w / 6, w / 6, w / 2]) kit.box(0.2, h, 0.2, C.wood, [x, 0.35 + h / 2, 1.42]);
  kit.box(w + 0.2, 0.2, 0.2, C.wood, [0, 0.4 + h, 1.42]);
  kit.box(1.0, 1.85, 0.1, C.woodDark, [0, 1.28, 1.43]);
  window3(kit, 1.0, 0.8, [-w / 3, 1.75, 1.43]);
  window3(kit, 1.0, 0.8, [w / 3, 1.75, 1.43]);
  kit.roof(w + 1.7, 5, 1.9, C.thatch, [0, 0.4 + h, 0], { thatch: true, curl: 0.05, ridge: C.thatchDark });
  for (let i = 0; i < 5; i++) kit.cyl(0.07, 0.09, 0.5, i % 2 ? C.gold : C.red, [-w / 6 + 0.2 + i * 0.16, 2.35, 1.62], [0, 0, 0], 6);
}

export function haystack(kit, x, z, s = 1) {
  kit.lathe([[0.95 * s, 0], [1.05 * s, 0.5 * s], [0.75 * s, 1.2 * s], [0.25 * s, 1.75 * s], [0, 1.85 * s]], C.straw, [x, 0, z], 12);
  kit.cyl(0.04, 0.04, 0.6 * s, C.wood, [x, 1.95 * s, z], [0, 0, 0], 5);
  kit.add(torus(0.88 * s, 0.05), C.rope, [x, 0.95 * s, z], [Math.PI / 2, 0, 0]);
}

export function scarecrow(kit, x, z) {
  kit.beam([x, 0, z], [x, 2.1, z], 0.05, C.wood);
  kit.beam([x - 0.8, 1.45, z], [x + 0.8, 1.6, z], 0.045, C.wood);
  kit.add(cone(0.42, 1.0, 9), C.cloth, [x, 1.25, z]);
  kit.lathe([[0, 0], [0.2, 0.08], [0.2, 0.3], [0, 0.4]], C.straw, [x, 1.72, z], 9);
  kit.add(cone(0.52, 0.32, 12), C.thatchDark, [x, 2.2, z]);
}

// 牌坊：四柱三樓，中央高、兩側低
export function paifang(kit, { ruined = false } = {}) {
  const col = ruined ? C.redOld : C.red;
  const tile = ruined ? C.tileDark : C.tile;
  const xs = [-3.2, -1.55, 1.55, 3.2];
  xs.forEach((x, i) => {
    const inner = i === 1 || i === 2;
    kit.box(0.8, 0.5, 0.9, C.stone, [x, 0.25, 0]);
    kit.cyl(0.2, 0.22, inner ? 5 : 3.7, col, [x, 0.4 + (inner ? 2.5 : 1.85), 0]);
  });
  kit.box(3.6, 0.36, 0.34, C.woodDark, [0, 4.0, 0]);
  kit.box(3.6, 0.3, 0.34, col, [0, 5.1, 0]);
  kit.box(2.0, 0.72, 0.16, C.woodDark, [0, 4.55, 0.08]);
  kit.box(1.8, 0.52, 0.06, ruined ? C.bronze : C.gold, [0, 4.55, 0.17]);
  kit.roof(4.8, 2, 0.95, tile, [0, 5.35, 0], { curl: 0.5 });
  for (const s of ruined ? [-1] : [-1, 1]) {
    kit.box(2.1, 0.3, 0.3, C.woodDark, [s * 2.4, 3.3, 0]);
    kit.box(2.1, 0.26, 0.3, col, [s * 2.4, 3.85, 0]);
    kit.roof(2.8, 1.7, 0.7, tile, [s * 2.65, 4.05, 0], { curl: 0.42 });
  }
  if (ruined) kit.beam([2.2, 0.2, 0.8], [4.1, 1.5, 0.3], 0.17, col);
}

// 石拱橋：broken 時中段崩落
export function archBridge(kit, { span = 9, broken = true } = {}) {
  const n = 18;
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n) * 2 - 1;
    if (broken && u > -0.05 && u < 0.42) continue;
    const x = (u * span) / 2;
    const y = 2.4 * (1 - u * u) + 0.5;
    const slope = Math.atan((-4.8 * u) / (span / 2));
    kit.box(span / n + 0.08, 0.5, 2.2, i % 3 ? C.stone : C.stoneMoss, [x, y, 0], [0, 0, slope]);
    if (i % 2 === 0) kit.box(0.2, 0.85, 0.2, C.stoneDark, [x, y + 0.65, 1.0], [0, 0, slope * 0.3]);
    else kit.box(span / n + 0.5, 0.16, 0.14, C.stoneDark, [x, y + 0.85, 1.0], [0, 0, slope]);
    if (Math.abs(u) > 0.62) kit.box(span / n + 0.05, y, 1.9, C.stoneDark, [x, y / 2 - 0.2, 0]);
  }
  for (let i = 0; i < 6; i++) kit.rock(0.4 + hash2(i, 3) * 0.3, C.stoneMoss, [0.2 + i * 0.35, 0.2, (hash2(3, i) - 0.5) * 2.4], i);
}

// 石柱：可斷、可傾倒；柱身刻環
export function column(kit, x, z, h, { lean = 0, broken = true, color = C.stone } = {}) {
  kit.box(1.1, 0.35, 1.1, C.stoneDark, [x, 0.17, z]);
  const drums = Math.max(1, Math.round(h / 0.9));
  for (let i = 0; i < drums; i++) {
    const y = 0.35 + (i + 0.5) * (h / drums);
    kit.cyl(0.38, 0.4, h / drums - 0.04, i % 2 ? color : C.stoneMoss, [x + Math.sin(lean) * y + (hash2(i, x) - 0.5) * 0.05, y, z], [0, hash2(x, i), -lean], 11);
  }
  if (broken) kit.rock(0.36, color, [x + Math.sin(lean) * h, 0.4 + h, z], x);
  else kit.box(1.0, 0.3, 1.0, C.stoneDark, [x, 0.5 + h, z]);
}

// 兩層客棧：石基、木柱、滿窗燈火、挑簷與酒旗
export function inn(kit) {
  const w = 7.6;
  kit.box(w + 1, 0.4, 4.6, C.stoneDark, [0, 0.2, 0]);
  kit.box(w, 2.6, 3.4, C.plaster, [0, 1.7, -0.2]);
  kit.box(w - 1.6, 2.1, 2.8, C.plaster, [0, 4.75, -0.3]);
  for (let i = 0; i <= 4; i++) kit.cyl(0.13, 0.14, 2.7, C.red, [-w / 2 + (w * i) / 4, 1.7, 1.85], [0, 0, 0], 8);
  kit.box(w + 0.3, 0.22, 0.22, C.woodDark, [0, 2.95, 1.85]);
  window3(kit, 1.5, 1.3, [-w / 4 - 0.95, 1.9, 1.54]);
  window3(kit, 1.5, 1.3, [w / 4 + 0.95, 1.9, 1.54]);
  window3(kit, 1.4, 2.0, [0, 1.45, 1.54], '#f8a038');
  kit.roof(w + 2, 5.6, 1.0, C.tile, [0, 3.05, 0], { curl: 0.45 });
  // 二樓欄杆與窗
  for (let i = 0; i <= 10; i++) kit.box(0.07, 0.55, 0.07, C.red, [-3 + i * 0.6, 4.05, 1.5]);
  kit.box(6.2, 0.1, 0.12, C.red, [0, 4.35, 1.5]);
  for (const x of [-2, 0, 2]) window3(kit, 1.35, 1.05, [x, 4.95, 1.14]);
  kit.roof(w + 0.4, 4.8, 1.7, C.tile, [0, 5.85, -0.3], { curl: 0.6 });
}

export function lanternString(kit, x0, x1, y, z, n = 6) {
  const at = (k) => [x0 + (x1 - x0) * k, y - Math.sin(k * Math.PI) * 0.6, z];
  kit.tube([0, 0.25, 0.5, 0.75, 1].map(at), 0.02, 0.02, C.woodDark, 4, 12);
  for (let i = 1; i < n; i++) {
    const [x, ly] = at(i / n);
    kit.add(sphere(0.27), i % 2 ? '#e8401c' : '#f08a28', [x, ly - 0.3, z], [0, 0, 0], { glow: true });
    kit.cyl(0.09, 0.09, 0.06, C.woodDark, [x, ly - 0.1, z], [0, 0, 0], 8);
    kit.cyl(0.09, 0.09, 0.06, C.woodDark, [x, ly - 0.5, z], [0, 0, 0], 8);
  }
}

// 茶棚：布篷、長桌、板凳、茶壺
export function teaStall(kit) {
  for (const [x, z] of [[-1.7, 1], [1.7, 1], [-1.7, -1], [1.7, -1]]) kit.beam([x, 0, z], [x, z > 0 ? 2.5 : 3, z], 0.07, C.wood);
  for (let i = 0; i < 6; i++) kit.box(0.66, 0.07, 2.6, i % 2 ? C.plaster : C.cloth, [-1.65 + i * 0.66, 2.78, 0], [0.2, 0, 0]);
  kit.box(2.8, 0.12, 0.8, C.woodLight, [0, 0.95, 0.4]);
  for (const x of [-1.2, 1.2]) kit.box(0.12, 0.9, 0.6, C.wood, [x, 0.45, 0.4]);
  kit.box(1.6, 0.1, 0.35, C.woodLight, [0, 0.5, 1.4]);
  kit.lathe([[0, 0], [0.18, 0], [0.24, 0.15], [0.1, 0.34], [0, 0.38]], C.iron, [-0.6, 1.0, 0.4], 9);
  for (const x of [0.1, 0.4, 0.7]) kit.cyl(0.09, 0.06, 0.12, C.plaster, [x, 1.07, 0.4], [0, 0, 0], 8);
}

export function jar(kit, x, z, s = 1, color = '#6a4634') {
  kit.lathe([[0, 0], [0.25 * s, 0], [0.42 * s, 0.35 * s], [0.38 * s, 0.7 * s], [0.2 * s, 0.85 * s], [0.25 * s, 0.95 * s], [0, 0.95 * s]], color, [x, 0, z], 12);
}

export function cart(kit, { broken = false } = {}) {
  const tilt = broken ? 0.28 : 0.08;
  kit.box(2.4, 0.12, 1.3, C.woodLight, [0, 0.85, 0], [0, 0, tilt]);
  for (const z of [0.68, -0.68]) kit.box(2.4, 0.35, 0.07, C.wood, [0, 1.05, z], [0, 0, tilt]);
  kit.beam([1.1, 1.0, 0.45], [2.6, 0.35 + tilt, 0.45], 0.05, C.wood);
  for (const z of broken ? [0.85] : [0.85, -0.85]) {
    kit.add(torus(0.55, 0.07), C.woodDark, [-0.2, 0.58, z]);
    for (let i = 0; i < 4; i++) kit.box(1.05, 0.06, 0.05, C.wood, [-0.2, 0.58, z], [0, 0, (i * Math.PI) / 4]);
  }
}

// 四角涼亭：石基、朱柱、攢尖頂
export function pavilion(kit) {
  kit.box(4.6, 0.3, 4.6, C.stoneDark, [0, 0.15, 0]);
  kit.box(4, 0.3, 4, C.stone, [0, 0.45, 0]);
  for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) kit.cyl(0.14, 0.15, 2.9, C.red, [x, 2.05, z], [0, 0, 0], 9);
  for (const s of [-1, 1]) {
    kit.box(3.4, 0.22, 0.16, C.woodDark, [0, 3.4, s * 1.5]);
    kit.box(0.16, 0.22, 3.4, C.woodDark, [s * 1.5, 3.4, 0]);
    kit.box(0.12, 0.12, 3, C.red, [s * 1.5, 1.25, 0]);
  }
  kit.box(3, 0.12, 0.12, C.red, [0, 1.25, -1.5]);
  kit.cyl(0.55, 0.55, 0.12, C.stone, [0, 1.35, 0], [0, 0, 0], 12);
  kit.cyl(0.16, 0.22, 0.8, C.stoneDark, [0, 0.95, 0]);
  kit.hip(5.4, 2.0, C.tile, [0, 3.5, 0], { curl: 0.55, knob: C.gold });
}

// 山路石階：由右前往左後爬升
export function stoneSteps(kit, n = 9) {
  for (let i = 0; i < n; i++) kit.box(2 - i * 0.05, 0.3, 0.7, i % 2 ? C.stone : C.stoneMoss, [Math.sin(i * 0.5) * 0.3, 0.15 + i * 0.27, -i * 0.6], [0, Math.sin(i * 1.3) * 0.1, 0]);
}

// 殘牆：磚砌、頂端參差、焦黑
export function ruinWall(kit, w, h, { color = C.plasterOld, seed = 1 } = {}) {
  const cols = Math.round(w / 0.7);
  for (let i = 0; i < cols; i++) {
    const top = h * (0.35 + 0.65 * Math.abs(Math.sin(i * 0.9 + seed)) * (0.7 + hash2(i, seed) * 0.4));
    const rows = Math.max(1, Math.round(top / 0.45));
    for (let r = 0; r < rows; r++) {
      const x = -w / 2 + (i + 0.5 + (r % 2) * 0.35) * 0.7;
      kit.box(0.68, 0.43, 0.45, r > rows - 2 || hash2(i, r + seed) < 0.12 ? C.char : color, [x, 0.22 + r * 0.45, (hash2(r, i) - 0.5) * 0.06]);
    }
  }
}

// 焚毀的屋架：焦黑木柱與塌下的屋樑
export function burntHouse(kit) {
  kit.box(5.6, 0.3, 3.4, C.stoneDark, [0, 0.15, 0]);
  for (const [x, h, l] of [[-2.4, 3.1, 0.05], [-0.8, 2.2, -0.1], [0.9, 3.4, 0.08], [2.4, 1.7, 0.2]]) {
    kit.beam([x, 0.2, 1.3], [x + l, h, 1.3], 0.14, C.char, 7);
    kit.beam([x, 0.2, -1.3], [x - l, h * 0.9 + 0.5, -1.3], 0.13, C.char, 7);
  }
  kit.beam([-2.8, 3.1, 1.3], [1.3, 3.45, 1.3], 0.12, C.char, 7);
  kit.beam([0.9, 3.5, 1.3], [3.2, 0.3, 0.6], 0.13, C.char, 7);
  kit.beam([-2.6, 3.2, 1.3], [-2.0, 4.0, 0], 0.1, C.char, 7);
  kit.beam([-2.0, 4.0, 0], [0.9, 3.9, -0.2], 0.12, C.char, 7);
  for (let i = 0; i < 5; i++) kit.beam([-2.2 + i * 0.62, 4.0, 0], [-2.4 + i * 0.66, 3.1 - hash2(i, 4) * 0.4, 1.6], 0.05, C.char, 5);
}

// 插地的長槍與破旗
export function spearFlag(kit, x, z, { h = 3.4, lean = 0.15, flag = true, color = C.cloth } = {}) {
  const top = [x + Math.sin(lean) * h, Math.cos(lean) * h, z];
  kit.beam([x, 0, z], top, 0.045, C.woodDark, 6);
  kit.add(cone(0.1, 0.45, 4), C.iron, [top[0] + Math.sin(lean) * 0.2, top[1] + 0.2, z], [0, 0, -lean]);
  if (!flag) return;
  for (let i = 0; i < 6; i++) { // 破成長短不一的布條
    const len = 0.5 + hash2(i, x) * 0.9;
    kit.box(len, 0.19, 0.03, i % 3 === 1 ? C.redOld : color, [top[0] + len / 2 - Math.sin(lean) * (0.4 + i * 0.2), top[1] - 0.25 - i * 0.2, z], [0, 0.15, -0.06 * i]);
  }
}

export function sword(kit, x, z, { lean = 0.1, s = 1 } = {}) {
  const at = (h) => [x + Math.sin(lean) * h * s, Math.cos(lean) * h * s, z];
  kit.box(0.13 * s, 1.3 * s, 0.04, C.iron, at(0.6), [0, 0, -lean]);
  kit.box(0.42 * s, 0.08 * s, 0.12, C.bronze, at(1.28), [0, 0, -lean]);
  kit.cyl(0.045 * s, 0.045 * s, 0.4 * s, C.redOld, at(1.5), [0, 0, -lean], 6);
}

// 青銅方鼎：四足、獸面、雙耳，鼎中有火光
export function ding(kit, s = 1) {
  for (const x of [-0.7, 0.7]) for (const z of [-0.45, 0.45]) kit.cyl(0.15 * s, 0.11 * s, 0.95 * s, C.bronzeDark, [x * s, 0.47 * s, z * s], [0, 0, 0], 8);
  kit.box(2.0 * s, 1.05 * s, 1.4 * s, C.bronze, [0, 1.42 * s, 0]);
  kit.box(2.25 * s, 0.18 * s, 1.6 * s, C.bronzeDark, [0, 2.0 * s, 0]);
  for (const k of [-1, 1]) {
    kit.box(0.14 * s, 0.6 * s, 0.7 * s, C.bronze, [k * 0.95 * s, 2.35 * s, 0]);
    // 獸面：眼、捲角
    kit.add(sphere(0.13 * s), C.gold, [k * 0.35 * s, 1.5 * s, 0.72 * s]);
    kit.tube([[k * 0.18 * s, 1.72 * s, 0.74 * s], [k * 0.5 * s, 1.85 * s, 0.76 * s], [k * 0.82 * s, 1.65 * s, 0.76 * s], [k * 0.66 * s, 1.45 * s, 0.76 * s]], 0.06 * s, 0.035 * s, C.gold, 5, 10);
  }
  kit.box(0.12 * s, 0.75 * s, 0.1 * s, C.gold, [0, 1.42 * s, 0.73 * s]);
  kit.box(1.85 * s, 0.06, 1.25 * s, C.glowRed, [0, 2.1 * s, 0], [0, 0, 0], { glow: true });
}

// 鎮墓石獸：前肢撐地、昂首張口，頭上一對大彎角、頸後鬃毛
export function stoneBeast(kit, flip = 1) {
  const c = '#6a6660';
  const f = (x) => x * flip;
  kit.box(2.2, 0.6, 1.5, C.stoneDark, [0, 0.3, 0]);
  kit.tube([[f(-0.75), 0.95, 0], [f(-0.45), 1.35, 0], [f(0.1), 1.8, 0], [f(0.4), 2.3, 0]], 0.62, 0.42, c, 10, 10); // 身軀
  kit.tube([[f(-0.9), 1.0, 0], [f(-1.25), 1.5, 0], [f(-1.0), 2.0, 0], [f(-1.2), 2.4, 0]], 0.2, 0.05, C.stoneMoss, 6, 10); // 尾
  for (const z of [-0.36, 0.36]) {
    kit.tube([[f(0.25), 1.75, z], [f(0.55), 1.2, z * 1.1], [f(0.6), 0.65, z * 1.1]], 0.25, 0.18, c, 8, 7);
    kit.box(0.5, 0.2, 0.36, c, [f(0.72), 0.7, z * 1.1]);
    kit.rock(0.42, c, [f(-0.55), 0.95, z * 1.2], 3);
    kit.tube([[f(0.35), 2.75, z * 0.8], [f(0.1), 3.1, z * 1.9], [f(0.35), 3.55, z * 2.3], [f(0.75), 3.6, z * 1.9]], 0.17, 0.03, C.bronze, 7, 10); // 彎角
    kit.add(sphere(0.09), C.glowRed, [f(0.88), 2.68, z * 0.72], [0, 0, 0], { glow: true });
    for (const t of [0, 1]) kit.add(cone(0.07, 0.26, 5), C.plaster, [f(1.12 - t * 0.22), 2.28, z * 0.7], [Math.PI, 0, 0]);
  }
  kit.rock(0.5, c, [f(0.5), 2.6, 0], 4, 0.9);
  kit.box(0.72, 0.3, 0.62, c, [f(0.95), 2.5, 0], [0, 0, f(0.1)]); // 上顎
  kit.box(0.6, 0.18, 0.54, c, [f(0.85), 2.0, 0], [0, 0, f(-0.3)]); // 下顎
  for (let i = 0; i < 6; i++) kit.add(cone(0.17, 0.5, 5), C.stoneMoss, [f(0.12 - i * 0.16), 2.75 - i * 0.26, 0], [0, 0, f(0.7 + i * 0.12)]);
}

// 古廟大殿：石台、斷柱、塌陷的重簷大頂，門內透出紅光
export function temple(kit) {
  const w = 12;
  for (let i = 0; i < 3; i++) kit.box(w + 3 - i, 0.4, 6 - i * 0.5, i % 2 ? C.stone : C.stoneDark, [0, 0.2 + i * 0.4, 0]);
  kit.box(w - 1, 3.6, 3, C.redOld, [0, 3, -0.8]);
  kit.box(2.6, 2.9, 0.1, C.glowRed, [0, 2.65, 0.74], [0, 0, 0], { glow: true });
  for (let i = 0; i < 6; i++) kit.box(0.09, 2.9, 0.12, C.woodDark, [-1.3 + i * 0.52, 2.65, 0.8]);
  for (const x of [-3.6, 3.6]) window3(kit, 2.2, 1.5, [x, 2.9, 0.74], '#a83818');
  for (let i = 0; i < 6; i++) {
    const x = -w / 2 + 0.6 + i * ((w - 1.2) / 5);
    const h = i === 4 ? 1.9 : 3.7;
    kit.cyl(0.24, 0.27, h, C.redOld, [x, 1.2 + h / 2, 1.7], [0, 0, 0], 10);
    kit.cyl(0.4, 0.45, 0.25, C.stone, [x, 1.3, 1.7], [0, 0, 0], 10);
  }
  kit.box(w, 0.4, 0.3, C.woodDark, [0, 4.85, 1.7]);
  kit.box(3, 0.9, 0.16, C.woodDark, [0, 4.75, 1.95]);
  kit.box(2.7, 0.62, 0.06, C.bronze, [0, 4.75, 2.05]);
  kit.roof(w + 2.4, 7.4, 1.3, C.tileDark, [0, 5.0, 0], { curl: 0.7 });
  kit.box(w - 3, 1.1, 2.6, C.redOld, [0, 6.6, -0.3]);
  kit.roof(w, 6, 2.2, C.tileDark, [0, 7.1, -0.2], { curl: 0.95, ridge: C.bronzeDark });
  for (const s of [-1, 1]) kit.tube([[s * 5.4, 9.5, -0.2], [s * 6, 10.1, -0.2], [s * 5.6, 10.7, -0.2], [s * 5.1, 10.4, -0.2]], 0.24, 0.07, C.bronze, 6, 10); // 鴟吻
}
