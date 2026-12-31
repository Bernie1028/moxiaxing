// ===== 地形：連續地面擠出成圓角土坡（草頂＋土壁＋草簾）；方塊、木棧板、竹樁 =====
import * as THREE from 'three';
import { sinkIntoMist } from './seaMist.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { earthTexture, detailTexture, blockTextures, grassFringeTexture, normalMapFrom } from './textures.js';

const FRONT_Z = 0.55;  // 土坡正面位置（角色站在頂面 z = 0 一帶）
const DEPTH = 2.0;
const BEVEL = 0.12;
const BOTTOM = -3;
const EDGE = 8; // 關卡頭尾的土坡往外多延伸幾格，畫面邊緣不露出斷面
const GRASS = new THREE.Color('#a89a48'); // 秋日草皮：偏枯黃，和地坪一致
const GRASS_DRY = new THREE.Color('#c8a050');
const EARTH = new THREE.Color('#8a5c3a');
const AUTUMN_SOIL = { grass: GRASS, dry: GRASS_DRY, earth: EARTH, face: '#ffffff' }; // face：正面土壁貼圖的染色；fringe：崖邊草簾配色，不寫就是秋草

function runs(tops) {
  const out = [];
  let start = -1;
  for (let x = 0; x <= tops.length; x++) {
    const has = x < tops.length && tops[x] !== null;
    if (has && start < 0) start = x;
    if (!has && start >= 0) { out.push([start, x - 1]); start = -1; }
  }
  return out;
}

// 階梯狀外框 → 圓角形狀
function runShape(tops, x0, x1) {
  const H = (x) => LH - tops[x];
  const left = x0 === 0 ? -EDGE : x0;
  const right = x1 === tops.length - 1 ? tops.length + EDGE : x1 + 1;
  const pts = [[left, BOTTOM], [left, H(x0)]];
  for (let x = x0; x <= x1; x++) {
    pts.push([x === x1 ? right : x + 1, H(x)]);
    if (x < x1 && H(x + 1) !== H(x)) pts.push([x + 1, H(x + 1)]);
  }
  pts.push([right, BOTTOM]);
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

const zoneTint = (land, x) => new THREE.Color(land.zoneAt(x).ground);

// 側面（含頂面）以頂點色區分：朝上＝草地、其餘＝土壁
function colorizeSides(geo, land, soil) {
  const nrm = geo.attributes.normal;
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const up = nrm.getY(i);
    const t = THREE.MathUtils.smoothstep(up, 0.35, 0.8);
    const dry = hash2(Math.floor(pos.getX(i) * 2), 3) * 0.35;
    c.set(soil.earth).lerp(new THREE.Color(soil.grass).lerp(new THREE.Color(soil.dry), dry), t).multiply(zoneTint(land, pos.getX(i)));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

// 平坦地面上每格一個的共線點，擠出倒角時會產生面積為 0 的面，朝向是 (0,0,0)。
// 這種點一入鏡，光照就算出無效值，再被泛光擴散成整個畫面全黑；一律補成朝上
const MIN_NORMAL = 0.01;
function repairNormals(geo) {
  const n = geo.attributes.normal;
  for (let i = 0; i < n.count; i++) {
    if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > MIN_NORMAL)) n.setXYZ(i, 0, 1, 0);
  }
}

function buildGround(group, land, soil) {
  const { tops } = land;
  const earth = soil.wall ? soil.wall() : earthTexture(); // 景色可以自帶正面的岩壁貼圖
  if (!soil.wall) earth.repeat.set(0.25, 0.25);
  const detail = detailTexture();
  detail.repeat.set(0.5, 0.5);
  // 法線貼圖由同一張手繪貼圖推算：地層、小石、草地筆觸在夕陽斜照下有起伏
  const capMat = darkenBelow(new THREE.MeshLambertMaterial({ color: soil.face, map: earth, normalMap: normalMapFrom(earth, 3), normalScale: new THREE.Vector2(1, 1) }), FACE_DARKEN);
  const sideMat = darkenBelow(new THREE.MeshLambertMaterial({ map: detail, vertexColors: true, normalMap: normalMapFrom(detail, 2.5) }), SIDE_DARKEN);
  if (soil.mist) [capMat, sideMat].forEach(sinkIntoMist);
  for (const [x0, x1] of runs(tops)) {
    const geo = new THREE.ExtrudeGeometry(runShape(tops, x0, x1), {
      depth: DEPTH, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: 0.1, bevelOffset: -0.1, bevelSegments: 3, curveSegments: 3,
    });
    colorizeSides(geo, land, soil);
    repairNormals(geo);
    const mesh = new THREE.Mesh(geo, [capMat, sideMat]);
    mesh.position.z = FRONT_Z - DEPTH - BEVEL;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

// 土壁依世界高度往下變暗：上緣暖、越深越沉，視線留在上方的遊玩層；坑洞側壁暗得更快，和坑內的墨黑接得上。
// 用著色器算（側壁只有上下兩端有頂點，寫進頂點色會漸層失準；畫進貼圖則每重複一次就有一條接縫）
function darkenBelow(material, keys) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHeight;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vHeight = (modelMatrix * vec4(transformed, 1.0)).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHeight;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb *= mix(${keys.low.toFixed(2)}, 1.0, smoothstep(${keys.from.toFixed(2)}, ${keys.to.toFixed(2)}, vHeight));`);
  };
  material.customProgramCacheKey = () => `below|${JSON.stringify(keys)}`;
  return material;
}
const FACE_DARKEN = { low: 0.42, from: -1, to: 3 };
const SIDE_DARKEN = { low: 0.03, from: 0.1, to: 2.8 };

// 崖邊草簾：每一欄頂端前緣垂下一片草
const SIDE_FRINGE_Z = [0.05, -0.95];
function buildFringe(group, land, soil) {
  const { tops, pits } = land;
  const cols = [];
  tops.forEach((top, x) => { if (top !== null) cols.push(x); });
  const mat = new THREE.MeshLambertMaterial({ map: grassFringeTexture(soil.fringe), alphaTest: 0.45, side: THREE.DoubleSide });
  // 坑洞左右側壁的上緣也垂一排草（沿前後方向），落腳邊緣有一道亮邊
  const sides = pits.flatMap((p) => [[p.x0, 1], [p.x1, -1]].flatMap(([x, dir]) => SIDE_FRINGE_Z.map((z) => ({ x, dir, z }))));
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.08, 0.5), mat, cols.length + sides.length);
  const m4 = new THREE.Matrix4();
  cols.forEach((x, i) => {
    m4.makeTranslation(x + 0.5, LH - tops[x] - 0.2, FRONT_Z + BEVEL + 0.02);
    mesh.setMatrixAt(i, m4);
    mesh.setColorAt(i, zoneTint(land, x));
  });
  sides.forEach(({ x, dir, z }, i) => {
    const edge = dir > 0 ? x - 1 : x;
    m4.makeRotationY((Math.PI / 2) * dir).setPosition(x + dir * 0.03, LH - tops[edge] - 0.2, z);
    mesh.setMatrixAt(cols.length + i, m4);
    mesh.setColorAt(cols.length + i, zoneTint(land, edge));
  });
  mesh.receiveShadow = true;
  group.add(mesh);
}

function collectBlocks(level) {
  const out = { B: [], rune: [], plank: [], spike: [] };
  for (const ty of rowNumbers(level.top)) {
    for (let tx = 0; tx < level.width; tx++) {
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

// look.ownBlocks：石磚與木板由景色自己畫（第三章的糧袋與橫樑）
export function createTerrain(group, land, level, { soil = AUTUMN_SOIL, ownBlocks = false } = {}) {
  buildGround(group, land, soil);
  buildFringe(group, land, soil);

  const blocks = collectBlocks(level);
  const tiles = ownBlocks ? { ...blocks, B: [], plank: [] } : blocks;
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

  // grid 是目前這一局的圖塊（重新開始時會換新），頂過的方塊每局復原都由它決定
  function update(time, grid) {
    tiles.rune.forEach((p, i) => {
      const c = grid[p.ty][p.tx];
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

  return { update };
}
