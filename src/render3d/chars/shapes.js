// ===== 角色共用造型：方中帶圓的錐形軀幹（取代球體，避免身形圓胖） =====
import * as THREE from 'three';

// 超橢圓截面：power 越大越方（2 = 橢圓）
function superPoint(a, rx, rz, power) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const e = 2 / power;
  return [Math.sign(s) * Math.abs(s) ** e * rx, Math.sign(c) * Math.abs(c) ** e * rz];
}

/**
 * 沿 y 疊出一節節截面的軀幹。
 * levels：由下往上 [y, 半寬 rx, 半厚 rz, 前後位移 dz = 0]
 * jag(段索引) 回傳最下緣的高度位移（破邊）；cap 決定上下是否封口。
 */
export function taperGeometry(levels, { seg = 20, power = 2.8, jag = null, cap = true } = {}) {
  const pos = [];
  const idx = [];
  levels.forEach(([y, rx, rz, dz = 0], li) => {
    for (let i = 0; i < seg; i++) {
      const [x, z] = superPoint((i / seg) * Math.PI * 2, rx, rz, power);
      const dy = li === 0 && jag ? jag(i) : 0;
      pos.push(x, y + dy, z + dz);
    }
  });
  for (let l = 0; l < levels.length - 1; l++) {
    for (let i = 0; i < seg; i++) {
      const a = l * seg + i;
      const b = l * seg + ((i + 1) % seg);
      idx.push(a, b, a + seg, b, b + seg, a + seg);
    }
  }
  if (cap) {
    const bottom = pos.length / 3;
    const [y0, , , dz0 = 0] = levels[0];
    pos.push(0, y0, dz0);
    const top = bottom + 1;
    const [y1, , , dz1 = 0] = levels[levels.length - 1];
    pos.push(0, y1, dz1);
    const last = (levels.length - 1) * seg;
    for (let i = 0; i < seg; i++) {
      idx.push(bottom, (i + 1) % seg, i);
      idx.push(top, last + i, last + ((i + 1) % seg));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// 破邊用：依段索引產生長短不一的鋸齒（負值往下）
export function tornJag(seg, depth, teeth, seed) {
  return (i) => {
    const a = (i / seg) * Math.PI * 2;
    const tooth = Math.abs(Math.sin(a * teeth * 0.5 + seed));
    return -depth * (0.2 + 0.8 * tooth * (0.4 + 0.6 * hash2(i, seed)));
  };
}
