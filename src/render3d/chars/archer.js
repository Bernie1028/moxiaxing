// ===== 3D 小怪：墨弩手（灰盒版的簡單外形）。先確定剪影：高瘦、戴斗笠、橫舉長弩，遠看就和墨俑不同 =====
import * as THREE from 'three';
import { part, toonMat, collectMaterials, setFlash, setDissolve } from '../toon.js';
import { disposeTree } from '../util.js';
import { riseAmount, dissolveAmount } from './creature.js';

const DISSOLVE = { start: 10, frames: 26 };
const SPIN = 0.12; // 被擊飛時翻轉的速度
const YAW = 0.45; // 略朝鏡頭，看得到臉

function buildBody() {
  const cloth = toonMat('#2c3444');
  const hat = toonMat('#8a7048');
  const wood = toonMat('#5a3a26');
  const eye = toonMat('#ff7040', { emissive: new THREE.Color('#ff5020'), emissiveIntensity: 1.6 });
  const body = new THREE.Group();
  const add = (geo, mat, [x, y, z], rot = [0, 0, 0]) => {
    const m = part(geo, mat, { outline: 0.014 });
    m.position.set(x, y, z);
    m.rotation.set(...rot);
    body.add(m);
    return m;
  };
  add(new THREE.ConeGeometry(0.36, 1.15, 10), cloth, [0, 0.58, 0]);
  add(new THREE.SphereGeometry(0.2, 12, 8), cloth, [0, 1.22, 0]);
  add(new THREE.ConeGeometry(0.46, 0.28, 14), hat, [0, 1.42, 0]);
  add(new THREE.BoxGeometry(0.06, 0.06, 0.2), eye, [0.18, 1.22, 0.06]);
  const bow = new THREE.Group();
  const stock = part(new THREE.BoxGeometry(1, 0.1, 0.1), wood, { outline: 0.014 });
  const limb = part(new THREE.BoxGeometry(0.08, 0.95, 0.08), wood, { outline: 0.014 });
  stock.position.x = 0.4;
  limb.position.x = 0.75;
  bow.add(stock, limb);
  bow.position.set(0.1, 0.84, 0.3);
  body.add(bow);
  const tip = new THREE.Object3D();
  tip.position.x = 0.95;
  bow.add(tip);
  return { body, bow, tip };
}

export function createArcher(scene) {
  const root = new THREE.Group();
  const { body, bow, tip } = buildBody();
  root.add(body);
  scene.add(root);
  const materials = collectMaterials(root);
  const marker = { obj: tip, r: 0.2, rgb: '255,90,50', a: 0 };
  let markers = [marker];
  return {
    root,
    markers: () => markers,
    update(e, t) {
      body.rotation.y = e.dir > 0 ? -YAW : Math.PI + YAW;
      const aim = e.state === 'aim' ? e.t / ARCHER.aim : 0;
      // 平時弩口朝下，瞄準時舉平；箭頭越來越亮，鎖定後最亮
      bow.rotation.z = lerp(bow.rotation.z, e.state === 'aim' ? 0 : -0.7, 0.25);
      marker.a = aim * 0.9;
      marker.r = 0.2 + aim * 0.5;
      root.rotation.z = e.dead && e.flip ? -(Math.sign(e.kx) || 1) * e.dead * SPIN : Math.sin(t * 0.05 + e.x) * 0.015;
      if (e.dead) markers = [];
      setFlash(materials, e.flash > 0);
      setDissolve(root, materials, e.rise ? riseAmount(e) : dissolveAmount(e.dead, DISSOLVE.start, DISSOLVE.frames));
    },
    dispose() { scene.remove(root); disposeTree(root); },
  };
}
