// ===== 第一章五個坑洞的來由：沖垮的田埂、溪谷裂口、主河谷、驛道塌方、地裂 =====
import * as THREE from 'three';

// 各坑的來由（依關卡順序）：rim 坑緣土色、rock 岩面色；兩個顏色表示由左往右漸變
export const CHASMS = [
  { rim: ['#7a4e30'], rock: ['#7c5236'], build: washedField },
  { rim: ['#6e6250'], rock: ['#756c5e'], strata: true, build: brokenGorge },
  { rim: ['#66665a'], rock: ['#64706e'], strata: true, build: riverCliff },
  { rim: ['#745838'], rock: ['#7a5c3e'], build: collapsedRoad },
  { rim: ['#5e6a3a', '#5a4038'], rock: ['#66703e', '#6c4638'], build: earthRift },
];

// 一、農田：雨水沖垮的田埂，露出樹根
function washedField(paint, p) {
  [[0.35, 0.7, 0.16], [1.1, 1.1, -0.14], [1.75, 0.55, 0.12], [2.6, 0.95, -0.2]].forEach(([dx, len, sway]) => paint.root(p.x0 + dx, paint.rimAt(p, p.x0 + dx), len, '#8a6440', sway));
}

// 二、溪谷裂口：崩落的橋石卡在岩壁上，殘存棧道的木樁往下沒入黑暗
const TRESTLE_TOP = 5.72; // 木棧板底面
function brokenGorge(paint, p) {
  [[0.9, 1.0, 0.3], [3.6, 0.8, -0.4], [4.3, 1.35, 0.7]].forEach(([dx, down, rot], i) => paint.piece(new THREE.BoxGeometry(0.62, 0.36, 0.5), i % 2 ? '#5e6450' : '#6a665c', [p.x0 + dx, p.rim - down, -0.98], [0.3, rot, rot]));
  for (const [dx, lean] of [[1.25, 0.03], [3.75, -0.04]]) {
    const h = TRESTLE_TOP + 1;
    paint.piece(new THREE.CylinderGeometry(0.075, 0.095, h, 6), '#8a6240', [p.x0 + dx, TRESTLE_TOP - h / 2, -0.62], [0, 0, lean]);
  }
}

// 三、主河谷：瀑布兩側的濕岩（瀑布在 sets/stream.js）
function riverCliff(paint, p) {
  [[1.05, 0.25, 0.42], [3.55, 0.3, 0.46], [6.4, 0.45, 0.4]].forEach(([dx, down, r], i) => {
    const rock = new THREE.IcosahedronGeometry(r, 1);
    rock.scale(1, 0.75, 0.55);
    paint.piece(rock, i === 1 ? '#5c6660' : '#525c5c', [p.x0 + dx, p.rim - down, -1.08], [0.2, i, 0.3 * i]);
  });
}

// 四、驛道塌方：路樁斷在坑緣，半埋的車輪掛在岩壁深處
function collapsedRoad(paint, p) {
  [[0.7, 0.5, 0.35], [2.2, 0.62, -0.5], [4.1, 0.45, 0.62]].forEach(([dx, h, lean]) => paint.piece(new THREE.CylinderGeometry(0.07, 0.09, h * 1.7, 6), '#6e4e32', [p.x0 + dx, p.rim - 0.42, -0.9], [0.5, 0, lean]));
  const [wx, wy] = [p.x0 + 3.2, p.rim - 1.1];
  paint.piece(new THREE.TorusGeometry(0.42, 0.055, 5, 14), '#7a5636', [wx, wy, -0.8], [0.25, 0.2, 0]);
  for (let i = 0; i < 3; i++) paint.piece(new THREE.BoxGeometry(0.8, 0.05, 0.05), '#6a4a30', [wx, wy, -0.8], [0.25, 0.2, (i * Math.PI) / 3]);
}

// 五、地裂：左邊還是竹海（竹根垂掛），右邊已是焦土（燒黑的斷木）
function earthRift(paint, p) {
  [[0.3, 0.8, 0.14], [0.9, 1.2, -0.12], [1.6, 0.6, 0.18], [2.5, 1.0, 0.1], [3.4, 0.7, -0.16]].forEach(([dx, len, sway]) => paint.root(p.x0 + dx, paint.rimAt(p, p.x0 + dx), len, '#8a8a50', sway, 0.035));
  [[6.3, 0.55, 0.9], [8.0, 0.75, -0.7]].forEach(([dx, down, lean]) => paint.piece(new THREE.CylinderGeometry(0.09, 0.13, 1.3, 6), '#3a2a26', [p.x0 + dx, p.rim - down, -0.92], [0.35, 0, lean]));
}
