// ===== 佈景：把景色資料裡的每組建築組裝起來，連同溪流放進場景 =====
import * as THREE from 'three';
import { SetKit } from './kit.js';
import { createStream } from './stream.js';

const HAZE = { color: '#c8a088', mix: 0.1 };
const LIGHT = { color: '#ffb060', intensity: 16, range: 11 };

export function createSets(group, land, sets) {
  const lights = [];
  for (const def of sets) {
    const kit = new SetKit(def.haze || HAZE);
    def.build(kit);
    const g = kit.build();
    const s = def.s || 1;
    g.position.set(def.x, def.y ?? land.bankY(def.x, def.z), def.z);
    g.rotation.y = def.ry || 0;
    g.scale.setScalar(s);
    group.add(g);
    if (def.light) {
      const [x, y, z, color = LIGHT.color] = def.light;
      const pos = new THREE.Vector3(x * s, y * s, z * s).applyAxisAngle(new THREE.Vector3(0, 1, 0), def.ry || 0);
      lights.push({ pos: pos.add(g.position), color, intensity: LIGHT.intensity, range: LIGHT.range, phase: def.x });
    }
  }
  if (land.course) group.add(createStream(land));
  return { lights };
}
