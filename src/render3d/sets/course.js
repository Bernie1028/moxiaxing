// ===== 溪流的河道形狀：中線、寬度、瀑布落點（只有計算；水面網格在 stream.js） =====
import * as THREE from 'three';

const FAR_Z = -52; // 源頭在多遠的地方
// 靠近坑洞時河道收窄、對準坑緣的缺口（z 從 GORGE[0] 到 GORGE[1] 之間過渡）
const GORGE = [-11, -2.5];
const narrow = (z) => THREE.MathUtils.smoothstep(z, GORGE[0], GORGE[1]);

// x：河道位置、width：寬度、fall：落入坑洞的位置 { x, half }；nearZ：坑後緣
export function createCourse({ x, width, fall }, nearZ) {
  const depthOf = (z) => (z - nearZ) / (FAR_Z - nearZ);
  // 河道中線隨深度左右蜿蜒；遠處略窄
  const center = (z) => {
    const d = depthOf(z);
    return THREE.MathUtils.lerp(x + Math.sin(d * 5.2) * 6 * d - d * 9, fall.x, narrow(z));
  };
  const halfWidth = (z) => {
    const d = depthOf(z);
    return THREE.MathUtils.lerp((width / 2) * (1 - d * 0.25 + Math.sin(d * 17) * 0.08), fall.half, narrow(z));
  };
  const contains = (px, z, margin) => z <= nearZ && z >= FAR_Z && Math.abs(px - center(z)) < halfWidth(z) + margin;
  return { nearZ, farZ: FAR_Z, fall, depthOf, center, halfWidth, contains };
}
