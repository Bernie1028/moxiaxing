// ===== 路後面的雪坡：貼著路緣往後長出山肩，再陡降沒入雲海；沒有路的地方是斷崖 =====
// 高度全由路面推算，改關卡不必改這裡。上面種雪松、散岩石，路緣用雪堆壓住接縫。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE_GLSL } from '../../noise.js';
import { sinkIntoMist } from '../../seaMist.js';
import { instanced } from '../../trees.js';

const EDGE_Z = -1.42; // 路面後緣
const MARGIN = 45; // 關卡左右多鋪幾格
const STEP_X = 0.5;
const ROWS = [0, 0, 0.5, 1.1, 1.9, 2.9, 4.1, 5.5, 7.2, 9.2, 11.5, 14, 17, 21, 26]; // 離路緣多遠；第一排往下折成擋板
const SKIRT = 16;
const SOFTEN = 2; // 路面高低差前後幾格內化開
const CHASM = 15; // 斷崖比路面低多少
const COLOR = { snow: '#c6d3ea', rock: '#4a5470', pine: '#22334a', trunk: '#2a2630' };

const smooth = THREE.MathUtils.smoothstep;
const wave = (x, seed) => { const i = Math.floor(x); return lerp(hash2(i, seed), hash2(i + 1, seed), smooth(x - i, 0, 1)); };

// 路面的高度與「是不是斷崖」，左右平均後沒有銳角
function pathProfile(tops) {
  const raw = [];
  let last = 3;
  tops.forEach((top, x) => { if (top !== null) last = LH - top; raw[x] = { y: last, gap: top === null ? 1 : 0 }; });
  const at = (x) => raw[clamp(x, 0, raw.length - 1)];
  const soft = (x, key) => {
    let sum = 0;
    for (let i = -SOFTEN; i <= SOFTEN; i++) sum += at(x + i)[key];
    return sum / (SOFTEN * 2 + 1);
  };
  const sample = (x, key) => { const i = Math.floor(x - 0.5); return lerp(soft(i, key), soft(i + 1, key), x - 0.5 - i); };
  return { y: (x) => sample(x, 'y'), gap: (x) => sample(x, 'gap') };
}

function createShape(tops) {
  const path = pathProfile(tops);
  return (x, d) => {
    const lip = 4 + wave(x * 0.11, 601) * 9; // 山肩往後伸多遠才開始陡降
    const swell = (wave(x * 0.16 + d * 0.1, 611) * 3.4 - 0.9) * smooth(d, 1, 8);
    const rough = (wave(x * 0.9 + d * 1.7, 621) - 0.5) * 0.5 * smooth(d, 0, 2);
    const fall = smooth(d, lip, lip + 11) * 24;
    return path.y(x) - 0.12 + swell + rough - fall - path.gap(x) * CHASM;
  };
}

function slopeGeometry(height, from, to) {
  const cols = Math.round((to - from) / STEP_X);
  const geo = new THREE.PlaneGeometry(1, 1, cols, ROWS.length - 1);
  const pos = geo.attributes.position;
  for (let r = 0, i = 0; r < ROWS.length; r++) {
    // PlaneGeometry 的第一排在上方，對應最遠的一排，正面才會朝上
    const row = ROWS.length - 1 - r;
    for (let c = 0; c <= cols; c++, i++) {
      const x = from + c * STEP_X;
      pos.setXYZ(i, x, height(x, ROWS[row]) - (row ? 0 : SKIRT), EDGE_Z - ROWS[row]);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// 平緩處積雪、陡處露岩
const HAZE = 0.4; // 雪坡深處淡進夜色的比例
function snowMaterial(extra = {}) {
  const mat = new THREE.MeshLambertMaterial(extra);
  const uSnow = { value: new THREE.Color(COLOR.snow) };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSnow = uSnow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpot;\nvarying float vUp;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  vec4 spot = vec4(transformed, 1.0);
  vec3 up = normal;
  #ifdef USE_INSTANCING
    spot = instanceMatrix * spot;
    up = mat3(instanceMatrix) * up;
  #endif
  vSpot = (modelMatrix * spot).xyz;
  vUp = normalize(up).y;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSpot;\nvarying float vUp;\nuniform vec3 uSnow;\n${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float grain = noise3(vSpot * vec3(1.1, 0.8, 1.1));
  float fine = noise3(vSpot * vec3(3.6, 1.6, 3.6));
  float cover = smoothstep(0.42, 0.62, vUp + (grain - 0.5) * 0.5 + (fine - 0.5) * 0.24);
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.55 + 0.8 * fine), uSnow * (0.84 + 0.2 * grain), cover);`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uMist, smoothstep(-4.0, -30.0, vSpot.z) * ${HAZE.toFixed(2)});`);
  };
  mat.customProgramCacheKey = () => 'ch4-snow';
  return sinkIntoMist(mat);
}

// 雪松：四層枝葉，朝上的面由材質積雪
function pineGeometry() {
  const tiers = [[0.2, 0.3, 0.34], [0.38, 0.24, 0.3], [0.56, 0.18, 0.28], [0.73, 0.115, 0.27]];
  return mergeGeometries(tiers.map(([y, r, h], n) => {
    const g = new THREE.ConeGeometry(r, h, 11, 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      const k = 1 + 0.2 * Math.sin(a * 5 + n * 2) * (pos.getY(i) < 0 ? 1 : 0.3);
      pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) - (k - 1) * 0.12, pos.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g.translate(0, y + h / 2 - 0.1, 0);
  }));
}

function plantPines(height, profileGap, from, to) {
  const pines = [];
  const trunks = [];
  for (let i = 0; i < (to - from) * 0.8; i++) {
    const x = from + i / 0.8 + hash2(i, 631);
    if (wave(x * 0.09, 641) < 0.42 || profileGap(x) > 0.05) continue; // 成群，留出空曠處
    const d = 2.8 + hash2(i, 633) * 9;
    const s = 2.6 + hash2(i, 635) * 3.2;
    const it = { x, y: height(x, d) - 0.15, z: EDGE_Z - d, s, ry: hash2(i, 637) * 6 };
    pines.push({ ...it, color: COLOR.pine });
    trunks.push({ ...it, color: COLOR.trunk });
  }
  return { pines, trunks };
}

function scatterRocks(height, gap, from, to) {
  const list = [];
  for (let i = 0; i < (to - from) * 1.1; i++) {
    const x = from + i / 1.1 + hash2(i, 651);
    if (gap(x) > 0.05) continue;
    const d = 0.5 + hash2(i, 653) ** 1.6 * 9;
    const s = 0.16 + hash2(i, 655) ** 3 * (0.4 + d * 0.13);
    list.push({ x, y: height(x, d), z: EDGE_Z - d, s, sx: s * (1.1 + hash2(i, 657) * 0.7), sy: s * (0.7 + hash2(657, i) * 0.7), ry: hash2(i, 659) * 6, color: COLOR.rock });
  }
  return list;
}

// 雪坡在哪裡沒入雲海：每隔一格往後找第一個低於雲面的地方，霧團就放在那裡
function findContacts(height, from, to, seaAt) {
  const list = [];
  const last = ROWS[ROWS.length - 1];
  for (let x = from; x < to; x += 1.1) {
    let d = 0.4;
    while (d < last && height(x, d) > seaAt(x)) d += 0.4;
    if (d < last) list.push({ x, z: EDGE_Z - d + 0.6 });
  }
  return list;
}

// seaAtHeight(y)：人在高度 y 時雲面大約多高。回傳雪坡與雲海的交界點
export function createSlope(group, land, seaAtHeight) {
  const height = createShape(land.tops);
  const { gap, y: pathY } = pathProfile(land.tops);
  const seaAt = (x) => seaAtHeight(pathY(x));
  const [from, to] = [-MARGIN, land.width + MARGIN];
  const ground = new THREE.Mesh(slopeGeometry(height, from, to), snowMaterial({ color: COLOR.rock }));
  ground.receiveShadow = true;
  ground.frustumCulled = false;
  const { pines, trunks } = plantPines(height, gap, from, to);
  const mat = snowMaterial();
  group.add(
    ground,
    instanced(pineGeometry(), mat, pines, true),
    instanced(new THREE.CylinderGeometry(0.025, 0.04, 0.3, 6).translate(0, 0.08, 0), new THREE.MeshLambertMaterial(), trunks, false),
    instanced(new THREE.DodecahedronGeometry(1, 0), mat, scatterRocks(height, gap, from, to), false),
  );
  return findContacts(height, from, to, seaAt);
}
