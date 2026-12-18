// ===== 3D 角色總管：刀客、墨魘、骷髏鴉、饕餮（卡通渲染）、刀光；並驅動特效 =====
import * as THREE from 'three';
import { makeCanvas, smoothTexture, wx, wy } from './util.js';
import { createGlows, createCoins, createParticles, createBossFx, createClouds } from './fx.js';
import { createHero } from './chars/hero.js';
import { createWraith } from './chars/wraith.js';
import { createCrow } from './chars/crow.js';
import { createTaotie } from './chars/taotie.js';
import { createPickups } from './pickups.js';

const Z = { hero: 0.12, enemy: 0.02, boss: -0.15, fx: 0.35 };

// 刀光：半月弧貼圖（頭亮尾淡），依出招進度旋轉掃過
function slashTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  const steps = 60;
  for (let i = 0; i < steps; i++) {
    const a0 = -Math.PI * 0.55 + (i / steps) * Math.PI * 1.1;
    const k = i / steps;
    ctx.strokeStyle = `rgba(235,245,255,${(k * k).toFixed(3)})`;
    ctx.lineWidth = 6 + k * 16;
    ctx.beginPath();
    ctx.arc(128, 128, 100, a0, a0 + Math.PI * 1.1 / steps + 0.01);
    ctx.stroke();
  }
  return smoothTexture(c);
}

function createSlash(scene) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: slashTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  scene.add(mesh);
  return (p, x, y) => {
    const start = ATTACK.activeStart - 1;
    const on = p.attack >= start && p.attack <= ATTACK.activeEnd + 3;
    mesh.visible = on;
    if (!on) return null;
    const prog = Math.min(1, (p.attack - start) / (ATTACK.activeEnd - ATTACK.activeStart + 2));
    const fade = p.attack > ATTACK.activeEnd ? 1 - (p.attack - ATTACK.activeEnd) / 4 : 1;
    mesh.position.set(wx(x + p.facing * 6), wy(y - 10), Z.fx);
    mesh.scale.set(2.8 * p.facing, 2.8, 1);
    mesh.rotation.z = p.facing * (1.2 - prog * 2.4);
    mesh.material.opacity = 0.95 * fade;
    return { x: wx(x + p.facing * 26), y: wy(y - 10 - (prog - 0.5) * 30), a: fade };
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
  const hero = createHero(scene);
  const boss = createTaotie(scene);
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
        model = e.type === 'blob' ? createWraith(scene) : createCrow(scene);
        enemies.set(e, model);
      }
      const py = e.type === 'blob' ? e.y + e.h : e.y + e.h / 2;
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
    bossLight = { pos: new THREE.Vector3(wx(b.x + b.w / 2 + b.facing * 14), wy(b.y + 16), 1.5), intensity: b.state === 'dying' ? 0 : 3 };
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
