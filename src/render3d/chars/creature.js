// ===== 妖物模型共用：載入 Blender 製作的蒙皮模型（tools/blender/creature_kit.py）、換成卡通材質與墨線、播放動作 =====
// 幾何由同種妖物共用；骨架與材質每隻各一份（白閃、墨散溶解互不影響）。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { toonMat, outlineMat, collectMaterials } from '../toon.js';

const OUTLINE = 0.0105; // 部件細（骨指、羽毛、雲雷紋），墨線比主角細一點才不會糊成一團
const FADE = 0.08;
export const GAME_FPS = 60;

// 解析內嵌的 glb；完成後 holder.gltf 才有內容，在那之前妖物先不顯示
export function loadCreature(bytes, label) {
  const holder = { gltf: null };
  const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  new GLTFLoader().parse(data, '', (gltf) => {
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.userData.shared = true;
      o.geometry.userData.line = lineGeometry(o.geometry);
    });
    holder.gltf = gltf;
  }, (err) => console.warn(`${label}模型載入失敗：`, err));
  return holder;
}

// 墨線用的幾何：同一位置的頂點共用平均法線，甲片、羽毛的銳利邊外推時才不會裂開
function lineGeometry(geo) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const sums = new Map();
  const keys = [];
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    const s = sums.get(key) || [0, 0, 0];
    s[0] += nor.getX(i);
    s[1] += nor.getY(i);
    s[2] += nor.getZ(i);
    sums.set(key, s);
    keys.push(key);
  }
  const line = new THREE.BufferGeometry();
  line.setIndex(geo.index);
  for (const name of ['position', 'skinIndex', 'skinWeight']) line.setAttribute(name, geo.attributes[name]);
  line.setAttribute('normal', new THREE.Float32BufferAttribute(keys.flatMap((k) => sums.get(k)), 3));
  line.userData.shared = true;
  return line;
}

// glow：材質名稱 → 自發光強度（底色用黑，不受夕陽影響，才不會被洗成白色）；其餘部件的顏色都寫在頂點上
function toonify(model, glow, rim) {
  const meshes = [];
  model.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  const byName = {};
  for (const mesh of meshes) {
    const { name, color } = mesh.material;
    const strength = glow[name];
    mesh.material = strength
      ? toonMat('#000000', { emissive: color.clone(), emissiveIntensity: strength })
      : toonMat('#ffffff', { vertexColors: true }, rim);
    byName[name] = mesh.material;
    mesh.frustumCulled = false;
    mesh.castShadow = !strength;
    mesh.receiveShadow = !strength;
    if (strength) continue;
    const line = new THREE.SkinnedMesh(mesh.geometry.userData.line, outlineMat(OUTLINE));
    line.bind(mesh.skeleton, mesh.bindMatrix);
    line.frustumCulled = false;
    mesh.add(line);
  }
  return byName;
}

export function buildCreature(holder, { scale, glow, rim }) {
  const model = cloneSkinned(holder.gltf.scene);
  model.scale.setScalar(scale);
  const materials = toonify(model, glow, rim);
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of holder.gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  let current = null;

  /**
   * 播放動作並直接指定時間軸位置（不靠真實時間：暫停、頓格、慢動作時動作會一起停）。
   * progress：0～1 的單次動作；advance：循環動作這次要前進的秒數。
   */
  function play(name, dt, { progress = null, advance = 0, fade = FADE } = {}) {
    const act = actions[name];
    const length = act.getClip().duration;
    if (current !== name) {
      act.reset().play();
      if (current) actions[current].crossFadeTo(act, fade, false);
      current = name;
    }
    act.timeScale = 0;
    act.time = progress === null ? (act.time + advance) % length : Math.min(0.999, Math.max(0, progress)) * length;
    mixer.update(dt);
  }

  return {
    model,
    materials,
    toonMaterials: collectMaterials(model),
    bone: (name) => model.getObjectByName(name),
    play,
  };
}

// 兩次繪製之間的真實秒數（只用於動作切換的淡化）
export function createClock() {
  let last = performance.now();
  return () => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    return dt;
  };
}

// 被打倒後的墨散溶解進度
export function dissolveAmount(dead, start, frames) {
  return dead ? Math.min(1, Math.max(0, (dead - start) / frames)) : 0;
}
