// ===== 滾下來的雪球（灰盒）。規則在 js/mountain.js =====
import * as THREE from 'three';
import { part, toonMat } from './toon.js';
import { wx, wy } from './util.js';

const POOL = 8;
const LUMPS = 9; // 表面的凸塊：滾動時看得出在轉

function buildBall() {
  const g = new THREE.Group();
  const snow = toonMat('#eef4fa', { emissive: new THREE.Color('#7f98b4'), emissiveIntensity: 0.25 });
  const shade = toonMat('#a9bccd');
  g.add(part(new THREE.IcosahedronGeometry(0.66, 2), snow));
  for (let i = 0; i < LUMPS; i++) {
    const a = (i / LUMPS) * Math.PI * 2;
    const lump = part(new THREE.IcosahedronGeometry(0.16 + hash2(i, 5) * 0.12, 1), i % 2 ? shade : snow, { outline: 0 });
    lump.position.set(Math.cos(a) * 0.58, Math.sin(a) * 0.58, (hash2(i, 9) - 0.2) * 0.6);
    g.add(lump);
  }
  g.visible = false;
  return g;
}

export function createSnowballs(scene) {
  const pool = Array.from({ length: POOL }, buildBall);
  scene.add(...pool);
  return () => pool.forEach((g, i) => {
    const b = G.snow.balls[i];
    g.visible = !!b;
    if (!b) return;
    g.position.set(wx(b.x + b.w / 2), wy(b.y + b.h / 2), 0.05);
    g.rotation.z = -b.spin;
  });
}
