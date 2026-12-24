// ===== 六段專屬佈景：依關卡位置擺放建築與殘骸；都在可玩平面後方，不影響碰撞 =====
import * as THREE from 'three';
import { SetKit } from './kit.js';
import * as P from './pieces.js';
import { createStream } from './stream.js';
import { bankY, pits } from '../pits.js';

const HAZE = { color: '#c8a088', mix: 0.1 };
const HAZE_PIT = { color: '#c0a090', mix: 0.55 }; // 坑洞後方看得到的斷橋：放遠、染淡，不會被當成可以踩的落腳點
const HAZE_ARENA = { color: '#8a5450', mix: 0.42 }; // 魔王場地後方染得更淡，饕餮與招式才看得清楚

// 每組佈景：x／z 位置、ry 轉向、half 佔地半寬（樹木會避開），build 用部件庫組裝。
// 座標 x 以格為單位；y 從當地地面起算（可玩地面比地坪高約 2.6 格，矮物件要放遠一點才看得到）。
// 坑洞附近的擺放規則：坑後不放底部會被坑緣切到的東西；平台路線後方不放直柱、平頂或與平台同色的物件；
// 佈景比可玩平面遠，畫面上會往鏡頭中心靠，x 在坑外也可能滑進坑口，起跳前與落地後都要看一次
const SETS = [
  // 一、楓林農舍
  { x: 3.5, z: -7.5, ry: 0.1, half: 4.5, build: (k) => P.paifang(k) },
  { x: 14.5, z: -10, ry: -0.18, half: 5, s: 1.15, light: [0, 2.2, 2.4], build: (k) => { P.farmhouse(k); P.fence(k, -6.5, -3.4, 2.4); P.haystack(k, 5, 0.6, 1.2); } },
  { x: 21.8, z: -12, half: 3, s: 1.2, build: (k) => { P.scarecrow(k, 0, 0); P.fence(k, -3, 0.7, 1.6, { broken: true }); } },
  { x: 33.5, z: -11.5, ry: 0.16, half: 5, s: 1.15, light: [0, 2.2, 2.4], build: (k) => { P.farmhouse(k, 4.4); } },
  { x: 42, z: -8, ry: -0.2, half: 2.5, s: 1.3, build: (k) => { P.cart(k); P.jar(k, -2, 0.2, 1.1); } },
  // 二、溪谷斷橋
  { x: 61.4, z: -14, ry: 0.12, haze: HAZE_PIT, half: 8, s: 1.55, build: (k) => P.archBridge(k) },
  // 三、驛站小鎮
  { x: 80, z: -9.5, ry: 0.06, half: 5.5, s: 1.1, light: [0, 2.4, 3.4], build: (k) => { P.inn(k); } },
  { x: 76.5, z: -5.2, half: 2.5, s: 1.25, build: (k) => P.teaStall(k) },
  { x: 88.6, z: -9, ry: -0.2, half: 4.6, s: 1.15, light: [0, 2.2, 2.4], build: (k) => { P.farmhouse(k, 5); } },
  { x: 86, z: -5, half: 1.5, build: (k) => { k.beam([-5, 0, 0], [-5, 6.6, 0], 0.08, P.C.wood); k.beam([4, 0, 0], [4, 6.6, 0], 0.08, P.C.wood); P.lanternString(k, -5, 4, 6.4, 0, 8); } },
  // 四、竹海山亭
  { x: 104, z: -13, ry: -0.3, half: 2.4, s: 1.3, build: (k) => P.stoneSteps(k, 12) },
  { x: 118.5, z: -9, ry: 0.35, half: 4, s: 1.35, light: [0, 3, 1.2], build: (k) => P.pavilion(k) },
  // 五、荒村古戰場
  { x: 140.5, z: -9, ry: 0.15, half: 4, s: 1.35, build: (k) => P.burntHouse(k) },
  { x: 148, z: -7.5, ry: -0.08, half: 4, s: 1.25, build: (k) => { P.ruinWall(k, 6.5, 3.4, { seed: 2 }); P.cart(k.at(3, 0, 0.8, -0.4), { broken: true }); } },
  { x: 141.5, z: -5.2, half: 1, build: (k) => { P.spearFlag(k, 0, 0, { h: 5.6, lean: 0.16 }); P.spearFlag(k, 1.6, -0.8, { h: 4.6, lean: -0.22, flag: false }); P.spearFlag(k, -3.5, 0.2, { h: 5, lean: -0.1 }); } },
  { x: 150.5, z: -6, half: 1.5, build: (k) => { P.spearFlag(k, 0, 0, { h: 6, lean: -0.12 }); P.spearFlag(k, 1.3, -1, { h: 4.4, lean: 0.3, flag: false }); P.sword(k, -2, 0.6, { lean: 0.2, s: 2.3 }); } },
  // 六、饕餮古廟
  { x: 156.5, z: -8.5, ry: 0.12, half: 4.5, s: 1.3, build: (k) => P.paifang(k, { ruined: true }) },
  { x: 173.5, z: -14, haze: HAZE_ARENA, half: 9, s: 1.18, light: [0, 3.2, 3.6, '#ff5a2a'], build: (k) => P.temple(k) },
  { x: 168.6, z: -10, haze: HAZE_ARENA, ry: 0.1, half: 1.5, s: 1.1, build: (k) => P.ding(k, 1.25) },
  { x: 178.4, z: -10, haze: HAZE_ARENA, ry: -0.1, half: 1.5, s: 1.1, build: (k) => P.ding(k, 1.25) },
  { x: 164.6, z: -8.6, haze: HAZE_ARENA, ry: 0.35, half: 1.2, s: 1.5, build: (k) => P.stoneBeast(k, 1) },
  { x: 182.2, z: -8.6, haze: HAZE_ARENA, ry: -0.35, half: 1.2, s: 1.5, build: (k) => P.stoneBeast(k, -1) },
  { x: 186, z: -5, half: 3, build: (k) => { [[-2.2, 0, 0.14, 2.6], [-0.6, -1.4, -0.2, 2.4], [1.2, 0.2, 0.08, 2.7], [3, -1, 0.25, 2.3]].forEach(([x, z, lean, s]) => P.sword(k, x, z, { lean, s })); } },
];

// 樹木要避開的佔地（樹在建築前方會擋住建築、在內部會穿模）
const FOOTPRINTS = SETS.map(({ x, z, half }) => ({ x0: x - half - 1, x1: x + half + 1, z }));
// 坑洞上方是平台與銅錢的路線，後面的樹也往後推，背景才素淨
const PIT_BACKDROP_Z = -12;
const pitPrints = () => pits().map((p) => ({ x0: p.x0 - 1, x1: p.x1 + 1, z: PIT_BACKDROP_Z }));
export const behindSets = (x, z, margin = 0) => {
  const hit = [...FOOTPRINTS, ...pitPrints()].filter((f) => x > f.x0 - margin && x < f.x1 + margin);
  return hit.length ? Math.min(z, ...hit.map((f) => f.z - 5)) : z;
};

const LIGHT = { color: '#ffb060', intensity: 16, range: 11 };

export function createSets(scene) {
  const root = new THREE.Group();
  const lights = [];
  for (const def of SETS) {
    const kit = new SetKit(def.haze || HAZE);
    def.build(kit);
    const g = kit.build();
    const s = def.s || 1;
    g.position.set(def.x, bankY(def.x, def.z), def.z);
    g.rotation.y = def.ry || 0;
    g.scale.setScalar(s);
    root.add(g);
    if (def.light) {
      const [x, y, z, color = LIGHT.color] = def.light;
      const pos = new THREE.Vector3(x * s, y * s, z * s).applyAxisAngle(new THREE.Vector3(0, 1, 0), def.ry || 0);
      lights.push({ pos: pos.add(g.position), color, intensity: LIGHT.intensity, range: LIGHT.range, phase: def.x });
    }
  }
  root.add(createStream());
  scene.add(root);
  return { lights };
}
