// ===== 命中特效：沿飛行方向拉長的光線、一抹潑墨、圓潤的墨點 =====
import * as THREE from 'three';
import { makeCanvas, smoothTexture, wx, wy, parseColor } from './util.js';

const FX_Z = 0.38;

// 粒子用的墨點：略不規則的圓，邊緣稍微暈開（原本的點是方的）
export function inkDotTexture() {
  const { c, ctx } = makeCanvas(64, 64);
  ctx.fillStyle = '#fff';
  ctx.shadowColor = '#fff';
  ctx.shadowBlur = 5;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = 22 + Math.sin(a * 3 + 1) * 2.5 + Math.sin(a * 5) * 1.5;
    ctx.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
  }
  ctx.fill();
  return smoothTexture(c);
}

// 光線：兩端尖、中間亮
function streakTexture() {
  const { c, ctx } = makeCanvas(128, 16);
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.75, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.quadraticCurveTo(90, 0, 128, 8);
  ctx.quadraticCurveTo(90, 16, 0, 8);
  ctx.fill();
  return smoothTexture(c);
}

const STREAK_MAX = 160;
const STREAK_LENGTH = 2.6; // 長度＝速度 × 這個倍數
export function createStreaks(scene) {
  const mat = new THREE.MeshBasicMaterial({ map: streakTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, STREAK_MAX);
  mesh.setColorAt(0, new THREE.Color());
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  scene.add(mesh);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const axis = new THREE.Vector3(0, 0, 1);
  const pos = new THREE.Vector3();
  const size = new THREE.Vector3();
  const color = new THREE.Color();
  return {
    update() {
      let n = 0;
      for (const p of G.particles) {
        if (p.kind !== 'streak' || n >= STREAK_MAX) continue;
        const speed = Math.hypot(p.vx, p.vy);
        const a = p.life / p.max;
        q.setFromAxisAngle(axis, Math.atan2(-p.vy, p.vx)); // 遊戲座標 y 向下
        size.set(Math.max(3, speed * STREAK_LENGTH) / TILE, (p.size * 1.1) / TILE, 1);
        m4.compose(pos.set(wx(p.x), wy(p.y), FX_Z), q, size);
        mesh.setMatrixAt(n, m4);
        const c = parseColor(p.color);
        mesh.setColorAt(n++, color.setRGB(c.r, c.g, c.b).multiplyScalar(a * 1.6));
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    },
  };
}

// 潑墨：毛筆甩出去的一抹——近端墨團、往右收成尖鋒，周圍帶飛沫。每張形狀不同
const SPLAT_KINDS = 4;
function splatTexture(seed) {
  const { c, ctx } = makeCanvas(256, 128);
  const rnd = (i) => hash2(i, seed * 17 + 5);
  ctx.fillStyle = '#0c0a0e';
  for (let i = 0; i < 9; i++) { // 往外甩的墨鋒
    const a = (rnd(i) - 0.5) * 1.1;
    const len = 90 + rnd(i + 20) * 120;
    const w = 5 + rnd(i + 40) * 11;
    ctx.save();
    ctx.translate(52, 64);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.quadraticCurveTo(len * 0.35, -w, len, 0);
    ctx.quadraticCurveTo(len * 0.35, w, -14, 0);
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 26; i++) { // 飛沫
    const d = 50 + rnd(i + 60) * 140;
    const a = (rnd(i + 90) - 0.5) * 1.2;
    ctx.beginPath();
    ctx.arc(52 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1.5 + rnd(i + 120) * 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(50, 64, 24, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  return smoothTexture(c);
}

export function createSplats(scene) {
  const textures = Array.from({ length: SPLAT_KINDS }, (_, i) => splatTexture(i));
  const geo = new THREE.PlaneGeometry(1, 0.5);
  geo.translate(0.3, 0, 0); // 以墨團為中心旋轉，墨鋒朝刀勢方向伸出
  const pool = [];
  const take = (i) => {
    if (pool[i]) return pool[i];
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    scene.add(m);
    pool.push(m);
    return m;
  };
  return {
    update() {
      let n = 0;
      for (const p of G.particles) {
        if (p.kind !== 'splat') continue;
        const m = take(n++);
        const a = p.life / p.max;
        const grow = 1 - (a * a * a) * 0.55; // 一開始猛地甩開，之後慢慢停住
        m.visible = true;
        const map = textures[Math.floor(p.seed * SPLAT_KINDS)];
        if (m.material.map !== map) { m.material.map = map; m.material.needsUpdate = true; }
        m.material.opacity = Math.min(1, a * 1.8) * 0.92;
        m.position.set(wx(p.x), wy(p.y), FX_Z - 0.05);
        m.rotation.z = -p.angle + (p.seed - 0.5) * 0.5;
        const s = ((p.size * 2) / TILE) * grow;
        m.scale.set(s, s, 1);
      }
      for (let i = n; i < pool.length; i++) pool[i].visible = false;
    },
  };
}
