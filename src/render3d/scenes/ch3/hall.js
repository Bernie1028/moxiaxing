// ===== 糧倉的殼：後牆、立柱、樑架、高窗與斜進來的月光、頭尾兩道山牆與倉門 =====
import * as THREE from 'three';
import { SetKit } from '../../sets/kit.js';
import { makeCanvas, smoothTexture } from '../../util.js';
import { FLOOR_Y, INDOOR, W, WALL_Z } from './floors.js';

const BAY = 7; // 每隔幾格一根柱子
const TOP = 17; // 牆頂
const PLANK_W = 1;
const WOOD = ['#4b3c30', '#43362b', '#524336', '#3d3128'];
const PLASTER = ['#7d705d', '#75695a'];
const POST = '#392c22';
const RAIL = '#33281f';
const LOFT = '#15100d'; // 屋頂裡的樑：幾乎沒入黑暗，不和踩得到的橫樑混淆
const OFFICE = { from: 98, to: 124 }; // 帳房：抹灰牆
const WINDOW = { y: 9.4, w: 2.2, h: 1.5 };
const MOON = new THREE.Color('#7f9fd8').multiplyScalar(0.75);
const inOffice = (x) => x >= OFFICE.from && x < OFFICE.to;

// 一個開間的後牆：木板或抹灰，加上柱、橫樑與雀替
function bay(kit, x) {
  const w = Math.min(BAY, INDOOR.to + 1 - x);
  const h = TOP - FLOOR_Y;
  if (inOffice(x)) {
    kit.box(w, h, 0.2, PLASTER[(x / BAY) % 2 | 0], [x + w / 2, FLOOR_Y + h / 2, WALL_Z]);
    kit.box(w, 1.5, 0.12, WOOD[0], [x + w / 2, FLOOR_Y + 0.75, WALL_Z + 0.14]); // 牆裙
  } else {
    for (let i = 0; i < w / PLANK_W; i++) kit.box(PLANK_W - 0.03, h, 0.2, WOOD[Math.floor(hash2(x, i) * 4)], [x + (i + 0.5) * PLANK_W, FLOOR_Y + h / 2, WALL_Z - hash2(i, x) * 0.05]);
  }
  const z = WALL_Z + 0.45;
  kit.cyl(0.27, 0.3, h, POST, [x, FLOOR_Y + h / 2, z], [0, 0, 0], 12);
  kit.cyl(0.42, 0.46, 0.3, W.brick[0], [x, FLOOR_Y + 0.12, z], [0, 0, 0], 12);
  for (const y of [7.2, 12.2]) kit.box(w, 0.36, 0.3, RAIL, [x + w / 2, y, WALL_Z + 0.25]);
  for (const s of [-1, 1]) kit.beam([x, 11.1, z], [x + s * 1, 12.05, z], 0.1, POST, 6);
  // 橫過房間的大樑與短柱，爬到高處才看得見
  kit.box(0.42, 0.5, 3, LOFT, [x, 15, WALL_Z + 1.5]);
  kit.box(w, 0.34, 0.34, LOFT, [x + w / 2, 15.4, WALL_Z + 2]);
}

function windowFrame(kit, x) {
  const { y, w, h } = WINDOW;
  const z = WALL_Z + 0.16;
  kit.box(w, h, 0.05, MOON, [x, y, z], [0, 0, 0], { glow: true });
  for (const s of [-1, 1]) {
    kit.box(w + 0.3, 0.16, 0.2, RAIL, [x, y + s * (h / 2 + 0.04), z + 0.05]);
    kit.box(0.16, h, 0.2, RAIL, [x + s * (w / 2 + 0.04), y, z + 0.05]);
  }
  for (let i = 1; i < 9; i++) kit.box(0.1, h, 0.1, RAIL, [x - w / 2 + (w * i) / 9, y, z + 0.05]); // 直櫺窗
}

function shaftTexture() {
  const { c, ctx } = makeCanvas(128, 128);
  for (let i = 0; i < 9; i++) { // 被窗櫺切成一道一道
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(4 + i * 13.5, 0, 10, 128);
  }
  return smoothTexture(c);
}

// 月光：從高窗斜斜落到地上的淡藍光片
function moonShafts(group, xs) {
  const mat = new THREE.MeshBasicMaterial({ map: shaftTexture(), color: '#86a0d8', transparent: true, opacity: 0.13, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const { y, w, h } = WINDOW;
  const geo = new THREE.BufferGeometry(); // 上緣貼著窗，下緣往右前方落地
  const end = { x: 2.6, y: FLOOR_Y - y, z: 3.6 };
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, h / 2, 0.2, w / 2, h / 2, 0.2, -w / 2 + end.x, end.y, end.z, w / 2 + end.x + 0.6, end.y, end.z], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2));
  geo.setIndex([0, 2, 1, 1, 2, 3]);
  for (const x of xs) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, WALL_Z);
    group.add(m);
  }
}

// 山牆：房子被剖開的斷面，走道的前半敞開；屋簷往外挑
function gable(kit, x, side) {
  const h = TOP - FLOOR_Y;
  const depth = -1.75 - WALL_Z;
  kit.box(0.5, h, depth, '#4a4138', [x, FLOOR_Y + h / 2, WALL_Z + depth / 2]);
  kit.box(0.62, h, 0.34, POST, [x, FLOOR_Y + h / 2, -1.75]);
  kit.box(0.66, 0.5, 3.4, POST, [x, 11.6, -0.6]); // 門楣
  kit.box(0.5, 6, 3, LOFT, [x, 14.8, -0.6]);
  for (let i = 0; i < 12; i++) kit.box(3.4, 0.14, 0.5, i % 2 ? '#262a32' : '#2e333c', [x + side * 1.2, 12.5 - 0.02 * i, 0.9 - i * 0.55], [0, 0, -side * 0.34]); // 挑簷
}

// 倉門：兩扇包鐵大門往外敞開
function gate(kit, x, side) {
  for (const z of [-1.95, 1.1]) {
    if (z > 0) continue; // 靠鏡頭的那扇略去，才看得到走道
    kit.box(2.6, 7.4, 0.2, '#37291e', [x + side * 1.45, FLOOR_Y + 3.7, z], [0, side * 0.16, 0]);
    for (const y of [4.2, 6.6, 9]) {
      kit.box(2.5, 0.26, 0.26, W.iron, [x + side * 1.45, y, z], [0, side * 0.16, 0]);
      for (let i = 0; i < 6; i++) kit.add(new THREE.SphereGeometry(0.075, 8, 6), '#77707a', [x + side * (0.42 + i * 0.41), y, z + 0.17 - (0.42 + i * 0.41 - 1.45) * 0.16]);
    }
  }
}

export function createHall(group) {
  const windows = [];
  for (let x = INDOOR.from; x <= INDOOR.to; x += BAY * 3) {
    const kit = new SetKit();
    for (let b = x; b < x + BAY * 3 && b <= INDOOR.to; b += BAY) {
      bay(kit, b);
      const hidden = b + BAY / 2 > 122 && b < 150; // 藏糧段的窗被糧袋堵住了
      if ((b - INDOOR.from) % (BAY * 2) === 0 && !hidden) {
        windowFrame(kit, b + BAY / 2);
        windows.push(b + BAY / 2);
      }
    }
    group.add(kit.build());
  }
  moonShafts(group, windows);
  const ends = new SetKit();
  gable(ends, INDOOR.from, -1);
  gate(ends, INDOOR.from, -1);
  gable(ends, INDOOR.to + 1, 1);
  gate(ends, INDOOR.to + 1, 1);
  group.add(ends.build());
  return {};
}
