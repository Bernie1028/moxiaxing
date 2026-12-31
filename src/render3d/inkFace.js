// ===== 浮在墨裡的臉：墨潮與擋路的巨手共用 =====
import * as THREE from 'three';

// 沒有五官的臉：蛋形面具，只有眉骨、鼻梁與眼窩的起伏
export function faceGeometry() {
  const geo = new THREE.SphereGeometry(0.6, 40, 32);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i) / 0.6, pos.getY(i) / 0.6, pos.getZ(i) / 0.6];
    const bump = (cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2) - (((y - cy) / ry) ** 2));
    const facing = Math.max(0, z);
    const relief = 0.13 * bump(0, -0.05, 0.13, 0.3) + 0.05 * bump(0, 0.36, 0.5, 0.12) - 0.17 * (bump(-0.33, 0.13, 0.2, 0.13) + bump(0.33, 0.13, 0.2, 0.13)) - 0.05 * bump(0, -0.47, 0.24, 0.07);
    const jaw = y < 0 ? 1 - 0.28 * y * y : 1;
    pos.setXYZ(i, x * 0.46 * jaw, y * 0.68, (z * 0.4 + relief * facing));
  }
  geo.computeVertexNormals();
  // 臉緣、眼窩、嘴的位置染成墨色：從墨裡浮出來，而不是貼上去
  const color = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i) / 0.46, pos.getY(i) / 0.68, pos.getZ(i) / 0.4];
    const near = (cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2) - (((y - cy) / ry) ** 2));
    const dark = 0.8 * (near(-0.34, 0.13, 0.17, 0.1) + near(0.34, 0.13, 0.17, 0.1)) + 0.5 * near(0, -0.5, 0.2, 0.05) + 0.4 * near(0.16, -0.1, 0.07, 0.25);
    const drip = 0.25 * hash2(Math.round(x * 9), 77) * THREE.MathUtils.smoothstep(y, -0.2, 0.9); // 墨從額頭淌下來
    const k = THREE.MathUtils.clamp(THREE.MathUtils.smoothstep(z, 0.1, 0.75) - dark - drip, 0.015, 1);
    color.set([k, k, k], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return geo;
}

export const faceMaterial = () => new THREE.MeshLambertMaterial({ color: '#b8ad9a', vertexColors: true });
