// ===== 第二章的終點：對岸渡頭的石碑與長明燈；抵達時燈火大亮 =====
import * as THREE from 'three';
import { SetKit } from '../../sets/kit.js';
import { signTexture } from '../../textures.js';
import { C } from '../../sets/pieces.js';
import { N } from './pieces.js';

const Z = -0.85;
const FLAME = new THREE.Color('#ffb648');

export function makeShore(p, lights) {
  const x = p.tx + 0.5;
  const y = LH - p.ty - 1;
  const kit = new SetKit();
  kit.box(1.9, 0.3, 0.95, C.stoneDark, [0, 0.15, 0]);
  kit.box(1.5, 0.22, 0.75, C.stone, [0, 0.4, 0]);
  kit.box(1.06, 2.3, 0.3, '#8d999f', [0, 1.6, 0]);
  kit.box(1.3, 0.2, 0.5, C.stoneDark, [0, 2.82, 0]);
  kit.rock(0.45, '#6d7a82', [-1.2, 0.12, 0.2], 4);
  kit.rock(0.34, '#7a878e', [1.25, 0.1, 0.25], 7);
  for (const s of [-1, 1]) { // 兩側燈柱
    kit.beam([s * 2.1, 0, 0], [s * 2.1, 2.9, 0], 0.08, N.wood);
    kit.box(0.5, 0.08, 0.5, N.woodDark, [s * 2.1, 2.95, 0]);
    kit.hip(0.9, 0.34, N.roof, [s * 2.1, 3.42, 0], { curl: 0.1, ribs: false });
  }
  const g = new THREE.Group();
  const stone = kit.build();
  stone.position.set(x, y, Z);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.95), new THREE.MeshLambertMaterial({ map: signTexture('寒江渡', '#98a4aa', '#23282c', 28, 64, '#6d7a82') }));
  face.position.set(x, y + 1.6, Z + 0.17);
  const flame = new THREE.MeshBasicMaterial({ color: FLAME });
  const boxes = [-1, 1].map((s) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.36), flame);
    m.position.set(x + s * 2.1, y + 3.2, Z);
    return m;
  });
  g.add(stone, face, ...boxes);
  const glow = [-1, 1].map((s) => ({ pos: new THREE.Vector3(x + s * 2.1, y + 3.1, Z + 0.6), color: '#ffb060', intensity: 9, range: 8, phase: s }));
  const burst = { pos: new THREE.Vector3(x, y + 2.2, Z + 2), color: '#ffd890', intensity: 26, range: 12, phase: 1, active: () => G.goalLit };
  lights.push(...glow, burst);
  return { group: g, update: (t) => { flame.color.copy(FLAME).multiplyScalar(G.goalLit ? 2.2 : 1 + Math.sin(t * 0.07) * 0.08); } };
}
