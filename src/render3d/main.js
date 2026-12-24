// ===== 3D 繪圖入口：建立 three.js 場景並提供 window.Render3D 給遊戲主迴圈呼叫 =====
// 遊戲邏輯（物理、敵人、魔王、音效）仍在 js/*.js；這裡只負責把狀態畫成真 3D。
import * as THREE from 'three';
import { createCamera } from './camera.js';
import { createLighting } from './lighting.js';
import { createScenery } from './scenery.js';
import { createTerrain } from './terrain.js';
import { createChasms } from './chasm.js';
import { createProps } from './props.js';
import { createSets } from './sets/index.js';
import { createMood } from './zones.js';
import { createActors } from './actors.js';
import { createPost } from './post.js';
import { createVegetation } from './vegetation.js';
import { windUniforms, outlineUniforms } from './toon.js';
import { createAutoScale } from './autoscale.js';
import { installHeightFog } from './atmosphere.js';

// 畫質等級：0 流暢、1 標準、2 高、3 極致。像素倍率上限、陰影解析度在這裡；後製效果在 post.js
const LEVELS = [
  { maxRatio: 2, minWidth: 1800, shadow: 1024 },
  { maxRatio: 1.5, minPixels: 1.5e6, shadow: 2048 },
  { maxRatio: 2, minPixels: 2.0e6, shadow: 2048 },
  { maxRatio: 2, minPixels: 2.4e6, shadow: 4096 },
];
const DEFAULT_LEVEL = 3; // 預設最高畫質「極致」，不分桌機或手機；卡頓時可用 Q 鍵或觸控「畫」往下調
// 效能統計：最近一段時間的平均每格時間（毫秒）
const PERF_SMOOTH = 0.05;

let renderer = null;
let scene = null;
let cam = null;
let lighting = null;
let scenery = null;
let actors = null;
let post = null;
let terrain = null;
let props = null;
let sets = null;
let lights = [];
let builtFor = null;
const moodAt = createMood();
let quality = { level: DEFAULT_LEVEL, pixelRatio: 1 };
const perf = { frameMs: 16.7, cpuMs: 0, last: 0 };
let size = { w: 960, h: 540 };
const autoScale = createAutoScale(() => refreshRatio());

function init(canvas) {
  installHeightFog();
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // r187 起 PCFSoftShadowMap 已移除；柔邊由 shadow.radius 控制
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.0;
  scene = new THREE.Scene();
  // 暖色空氣霧：越遠越淡、越偏夕陽色
  scene.fog = new THREE.Fog('#e8b890', 38, 300);
  cam = createCamera();
  lighting = createLighting(scene);
  scenery = createScenery(scene);
  actors = createActors(scene);
  post = createPost(renderer, scene, cam.camera);
  post.setLevel(quality.level);
  lighting.setShadowSize(LEVELS[quality.level].shadow);
}

// 關卡重建（重新開始時 level 物件會換新）。地形方塊與道具會隨遊玩改變，每次重建；
// 佈景與植被只跟固定的地形有關，建一次就一直沿用，重來時才不會卡頓
function ensureLevel() {
  if (builtFor === level) return;
  if (terrain) terrain.dispose();
  if (props) props.dispose();
  terrain = createTerrain(scene);
  props = createProps(scene);
  if (!sets) {
    sets = createSets(scene);
    createChasms(scene);
    createVegetation(scene, terrain.tops);
  }
  smoothCutouts();
  lights = [...props.lights, ...sets.lights];
  builtFor = level;
}

// 鏤空貼圖（草、葉、花）的邊緣改用多重取樣的覆蓋率，不再是「有或沒有」的硬切
function smoothCutouts() {
  scene.traverse((o) => {
    for (const m of [o.material].flat()) if (m && m.alphaTest > 0) m.alphaToCoverage = true;
  });
}

function render(alpha) {
  if (!renderer) return;
  const start = performance.now();
  if (perf.last && G.state === 'play') autoScale.sample(start - perf.last);
  if (perf.last) perf.frameMs += (start - perf.last - perf.frameMs) * PERF_SMOOTH;
  perf.last = start;
  ensureLevel();
  const t = G.frame;
  windUniforms.uTime.value = performance.now() / 1000;
  const focus = cam.update(alpha);
  terrain.update(t);
  props.update(t);
  const mood = moodAt(focus.x);
  scene.fog.color.copy(mood.fog);
  scenery.update(t, cam.camera, mood);
  actors.update(alpha, t);
  lighting.update(t, focus.x, lights, actors.heroLight, actors.bossLight, mood);
  post.render(t);
  perf.cpuMs += (performance.now() - start - perf.cpuMs) * PERF_SMOOTH;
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

// 渲染倍率：依畫質等級的上限；流暢畫質讓實際渲染寬度至少約 minWidth 像素，
// 避免手機（畫面點數小、像素密度高）以 1 倍渲染再被放大而模糊。
// 其他等級在小螢幕上可超過倍率上限，直到總像素達 minPixels：三倍密度的手機才不會把低解析畫面放大成鋸齒
function pixelRatioFor(level) {
  const dpr = quality.dpr || 1;
  const cfg = LEVELS[level];
  if (cfg.minPixels) return Math.min(dpr, Math.max(cfg.maxRatio, Math.sqrt(cfg.minPixels / (size.w * size.h))));
  return Math.min(dpr, cfg.maxRatio, Math.max(1, cfg.minWidth / size.w));
}

// 實際倍率＝畫質等級的倍率 × 掉格時的自動縮減
function refreshRatio() {
  quality.pixelRatio = pixelRatioFor(quality.level) * autoScale.scale;
  if (renderer) applySize();
}

function resize(w, h, dpr) {
  size = { w, h };
  quality.dpr = dpr;
  refreshRatio();
}

function setQuality(level) {
  quality.level = Math.max(0, Math.min(LEVELS.length - 1, level));
  autoScale.reset();
  lighting.setShadowSize(LEVELS[quality.level].shadow);
  post.setLevel(quality.level);
  refreshRatio();
}

window.Render3D = {
  init,
  render,
  resize,
  setQuality,
  get quality() { return quality.level; },
  // 效能統計：fps（以每格間隔換算）、cpu（每格繪製在 CPU 端花的毫秒）、渲染像素
  perf: () => ({
    fps: 1000 / Math.max(1, perf.frameMs),
    cpu: perf.cpuMs,
    px: [Math.round(size.w * quality.pixelRatio), Math.round(size.h * quality.pixelRatio)],
  }),
  project: (px, py) => cam.project(px, py),
  // 除錯：debugCloseup(世界像素 x, y, 鏡頭距離)；不帶參數則恢復
  debugCloseup: (px, py, dist) => cam.setDebug(px, py, dist),
  // 除錯：取得 three.js 場景（在主控台檢查模型與材質用）
  debugScene: () => scene,
};
