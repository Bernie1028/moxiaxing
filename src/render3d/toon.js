// ===== 卡通渲染工具：分階明暗材質、外擴背面描邊、受擊白閃、植物隨風擺動 =====
import * as THREE from 'three';

// 四階明暗（亮、中亮、中暗、暗），像動畫的色塊分界
let gradient = null;
function gradientMap() {
  if (gradient) return gradient;
  const steps = [95, 150, 205, 255];
  const data = new Uint8Array(steps.flatMap((v) => [v, v, v, 255]));
  gradient = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
}

// 輪廓光：法線越背向鏡頭越亮（菲涅耳），讓角色邊緣透出夕陽色，從背景中跳出來
export const rimUniforms = {
  uRimColor: { value: new THREE.Color('#ffcf9a') },
  uRimStrength: { value: 0.45 },
};

function addRim(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = rimUniforms.uRimColor;
    shader.uniforms.uRimStrength = rimUniforms.uRimStrength;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimColor;\nuniform float uRimStrength;')
      .replace('#include <opaque_fragment>', `
  float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
  outgoingLight += uRimColor * rimF * uRimStrength;
  #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'toonRim';
  return material;
}

export function toonMat(color, extra = {}) {
  return addRim(new THREE.MeshToonMaterial({ color, gradientMap: gradientMap(), ...extra }));
}

// 描邊：沿法線外擴後只畫背面，形成一圈墨色輪廓
const outlineMats = new Map();
export function outlineMat(thickness = 0.022, color = '#1c140f') {
  const key = `${thickness}|${color}`;
  let m = outlineMats.get(key);
  if (m) return m;
  m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.userData.isOutline = true;
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n  transformed += normalize(normal) * ${thickness.toFixed(4)};`,
    );
  };
  m.customProgramCacheKey = () => `outline${key}`;
  outlineMats.set(key, m);
  return m;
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
