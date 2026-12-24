// ===== 坑洞的位置與地勢：坑緣輪廓、坑後方升到坑緣的緩坡。地坪、佈景、樹木、溪流都用同一份高度 =====
import * as THREE from 'three';

export const FLOOR_Y = 0.4; // 遠景地坪高度（可玩地面約 y = 3）
export const RIM_Z = -1.45; // 坑後緣的前後位置（可玩地面後緣）
const RIM_DROP = 0.35; // 坑後緣比兩側可玩地面低一點：看得出是另一側的斷口，不會像路面延續
const RIM_ROUGH = 0.15; // 坑緣高低起伏
const BANK_SLOPE = 0.235; // 緩坡比視線（約 0.288）平緩，坑緣後方才露得出地面，景物有地方站
const BANK_SIDE = 4; // 緩坡左右各多伸幾格（藏在土坡後）
const BANK_FADE = 8; // 再往外逐漸降回地坪

// 每一欄的地面頂端列（沒有地面為 -1）
export function columnTops() {
  const tops = [];
  for (let tx = 0; tx < level.width; tx++) {
    let top = -1;
    for (let ty = 0; ty < LH; ty++) if (level.grid[ty][tx] === '#') { top = ty; break; }
    tops.push(top);
  }
  return tops;
}

let cache = null;
// 所有坑洞 { x0, x1, rim }：x0～x1 是坑口左右緣、rim 是坑後緣平均高度。固定地形不會變，只算一次
export function pits() {
  if (cache) return cache;
  const tops = columnTops();
  cache = [];
  for (let x = 1; x < level.width; x++) {
    if (tops[x] >= 0 || tops[x - 1] < 0) continue;
    let end = x;
    while (end < level.width && tops[end] < 0) end++;
    if (end < level.width) cache.push({ x0: x, x1: end, rim: Math.min(LH - tops[x - 1], LH - tops[end]) - RIM_DROP });
  }
  return cache;
}

export const nearPit = (x, margin = 0) => pits().some((p) => x > p.x0 - margin && x < p.x1 + margin);

// 溪水從這裡落入深淵（關卡第三個坑），坑緣有個缺口
export const FALL = { x: 65.3, half: 1.05 };
const NOTCH = 0.14;

// 坑緣起伏：崩落的土石，不規則但不低於平均太多（太低會和土坡前緣連成一線，看似平地）
export function rimOffset(x) {
  const i = Math.floor(x * 2);
  const k = x * 2 - i;
  const at = (n) => (hash2(n, 311) - 0.5) * 2 * RIM_ROUGH;
  const notch = NOTCH * (1 - THREE.MathUtils.smoothstep(Math.abs(x - FALL.x), FALL.half, FALL.half + 0.5));
  return THREE.MathUtils.lerp(at(i), at(i + 1), k) * (notch > 0 ? 0.3 : 1) - notch;
}

// 地坪在 (x, z) 的高度：坑後方緩緩升到坑緣，其他地方就是平坦地坪
export function bankY(x, z) {
  let y = FLOOR_Y;
  for (const p of pits()) {
    const out = Math.max(p.x0 - x, x - p.x1, 0);
    if (out > BANK_SIDE + BANK_FADE) continue;
    const k = 1 - THREE.MathUtils.smoothstep(out, BANK_SIDE, BANK_SIDE + BANK_FADE);
    const top = p.rim - BANK_SLOPE * Math.max(0, RIM_Z - z);
    y = Math.max(y, FLOOR_Y + (top - FLOOR_Y) * k);
  }
  return y;
}
// 加上坑緣崩落起伏的實際地面（只影響坑緣後方約兩格）
const EDGE_DEPTH = 2;
export function groundAt(x, z) {
  const near = Math.max(0, 1 - Math.max(0, RIM_Z - z) / EDGE_DEPTH);
  return bankY(x, z) + (near > 0 && nearPit(x, 1) ? rimOffset(x) * near : 0);
}
export const BANK_REACH = { side: BANK_SIDE + BANK_FADE, back: -12 };
