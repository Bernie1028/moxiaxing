// ===== 共用工具：座標轉換、畫布材質、雜湊 =====
// 遊戲邏輯仍使用 2D 像素座標（全域 G、level 等由一般 script 提供），
// 3D 世界以「1 單位 = 1 格（16px）」換算，y 軸向上。
import * as THREE from 'three';

export const T = () => TILE;
export const wx = (px) => px / TILE;
export const wy = (py) => (LH * TILE - py) / TILE;
export const groundTopY = (ty) => LH - ty;

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

// 像素風畫布材質：放大時保持銳利
export function pixelTexture(canvas, { repeat = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

// 平滑畫布材質：天空、遠山、霧
export function smoothTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 釋放一整棵物件樹的 GPU 資源（幾何、材質、貼圖），重建關卡或小兵重生時呼叫，避免記憶體累積。
// 跨模型共用的資源（userData.shared：描邊材質、明暗貼圖）保留不釋放
export function disposeTree(root) {
  root.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    mats.forEach((m) => {
      if (m.userData.shared) return;
      Object.values(m).forEach((v) => { if (v && v.isTexture && !v.userData.shared) v.dispose(); });
      m.dispose();
    });
  });
}

export function hash(a, b) {
  return hash2(a, b);
}

const colorCache = new Map();
// 解析 CSS 顏色（含 rgba），回傳 { r, g, b, a }（0–1）
export function parseColor(str) {
  let c = colorCache.get(str);
  if (c) return c;
  const m = /rgba?\(([^)]+)\)/.exec(str);
  if (m) {
    const parts = m[1].split(',').map((v) => parseFloat(v));
    c = { r: parts[0] / 255, g: parts[1] / 255, b: parts[2] / 255, a: parts.length > 3 ? parts[3] : 1 };
  } else {
    const col = new THREE.Color(str);
    c = { r: col.r, g: col.g, b: col.b, a: 1 };
  }
  colorCache.set(str, c);
  return c;
}

export function radialGlowTexture() {
  const { c, ctx } = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.5)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return smoothTexture(c);
}
