// ===== 3D 角色總管：刀客、墨魘、骷髏鴉、饕餮（卡通渲染）、刀光；並驅動特效 =====
import * as THREE from 'three';
import { makeCanvas, smoothTexture, wx, wy } from './util.js';
import { createGlows, createCoins, createParticles, createBossFx } from './fx.js';
import { createClouds } from './clouds.js';
import { createHero } from './chars/hero.js';
import { createHeroWithModel, heroSource } from './chars/heroModel.js';
import { createWraith, createBrute, wraithSource } from './chars/wraith.js';
import { createGuard, guardSource } from './chars/guard.js';
import { createCrow, crowSource } from './chars/crow.js';
import { createQiongqi, qiongqiSource } from './chars/qiongqi.js';
import { createBells } from './bells.js';
import { createSnowballs } from './snow.js';
import { createTaotie, taotieSource } from './chars/taotie.js';
import { createArcher, archerSource } from './chars/archer.js';
import { createRopes } from './ropes.js';
import { createTide } from './tide.js';
import { createStreaks, createSplats } from './impactFx.js';
import { createPickups } from './pickups.js';

const Z = { hero: 0.12, enemy: 0.02, boss: -0.45, fx: 0.35 };

// 刀光兩層：墨色筆刷弧（頭濃尾淡、筆鋒由細漸粗）墊底，在明亮的黃昏背景上勾出輪廓；
// 上面疊一道加亮的刃光（白熱核心、金紅外緣），暗處與白閃裡都看得見。依出招進度旋轉掃過
const SLASH_ARC = Math.PI * 1.1;
const SLASH_STEPS = 60;
const TIP_TAPER = 7;
function slashTexture(strokes) {
  const { c, ctx } = makeCanvas(256, 256);
  for (let i = 0; i < SLASH_STEPS; i++) {
    const k = i / SLASH_STEPS;
    const a0 = -SLASH_ARC / 2 + k * SLASH_ARC;
    for (const { r, rgb, alpha, width } of strokes(k)) {
      ctx.strokeStyle = `rgba(${rgb},${alpha.toFixed(3)})`;
      ctx.lineWidth = width * Math.min(1, (1 - k) * TIP_TAPER); // 刀尖收尖，不留方形的斷面
      ctx.beginPath();
      ctx.arc(128, 128, r, a0, a0 + SLASH_ARC / SLASH_STEPS + 0.01);
      ctx.stroke();
    }
  }
  return smoothTexture(c);
}
const inkStrokes = (k) => [{ r: 98, rgb: '20,18,24', alpha: 0.1 + k * 0.85, width: 6 + k * 38 }];
const edgeStrokes = (k) => [
  { r: 104, rgb: '216,64,42', alpha: k * 0.75, width: 4 + k * 26 },
  { r: 108, rgb: '255,190,110', alpha: k * k * 0.9, width: 2 + k * 15 },
  { r: 111, rgb: '255,250,236', alpha: k * k, width: 1 + k * 8 },
];

// 三刀各自的刀光：由上而下、反手由下往右上的扁弧（h 為負＝弧線反向掃）、又大又久的重劈
const ARCS = {
  0: { w: 3.5, h: 3.5, from: 1.3, to: -0.65, fade: 3, quick: 0, cy: 10 },
  1: { w: 4.0, h: -2.3, from: -0.7, to: 0.45, fade: 4, quick: 1, cy: 11 },
  2: { w: 5.0, h: 5.0, from: 2.1, to: 0.15, fade: 8, quick: 3, cy: 18 },
  // lead 是刀光比判定提早幾格出現。絕技：貼地的扁長弧、由下往上的大弧、繞身一整圈
  dash: { w: 5.6, h: 1.5, from: 0.5, to: -0.3, fade: 6, quick: 6, cy: 10 },
  riposte: { w: 7.6, h: -7.6, from: -1.7, to: 0.7, fade: 9, quick: 4, cy: 16 },
  burst: { w: 17, h: 8, from: 3.4, to: -2.9, fade: 12, quick: 3, cy: 14, lead: 4 },
};
// 狀態畫在主角背後的刀柄上，不另外占畫面：可以反擊時白光快閃；墨氣滿時金光緩緩明滅、金星往上飄
const RIPOSTE_GLOW = { rgb: '255,250,235', r: 20, beat: 0.5 };
const INK_GLOW = { rgb: '255,70,2', r: 18, beat: 0.1 };
const INK_MOTES = { count: 5, rise: 30, period: 70, r: 3.2 };
function heroGlow(glows, p, x, y, t) {
  const ready = p.riposte > 0 ? RIPOSTE_GLOW : inkFull(p) ? INK_GLOW : null;
  if (!ready) return;
  const cx = x + p.w / 2 - p.facing * 5;
  const beat = 0.75 + 0.25 * Math.sin(t * ready.beat);
  glows.add(cx, y + 4, Z.fx, ready.r, ready.rgb, beat);
  glows.add(cx, y + 4, Z.fx, ready.r * 0.35, '255,150,30', beat);
  if (ready !== INK_GLOW) return;
  for (let i = 0; i < INK_MOTES.count; i++) {
    const k = (t / INK_MOTES.period + i / INK_MOTES.count) % 1;
    const sway = Math.sin(t * 0.08 + i * 2.4) * 3;
    glows.add(x + p.w / 2 + (hash2(i, 7) - 0.5) * 20 + sway, y + p.h - k * INK_MOTES.rise, Z.fx, INK_MOTES.r, '255,105,6', Math.sin(k * Math.PI));
  }
}

const RISE_DEPTH = 26; // 圍攻戰的敵人從地下多深的地方爬出來（像素）
const OFFSCREEN = 48; // 離可視範圍多遠就不畫敵人（像素）
const RUSH_ARC = 1.2; // 疾行斬的刀光放大
const EDGE_GAIN = 1.7; // 刃光亮度（超過 1 才會泛光）

function createSlash(scene) {
  const plane = new THREE.PlaneGeometry(1, 1);
  const base = { transparent: true, depthWrite: false, side: THREE.DoubleSide };
  const ink = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ ...base, map: slashTexture(inkStrokes) }));
  const edge = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ ...base, map: slashTexture(edgeStrokes), blending: THREE.AdditiveBlending }));
  edge.material.color.setScalar(EDGE_GAIN);
  edge.position.z = 0.02;
  edge.renderOrder = 1;
  const mesh = new THREE.Group();
  mesh.add(ink, edge);
  scene.add(mesh);
  return (p, x, y) => {
    const s = slashOf(p);
    const arc = ARCS[p.slash];
    const start = s.activeStart - 1 - (arc.lead || 0);
    // 沒在出招時 attack 是 0；衝刺斬的 start 也是 0，要另外排除，否則刀光會一直黏在身上
    const on = p.attack > 0 && p.attack >= start && p.attack <= s.activeEnd + arc.fade;
    mesh.visible = on;
    if (!on) return null;
    const prog = Math.min(1, (p.attack - start) / (s.activeEnd - s.activeStart + 2 - arc.quick));
    const fade = p.attack > s.activeEnd ? 1 - (p.attack - s.activeEnd) / (arc.fade + 1) : 1;
    const size = p.rush ? RUSH_ARC : 1;
    mesh.position.set(wx(x + p.facing * 6), wy(y - arc.cy), Z.fx);
    mesh.scale.set(arc.w * size * p.facing, arc.h * size, 1);
    mesh.rotation.z = p.facing * lerp(arc.from, arc.to, prog);
    ink.material.opacity = 0.95 * fade;
    edge.material.opacity = fade * fade;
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

const SOURCES = {
  hero: heroSource, wraith: wraithSource, guard: guardSource, crow: crowSource, archer: archerSource, taotie: taotieSource, qiongqi: qiongqiSource,
};
// 這些模型是否都解析好了；還沒開始的會在這時開始
export const modelsReady = (names) => names.map((name) => SOURCES[name]()).every((source) => source.settled);

export function createActors(scene) {
  const hero = createHeroWithModel(scene, createHero);
  const bosses = {}; // 進到牠那一關才建立
  const createBoss = { taotie: createTaotie, qiongqi: createQiongqi };
  const createEnemy = { blob: createWraith, brute: createBrute, guard: createGuard, bat: createCrow, archer: createArcher };
  const enemies = new Map();
  const glows = createGlows(scene);
  const coins = createCoins(scene);
  const pickups = createPickups(scene);
  const particles = createParticles(scene);
  const streaks = createStreaks(scene);
  const splats = createSplats(scene);
  const bossFx = createBossFx(scene);
  const clouds = createClouds(scene);
  const slash = createSlash(scene);
  const ropes = createRopes(scene);
  const tide = createTide(scene);
  const bells = createBells(scene);
  const snowballs = createSnowballs(scene);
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
    heroGlow(glows, p, x, y, t);
    const tip = slash(view, x + p.w / 2, y + p.h);
    if (tip) glows.addWorld(tip.x, tip.y, Z.fx, 0.5, '200,220,255', 0.8 * tip.a);
    heroLight.set(wx(x + p.w / 2 + p.facing * 4), wy(y + 6), 1.2);
  }

  function updateEnemies(t) {
    const seen = new Set();
    for (const e of G.enemies) {
      if (!e.active && !e.rise) continue;
      seen.add(e);
      let model = enemies.get(e);
      if (!model) {
        model = createEnemy[e.type](scene);
        enemies.set(e, model);
      }
      // 畫面外的不更新也不畫：敵人成群之後，走過沒打的會累積很多隻
      model.root.visible = e.x + e.w > G.camX - OFFSCREEN && e.x < G.camX + VW + OFFSCREEN;
      if (!model.root.visible) continue;
      const py = e.type === 'bat' ? e.y + e.h / 2 : e.y + e.h;
      const sink = e.rise ? (e.rise / RISE.frames) ** 2 * RISE_DEPTH : 0;
      model.root.position.set(wx(e.x + e.w / 2), wy(py + sink), Z.enemy);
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
    for (const model of Object.values(bosses)) model.root.visible = false;
    if (b) bosses[b.type] ||= createBoss[b.type](scene); // 進關就先備好，登場時才不會頓一下
    if (!visible) return;
    const boss = bosses[b.type];
    boss.root.visible = true;
    let py = b.y + b.h;
    if (boss.risesFromGround && b.state === 'intro') py += (1 - Math.min(1, Math.max(0, (b.t - 20) / 110))) * 50;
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
      ropes.update(t, glows);
      tide(t, glows);
      bells.update(t);
      snowballs();
      for (const em of G.embers) {
        const y = em.y + 5 + Math.sin(t * 0.08 + em.phase) * 1.5;
        coins.add(em.x + 4, y, t * 0.05 + em.phase);
        glows.add(em.x + 4, y, Z.fx, 5, '255,210,120', 0.25);
      }
      particles.update(glows, coins, t);
      streaks.update();
      splats.update();
      pickups.update(t, glows);
      bossFx.update(t, glows);
      coins.end();
      glows.end();
    },
    heroLight,
    lights: ropes.lights, // 吊燈與落地的火
    get bossLight() { return bossLight; },
  };
}
