// ===== 地勢：一關的地形資料與查詢（地面高度、坑洞、溪流、所在段落、佈景佔地） =====
// 只有計算，不建立任何 3D 物件。地形、佈景、樹木、溪流都查同一份，彼此不必互相認識。
import * as THREE from 'three';
import { createCourse } from './sets/course.js';

export const FLOOR_Y = 0.4; // 遠景地坪高度（可玩地面約 y = 3）
export const RIM_Z = -1.45; // 坑後緣的前後位置（可玩地面後緣）
const RIM_DROP = 0.35; // 坑後緣比兩側可玩地面低一點：看得出是另一側的斷口，不會像路面延續
const RIM_ROUGH = 0.15; // 坑緣高低起伏
const NOTCH = 0.14; // 溪水落下處的坑緣缺口深度
const BANK_SLOPE = 0.235; // 緩坡比視線（約 0.288）平緩，坑緣後方才露得出地面，景物有地方站
const BANK_SIDE = 4; // 緩坡左右各多伸幾格（藏在土坡後）
const BANK_FADE = 8; // 再往外逐漸降回地坪
export const BANK_REACH = { side: BANK_SIDE + BANK_FADE, back: -12 };
const EDGE_DEPTH = 2; // 坑緣崩落起伏只影響後方約兩格
const PIT_BACKDROP_Z = -12; // 坑洞上方是平台與銅錢的路線，後面的樹往後推，背景才素淨
const SET_CLEARANCE = 5; // 樹退到佈景後方多遠

// 每一欄的地面頂端列（沒有地面為 null；往上爬的關卡會有負數列）
// decks：這些範圍由景色自己蓋（棧橋、石岸、船），不畫成土坡
function columnTops({ width, top, grid }, decks) {
  const rows = rowNumbers(top);
  const built = (tx) => decks.some((d) => tx >= d.from && tx <= d.to);
  return Array.from({ length: width }, (_, tx) => (built(tx) ? null : rows.find((ty) => grid[ty][tx] === '#') ?? null));
}

// 所有坑洞 { x0, x1, rim }：x0～x1 是坑口左右緣、rim 是坑後緣平均高度
function findPits(tops) {
  const pits = [];
  for (let x = 1; x < tops.length; x++) {
    if (tops[x] !== null || tops[x - 1] === null) continue;
    const end = tops.findIndex((top, i) => i > x && top !== null);
    if (end > 0) pits.push({ x0: x, x1: end, rim: Math.min(LH - tops[x - 1], LH - tops[end]) - RIM_DROP });
  }
  return pits;
}

// 樹木要避開的佔地（樹在建築前方會擋住建築、在內部會穿模）
const footprints = (sets, pits) => [
  ...sets.map(({ x, z, half }) => ({ x0: x - half - 1, x1: x + half + 1, z })),
  ...pits.map((p) => ({ x0: p.x0 - 1, x1: p.x1 + 1, z: PIT_BACKDROP_Z })),
];

export function createLand(level, scene) {
  const tops = columnTops(level, scene.decks || []);
  const pits = findPits(tops);
  const course = scene.stream ? createCourse(scene.stream, RIM_Z) : null;
  const blocked = footprints(scene.sets, pits);
  const { zones } = scene;

  const zoneIndexAt = (x) => {
    const i = zones.findIndex((z) => x >= z.from && x < z.to);
    return i < 0 ? (x < zones[0].from ? 0 : zones.length - 1) : i;
  };
  const nearPit = (x, margin = 0) => pits.some((p) => x > p.x0 - margin && x < p.x1 + margin);

  // 溪水落入深淵處的缺口
  const notchAt = (x) => {
    if (!course) return 0;
    const { fall } = course;
    return NOTCH * (1 - THREE.MathUtils.smoothstep(Math.abs(x - fall.x), fall.half, fall.half + 0.5));
  };

  // 坑緣起伏：崩落的土石，不規則但不低於平均太多（太低會和土坡前緣連成一線，看似平地）
  function rimOffset(x) {
    const i = Math.floor(x * 2);
    const k = x * 2 - i;
    const at = (n) => (hash2(n, 311) - 0.5) * 2 * RIM_ROUGH;
    const notch = notchAt(x);
    return THREE.MathUtils.lerp(at(i), at(i + 1), k) * (notch > 0 ? 0.3 : 1) - notch;
  }

  // 地坪在 (x, z) 的高度：坑後方緩緩升到坑緣，其他地方就是平坦地坪
  function bankY(x, z) {
    let y = FLOOR_Y;
    if (scene.water) return y; // 臨水的關卡：坑裡是江水，後方沒有緩坡
    for (const p of pits) {
      const out = Math.max(p.x0 - x, x - p.x1, 0);
      if (out > BANK_SIDE + BANK_FADE) continue;
      const k = 1 - THREE.MathUtils.smoothstep(out, BANK_SIDE, BANK_SIDE + BANK_FADE);
      const top = p.rim - BANK_SLOPE * Math.max(0, RIM_Z - z);
      y = Math.max(y, FLOOR_Y + (top - FLOOR_Y) * k);
    }
    return y;
  }

  // 加上坑緣崩落起伏的實際地面
  function groundAt(x, z) {
    const near = Math.max(0, 1 - Math.max(0, RIM_Z - z) / EDGE_DEPTH);
    return bankY(x, z) + (near > 0 && nearPit(x, 1) ? rimOffset(x) * near : 0);
  }

  // 種在 (x, z) 的樹若擋到佈景或坑口，要退到多後面
  function behindSets(x, z, margin = 0) {
    const hit = blocked.filter((f) => x > f.x0 - margin && x < f.x1 + margin);
    return hit.length ? Math.min(z, ...hit.map((f) => f.z - SET_CLEARANCE)) : z;
  }

  return {
    width: level.width,
    tops,
    pits,
    course,
    zoneAt: (x) => zones[zoneIndexAt(x)],
    nearPit,
    rimOffset,
    bankY,
    groundAt,
    behindSets,
    inStream: (x, z, margin = 1) => !!course && course.contains(x, z, margin),
  };
}
