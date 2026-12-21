// ===== 動態特效：光點、3D 銅錢、粒子、魔王預警／封印／飛行物、浮雲平台 =====
import * as THREE from 'three';
import { radialGlowTexture, wx, wy, parseColor, makeCanvas, smoothTexture } from './util.js';
import { coinFaceTexture, talismanTexture } from './textures.js';
import { outlineMat } from './toon.js';

const Z = { fx: 0.35 };

// ---------- 光點（加法混色的小光暈） ----------
export function createGlows(scene) {
  const tex = radialGlowTexture();
  const pool = [];
  let used = 0;
  function get() {
    if (used < pool.length) return pool[used++];
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(s);
    pool.push(s);
    used++;
    return s;
  }
  return {
    begin() { used = 0; },
    add(px, py, z, rPx, rgb, alpha) {
      const s = get();
      const c = parseColor(`rgb(${rgb})`);
      s.visible = true;
      s.position.set(wx(px), wy(py), z);
      const size = (rPx * 2.4) / TILE;
      s.scale.set(size, size, 1);
      s.material.color.setRGB(c.r, c.g, c.b);
      s.material.opacity = Math.min(1, alpha);
    },
    // 直接以世界座標（單位：格）加入光點，給 3D 角色身上的眼睛、提燈使用
    addWorld(x, y, z, r, rgb, alpha) {
      const s = get();
      const c = parseColor(`rgb(${rgb})`);
      s.visible = true;
      s.position.set(x, y, z);
      s.scale.set(r * 2.4, r * 2.4, 1);
      s.material.color.setRGB(c.r, c.g, c.b);
      s.material.opacity = Math.min(1, alpha);
    },
    end() { for (let i = used; i < pool.length; i++) pool[i].visible = false; },
  };
}

// ---------- 銅錢（真 3D 圓錢，會旋轉） ----------
const COIN_MAX = 256;
const COIN_OUTLINE = 0.016;
export function createCoins(scene) {
  const geo = new THREE.CylinderGeometry(0.3, 0.3, 0.07, 20);
  geo.rotateX(Math.PI / 2);
  const face = new THREE.MeshLambertMaterial({ map: coinFaceTexture(), alphaTest: 0.5, emissive: '#5a3a08', emissiveIntensity: 1 });
  const side = new THREE.MeshLambertMaterial({ color: '#c4923a', emissive: '#3a2406' });
  const mesh = new THREE.InstancedMesh(geo, [side, face, face], COIN_MAX);
  mesh.frustumCulled = false; // 位置每格都在變，引擎算出的可見範圍會過時
  mesh.castShadow = true;
  scene.add(mesh);
  // 墨色描邊：銅錢疊在金黃、橘紅樹冠前也能一眼分辨
  const outline = new THREE.InstancedMesh(geo, outlineMat(COIN_OUTLINE, '#2e2016'), COIN_MAX);
  outline.frustumCulled = false;
  outline.instanceMatrix = mesh.instanceMatrix; // 與銅錢共用同一組位置
  scene.add(outline);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  let n = 0;
  return {
    begin() { n = 0; },
    add(px, py, spin) {
      if (n >= COIN_MAX) return;
      e.set(0, spin, 0);
      q.setFromEuler(e);
      v.set(wx(px), wy(py), 0);
      m4.compose(v, q, one);
      mesh.setMatrixAt(n++, m4);
    },
    end() {
      mesh.count = n;
      outline.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------- 粒子（點雲，含每點顏色與透明度） ----------
export function createParticles(scene) {
  const MAX = 800;
  const pos = new Float32Array(MAX * 3);
  const col = new Float32Array(MAX * 4);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const sizes = new Float32Array(MAX);
  geo.setAttribute('psize', new THREE.BufferAttribute(sizes, 1));
  const mat = new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, depthWrite: false });
  // 每個粒子自己的大小：墨點有大有小，命中潑墨與吸氣氣流才看得出來
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float psize;')
      .replace('gl_PointSize = size;', 'gl_PointSize = size * psize;');
  };
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  return {
    update(glows, coins, t) {
      let n = 0;
      for (const p of G.particles) {
        if (p.kind === 'ember') {
          coins.add(p.x, p.y, t * 0.3);
          if (p.glow) glows.add(p.x, p.y, Z.fx, 7, p.glow, 0.6);
          continue;
        }
        if (n >= MAX) break;
        const a = Math.max(0, Math.min(1, p.life / p.max));
        const c = parseColor(p.color || '#ffffff');
        pos[n * 3] = wx(p.x);
        pos[n * 3 + 1] = wy(p.y);
        pos[n * 3 + 2] = Z.fx;
        col.set([c.r, c.g, c.b, a * c.a], n * 4);
        sizes[n] = Math.max(p.size || 0, PARTICLE_BASE_SIZE) / PARTICLE_BASE_SIZE; // 2 以下維持原本大小
        n++;
        if (p.kind === 'ring') glows.add(p.x, p.y, Z.fx, 8 + (1 - a) * 16, '255,235,200', a * 0.9);
        else if (p.glow) glows.add(p.x, p.y, Z.fx, p.kind === 'streak' ? 4 : 5, p.glow, a * 0.7);
      }
      geo.setDrawRange(0, n);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      geo.attributes.psize.needsUpdate = true;
    },
  };
}
const PARTICLE_BASE_SIZE = 2;

// 預警光幕貼圖：底部濃、往上漸淡
function warningTexture() {
  const { c, ctx } = makeCanvas(8, 128);
  const g = ctx.createLinearGradient(0, 128, 0, 0);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 8, 128);
  return smoothTexture(c);
}

const WARN_Z = 0.7; // 預警光幕畫在地面正面之前

// ---------- 魔王的預警、封印、飛行物、墨池 ----------
export function createBossFx(scene) {
  const red = new THREE.MeshBasicMaterial({ color: '#ff3020', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), red);
  line.rotation.x = -Math.PI / 2;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.4, 40), red);
  ring.rotation.x = -Math.PI / 2;
  ring.scale.y = 0.6; // 壓成橢圓，留在土坡頂面上，不跑出前緣蓋到土層（主要提示改由直立光柱負責）
  // 直立預警：鏡頭俯角只有 9°，平貼地面的提示看起來只是一條細線，另加面向鏡頭的紅色光幕
  const warnTex = warningTexture();
  const warnMat = new THREE.MeshBasicMaterial({ map: warnTex, color: '#ff3a20', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pillar = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 7), warnMat);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.2), warnMat);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: '#060508', transparent: true, opacity: 0.9 }));
  pool.rotation.x = -Math.PI / 2;
  const barrier = new THREE.Group();
  const column = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 14), new THREE.MeshBasicMaterial({ color: '#ff2a18', transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }));
  column.position.y = 7;
  barrier.add(column);
  const talisTex = talismanTexture();
  const talismans = [0, 1, 2, 3].map((k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.25), new THREE.MeshLambertMaterial({ map: talisTex, emissive: '#5a3010', side: THREE.DoubleSide }));
    m.position.set(0, 3.2 + k * 2.4, 0.1);
    barrier.add(m);
    return m;
  });
  const flameGeo = new THREE.SphereGeometry(0.32, 12, 10);
  // 吐焰：外層青綠鬼火（加亮混合）＋內層熔金白熱核心，和魔王的青銅綠／金配色一致
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: '#3ad0a0', transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending });
  const flameCoreMat = new THREE.MeshBasicMaterial({ color: '#ffe8a0' });
  const coneGeo = new THREE.ConeGeometry(0.14, 0.6, 5);
  const coneMat = new THREE.MeshLambertMaterial({ color: '#3a5a48', emissive: '#1a2a20' }); // 震波碎岩：青銅色
  const shotMeshes = [];
  scene.add(line, ring, pool, barrier, pillar, wall);

  function shotMesh(i, kind) {
    let m = shotMeshes[i];
    if (m && m.userData.kind !== kind) { scene.remove(m); m = null; }
    if (!m) {
      if (kind === 'flame') {
        m = new THREE.Group();
        const outer = new THREE.Mesh(flameGeo, flameOuterMat);
        outer.scale.setScalar(1.35);
        const core = new THREE.Mesh(flameGeo, flameCoreMat);
        core.scale.setScalar(0.6);
        m.add(outer, core);
      }
      else {
        m = new THREE.Group();
        for (let k = 0; k < 3; k++) {
          const c = new THREE.Mesh(coneGeo, coneMat);
          c.position.set(-0.25 + k * 0.25, 0.3, -0.3 + k * 0.3);
          c.castShadow = true;
          m.add(c);
        }
      }
      m.userData.kind = kind;
      scene.add(m);
      shotMeshes[i] = m;
    }
    m.visible = true;
    return m;
  }

  // 震波：多層大型光暈（外圈赤紅、中層橙金、核心白熱）＋往上竄的火柱＋往後拖曳的殘光，隨時間脈動。
  // 畫在地面正面（FRONT_Z）之前，避免下半部被土坡擋住
  const SHOCK_Z = 0.85;
  function shockGlow(glows, s, t) {
    const cx = s.x + s.w / 2;
    const cy = s.y + s.h - 6;
    const beat = 0.85 + 0.15 * Math.sin(t * 0.6 + s.x * 0.05);
    const back = -Math.sign(s.vx || 1);
    // 外圈只是氣氛（調淡），白熱核心才是實際判定範圍（加亮加大）
    glows.add(cx, cy - 8, SHOCK_Z, 58 * beat, '255,60,20', 0.35);
    glows.add(cx, cy - 6, SHOCK_Z, 30 * beat, '255,150,60', 0.6);
    glows.add(cx, cy - 4, SHOCK_Z, 17, '255,245,210', 1);
    glows.add(cx, cy - 4, SHOCK_Z, 9, '255,255,255', 1);
    for (let k = 1; k <= 3; k++) glows.add(cx, cy - 6 - k * 12, SHOCK_Z, 16 - k * 3, '255,120,50', 0.55 - k * 0.12);
    for (let k = 1; k <= 4; k++) glows.add(cx + back * k * 11, cy - 4, SHOCK_Z, 22 - k * 4, '255,100,40', 0.5 - k * 0.1);
  }

  // 吐焰前搖、鯨吞最後階段（即將咬合）：嘴部聚光，提示招式來了
  const BITE_WARN = 20;
  function mouthWarning(glows, b) {
    if (!b) return;
    const spitting = b.state === 'windSpit';
    const biting = b.state === 'inhale' && b.t > timing(b, 'inhale') - BITE_WARN;
    if (!spitting && !biting) return;
    const m = mouthPoint(b);
    const k = spitting ? Math.min(1, b.t / timing(b, 'windSpit')) : 1;
    const flick = 0.75 + 0.25 * Math.sin(b.t * 0.9);
    const rgb = spitting ? '140,255,180' : '255,90,60';
    glows.add(m.x, m.y, SHOCK_Z, (10 + k * 26) * flick, rgb, 0.85);
    glows.add(m.x, m.y, SHOCK_Z, 6 + k * 6, '255,255,240', 0.9);
  }

  // 落地瞬間：腳下爆出一圈大型閃光，向外擴散後淡出
  function landingFlash(glows, b) {
    if (!b || b.state !== 'land' || b.t > 24) return;
    const k = b.t / 24;
    glows.add(b.x + b.w / 2, arenaGround() - 10, SHOCK_Z, 60 + k * 110, '255,110,40', 0.9 * (1 - k));
    glows.add(b.x + b.w / 2, arenaGround() - 8, SHOCK_Z, 28 + k * 40, '255,235,190', 1 - k);
  }

  function update(t, glows) {
    const b = G.boss;
    const groundY = wy(arenaGround());
    const pulse = 0.5 + 0.5 * Math.sin(t * 0.5);
    line.visible = !!b && b.state === 'windCharge';
    wall.visible = line.visible;
    if (line.visible) {
      const x0 = wx(b.facing > 0 ? b.x + b.w : b.x);
      const x1 = wx(b.facing > 0 ? arenaRight() : arenaLeft());
      line.scale.x = Math.abs(x1 - x0);
      line.position.set((x0 + x1) / 2, groundY + 0.02, 0);
      wall.scale.x = Math.abs(x1 - x0);
      wall.position.set((x0 + x1) / 2, groundY + 1.1, WARN_Z);
      red.opacity = 0.35 + pulse * 0.5;
      warnMat.opacity = 0.35 + pulse * 0.45;
    }
    ring.visible = !!b && (b.state === 'windLeap' || b.state === 'leap');
    pillar.visible = ring.visible;
    if (ring.visible) {
      ring.position.set(wx(b.targetX), groundY + 0.02, 0);
      pillar.position.set(wx(b.targetX), groundY + 3.5, WARN_Z);
      red.opacity = 0.4 + pulse * 0.5;
      warnMat.opacity = 0.45 + pulse * 0.5;
    }
    pool.visible = !!b && b.state === 'intro';
    if (pool.visible) {
      const s = Math.min(1, b.t / 40) * 2.6 + 0.4;
      pool.scale.set(s, s * 0.6, 1);
      pool.position.set(wx(b.x + b.w / 2), groundY + 0.02, 0);
    }
    barrier.visible = !!G.arenaLock;
    if (barrier.visible) {
      barrier.position.set(wx(arenaRight()), groundY, 0);
      talismans.forEach((m, k) => { m.rotation.z = Math.sin(t * 0.03 + k) * 0.08; });
      column.material.opacity = 0.18 + 0.1 * Math.sin(t * 0.2);
      glows.add(arenaRight(), arenaGround() - 60, 0.2, 22, '255,60,40', 0.35);
    }
    G.bossShots.forEach((s, i) => {
      const m = shotMesh(i, s.kind);
      if (s.kind === 'flame') {
        m.position.set(wx(s.x + s.w / 2), wy(s.y + s.h / 2), Z.fx);
        glows.add(s.x + s.w / 2, s.y + s.h / 2, Z.fx, 14, '90,230,170', 0.8);
        glows.add(s.x + s.w / 2, s.y + s.h / 2, Z.fx, 6, '255,230,160', 0.9);
        // 拖尾：沿飛行反方向的漸小光點
        for (let k = 1; k <= 3; k++) {
          glows.add(s.x + s.w / 2 - s.vx * k * 2.2, s.y + s.h / 2 - s.vy * k * 2.2, Z.fx, 10 - k * 2, '70,210,160', 0.5 - k * 0.12);
        }
      } else {
        m.position.set(wx(s.x + s.w / 2), groundY, 0);
        shockGlow(glows, s, t);
      }
    });
    landingFlash(glows, b);
    mouthWarning(glows, b);
    for (let i = G.bossShots.length; i < shotMeshes.length; i++) if (shotMeshes[i]) shotMeshes[i].visible = false;
  }
  return { update };
}

// ---------- 浮雲平台（數顆球體組成的立體雲） ----------
export function createClouds(scene) {
  const geo = new THREE.SphereGeometry(1, 14, 10);
  const mat = new THREE.MeshLambertMaterial({ color: '#eef0f6', emissive: '#4a5470', emissiveIntensity: 0.6 });
  const shade = new THREE.MeshLambertMaterial({ color: '#b8c0d4', emissive: '#2a3048' });
  const puffs = [[0.35, 0.05, 0.42, mat], [0.95, 0.12, 0.55, mat], [1.6, 0.16, 0.6, mat], [2.25, 0.12, 0.55, mat], [2.75, 0.05, 0.4, mat],
    [0.9, -0.18, 0.45, shade], [1.9, -0.2, 0.5, shade]];
  const groups = new Map();
  return {
    update(alpha, t, glows) {
      for (const pl of G.platforms) {
        let g = groups.get(pl);
        if (!g) {
          g = new THREE.Group();
          puffs.forEach(([x, y, r, m]) => {
            const s = new THREE.Mesh(geo, m);
            s.position.set(x, y, 0);
            s.scale.set(r, r * 0.75, r * 1.3);
            s.castShadow = true;
            g.add(s);
          });
          scene.add(g);
          groups.set(pl, g);
        }
        const x = lerp(pl.prevX, pl.x, alpha);
        g.position.set(wx(x), wy(pl.y) - 0.45 + Math.sin(t * 0.05 + pl.phase) * 0.04, 0);
        glows.add(x + pl.w / 2, pl.y + 4, -0.6, 22, '170,200,255', 0.22);
      }
      for (const [pl, g] of groups) {
        if (!G.platforms.includes(pl)) { scene.remove(g); groups.delete(pl); }
      }
    },
  };
}

