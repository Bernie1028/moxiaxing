// ===== 斬燈的畫面：鐵鍊吊著的油燈或大火盆、落地的火、墨牆。規則在 js/lamps.js =====
import * as THREE from 'three';
import { SetKit } from './sets/kit.js';
import { createFire, flicker } from './fire.js';
import { inkMaterial, inkSurface } from './ink.js';
import { wx, wy } from './util.js';

const HANG = 5; // 吊燈的繩子往上畫多長（格），上端在畫面外
// 吊著時的火苗與落地後的火（寬、高，單位格）；落地的寬度等於燒得到的範圍
const SIZE = {
  small: { bowl: 0.44, wick: { w: 0.62, h: 0.8, sparks: 3 }, blaze: { w: 5, h: 2.5, sparks: 26 } },
  big: { bowl: 1.25, wick: { w: 1.9, h: 1.9, sparks: 12 }, blaze: { w: 11.5, h: 5.2, sparks: 70 } },
};
const LIGHT = { hanging: { intensity: 17, range: 10 }, burning: { intensity: 52, range: 15 } };
const BIG_LIGHT = 1.9; // 大火盆的光更強
const IGNITE = 9; // 落地後幾格燒旺
const DIE_DOWN = 70; // 最後幾格慢慢熄
const MELT = 0.026; // 墨牆每格燒開多少
const WALL = { extra: 4, depth: 0.95, foot: 0.75 }; // 往上多長（格，伸進屋頂）、前後厚度、墨腳往外攤多寬

// 油盆：鐵盆、盆沿、三條鐵鍊匯到上方的鉤環；原點在盆底
function bowl(r) {
  const kit = new SetKit();
  const big = r > 1;
  kit.lathe([[0, 0], [r * 0.55, 0.02], [r * 0.9, r * 0.4], [r, r * 0.72], [r * 0.9, r * 0.72], [r * 0.8, r * 0.45], [0, r * 0.3]], big ? '#221d20' : '#4a4248', [0, 0, 0], 20);
  kit.add(new THREE.TorusGeometry(r, r * 0.07, 6, 24), big ? '#3a302c' : '#6a5a50', [0, r * 0.72, 0], [Math.PI / 2, 0, 0]);
  kit.lathe([[0, 0], [r * 0.78, 0]], '#1a0c06', [0, r * 0.6, 0], 18); // 燈油
  return kit.build();
}
function chains(r) {
  const kit = new SetKit();
  const top = r * 0.72 + 1.5;
  for (let i = 0; i < 3; i++) {
    const a = 0.5 + (i * Math.PI * 2) / 3;
    kit.beam([Math.cos(a) * r, r * 0.72, Math.sin(a) * r], [0, top, 0], 0.022 + r * 0.012, '#3c363c', 5);
  }
  kit.add(new THREE.TorusGeometry(0.1, 0.03, 5, 12), '#3c363c', [0, top + 0.06, 0]);
  return kit.build();
}

// 墨牆：從屋頂垂到地上的一大股墨，緩緩往下淌，腳邊攤成一灘
function inkWall({ x: [x0, x1], y: [y0, y1] }) {
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1 + WALL.extra;
  const ink = inkMaterial({ amp: 0.42, freq: [1.1, 0.42, 1.1], flow: [0, 0.75, 0], top: h });
  const mesh = new THREE.Mesh(inkSurface((a, v) => {
    const foot = Math.exp(-v * h * 1.6) * WALL.foot;
    const fold = 1 + Math.sin(a * Math.PI * 10 + v * 3) * 0.05; // 垂幕般的褶
    const angle = -a * Math.PI * 2;
    return [Math.cos(angle) * (w / 2 + 0.02 + foot) * fold, v * h, Math.sin(angle) * (WALL.depth + foot * 0.6) * fold - 0.1];
  }, 48, 90), ink.material);
  mesh.position.set(x0 + w / 2, LH - y1 - 1, 0);
  return { mesh, update: ink.update };
}

// line：綁紅布條的斬索；link：從斬索頂端連到燈
export function buildLamp(rope, group, { line, link, hanger }) {
  const { bowl: r, wick, blaze } = rope.big ? SIZE.big : SIZE.small;
  const seed = 1 + (rope.at % 17);
  const lamp = new THREE.Group();
  const chain = chains(r);
  const flame = createFire({ ...wick, seed, smoke: false, flat: !rope.big });
  flame.group.position.y = r * 0.5;
  lamp.add(bowl(r), chain, flame.group);
  const fire = createFire({ ...blaze, seed: seed + 3 });
  const hook = new THREE.Vector3(wx(rope.lampX), wy(rope.hang * TILE + LAMP.h) + r * 0.72 + 1.55, 0);
  const hang = hanger(hook.clone().setY(hook.y + HANG), hook);
  const tie = link(rope, hook.clone().setY(hook.y + HANG * 0.4));
  const wall = rope.burns ? inkWall(rope.burns) : null;
  group.add(lamp, hang, tie, line, fire.group);
  if (wall) group.add(wall.mesh);
  let burnt = rope.melted ? 1 : 0;
  const light = { pos: new THREE.Vector3(), color: '#ff8c3a', intensity: 0, range: 9, phase: rope.lampX, active: () => !rope.landed || lampBurning(rope) };

  function updateLight(t, x, y, power) {
    const base = rope.landed ? LIGHT.burning : LIGHT.hanging;
    const gain = rope.big ? BIG_LIGHT : 1;
    light.intensity = base.intensity * gain * flicker(t, seed) * power;
    light.range = base.range * (rope.big ? 1.5 : 1);
    light.pos.set(x + (flicker(t, seed + 5) - 0.95) * 0.5, y + (rope.landed ? 1.3 + r : r + 0.4), 1.5);
  }

  return {
    light,
    update(t, glows) {
      const x = wx(rope.lampX);
      const y = wy(rope.lampY + LAMP.h);
      const burning = lampBurning(rope);
      const power = burning ? Math.min(1, rope.fire / IGNITE, (LAMP.burn - rope.fire) / DIE_DOWN) : 0;
      lamp.position.set(x, y, 0);
      // 落地後翻倒在火裡
      lamp.rotation.z = rope.landed ? 1.15 : rope.cut ? rope.vy * 0.05 : Math.sin(t * 0.03 + rope.lampX) * 0.05;
      if (rope.landed) lamp.position.y += r * 0.55;
      for (const m of [hang, tie, line]) m.visible = !rope.cut;
      chain.visible = !rope.landed;
      line.rotation.z = Math.sin(t * 0.06 + rope.x) * 0.05;
      flame.update(t, rope.landed ? 0 : 1);
      fire.group.position.set(x, y, 0);
      fire.update(t, power);
      updateLight(t, x, y, rope.landed ? power : 1);
      if (!rope.landed) glows.addWorld(x, y + r + 0.35, 0.2, r * 2.6, '255,100,24', 0.3);
      else if (burning) glows.addWorld(x, y + blaze.h * 0.35, -0.8, blaze.w * 0.5, '255,80,14', 0.2 * power * flicker(t, seed));
      if (!wall) return;
      if (rope.melted) burnt = Math.min(1, burnt + MELT);
      wall.mesh.visible = burnt < 1;
      wall.update(t, burnt);
    },
  };
}
