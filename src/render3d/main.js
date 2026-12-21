// ===== 3D 繪圖入口：建立 three.js 場景並提供 window.Render3D 給遊戲主迴圈呼叫 =====
// 遊戲邏輯（物理、敵人、魔王、音效）仍在 js/*.js；這裡只負責把狀態畫成真 3D。
import * as THREE from 'three';
import { createCamera } from './camera.js';
import { createLighting } from './lighting.js';
import { createScenery } from './scenery.js';
import { createTerrain } from './terrain.js';
import { createProps } from './props.js';
import { createActors } from './actors.js';
import { createPost } from './post.js';
import { createVegetation } from './vegetation.js';
import { windUniforms, outlineUniforms } from './toon.js';

let renderer = null;
let scene = null;
let cam = null;
let lighting = null;
let scenery = null;
let actors = null;
let post = null;
let terrain = null;
let props = null;
let vegetation = null;
let builtFor = null;
let quality = { high: true, pixelRatio: 1 };
let size = { w: 960, h: 540 };

function init(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.0;
  scene = new THREE.Scene();
  // 暖色空氣霧：越遠越淡、越偏夕陽色
  scene.fog = new THREE.Fog('#e8b890', 38, 300);
  cam = createCamera();
  lighting = createLighting(scene);
  scenery = createScenery(scene);
  actors = createActors(scene);
  post = createPost(renderer, scene, cam.camera, cam.DIST);
}

// 關卡重建（重新開始時 level 物件會換新）
function ensureLevel() {
  if (builtFor === level) return;
  if (terrain) terrain.dispose();
  if (props) props.dispose();
  if (vegetation) vegetation.dispose();
  terrain = createTerrain(scene);
  props = createProps(scene);
  vegetation = createVegetation(scene, terrain.tops);
  builtFor = level;
}

function render(alpha) {
  if (!renderer) return;
  ensureLevel();
  const t = G.frame;
  windUniforms.uTime.value = performance.now() / 1000;
  const focus = cam.update(alpha);
  terrain.update(t);
  props.update(t);
  scenery.update(t, cam.camera);
  actors.update(alpha, t);
  lighting.update(t, focus.x, props.lights, actors.heroLight, actors.bossLight);
  post.setFocus(cam.camera.position.distanceTo(focus));
  post.render(t);
}

function applySize() {
  // 可視寬度隨螢幕比例改變（VW），鏡頭比例跟著更新；高度固定，所以只會左右看得更多
  cam.camera.aspect = size.w / size.h;
  cam.camera.updateProjectionMatrix();
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.setSize(size.w, size.h, false);
  // 描邊以實際繪製像素計算寬度
  outlineUniforms.uOutlineRes.value.set(size.w * quality.pixelRatio, size.h * quality.pixelRatio);
  post.setSize(size.w, size.h);
}

// 渲染倍率：高畫質最多 2 倍；流暢畫質讓實際渲染寬度至少約 FLUID_MIN_WIDTH 像素，
// 避免手機（畫面點數小、像素密度高）以 1 倍渲染再被放大而模糊
const MAX_PIXEL_RATIO = 2;
const FLUID_MIN_WIDTH = 1800;
function pixelRatioFor(high) {
  const dpr = quality.dpr || 1;
  if (high) return Math.min(dpr, MAX_PIXEL_RATIO);
  return Math.min(dpr, MAX_PIXEL_RATIO, Math.max(1, FLUID_MIN_WIDTH / size.w));
}

function resize(w, h, dpr) {
  size = { w, h };
  quality.dpr = dpr;
  quality.pixelRatio = pixelRatioFor(quality.high);
  if (renderer) applySize();
}

function setQuality(high) {
  quality.high = high;
  quality.pixelRatio = pixelRatioFor(high);
  lighting.setShadowQuality(high);
  post.setQuality(high);
  applySize();
}

window.Render3D = {
  init,
  render,
  resize,
  setQuality,
  project: (px, py) => cam.project(px, py),
  // 除錯：debugCloseup(世界像素 x, y, 鏡頭距離)；不帶參數則恢復
  debugCloseup: (px, py, dist) => cam.setDebug(px, py, dist),
};
