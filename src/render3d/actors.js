// ===== 3D 角色總管：刀客、墨魘、骷髏鴉、饕餮（卡通渲染）、刀光；並驅動特效 =====
import * as THREE from 'three';
import { makeCanvas, smoothTexture, wx, wy } from './util.js';
import { createGlows, createCoins, createParticles, createBossFx } from './fx.js';
import { createClouds } from './clouds.js';
import { createHero } from './chars/hero.js';
import { createHeroWithModel } from './chars/heroModel.js';
import { createWraith, preloadWraith } from './chars/wraith.js';
import { createGuard, preloadGuard } from './chars/guard.js';
import { createCrow, preloadCrow } from './chars/crow.js';
import { createTaotie } from './chars/taotie.js';
import { createPickups } from './pickups.js';

const Z = { hero: 0.12, enemy: 0.02, boss: -0.45, fx: 0.35 };

// 刀光：墨色筆刷弧（頭濃尾淡、筆鋒由細漸粗），刀口一道朱紅與米白高光；依出招進度旋轉掃過。
// 用一般混色而非加法混色：墨色在明亮的黃昏背景上才看得見
const SLASH_ARC = Math.PI * 1.1;
const SLASH_STEPS = 60;
function slashTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  ctx.lineCap = 'round';
  for (let i = 0; i < SLASH_STEPS; i++) {
    const k = i / SLASH_STEPS;
    const a0 = -SLASH_ARC / 2 + k * SLASH_ARC;
    const seg = SLASH_ARC / SLASH_STEPS + 0.01;
    const width = 4 + k * 22;
    const arc = (r, color, w) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(128, 128, r, a0, a0 + seg);
      ctx.stroke();
    };
    arc(100, `rgba(20,18,24,${(0.15 + k * 0.8).toFixed(3)})`, width); // 墨身
    arc(100 + width / 2 - 1, `rgba(216,64,42,${(k * 0.9).toFixed(3)})`, 2); // 刀口朱紅
    arc(100 + width / 2 - 3, `rgba(255,244,224,${(k * k * 0.9).toFixed(3)})`, 1.5); // 刃光
  }
  return smoothTexture(c);
}

// 三刀各自的刀光：由上而下、反手由下往右上的扁弧（h 為負＝弧線反向掃）、又大又久的重劈
const ARCS = [
  { w: 2.8, h: 2.8, from: 1.2, to: -1.2, fade: 3, quick: 0, cy: 10 },
  { w: 3.2, h: -1.7, from: -0.7, to: 0.45, fade: 4, quick: 1, cy: 11 },
  { w: 4.0, h: 4.0, from: 2.1, to: 0.15, fade: 8, quick: 3, cy: 18 },
];

function createSlash(scene) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: slashTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  );
  scene.add(mesh);
  return (p, x, y) => {
    const s = slashOf(p);
    const arc = ARCS[p.slash];
    const start = s.activeStart - 1;
    const on = p.attack >= start && p.attack <= s.activeEnd + arc.fade;
    mesh.visible = on;
    if (!on) return null;
    const prog = Math.min(1, (p.attack - start) / (s.activeEnd - s.activeStart + 2 - arc.quick));
    const fade = p.attack > s.activeEnd ? 1 - (p.attack - s.activeEnd) / (arc.fade + 1) : 1;
    mesh.position.set(wx(x + p.facing * 6), wy(y - arc.cy), Z.fx);
    mesh.scale.set(arc.w * p.facing, arc.h, 1);
    mesh.rotation.z = p.facing * lerp(arc.from, arc.to, prog);
    mesh.material.opacity = 0.95 * fade;
    return { x: wx(x + p.facing * 26), y: wy(y - arc.cy + lerp(arc.from, arc.to, prog) * -12), a: fade };
  };
}

const tmp = new THREE.Vector3();
function emitMarkers(glows, markers) {
  for (const m of markers) {
    m.obj.getWorldPosition(tmp);
    glows.addWorld(tmp.x, tmp.y, tmp.z + 0.1, m.r, m.rgb, m.a);
  }
}

export function createActors(scene) {
  const hero = createHeroWithModel(scene, createHero);
  const boss = createTaotie(scene);
  preloadWraith();
  preloadGuard();
  preloadCrow();
  const createEnemy = { blob: createWraith, guard: createGuard, bat: createCrow };
  const enemies = new Map();
  const glows = createGlows(scene);
  const coins = createCoins(scene);
  const pickups = createPickups(scene);
  const particles = createParticles(scene);
  const bossFx = createBossFx(scene);
  const clouds = createClouds(scene);
  const slash = createSlash(scene);
  const heroLight = new THREE.Vector3();
  let bossLight = null;

  function updateHero(alpha, t) {
    const p = G.player;
    const x = lerp(p.prevX, p.x, alpha);
    const y = lerp(p.prevY, p.y, alpha);
    const view = { ...p, x, y };
    hero.root.position.set(wx(x + p.w / 2), wy(y + p.h), Z.hero);
    hero.root.visible = !(p.inv > 0 && Math.floor(p.inv / 4) % 2);
    hero.update(view, t, G.state === 'dying' ? G.stateTimer : 0);
    hero.root.updateMatrixWorld(true);
    emitMarkers(glows, hero.markers);
    const tip = slash(view, x + p.w / 2, y + p.h);
    if (tip) glows.addWorld(tip.x, tip.y, Z.fx, 0.5, '200,220,255', 0.8 * tip.a);
    heroLight.set(wx(x + p.w / 2 + p.facing * 4), wy(y + 6), 1.2);
  }

  function updateEnemies(t) {
    const seen = new Set();
    for (const e of G.enemies) {
      if (!e.active) continue;
      seen.add(e);
      let model = enemies.get(e);
      if (!model) {
        model = createEnemy[e.type](scene);
        enemies.set(e, model);
      }
      const py = e.type === 'bat' ? e.y + e.h / 2 : e.y + e.h;
      model.root.position.set(wx(e.x + e.w / 2), wy(py), Z.enemy);
      model.update(e, t);
      model.root.updateMatrixWorld(true);
      emitMarkers(glows, model.markers());
    }
    for (const [e, model] of enemies) {
      if (!seen.has(e)) { model.dispose(); enemies.delete(e); }
    }
  }

  function updateBoss(t) {
    const b = G.boss;
    bossLight = null;
    const visible = !!b && b.state !== 'dormant' && b.state !== 'dead';
    boss.root.visible = visible;
    if (!visible) return;
    let py = b.y + b.h;
    if (b.state === 'intro') py += (1 - Math.min(1, Math.max(0, (b.t - 20) / 110))) * 50;
    if (b.state === 'dying') py += b.t * 0.08;
    boss.root.position.set(wx(b.x + b.w / 2), wy(py), Z.boss);
    boss.update(b, t);
    boss.root.updateMatrixWorld(true);
    emitMarkers(glows, boss.markers(b));
    bossLight = { pos: new THREE.Vector3(wx(b.x + b.w / 2 + b.facing * 14), wy(b.y + 16), 3.2), intensity: b.state === 'dying' ? 0 : 3 };
  }

  return {
    update(alpha, t) {
      glows.begin();
      coins.begin();
      updateHero(alpha, t);
      updateEnemies(t);
      updateBoss(t);
      clouds.update(alpha, t, glows);
      for (const em of G.embers) {
        const y = em.y + 5 + Math.sin(t * 0.08 + em.phase) * 1.5;
        coins.add(em.x + 4, y, t * 0.05 + em.phase);
        glows.add(em.x + 4, y, Z.fx, 5, '255,210,120', 0.25);
      }
      particles.update(glows, coins, t);
      pickups.update(t, glows);
      bossFx.update(t, glows);
      coins.end();
      glows.end();
    },
    heroLight,
    get bossLight() { return bossLight; },
  };
}
