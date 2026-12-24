// ===== 卡通渲染工具：分階明暗材質、外擴背面描邊、受擊白閃、植物隨風擺動 =====
import * as THREE from 'three';

// 四階明暗（亮、中亮、中暗、暗），像動畫的色塊分界
let gradient = null;
export function toonGradient() { return gradientMap(); }
function gradientMap() {
  if (gradient) return gradient;
  const steps = [95, 150, 205, 255];
  const data = new Uint8Array(steps.flatMap((v) => [v, v, v, 255]));
  gradient = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.generateMipmaps = false;
  gradient.userData.shared = true;
  gradient.needsUpdate = true;
  return gradient;
}

// 輪廓光：法線越背向鏡頭越亮（菲涅耳），讓角色邊緣透出夕陽色，從背景中跳出來
export const rimUniforms = {
  uRimColor: { value: new THREE.Color('#ffcf9a') },
  uRimStrength: { value: 0.45 },
};

// 主角專用的輪廓光：比小怪略暖略亮，讓深色衣服的主角在秋色背景裡一眼就找得到
export const heroRimUniforms = {
  uRimColor: { value: new THREE.Color('#ffd9a0') },
  uRimStrength: { value: 0.5 },
};

// 墨散溶解：uDissolve 0～1，依雜訊逐步挖空，挖空的邊緣留一圈墨色（被打倒的妖邪像墨水被風吹散）。
// 每個材質各自一份數值（material.userData.dissolve），用 setDissolve 設定
const DISSOLVE_GLSL = `
  if (uDissolve > 0.0) {
    vec3 dp = floor(vViewPosition * 9.0);
    float dn = fract(sin(dot(dp, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    dn = dn * 0.6 + 0.4 * fract(sin(dot(floor(vViewPosition * 3.0), vec3(39.3, 11.1, 71.7))) * 24634.6345);
    if (dn < uDissolve) discard;
    if (dn < uDissolve + 0.1) outgoingLight = vec3(0.04, 0.03, 0.04);
  }`;

function addRim(material, rim = rimUniforms) {
  material.userData.dissolve = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = rim.uRimColor;
    shader.uniforms.uRimStrength = rim.uRimStrength;
    shader.uniforms.uDissolve = material.userData.dissolve;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimColor;\nuniform float uRimStrength;\nuniform float uDissolve;')
      .replace('#include <opaque_fragment>', `
  float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
  outgoingLight += uRimColor * rimF * uRimStrength;
  ${DISSOLVE_GLSL}
  #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'toonRim';
  return material;
}

export function toonMat(color, extra = {}, rim = rimUniforms) {
  return addRim(new THREE.MeshToonMaterial({ color, gradientMap: gradientMap(), ...extra }), rim);
}

// 描邊：只畫背面，並在「螢幕空間」沿法線方向外推固定像素寬，形成一圈墨色輪廓。
// 不受部件縮放與鏡頭遠近影響，遊玩距離下墨線也清楚、粗細一致。
// thickness 沿用原本的世界單位參數，換算成像素：thickness × OUTLINE_PX × 畫面高度（像素）
const OUTLINE_MIN_PX = 1.6; // 小螢幕上再細也保留這麼寬，否則墨線會斷成虛線
const OUTLINE_PX = 0.145; // 0.014（角色）在 1080p 約 2.2 像素
export const outlineUniforms = { uOutlineRes: { value: new THREE.Vector2(1920, 1080) } };
const outlineMats = new Map();
export function outlineMat(thickness = 0.022, color = '#1c140f') {
  const key = `${thickness}|${color}`;
  let m = outlineMats.get(key);
  if (m) return m;
  m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.userData.isOutline = true;
  m.userData.shared = true;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uOutlineRes = outlineUniforms.uOutlineRes;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uOutlineRes;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  #ifdef USE_SKINNING
    vec3 lineNormal = objectNormal; // 蒙皮後的法線：肢體轉動時墨線才會跟著轉
  #else
    vec3 lineNormal = normal;
  #endif
  vec4 nClip = projectionMatrix * vec4(normalize(normalMatrix * lineNormal), 0.0);
  vec2 nDir = nClip.xy / max(length(nClip.xy), 1e-5);
  float px = max(${(thickness * OUTLINE_PX).toFixed(5)} * uOutlineRes.y, ${OUTLINE_MIN_PX.toFixed(1)});
  gl_Position.xy += nDir * px * 2.0 / uOutlineRes * gl_Position.w;`);
  };
  m.customProgramCacheKey = () => `outline${key}`;
  outlineMats.set(key, m);
  return m;
}

// 墨線用的幾何：同一位置的頂點共用平均法線，甲片、羽毛的銳利邊外推時才不會裂開
export function lineGeometry(geo) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const sums = new Map();
  const keys = [];
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    const s = sums.get(key) || [0, 0, 0];
    s[0] += nor.getX(i);
    s[1] += nor.getY(i);
    s[2] += nor.getZ(i);
    sums.set(key, s);
    keys.push(key);
  }
  const line = new THREE.BufferGeometry();
  if (geo.index) line.setIndex(geo.index);
  for (const name of ['position', 'skinIndex', 'skinWeight']) if (geo.attributes[name]) line.setAttribute(name, geo.attributes[name]);
  line.setAttribute('normal', new THREE.Float32BufferAttribute(keys.flatMap((k) => sums.get(k)), 3));
  line.userData.shared = !!geo.userData.shared;
  return line;
}

// 建立一個卡通部件（本體＋描邊），回傳的 mesh 可當骨架節點使用
export function part(geo, material, { outline = 0.022, shadow = true } = {}) {
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  if (outline) {
    const o = new THREE.Mesh(geo, outlineMat(outline));
    o.raycast = () => {};
    mesh.add(o);
  }
  return mesh;
}

// 收集角色身上所有卡通材質，用於白閃與淡出
export function collectMaterials(root) {
  const list = [];
  root.traverse((o) => {
    if (o.isMesh && o.material && o.material.isMeshToonMaterial && !list.includes(o.material)) list.push(o.material);
  });
  list.forEach((m) => {
    m.userData.baseEmissive = m.emissive.clone();
    m.userData.baseEmissiveIntensity = m.emissiveIntensity;
  });
  return list;
}

const WHITE = new THREE.Color('#ffffff');
export function setFlash(materials, on) {
  for (const m of materials) {
    if (on) {
      m.emissive.copy(WHITE);
      m.emissiveIntensity = 1;
    } else {
      m.emissive.copy(m.userData.baseEmissive);
      m.emissiveIntensity = m.userData.baseEmissiveIntensity;
    }
  }
}

// 淡出：描邊材質是共用的，淡出時直接隱藏描邊，只調整角色自己的材質
export function setOpacity(root, opacity) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material.userData.isOutline) {
      o.visible = opacity >= 0.99;
      return;
    }
    if (o.material.userData.keepOpacity) return; // 例如腳下黑影：保留自己的透明度
    o.material.transparent = opacity < 1;
    o.material.opacity = opacity;
  });
}

// 墨散溶解（0 = 完整、1 = 完全散去）：溶解開始時隱藏共用的描邊殼，否則會留下一圈黑色剪影
export function setDissolve(root, materials, amount) {
  for (const m of materials) if (m.userData.dissolve) m.userData.dissolve.value = amount;
  const showOutline = amount <= 0;
  if (root.userData.outlineShown === showOutline) return;
  root.userData.outlineShown = showOutline;
  root.traverse((o) => { if (o.isMesh && o.material.userData.isOutline) o.visible = showOutline; });
}

// ---------- 隨風擺動：植物頂端依高度擺動（InstancedMesh 也適用） ----------
export const windUniforms = { uTime: { value: 0 } };

export function addWind(material, strength = 0.12, heightScale = 1) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vec4 wpos = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wpos = instanceMatrix * wpos;
  #endif
  wpos = modelMatrix * wpos;
  float bend = max(0.0, position.y) * ${heightScale.toFixed(3)};
  float gust = sin(uTime * 1.7 + wpos.x * 0.55 + wpos.z * 0.35) + 0.5 * sin(uTime * 3.1 + wpos.x * 1.3);
  transformed.x += gust * ${strength.toFixed(3)} * bend * bend;
  transformed.z += cos(uTime * 1.3 + wpos.x * 0.4) * ${(strength * 0.4).toFixed(3)} * bend;`);
  };
  material.customProgramCacheKey = () => `wind${strength}|${heightScale}`;
  return material;
}

// ---------- 水墨暈染：依世界座標疊兩層柔和的濃淡與細筆觸，佈景的平面不再是單一色塊 ----------
const WASH_GLSL = `
  float washHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float washNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(washHash(i), washHash(i + vec3(1,0,0)), f.x), mix(washHash(i + vec3(0,1,0)), washHash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(washHash(i + vec3(0,0,1)), washHash(i + vec3(1,0,1)), f.x), mix(washHash(i + vec3(0,1,1)), washHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;
export function inkWash(material) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWash;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  vec4 washPos = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    washPos = instanceMatrix * washPos;
  #endif
  vWash = (modelMatrix * washPos).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWash;\n${WASH_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float wash = washNoise(vWash * 0.9) * 0.6 + washNoise(vWash * vec3(5.0, 1.6, 5.0)) * 0.4;
  diffuseColor.rgb *= 0.74 + wash * 0.5;`);
  };
  material.customProgramCacheKey = () => `wash|${key}`;
  return material;
}
