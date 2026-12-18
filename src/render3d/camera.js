// ===== 鏡頭：略微俯視的透視鏡頭，跟隨 2D 鏡頭位置；魔王登場與擊破時推近運鏡 =====
import * as THREE from 'three';
import { wx, wy } from './util.js';

const FOV = 30;
const PITCH = THREE.MathUtils.degToRad(9);
// 讓 z = 0（遊戲平面）的可見寬度剛好等於原本 2D 的 480px（30 格）
const DIST = (VH / TILE) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));

export function createCamera() {
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.5, 900);
  const closeup = { mix: 0, x: 0, y: 0, dist: DIST };
  const focus = new THREE.Vector3();
  let debug = null; // 除錯：臨時把鏡頭推近到指定位置

  function bossCloseup() {
    const b = G.boss;
    if (!b || G.state === 'title') return null;
    const center = { x: wx(b.x + b.w / 2), y: wy(b.y + b.h / 2) + 1.2 };
    if (b.state === 'intro' && b.t < BOSS.introFrames - 10) return { ...center, dist: 15 };
    if (b.state === 'dying') return { ...center, dist: 18 };
    return null;
  }

  function update(alpha) {
    const cam2D = lerp(G.prevCamX, G.camX, alpha);
    const baseX = (cam2D + VW / 2) / TILE;
    const baseY = wy(G.camY + VH / 2);
    const target = debug || bossCloseup();
    closeup.mix = lerp(closeup.mix, target ? 1 : 0, 0.05);
    if (target) Object.assign(closeup, { x: target.x, y: target.y, dist: target.dist });
    const m = closeup.mix;
    const x = lerp(baseX, closeup.x, m);
    const y = lerp(baseY, closeup.y, m);
    const baseDist = G.arenaLock ? DIST * 1.1 : DIST;
    const dist = lerp(baseDist, closeup.dist, m);
    const shake = G.shake > 0 ? G.shake * 0.045 : 0;
    const sx = (G.frame % 2 ? 1 : -1) * shake;
    const sy = (Math.floor(G.frame / 2) % 2 ? 1 : -1) * shake * 0.5;
    focus.set(x + sx, y + sy, 0);
    camera.position.set(focus.x, focus.y + dist * Math.sin(PITCH), dist * Math.cos(PITCH));
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    return focus;
  }

  const v = new THREE.Vector3();
  // 世界（2D 像素座標）→ HUD 座標（VW×VH）
  function project(px, py) {
    v.set(wx(px), wy(py), 0).project(camera);
    return { x: (v.x + 1) / 2 * VW, y: (1 - v.y) / 2 * VH };
  }

  function setDebug(px, py, dist) {
    debug = px === undefined ? null : { x: wx(px), y: wy(py), dist };
  }

  return { camera, update, project, setDebug, DIST };
}
