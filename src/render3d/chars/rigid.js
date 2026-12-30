// ===== 剛性部件的角色模型共用（墨俑、墨弩手）：部件直接掛在骨頭節點上，可以直接複製節點樹 =====
// 幾何由同種角色共用；材質每隻各一份（白閃、溶解互不影響）。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toonMat, outlineMat } from '../toon.js';

const GLOW = 1.6;

// 解析內嵌的 glb；完成後 holder.gltf 才有內容，在那之前角色先不顯示
export function loadRigid(bytes, label) {
  const holder = { gltf: null };
  const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  new GLTFLoader().parse(data, '', (gltf) => { holder.gltf = gltf; }, (err) => console.warn(`${label}模型載入失敗：`, err));
  return holder;
}

function toonify(model, outline) {
  const cache = new Map();
  const meshes = [];
  model.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const mesh of meshes) {
    const src = mesh.material;
    const glow = src.name === 'Glow';
    if (!cache.has(src.name)) {
      const color = `#${src.color.getHexString()}`;
      cache.set(src.name, toonMat(color, glow ? { emissive: new THREE.Color(color), emissiveIntensity: GLOW } : {}));
    }
    mesh.material = cache.get(src.name);
    mesh.geometry.userData.shared = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (!glow) mesh.add(new THREE.Mesh(mesh.geometry, outlineMat(outline)));
  }
}

// once：只播一次、停在最後一格的動作
export function buildRigid(holder, { scale, outline, once }) {
  const model = holder.gltf.scene.clone(true);
  model.scale.setScalar(scale);
  toonify(model, outline);
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of holder.gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  once.forEach((n) => { actions[n].setLoop(THREE.LoopOnce, 1); actions[n].clampWhenFinished = true; });
  return { model, mixer, actions, current: null };
}
