// ===== 會動的江上景物：渡船離岸後往後退的小洲與篷船、靠過來拋鉤的敵船 =====
import * as THREE from 'three';
import { SetKit } from '../../sets/kit.js';
import { FLOOR_Y } from '../../land.js';
import { islet, raider, sampan } from './pieces.js';
import { sail, shoreShift } from './river.js';

const HAZE = (mix) => ({ color: '#a9bcc8', mix });

// 小洲：在這個範圍內循環，範圍比渡船戰看得到的寬，繞回另一頭時不會被看見
const LANE = { from: 92, to: 176 };
const DRIFTERS = [
  { x: 104, z: -15, mix: 0.25, build: (k) => islet(k, 3) },
  { x: 118, z: -26, mix: 0.45, build: (k) => islet(k, 5, { shrine: true }) },
  { x: 133, z: -19, mix: 0.3, build: (k) => sampan(k, { l: 5.5 }) },
  { x: 147, z: -30, mix: 0.5, build: (k) => islet(k, 8) },
  { x: 160, z: -27, mix: 0.28, build: (k) => islet(k, 11) },
  { x: 170, z: -24, mix: 0.42, build: (k) => sampan(k, { l: 6 }) },
];

export function createDrifters(group) {
  const span = LANE.to - LANE.from;
  const items = DRIFTERS.map(({ x, z, mix, build }, i) => {
    const kit = new SetKit(HAZE(mix));
    build(kit);
    const g = kit.build();
    g.position.set(x, FLOOR_Y, z);
    group.add(g);
    return { g, x, z, phase: i * 1.7 };
  });
  return {
    update(t) {
      for (const { g, x, z, phase } of items) {
        const slow = 1 / (1 - z / 26); // 越遠退得越慢
        g.position.x = LANE.from + ((((x - sail.x * slow - LANE.from) % span) + span) % span);
        g.rotation.z = Math.sin(t * 0.02 + phase) * 0.008;
      }
    },
  };
}

// 敵船：哪一側有鉤索就從那一側靠過來，鉤索斷了就退開
const CLEAR_OF_SHORE = -3.5; // 石岸退開這麼遠，敵船才靠過來
const RAIDER = { z: -7.5, near: 2.2, far: 24, ease: 0.05, scale: 1.05 };
export function createRaiders(group) {
  const ships = [-1, 1].map((side) => {
    const kit = new SetKit();
    raider(kit);
    const g = kit.build();
    g.scale.set(-side * RAIDER.scale, RAIDER.scale, RAIDER.scale); // 船頭朝向渡船
    g.visible = false;
    group.add(g);
    return { g, side, away: 1, light: { pos: new THREE.Vector3(0, 4, RAIDER.z + 2), color: '#ff5a30', intensity: 12, range: 9, phase: side, active: () => g.visible } };
  });
  let last = null;
  return {
    lights: ships.map((s) => s.light),
    update(t) {
      const frames = last === null ? 0 : Math.min(4, Math.max(0, t - last));
      last = t;
      for (const s of ships) {
        const hooked = !!G.ambush && shoreShift() < CLEAR_OF_SHORE && G.ropes.some((r) => r.type === 'hook' && !r.cut && r.side === s.side);
        s.away = lerp(s.away, hooked ? 0 : 1, 1 - (1 - RAIDER.ease) ** frames);
        s.g.visible = !!G.ambush && s.away < 0.97;
        const edge = s.side < 0 ? 120 : 140;
        s.g.position.set(edge + s.side * lerp(RAIDER.near, RAIDER.far, s.away), FLOOR_Y + Math.sin(t * 0.03 + s.side) * 0.12, RAIDER.z);
        s.g.rotation.z = Math.sin(t * 0.025 + s.side) * 0.02;
        s.light.pos.x = s.g.position.x;
      }
    },
  };
}
