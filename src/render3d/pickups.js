// ===== 回氣丹：朱紅丹丸（大顆外加金環），上下浮動、發光，消失前閃爍 =====
import * as THREE from 'three';
import { part, toonMat } from './toon.js';
import { wx, wy } from './util.js';

const POOL = 12;
const BLINK_FROM = 90; // 剩餘格數低於此值開始閃爍
const Z = 0.2;

function buildPill(mats, big) {
  const g = new THREE.Group();
  const r = big ? 0.3 : 0.2;
  const pill = part(new THREE.SphereGeometry(r, 14, 10), mats.pill, { outline: 0.012 });
  g.add(pill);
  const shine = new THREE.Mesh(new THREE.SphereGeometry(r * 0.3, 8, 6), mats.shine);
  shine.position.set(-r * 0.35, r * 0.4, r * 0.7);
  g.add(shine);
  if (big) {
    const ring = part(new THREE.TorusGeometry(r * 1.25, 0.03, 4, 20), mats.gold, { outline: 0 });
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  g.visible = false;
  return g;
}

export function createPickups(scene) {
  const mats = {
    pill: toonMat('#c83a2a', { emissive: new THREE.Color('#7a1408'), emissiveIntensity: 0.6 }),
    shine: new THREE.MeshBasicMaterial({ color: '#ffe8d0' }),
    gold: toonMat('#e0b050', { emissive: new THREE.Color('#5a3a08'), emissiveIntensity: 0.6 }),
  };
  const small = Array.from({ length: POOL }, () => buildPill(mats, false));
  const large = Array.from({ length: POOL }, () => buildPill(mats, true));
  [...small, ...large].forEach((m) => scene.add(m));

  return {
    update(t, glows) {
      let si = 0;
      let li = 0;
      for (const m of small) m.visible = false;
      for (const m of large) m.visible = false;
      for (const k of G.pickups) {
        const m = k.big ? large[li++] : small[si++];
        if (!m) continue;
        const blink = k.life < BLINK_FROM && Math.floor(k.life / 4) % 2 === 0;
        m.visible = !blink;
        const bob = Math.sin(t * 0.1 + k.x) * 0.06;
        m.position.set(wx(k.x + k.w / 2), wy(k.y + k.h / 2) + bob, Z);
        m.rotation.y = t * 0.05;
        if (m.visible) glows.addWorld(m.position.x, m.position.y, Z + 0.1, k.big ? 0.6 : 0.4, '255,120,80', 0.5);
      }
    },
  };
}
