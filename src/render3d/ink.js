// ===== 活的墨：濃稠、濕亮、不停流動的表面，墨牆與墨潮共用；burn 0～1 是被火燒開的程度 =====
import * as THREE from 'three';
import { NOISE_GLSL } from './noise.js';

const FPS = 60;

// 頂點沿法線推擠成起伏的表面，並由相鄰兩點的起伏推算新的法線
const VERT = `
  uniform float uTime;
  uniform float uAmp;
  uniform vec3 uFreq;
  uniform vec3 uFlow;
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vPos;
  ${NOISE_GLSL}
  float swell(vec3 p) {
    vec3 q = p * uFreq + uFlow * uTime;
    return (noise3(q) * 0.7 + noise3(q * 2.3 + 5.0) * 0.3 - 0.45) * uAmp;
  }
  void main() {
    vec3 n = normalize(normal);
    vec3 a = normalize(abs(n.y) > 0.9 ? cross(n, vec3(1.0, 0.0, 0.0)) : cross(n, vec3(0.0, 1.0, 0.0)));
    vec3 b = cross(n, a);
    const float e = 0.12;
    float h = swell(position);
    vec3 grad = a * (swell(position + a * e) - h) + b * (swell(position + b * e) - h);
    vec3 p = position + n * h;
    vPos = p;
    vN = normalize(normalMatrix * normalize(n - grad / e));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vView = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;

// 墨色近黑，只靠濕亮的反光與邊緣一點冷光看出形體；燒開時由下往上蝕空，斷口燒紅
const FRAG = `
  precision highp float;
  uniform float uTime;
  uniform float uBurn;
  uniform float uTop;
  uniform vec3 uFlow;
  uniform vec3 uWarm;
  uniform float uShine;
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vPos;
  ${NOISE_GLSL}
  void main() {
    vec3 v = normalize(vView);
    vec3 q = vPos * vec3(5.5, 1.3, 5.5) + uFlow * uTime * 2.2;
    float g = noise3(q);
    vec3 n = normalize(vN + 0.3 * vec3(noise3(q + vec3(0.2, 0.0, 0.0)) - g, noise3(q + vec3(0.0, 0.2, 0.0)) - g, 0.0) / 0.2);
    if (!gl_FrontFacing) n = -n;
    float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.5);
    float wet = pow(clamp(dot(n, normalize(v + normalize(vec3(0.75, 0.6, 0.35)))), 0.0, 1.0), 70.0) * smoothstep(0.35, 0.75, g);
    float cold = pow(clamp(dot(n, normalize(v + normalize(vec3(-0.5, 0.9, 0.2)))), 0.0, 1.0), 20.0);
    vec3 c = vec3(0.0045, 0.004, 0.0065) + uWarm * wet + uShine * (vec3(0.016, 0.018, 0.026) * rim + vec3(0.012, 0.016, 0.03) * cold * (0.4 + g));
    if (uBurn > 0.0) {
      float line = fbm3(vPos * vec3(1.4, 1.0, 1.4) + 3.0) * 0.55 + clamp(vPos.y / uTop, 0.0, 1.0) * 0.55;
      float left = line - uBurn * 1.15 + 0.06;
      if (left < 0.0) discard;
      c += vec3(1.7, 0.4, 0.03) * smoothstep(0.055, 0.0, left) + vec3(0.5, 0.05, 0.0) * smoothstep(0.16, 0.0, left);
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

// amp 起伏多高（格）、freq 起伏多密、flow 流動方向與快慢、top 有多高（燒開時由下往上）、shine 冷光多亮
export function inkMaterial({ amp = 0.3, freq = [0.9, 0.5, 0.9], flow = [0, 0.5, 0], top = 10, warm = [0.42, 0.2, 0.07], shine = 1 } = {}) {
  const uniforms = {
    uTime: { value: 0 }, uBurn: { value: 0 }, uTop: { value: top }, uAmp: { value: amp },
    uFreq: { value: new THREE.Vector3(...freq) }, uFlow: { value: new THREE.Vector3(...flow) }, uWarm: { value: new THREE.Vector3(...warm) }, uShine: { value: shine },
  };
  const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, side: THREE.DoubleSide });
  return {
    material,
    update(t, burn = 0) {
      uniforms.uTime.value = t / FPS;
      uniforms.uBurn.value = burn;
    },
  };
}

// 由輪廓函式長出曲面：fn(a, v) 給座標，a 0～1 繞一圈（或半圈）、v 0～1 由下到上
export function inkSurface(fn, segA, segV) {
  const pos = [];
  const index = [];
  for (let j = 0; j <= segV; j++) for (let i = 0; i <= segA; i++) pos.push(...fn(i / segA, j / segV));
  const row = segA + 1;
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segA; i++) {
      const k = j * row + i;
      index.push(k, k + row, k + 1, k + 1, k + row, k + row + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
