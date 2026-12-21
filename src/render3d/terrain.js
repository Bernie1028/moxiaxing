// ===== 地形：連續地面擠出成圓角土坡（草頂＋土壁＋草簾）；方塊、木棧板、竹樁 =====
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { earthTexture, detailTexture, blockTextures, grassFringeTexture, normalMapFrom } from './textures.js';
import { disposeTree } from './util.js';

const FRONT_Z = 0.55;  // 土坡正面位置（角色站在頂面 z = 0 一帶）
const DEPTH = 2.0;
const BEVEL = 0.12;
const BOTTOM = -3;
const GRASS = new THREE.Color('#a89a48'); // 秋日草皮：偏枯黃，和地坪一致
const GRASS_DRY = new THREE.Color('#c8a050');
const EARTH = new THREE.Color('#8a5c3a');

// 每一欄的地面頂端列（沒有地面為 -1）
function columnTops() {
  const tops = [];
  for (let tx = 0; tx < LW; tx++) {
    let top = -1;
    for (let ty = 0; ty < LH; ty++) if (level.grid[ty][tx] === '#') { top = ty; break; }
    tops.push(top);
  }
  return tops;
}

function runs(tops) {
  const out = [];
  let start = -1;
  for (let x = 0; x <= LW; x++) {
    const has = x < LW && tops[x] >= 0;
    if (has && start < 0) start = x;
    if (!has && start >= 0) { out.push([start, x - 1]); start = -1; }
  }
  return out;
}

// 階梯狀外框 → 圓角形狀
function runShape(tops, x0, x1) {
  const H = (x) => LH - tops[x];
  const pts = [[x0, BOTTOM], [x0, H(x0)]];
  for (let x = x0; x <= x1; x++) {
    pts.push([x + 1, H(x)]);
    if (x < x1 && H(x + 1) !== H(x)) pts.push([x + 1, H(x + 1)]);
  }
  pts.push([x1 + 1, BOTTOM]);
  const shape = new THREE.Shape();
  const n = pts.length;
  pts.forEach((p, i) => {
    const prev = pts[(i - 1 + n) % n];
    const next = pts[(i + 1) % n];
    const r = p[1] <= BOTTOM ? 0 : 0.16;
    const lenIn = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    const lenOut = Math.hypot(next[0] - p[0], next[1] - p[1]);
    const rr = Math.min(r, lenIn / 2, lenOut / 2);
    const a = [p[0] + ((prev[0] - p[0]) / lenIn) * rr, p[1] + ((prev[1] - p[1]) / lenIn) * rr];
    const b = [p[0] + ((next[0] - p[0]) / lenOut) * rr, p[1] + ((next[1] - p[1]) / lenOut) * rr];
    if (i === 0) shape.moveTo(a[0], a[1]); else shape.lineTo(a[0], a[1]);
    shape.quadraticCurveTo(p[0], p[1], b[0], b[1]);
  });
  shape.closePath();
  return shape;
}

// 側面（含頂面）以頂點色區分：朝上＝草地、其餘＝土壁
function colorizeSides(geo) {
  const nrm = geo.attributes.normal;
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const up = nrm.getY(i);
    const t = THREE.MathUtils.smoothstep(up, 0.35, 0.8);
    const dry = hash2(Math.floor(pos.getX(i) * 2), 3) * 0.35;
    c.copy(EARTH).lerp(GRASS.clone().lerp(GRASS_DRY, dry), t);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function buildGround(group, tops) {
  const earth = earthTexture();
  earth.repeat.set(0.25, 0.25);
  const detail = detailTexture();
  detail.repeat.set(0.5, 0.5);
  // 法線貼圖由同一張手繪貼圖推算：地層、小石、草地筆觸在夕陽斜照下有起伏
  const capMat = new THREE.MeshLambertMaterial({ map: earth, normalMap: normalMapFrom(earth, 3), normalScale: new THREE.Vector2(1, 1) });
  const sideMat = new THREE.MeshLambertMaterial({ map: detail, vertexColors: true, normalMap: normalMapFrom(detail, 2.5) });
  for (const [x0, x1] of runs(tops)) {
    const geo = new THREE.ExtrudeGeometry(runShape(tops, x0, x1), {
      depth: DEPTH, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: 0.1, bevelOffset: -0.1, bevelSegments: 3, curveSegments: 3,
    });
    colorizeSides(geo);
    const mesh = new THREE.Mesh(geo, [capMat, sideMat]);
    mesh.position.z = FRONT_Z - DEPTH - BEVEL;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

// 坑洞深淵：每個坑的後方豎一面崖壁，從坑緣高度往下由土色漸暗到墨黑。
// 遮住坑後方的地坪，坑看起來深不見底，不會被誤認成可以跳下去的低地
const ABYSS_BOTTOM = BOTTOM - 10;
const ABYSS_OVERLAP = 0.3; // 左右多伸入土坡，避免和土坡之間露縫
const ABYSS_Z = -1.4; // 在遠景地坪前緣（z = -1.5）之前，地坪邊不會從崖壁前露出一條線
function abyssTexture() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#4a2e1e');
  g.addColorStop(0.1, '#1e130e');
  g.addColorStop(0.35, '#070405');
  g.addColorStop(1, '#000000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildAbyss(group, tops) {
  const mat = new THREE.MeshBasicMaterial({ map: abyssTexture() });
  const list = runs(tops);
  for (let i = 0; i + 1 < list.length; i++) {
    const left = list[i][1];
    const right = list[i + 1][0];
    const top = Math.min(LH - tops[left], LH - tops[right]) - 0.15;
    const w = right - left - 1 + ABYSS_OVERLAP * 2;
    const h = top - ABYSS_BOTTOM;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    wall.position.set(left + 1 - ABYSS_OVERLAP + w / 2, ABYSS_BOTTOM + h / 2, ABYSS_Z);
    group.add(wall);
  }
}

// 崖邊草簾：每一欄頂端前緣垂下一片草
function buildFringe(group, tops) {
  const cols = [];
  tops.forEach((top, x) => { if (top >= 0) cols.push(x); });
  const mat = new THREE.MeshLambertMaterial({ map: grassFringeTexture(), alphaTest: 0.45, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.08, 0.5), mat, cols.length);
  const m4 = new THREE.Matrix4();
  cols.forEach((x, i) => {
    m4.makeTranslation(x + 0.5, LH - tops[x] - 0.2, FRONT_Z + BEVEL + 0.02);
    mesh.setMatrixAt(i, m4);
  });
  mesh.receiveShadow = true;
  group.add(mesh);
}

function collectBlocks() {
  const out = { B: [], rune: [], plank: [], spike: [] };
  for (let ty = 0; ty < LH; ty++) {
    for (let tx = 0; tx < LW; tx++) {
      const c = level.grid[ty][tx];
      if (c === 'B') out.B.push({ tx, ty });
      else if (c === '?' || c === 'U') out.rune.push({ tx, ty });
      else if (c === '=') out.plank.push({ tx, ty });
      else if (c === '^') out.spike.push({ tx, ty });
    }
  }
  return out;
}

function instanced(geo, mat, count) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
  mesh.count = count;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const m4 = new THREE.Matrix4();
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

export function createTerrain(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const tops = columnTops();
  buildGround(group, tops);
  buildAbyss(group, tops);
  buildFringe(group, tops);

  const tiles = collectBlocks();
  const t = blockTextures();
  const cube = new RoundedBoxGeometry(0.98, 0.98, 0.98, 3, 0.1);
  const brick = instanced(cube, new THREE.MeshLambertMaterial({ map: t.stone, normalMap: normalMapFrom(t.stone, 4) }), tiles.B.length);
  const runeMat = new THREE.MeshLambertMaterial({ map: t.rune, normalMap: normalMapFrom(t.rune, 3), emissive: new THREE.Color('#ffb040'), emissiveMap: t.runeGlow, emissiveIntensity: 0.8 });
  const rune = instanced(cube, runeMat, tiles.rune.length);
  const used = instanced(cube, new THREE.MeshLambertMaterial({ map: t.used, normalMap: normalMapFrom(t.used, 3) }), tiles.rune.length);
  const plank = instanced(new RoundedBoxGeometry(1, 0.28, 1.3, 2, 0.06), new THREE.MeshLambertMaterial({ map: t.plank, normalMap: normalMapFrom(t.plank, 4) }), tiles.plank.length);
  tiles.plank.forEach((p, i) => {
    m4.makeTranslation(p.tx + 0.5, LH - p.ty - 0.14, -0.2);
    plank.setMatrixAt(i, m4);
  });
  // 竹樁：削尖的竹子，前後兩排
  const stakeGeo = new THREE.ConeGeometry(0.08, 0.8, 6);
  // 竹樁墨黑帶暗紅：在秋草上一眼可辨
  const stakes = instanced(stakeGeo, new THREE.MeshLambertMaterial({ color: '#2a2024', emissive: '#6a140a' }), tiles.spike.length * 6);
  tiles.spike.forEach((p, i) => {
    for (let k = 0; k < 6; k++) {
      const h = 0.75 + hash2(p.tx, k) * 0.2;
      m4.compose(
        new THREE.Vector3(p.tx + 0.2 + (k % 3) * 0.3, LH - p.ty - 1 + h * 0.4, k < 3 ? 0.15 : -0.35),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, (hash2(k, p.tx) - 0.5) * 0.3)),
        new THREE.Vector3(1, h, 1),
      );
      stakes.setMatrixAt(i * 6 + k, m4);
    }
  });
  // 方塊每格都會改變顯示（符文→已用、彈跳），引擎算出的範圍會過時，
  // 可能把畫面內的方塊當成看不見而略過，造成「看不到但會擋人」；這幾組一律繪製
  [brick, rune, used].forEach((m) => { m.frustumCulled = false; });
  group.add(brick, rune, used, plank, stakes);

  function bumpY(tx, ty) {
    const v = G.bumps.get(tx + ',' + ty);
    return v ? Math.sin((v / 10) * Math.PI) * 0.3 : 0;
  }

  function update(time) {
    tiles.rune.forEach((p, i) => {
      const c = level.grid[p.ty][p.tx];
      m4.makeTranslation(p.tx + 0.5, LH - p.ty - 0.5 + bumpY(p.tx, p.ty), 0);
      rune.setMatrixAt(i, c === '?' ? m4 : HIDDEN);
      used.setMatrixAt(i, c === 'U' ? m4 : HIDDEN);
    });
    tiles.B.forEach((p, i) => {
      m4.makeTranslation(p.tx + 0.5, LH - p.ty - 0.5 + bumpY(p.tx, p.ty), 0);
      brick.setMatrixAt(i, m4);
    });
    rune.instanceMatrix.needsUpdate = true;
    used.instanceMatrix.needsUpdate = true;
    brick.instanceMatrix.needsUpdate = true;
    runeMat.emissiveIntensity = 0.6 + Math.sin(time * 0.08) * 0.3;
  }

  function dispose() {
    scene.remove(group);
    disposeTree(group);
  }

  return { update, dispose, tops, FRONT_Z };
}
