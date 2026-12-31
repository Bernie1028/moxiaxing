// ===== 可以走的地方（取代土坡）：漁村棧橋、斷橋殘樁、渡口石岸、渡船。頂面高度與關卡地面一致 =====
// 頂面一律比下方與背景亮，踩得到的邊緣才清楚；背景裡的木作較暗、較淡。
import * as THREE from 'three';
import { SetKit } from '../../sets/kit.js';
import { WATER_Y } from './river.js';

export const DECK_Y = 3; // 可走地面的高度
export const D = {
  sand: '#8b989b', wharf: '#303b45',
  board: ['#a3978a', '#95897d', '#aea294', '#8c8177'], beam: '#54483f', post: '#463c36', rope: '#b9a57c',
  slab: ['#8b979e', '#7f8b93', '#96a1a6'], stone: '#65737c', stoneDark: '#4b5861', moss: '#61756f',
  hull: '#5b463a', hullDark: '#3b302b', trim: '#9a8468', sail: '#7d8994', sailDark: '#737f8a', batten: '#6e6558', mat: '#a09a84',
};
const FRONT = 0.62;
const BACK = -1.55;
const BED = -0.6; // 樁柱插到水面下多深

// 橫鋪的甲板：一格兩塊板，長短、深淺不一
function boards(kit, x0, x1, { y = DECK_Y, front = FRONT, back = BACK, thick = 0.16 } = {}) {
  const n = (x1 - x0) * 2;
  for (let i = 0; i < n; i++) {
    const out = hash2(i, x0) * 0.1;
    kit.box(0.47, thick, front - back + out, D.board[Math.floor(hash2(x0, i) * 4)], [x0 + i / 2 + 0.25, y - thick / 2, (front + back) / 2 + out / 2]);
  }
}

// 漁村棧橋：木板、縱樑、成對的樁柱與斜撐
function pier(kit, x0, x1, y = DECK_Y) {
  boards(kit, x0, x1, { y });
  for (const z of [0.42, -1.3]) kit.box(x1 - x0, 0.26, 0.2, D.beam, [(x0 + x1) / 2, y - 0.31, z]);
  const n = Math.max(1, Math.round((x1 - x0) / 3.6));
  for (let i = 0; i <= n; i++) {
    const x = x0 + 0.3 + ((x1 - x0 - 0.6) * i) / n;
    kit.beam([x, BED, 0.5], [x + (hash2(i, 3) - 0.5) * 0.12, y - 0.1, 0.46], 0.15, D.post, 8);
    kit.beam([x, BED, -1.35], [x, y - 0.1, -1.35], 0.15, D.post, 8);
    if (i < n) kit.beam([x, WATER_Y - 0.2, 0.36], [x + 1.7, DECK_Y - 0.4, 0.36], 0.06, D.beam);
    kit.lathe([[0.17, 0], [0.19, 0.05], [0.17, 0.1]], D.rope, [x, DECK_Y - 0.75, 0.5], 8); // 綁繩
  }
}

// 棧橋上加高的平台（底下的樁柱由 pier 蓋）：正面釘滿直板，看得出是實心的，箭射不過去
function raisedPier(kit, x0, x1, y) {
  boards(kit, x0, x1, { y });
  const h = y - DECK_Y + 0.1;
  for (let x = x0 + 0.14; x < x1; x += 0.28) kit.box(0.26, h, 0.08, hash2(x * 10, 4) < 0.5 ? D.beam : '#4b4038', [x, y - 0.2 - h / 2, 0.44]);
  for (const x of [x0 + 0.05, x1 - 0.05]) kit.box(0.1, h, 1.8, D.beam, [x, y - 0.2 - h / 2, -0.45]);
  kit.box(x1 - x0, 0.14, 0.12, D.post, [(x0 + x1) / 2, y - 0.2 - h * 0.55, 0.5]);
}

// 淺灘：剛好沒到腳踝的砂石灘，顏色比江水淺，看得出踩得到
function shoal(kit, x0, x1) {
  kit.box(x1 - x0 + 0.6, 0.3, 3.4, D.sand, [(x0 + x1) / 2, WATER_Y - 0.13, 0]);
  for (let i = 0; i < (x1 - x0) * 4; i++) {
    const x = x0 - 0.3 + hash2(i, x0) * (x1 - x0 + 0.6);
    const z = -1.9 + hash2(x0, i) * 4;
    kit.rock(0.16 + hash2(i, 7) * 0.3, i % 3 ? '#93a0a2' : '#7b898e', [x, WATER_Y - 0.02, z], i, z > 0.3 ? 0.5 : 0.3);
  }
}

// 淺灘上可以踩的木樁：頂端釘著平整的亮色木蓋（木蓋由關卡的木板圖塊畫出），和斷橋的殘樁分得開
function stakes(kit, columns) {
  for (const x of columns) {
    for (const [dx, z] of [[-0.24, 0.2], [0.24, 0.2], [0, -0.55]]) kit.beam([x + 0.5 + dx, BED, z], [x + 0.5 + dx, DECK_Y - 0.2, z], 0.17, D.post, 9);
    kit.lathe([[0.42, 0], [0.45, 0.08], [0.42, 0.16]], D.rope, [x + 0.5, DECK_Y - 0.75, -0.05], 12);
  }
}

// 石岸的一段：大石板、砌石側面；y 是頂面高度，往下砌到水裡
export function quay(kit, x0, x1, y = DECK_Y) {
  for (let x = x0; x < x1; x += 2) {
    const w = Math.min(2, x1 - x);
    kit.box(w - 0.04, 0.24, 2.3, D.slab[Math.floor(hash2(x, 5) * 3)], [x + w / 2, y - 0.12, -0.45]);
  }
  for (let row = 0; y - 0.5 - row * 0.54 > 0.7; row++) {
    const cy = y - 0.5 - row * 0.54;
    for (let x = x0 - (row % 2) * 0.7; x < x1; x += 1.4) {
      const left = Math.max(x0, x);
      const right = Math.min(x1, x + 1.4);
      if (right - left < 0.2) continue;
      const wet = cy < WATER_Y + 0.6;
      kit.box(right - left - 0.04, 0.5, 0.5, wet ? D.moss : hash2(x, row) < 0.3 ? D.stoneDark : D.stone, [(left + right) / 2, cy, 0.36 - hash2(row, x) * 0.05]);
    }
  }
  for (const x of [x0 + 0.1, x1 - 0.1]) kit.box(0.2, y - 0.9, 1.9, D.stoneDark, [x, (y + 0.6) / 2, -0.6]); // 兩端的側牆
}

// 石岸後方的埠頭：供建物站立，比可走的石板深一階，前後才分得開
export function wharf(kit, x0, x1, top, back) {
  kit.box(x1 - x0, top - 0.2, -1.6 - back, D.wharf, [(x0 + x1) / 2, top / 2 + 0.1, (back - 1.6) / 2]);
  for (let x = x0 + 3; x < x1; x += 7.5) { // 繫船石樁
    kit.cyl(0.17, 0.2, 0.6, D.stoneDark, [x, top + 0.3, -2.1], [0, 0, 0], 9);
    kit.cyl(0.23, 0.23, 0.12, D.stone, [x, top + 0.6, -2.1], [0, 0, 0], 9);
  }
}

// 渡船：船身下收、船尾竹篷、桅杆與收了一半的硬帆；可走的甲板保持淨空
function ferry(kit, x0, x1) {
  const cx = (x0 + x1) / 2;
  boards(kit, x0, x1, { front: 0.66, back: -2.5 });
  // 船殼：由上往下三道列板，越低越往內收
  [[0.0, 0.42, D.hull], [0.42, 0.5, D.hullDark], [0.92, 0.62, D.hull], [1.5, 0.7, D.hullDark]].forEach(([down, h, color], i) => {
    kit.box(x1 - x0 - i * 0.35, h, 0.3, color, [cx, DECK_Y - 0.14 - down - h / 2, 0.55 - i * 0.12]);
  });
  kit.box(x1 - x0 + 0.1, 0.14, 0.2, D.trim, [cx, DECK_Y - 0.12, 0.74]);
  for (const s of [-1, 1]) { // 船頭、船尾的立板
    const x = s < 0 ? x0 + 0.1 : x1 - 0.1;
    kit.box(0.26, 2.2, 3, D.hullDark, [x, DECK_Y - 1.2, -0.95], [0, 0, s * 0.1]);
  }
  for (let x = x0 + 1; x < x1; x += 2) kit.cyl(0.09, 0.09, 0.12, D.trim, [x, DECK_Y - 0.35, 0.72], [Math.PI / 2, 0, 0], 8);
  // 後側欄杆
  for (let x = x0 + 0.4; x < x1; x += 1.6) kit.box(0.12, 0.8, 0.12, D.hull, [x, DECK_Y + 0.4, -2.4]);
  kit.box(x1 - x0 - 0.4, 0.12, 0.16, D.trim, [cx, DECK_Y + 0.82, -2.4]);
  canopy(kit, x0 + 1.6, x0 + 6.4);
  sailRig(kit, x0 + 14.2);
}

// 竹篷：半圓的篾席船艙
function canopy(kit, x0, x1) {
  const R = 1.35;
  const z = -3.1;
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI;
    kit.box(x1 - x0, 0.1, (R * Math.PI) / n + 0.05, i % 2 ? D.mat : '#928c78', [(x0 + x1) / 2, DECK_Y + 0.75 + Math.sin(a) * R, z + Math.cos(a) * R], [Math.PI / 2 - a, 0, 0]);
  }
  for (const x of [x0, (x0 + x1) / 2, x1]) kit.tube([[x, DECK_Y, z + R], [x, DECK_Y + 0.75, z + R], [x, DECK_Y + 0.75 + R * 0.9, z + R * 0.45], [x, DECK_Y + 0.8 + R, z]], 0.06, 0.06, D.hullDark, 6, 12);
  kit.box(x1 - x0, 0.7, 0.08, D.hullDark, [(x0 + x1) / 2, DECK_Y + 0.35, z + R - 0.05]);
}

// 硬帆：一片片帆布夾著竹條，下緣高過人頭，比夜空亮一階，襯托甲板上的人影
function sailRig(kit, mastX) {
  const z = -2.1;
  kit.beam([mastX, DECK_Y - 0.5, z], [mastX, 14.5, z], 0.17, D.hullDark, 9);
  const W = 5.6;
  for (let i = 0; i < 6; i++) {
    const y = 7.1 + i * 1.12;
    const w = W - i * 0.32;
    const x = mastX - 1.1 + i * 0.1;
    kit.box(w, 1.02, 0.06, i % 2 ? D.sail : D.sailDark, [x, y + 0.56, z + 0.22], [0.05, 0, 0.035]);
    kit.box(w + 0.35, 0.09, 0.12, D.batten, [x, y, z + 0.28], [0, 0, 0.035]);
    kit.beam([x + w / 2, y, z + 0.28], [mastX + 5.6, DECK_Y + 0.8, z - 0.2], 0.018, D.rope, 4);
  }
  kit.box(W - 1.7, 0.12, 0.14, D.batten, [mastX - 0.5, 7.1 + 6 * 1.12, z + 0.28], [0, 0, 0.035]);
}

// 斷橋：殘存的橋樁與垂落的橋板；斷樁頂端都低於水面附近，不會像落腳點
function brokenBridge(kit, x0, x1) {
  for (const [a, b] of [[69, 72], [80, 83]]) { // 還站得住的兩段橋面，下面有樁
    for (const x of [a + 0.4, b - 0.4]) {
      kit.beam([x, BED, 0.2], [x, 4.75, 0.2], 0.14, D.post, 8);
      kit.beam([x, BED, -0.75], [x, 4.75, -0.75], 0.14, D.post, 8);
    }
    kit.beam([a + 0.4, 1.5, 0.22], [b - 0.4, 4.3, 0.22], 0.06, D.beam);
    kit.box(b - a, 0.2, 0.18, D.beam, [(a + b) / 2, 4.65, 0.3]);
  }
  [[67.8, 0.25, 1.9], [73.6, -0.2, 1.6], [75.8, 0.4, 1.45], [78.2, -0.12, 1.75], [83.9, 0.3, 1.85]].forEach(([x, lean, top], i) => {
    for (const z of [0.15, -0.9]) kit.beam([x, BED, z], [x + lean, top - (z < 0 ? 0.25 : 0), z], 0.13, D.post, 7);
    if (i % 2 === 0) kit.box(1.5, 0.1, 0.4, D.beam, [x + 0.3, top - 0.75, 0.2], [0.2, 0.3, lean + 0.5]);
  });
  // 兩岸的斷口：參差的橋板
  for (const [x, dir] of [[x0, 1], [x1, -1]]) for (let i = 0; i < 4; i++) kit.box(0.5 + hash2(i, x) * 0.5, 0.1, 0.36, D.beam, [x + dir * 0.2, DECK_Y - 0.25, 0.4 - i * 0.5], [0, 0, dir * -(0.35 + hash2(x, i) * 0.4)]);
}

// 魚棚：撐著漁村上路的木棧板，棚下掛漁網與魚乾，不擋住地面的人影
function netShed(kit, x0, x1, top) {
  const z = -1.15;
  const n = Math.max(1, Math.round((x1 - x0) / 4));
  for (let i = 0; i <= n; i++) {
    const x = x0 + 0.25 + ((x1 - x0 - 0.5) * i) / n;
    kit.beam([x, DECK_Y - 0.1, z], [x, top - 0.25, z], 0.11, D.post, 8);
    kit.beam([x, top - 1.1, z], [x, top - 0.3, 0.2], 0.06, D.beam);
  }
  kit.box(x1 - x0, 0.18, 0.16, D.beam, [(x0 + x1) / 2, top - 0.4, z]);
}

function hangings(kit, x0, x1, top) {
  const z = -1.3;
  kit.beam([x0, top - 0.95, z], [x1, top - 0.95, z], 0.03, D.rope, 5);
  for (let x = x0 + 0.5; x < x1; x += 0.55) {
    if (hash2(x * 10, 6) < 0.25) continue;
    kit.add(fish(), hash2(x * 10, 7) < 0.5 ? '#8fa0a8' : '#a5b0b2', [x, top - 1.3, z], [0, hash2(x, 8) * 0.6, 0]);
  }
}

// 魚乾：扁長的身體，頭朝上掛著
function fish() {
  const g = new THREE.SphereGeometry(0.13, 8, 6);
  g.scale(0.75, 2.1, 0.35);
  return g;
}

export function createDecks(group) {
  // 每段各自一組，離開畫面就不畫
  const build = (fn) => { const kit = new SetKit(); fn(kit); group.add(kit.build()); };
  build((k) => { pier(k, 30, 38); raisedPier(k, 33, 34, DECK_Y + 1); raisedPier(k, 34, 38, DECK_Y + 2); });
  build((k) => shoal(k, 38, 41));
  build((k) => pier(k, 41, 53));
  build((k) => pier(k, 53, 67));
  build((k) => { netShed(k, 48, 52, 6); netShed(k, 53, 65, 9); hangings(k, 61.2, 64.6, 9); });
  build((k) => brokenBridge(k, 67, 85));
  build((k) => { quay(k, 85, 103); wharf(k, 85, 103, 2.65, -13); });
  build((k) => ferry(k, 120, 140));
  build((k) => { shoal(k, 152, 158); stakes(k, [153, 155]); });
  return {};
}
