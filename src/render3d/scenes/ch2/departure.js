// ===== 渡口東段：登上牌樓高台、踩跳板上船。斬斷船纜後跳板落水，整段石岸往後退去 =====
import * as THREE from 'three';
import { SetKit } from '../../sets/kit.js';
import { D, DECK_Y, quay, wharf } from './decks.js';
import { cargo, ferryGate, warehouse } from './pieces.js';
import { shoreShift } from './river.js';

const TERRACE = DECK_Y + 2; // 牌樓高台的頂面
const PLANK = { from: 116, to: 120, drop: 26, angle: -1.15 }; // 跳板：幾格落下、垂多斜
const OUT_OF_SIGHT = -45;
const HAZE = (mix) => ({ color: '#a9bcc8', mix });
const LAMP = { color: '#ffb050', intensity: 16, range: 11 };

function shore() {
  const g = new THREE.Group();
  const add = (kit, build, [x, y, z] = [0, 0, 0], ry = 0) => {
    build(kit);
    const part = kit.build();
    part.position.set(x, y, z);
    part.rotation.y = ry;
    g.add(part);
  };
  add(new SetKit(), (k) => {
    [[103, 107, 0], [107, 108, 1], [108, 114, 2], [114, 115, 1], [115, 116, 0]].forEach(([a, b, up]) => quay(k, a, b, DECK_Y + up));
    wharf(k, 103, 107.5, 2.65, -13);
    wharf(k, 107.5, 114.5, TERRACE - 0.35, -8.5);
  });
  add(new SetKit(HAZE(0.2)), (k) => warehouse(k, 5.5), [101.5, 2.65, -9.5], -0.08);
  add(new SetKit(HAZE(0.08)), (k) => ferryGate(k), [110.2, TERRACE - 0.35, -4.6]);
  return g;
}

function gangplank() {
  const kit = new SetKit();
  const length = PLANK.to - PLANK.from;
  for (let i = 0; i < length * 2; i++) kit.box(0.47, 0.14, 1.5, D.board[i % 4], [i / 2 + 0.25, -0.07, 0]);
  for (const z of [-0.6, 0.6]) kit.box(length, 0.18, 0.14, D.beam, [length / 2, -0.23, z]);
  const plank = kit.build();
  plank.position.set(PLANK.from, DECK_Y, -0.35);
  return plank;
}

export function createDeparture(group) {
  const g = shore();
  const plank = gangplank();
  g.add(plank);
  group.add(g);
  const lights = [[110.2, TERRACE + 3.2, -3.4], [101.5, 4.3, -7.3]].map(([x, y, z]) => ({ ...LAMP, pos: new THREE.Vector3(x, y, z), phase: x, active: () => g.visible, homeX: x }));
  return {
    lights,
    update() {
      const x = shoreShift();
      g.position.x = x;
      g.visible = x > OUT_OF_SIGHT;
      lights.forEach((l) => { l.pos.x = l.homeX + x; });
      const boat = G.ropes.find((r) => r.type === 'boat');
      const k = boat && boat.away ? Math.min(1, boat.t / PLANK.drop) : 0;
      plank.rotation.z = PLANK.angle * k * k;
    },
  };
}
