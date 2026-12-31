// ===== 雲霧粒子：一團團柔軟的霧，貼著雲面翻湧，蓋住山腳、崖壁、路緣與雲海的交界 =====
// 每團都是面向鏡頭的薄片，位置在著色器裡算；貼近雲面的地方自動淡掉，看不到切線。
import * as THREE from 'three';
import { NOISE_GLSL } from '../../noise.js';
import { mistUniforms } from '../../seaMist.js';

// 以鏡頭為中心循環的幾排：前後位置、寬度、數量、大小、離雲面多高、濃度
const ROWS = [
  { z: [1.3, 3.2], span: 40, n: 26, size: [1.3, 2.2], lift: 0, alpha: 0.24 },
  { z: [-3.5, -1.8], span: 44, n: 26, size: [1.4, 2.6], lift: 0.4, alpha: 0.34 },
  { z: [-13, -5], span: 64, n: 36, size: [1.8, 3.8], lift: 0.6, alpha: 0.46 },
  { z: [-34, -14], span: 110, n: 40, size: [3.2, 6.5], lift: 0.9, alpha: 0.5 },
  { z: [-112, -40], span: 230, n: 36, size: [8, 14], lift: 1.4, alpha: 0.48 },
];
const CONTACT = { alpha: 0.5, size: [1.6, 3.4], lift: 0.6 }; // 雪坡入雲處，位置固定

const VERT = `
attribute vec3 aSpot;   // x（循環起點或固定位置）、離雲面高度、z
attribute vec4 aLook;   // 大小、濃度、亂數、循環寬度（0＝固定）
uniform float uTime;
uniform float uSeaY;
uniform float uCamX;
varying vec2 vUv;
varying vec3 vInfo;     // 離雲面高度、濃度、亂數
void main() {
  float seed = aLook.z;
  float x = aSpot.x + uTime * (0.12 + seed * 0.2);
  if (aLook.w > 0.0) x = uCamX + mod(x - uCamX, aLook.w) - aLook.w * 0.5;
  else x = aSpot.x + sin(uTime * 0.13 + seed * 6.3) * 0.9;
  float swell = 1.0 + 0.14 * sin(uTime * 0.35 + seed * 6.3);
  vec3 at = vec3(x, uSeaY + aSpot.y + 0.25 * sin(uTime * 0.27 + seed * 9.0), aSpot.z);
  vec2 corner = position.xy * aLook.x * swell * vec2(1.7, 1.0);
  vec4 view = viewMatrix * vec4(at, 1.0);
  view.xy += corner;
  vUv = position.xy;
  float edge = aLook.w > 0.0 ? 1.0 - smoothstep(0.38, 0.5, abs(x - uCamX) / aLook.w) : 1.0;  // 循環接頭處先淡掉
  vInfo = vec3(aSpot.y + corner.y, aLook.y * edge, seed);
  gl_Position = projectionMatrix * view;
}`;

const FRAG = `
uniform float uTime;
uniform vec3 uFog;
uniform vec3 uLit;
varying vec2 vUv;
varying vec3 vInfo;
${NOISE_GLSL}
void main() {
  float n = noise3(vec3(vUv * 1.7 + vInfo.z * 40.0, uTime * 0.11 + vInfo.z * 7.0)) * 0.65
          + noise3(vec3(vUv * 4.1 - vInfo.z * 23.0, uTime * 0.16)) * 0.35;
  float body = smoothstep(0.95, 0.25, length(vUv) + (n - 0.5) * 1.2);
  float rise = smoothstep(-0.7, 1.1, vInfo.x);                 // 貼近雲面就化開
  float top = smoothstep(-0.35, 0.75, vUv.y - vUv.x * 0.35 + (n - 0.5) * 1.7);   // 迎月的雲頭亮，雲腹暗
  vec3 col = mix(uFog * 0.7, uLit, top * 0.72);
  gl_FragColor = vec4(col, body * rise * vInfo.y * (1.0 - smoothstep(0.85, 1.0, length(vUv))));
}`;

const between = ([a, b], k) => lerp(a, b, k);

// contacts：雪坡沒入雲海的 { x, z }
export function createPuffs(group, contacts) {
  const spots = [];
  const looks = [];
  const add = (x, y, z, size, alpha, seed, span) => { spots.push(x, y, z); looks.push(size, alpha, seed, span); };
  ROWS.forEach((row, r) => {
    for (let i = 0; i < row.n; i++) {
      const s = 721 + r * 10;
      add((i + hash2(i, s)) * (row.span / row.n), row.lift * (0.5 + hash2(i, s + 1)), between(row.z, hash2(i, s + 2)), between(row.size, hash2(i, s + 3)), row.alpha, hash2(i, s + 4), row.span);
    }
  });
  contacts.forEach(({ x, z }, i) => add(x, CONTACT.lift * hash2(i, 781), z, between(CONTACT.size, hash2(i, 783)), CONTACT.alpha, hash2(i, 785), 0));
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(spots), 3));
  geo.setAttribute('aLook', new THREE.InstancedBufferAttribute(new Float32Array(looks), 4));
  geo.instanceCount = looks.length / 4;
  const uniforms = { uTime: { value: 0 }, uSeaY: mistUniforms.uSeaY, uCamX: { value: 0 }, uFog: { value: new THREE.Color() }, uLit: { value: new THREE.Color() } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, depthWrite: false }));
  mesh.frustumCulled = false;
  group.add(mesh);
  return (t, mood, camX) => {
    uniforms.uTime.value = t / 60;
    uniforms.uCamX.value = camX;
    uniforms.uFog.value.copy(mood.fog);
    uniforms.uLit.value.copy(mood.backdrop);
  };
}
