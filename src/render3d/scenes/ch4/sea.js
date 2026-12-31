// ===== 雲海：從路的腳下一路鋪到遠山，月光照亮雲頂，遠處化進夜霧 =====
import * as THREE from 'three';
import { NOISE_GLSL } from '../../noise.js';

export const SEA_Y = -0.3; // 雲面高度（遠景群組內的座標）
const REACH = { front: 9, far: -124, halfW: 230 };
const ABYSS = 9; // 雲面下再墊一層，前緣的薄雲才不會透出空洞

const VERT = `
uniform float uTime;
varying vec3 vW;
varying vec2 vP;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  float far = smoothstep(-6.0, -40.0, position.z);
  w.y += (sin(w.x * 0.21 + uTime * 0.05 + sin(w.z * 0.3)) + sin(w.x * 0.09 - w.z * 0.24)) * mix(0.14, 0.6, far);
  vW = w.xyz;
  vP = position.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// 雲團：兩層雜訊疊出雲頂與雲縫；朝月亮的一帶泛銀光
const FRAG = `
uniform float uTime;
uniform vec3 uFog;
uniform vec3 uLit;
uniform float uMoonX;
varying vec3 vW;
varying vec2 vP;
${NOISE_GLSL}
// 軟而蓬的雲：先把座標揉一揉，雲團才不會是整齊的格子
float cloud(vec3 q) {
  vec3 w = q + (noise3(q * 0.7 + 3.0) - 0.5) * vec3(1.6, 0.0, 1.2);
  return noise3(w) * 0.55 + noise3(w * 2.2 + 5.0) * 0.29 + noise3(w * 4.7 + 9.0) * 0.16;
}
void main() {
  vec3 q = vec3(vW.x * 0.2 - uTime * 0.04, uTime * 0.04, vW.z * 0.17);
  float body = cloud(q);
  float lee = cloud(q + vec3(0.16, 0.0, -0.22));
  float crest = smoothstep(0.3, 0.66, body);
  float lit = clamp(0.45 + (body - lee) * 3.0, 0.0, 1.0) * crest;       // 迎月面亮、背月面暗
  float dist = smoothstep(-8.0, ${REACH.far.toFixed(1)}, vP.y);
  float path = exp(-pow((vW.x - uMoonX) / mix(9.0, 34.0, dist), 2.0)) * smoothstep(0.0, 0.4, dist);
  vec3 col = mix(uFog * 0.3, uFog * 1.15, crest);
  col = mix(col, uLit, lit * (0.46 + 0.45 * path));
  col = mix(col, uFog, smoothstep(0.45, 1.0, dist));
  float front = smoothstep(0.7, 4.5, vP.y) * (1.0 - smoothstep(5.5, 9.0, vP.y)); // 路的前方只飄著薄薄一層
  gl_FragColor = vec4(col, vP.y < 0.5 ? 1.0 : front * (0.25 + 0.45 * crest));
}`;

export function createSea(group, cx) {
  const uniforms = { uTime: { value: 0 }, uFog: { value: new THREE.Color() }, uLit: { value: new THREE.Color() }, uMoonX: { value: 0 } };
  const depth = REACH.front - REACH.far;
  const geo = new THREE.PlaneGeometry(REACH.halfW * 2, depth, 150, 50).rotateX(-Math.PI / 2).translate(0, 0, REACH.far + depth / 2);
  const sea = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true }));
  sea.position.set(cx, SEA_Y, 0);
  sea.renderOrder = -1;
  sea.frustumCulled = false;
  const abyss = new THREE.Mesh(new THREE.PlaneGeometry(REACH.halfW * 2, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ fog: false }));
  abyss.position.set(cx, SEA_Y - ABYSS, -20);
  group.add(sea, abyss);
  return (t, mood, moonX) => {
    uniforms.uTime.value = t / 60;
    uniforms.uFog.value.copy(mood.fog);
    uniforms.uLit.value.copy(mood.backdrop);
    uniforms.uMoonX.value = moonX;
    abyss.material.color.copy(mood.fog).multiplyScalar(0.5);
  };
}
