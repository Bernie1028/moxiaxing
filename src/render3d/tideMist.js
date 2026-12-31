// ===== 墨潮的粒子：浪頭翻出的墨霧，和前方被吸進墨裡的蒼白碎屑。位置全由時間推算，不必逐顆記錄 =====
import * as THREE from 'three';
import { NOISE_GLSL } from './noise.js';

const FPS = 60;
const MIST = 34;
const ASH = 64;

const MIST_VERT = `
  uniform float uTime;
  uniform float uScale;
  attribute vec4 seed;
  varying float vAlpha;
  varying float vSeed;
  void main() {
    float k = fract(uTime * (0.32 + seed.y * 0.3) + seed.x);
    vec3 p = vec3(-0.6 + seed.z * 0.8 + k * (1.6 + seed.w * 2.6), 2.9 + seed.w * 8.5 + k * (1.6 - seed.w * 2.0), -1.2 + seed.y * 1.1); // 在手的後面
    p += vec3(0.0, sin(uTime * 1.7 + seed.x * 30.0), 0.0) * 0.35 * k;
    vAlpha = sin(3.1416 * k) * 0.85;
    vSeed = seed.x * 50.0 + uTime * 0.35;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uScale * (1.2 + seed.z * 0.9 + k * 1.6) * projectionMatrix[1][1] / gl_Position.w;
  }`;
const MIST_FRAG = `
  precision highp float;
  uniform float uPower;
  varying float vAlpha;
  varying float vSeed;
  ${NOISE_GLSL}
  void main() {
    vec2 q = gl_PointCoord - 0.5;
    float n = fbm3(vec3(q * 4.5, vSeed));
    float a = smoothstep(0.5, 0.08, length(q) + (n - 0.5) * 0.45) * smoothstep(0.42, 0.62, n) * vAlpha * uPower;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vec3(0.004, 0.004, 0.007) * a, a);
  }`;

// 碎屑由遠而近越吸越快，沿途打旋
const ASH_VERT = `
  uniform float uTime;
  uniform float uScale;
  attribute vec4 seed;
  varying float vAlpha;
  void main() {
    float k = fract(uTime * (0.28 + seed.y * 0.32) + seed.x);
    float fall = k * k;
    float swirl = uTime * 2.4 + seed.x * 40.0;
    vec3 p = vec3(mix(4.5 + seed.z * 5.0, -0.3, fall), 3.1 + seed.w * 7.0, (seed.y - 0.5) * 2.6 + 0.3);
    p.yz += vec2(sin(swirl), cos(swirl)) * 0.45 * (1.0 - fall);
    vAlpha = smoothstep(0.0, 0.2, k) * smoothstep(1.0, 0.86, k) * (0.45 + 0.55 * seed.z);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uScale * (0.06 + 0.07 * seed.w) * projectionMatrix[1][1] / gl_Position.w;
  }`;
const ASH_FRAG = `
  precision highp float;
  uniform float uPower;
  varying float vAlpha;
  void main() {
    float a = smoothstep(0.5, 0.12, length(gl_PointCoord - 0.5)) * vAlpha * uPower;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vec3(0.2, 0.2, 0.21) * a, a * 0.7);
  }`;

// 顏色已乘上透明度，同 fire.js
const BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true };
const drawSize = new THREE.Vector2();

function particles(count, seed, vertexShader, fragmentShader, uniforms) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => hash2(i, seed)), 4));
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, ...BLEND }));
  points.frustumCulled = false;
  points.renderOrder = 3;
  points.onBeforeRender = (renderer) => { uniforms.uScale.value = renderer.getDrawingBufferSize(drawSize).y * 0.5; };
  return points;
}

export function createMist() {
  const uniforms = { uTime: { value: 0 }, uPower: { value: 0 }, uScale: { value: 540 } };
  const group = new THREE.Group();
  group.add(particles(MIST, 511, MIST_VERT, MIST_FRAG, uniforms), particles(ASH, 523, ASH_VERT, ASH_FRAG, uniforms));
  return {
    group,
    update(t, power) {
      group.visible = power > 0.01;
      uniforms.uTime.value = t / FPS;
      uniforms.uPower.value = power;
    },
  };
}
