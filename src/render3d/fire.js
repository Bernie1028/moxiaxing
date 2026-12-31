// ===== 火：火舌、火星、煙都由著色器即時算出，每一刻的形狀都不同，不用貼圖 =====
// createFire({ w, h }) 建一團火，原點在火底中央；每格呼叫 update(t, power)，power 0～1 是火勢。
import * as THREE from 'three';
import { NOISE_GLSL } from './noise.js';

const FPS = 60;
// 前中後三層火舌：深淺、高低不同，看起來才有厚度。k 是相對整團火的大小
const LAYERS = [{ z: -0.55, kw: 0.95, kh: 1, speed: 0.85, alpha: 1 }, { z: -0.12, kw: 0.8, kh: 0.8, speed: 1, alpha: 0.9 }, { z: 0.42, kw: 1, kh: 0.36, speed: 1.2, alpha: 0.6 }];
const HEADROOM = 1.7; // 貼片比火高多少：竄高、脫離的火舌才不會被切齊

const FLAME_VERT = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// x、y 以「火的高度」為單位。火舌高低由慢速雜訊決定，邊緣由往上流的雜訊撕開；
// 顏色依溫度：外緣暗紅 → 橘 → 黃 → 中心黃白
const FLAME_FRAG = `
  precision highp float;
  uniform float uTime;
  uniform float uSeed;
  uniform float uPower;
  uniform float uHalf; // 火的半寬 ÷ 高度
  uniform float uAlpha;
  varying vec2 vUv;
  ${NOISE_GLSL}
  void main() {
    float y = vUv.y * ${HEADROOM.toFixed(2)};
    float lick = noise3(vec3(vUv.x * uHalf * 9.0, uTime * 0.7, uSeed + 4.0)); // 火底高高低低，不是一條直線
    float x = (vUv.x - 0.5) * 2.0 * uHalf * 1.25;
    float t = uTime;
    // 越高擺得越大，整條火舌一起扭動
    float sway = fbm3(vec3(x * 1.1 + uSeed, y * 1.3 - t * 1.5, t * 0.35)) - 0.5;
    float curl = noise3(vec3(x * 4.0, y * 4.0 - t * 3.2, uSeed)) - 0.5;
    float px = x + sway * y * 0.95 + curl * 0.16 * smoothstep(0.0, 0.6, y);
    float edge = clamp(1.0 - pow(abs(px) / uHalf, 2.0), 0.0, 1.0);
    float tongues = 0.32 + 1.15 * noise3(vec3(px * 3.4 + uSeed * 3.0, t * 0.9, uSeed)) * (0.55 + 0.9 * noise3(vec3(px * 1.3, t * 0.6, uSeed + 9.0)));
    float top = pow(edge, 0.55) * tongues * uPower;
    float rip = fbm3(vec3(px * 5.0, y * 2.6 - t * 3.0, uSeed + t * 0.25));
    float body = (top - y) / max(top, 0.05);
    float heat = body * 0.95 + (rip - 0.52) * (0.55 + 1.5 * clamp(y, 0.0, 1.0));
    heat *= smoothstep(0.0, 0.12, edge) * step(0.02, uPower);
    heat *= smoothstep(${HEADROOM.toFixed(2)}, ${(HEADROOM * 0.8).toFixed(2)}, y);
    float a = smoothstep(0.03, 0.3, heat);
    if (a < 0.004) discard;
    vec3 c = mix(vec3(0.3, 0.018, 0.002), vec3(0.92, 0.125, 0.006), smoothstep(0.08, 0.36, heat));
    c = mix(c, vec3(1.45, 0.47, 0.028), smoothstep(0.34, 0.68, heat));
    c = mix(c, vec3(2.0, 1.2, 0.3), smoothstep(0.7, 1.05, heat));
    a *= smoothstep(0.02 + lick * 0.1, 0.14 + lick * 0.16, y) * uAlpha; // 貼地處略透，看得到燃燒的東西
    gl_FragColor = vec4(c * a, a * 0.94);
  }`;

// 煙：很淡的一縷，下緣被火映紅
const SMOKE_FRAG = `
  precision highp float;
  uniform float uTime;
  uniform float uSeed;
  uniform float uPower;
  uniform float uHalf;
  varying vec2 vUv;
  ${NOISE_GLSL}
  void main() {
    float y = vUv.y;
    float x = (vUv.x - 0.5) * 2.0;
    float n = fbm3(vec3(x * 1.7 + uSeed, y * 2.6 - uTime * 0.42, uTime * 0.12));
    float drift = (fbm3(vec3(y * 1.4 - uTime * 0.2, uSeed, 3.0)) - 0.5) * 0.9 * y;
    float w = mix(0.4, 0.85, y);
    float shape = smoothstep(w, w * 0.2, abs(x + drift)) * smoothstep(0.02, 0.25, y) * smoothstep(1.0, 0.45, y);
    float a = shape * smoothstep(0.42, 0.78, n) * 0.5 * uPower;
    vec3 c = mix(vec3(0.16, 0.05, 0.015), vec3(0.022, 0.02, 0.022), smoothstep(0.1, 0.55, y));
    gl_FragColor = vec4(c * a, a);
  }`;

// 火星：每顆的一生由時間推算，往上竄、左右飄、由亮轉暗
const SPARK_VERT = `
  uniform float uTime;
  uniform float uPower;
  uniform vec2 uSize; // 火的寬、高
  uniform float uScale;
  attribute vec4 seed;
  varying float vLife;
  void main() {
    float speed = 0.35 + seed.y * 0.5;
    float k = fract(uTime * speed + seed.x);
    float round = floor(uTime * speed + seed.x);
    float side = fract(seed.z * 7.13 + round * 0.618) - 0.5;
    vec3 p = vec3(side * uSize.x * 0.75, 0.15 + k * uSize.y * (1.1 + seed.w * 1.3), (seed.w - 0.5) * 0.9);
    p.x += (sin(uTime * 2.3 + seed.x * 40.0 + k * 5.0) * 0.28 + side * 1.4) * k * (0.6 + uSize.y * 0.25);
    vLife = k < uPower ? (1.0 - k) * smoothstep(0.0, 0.08, k) : 0.0;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uScale * (0.05 + 0.05 * seed.y) * (1.0 - k * 0.5) * projectionMatrix[1][1] / gl_Position.w;
  }`;
const SPARK_FRAG = `
  precision highp float;
  varying float vLife;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.1, d) * vLife;
    if (a < 0.01) discard;
    gl_FragColor = vec4(mix(vec3(1.1, 0.13, 0.01), vec3(2.2, 0.85, 0.14), vLife) * a, 0.0);
  }`;

// 顏色已乘上透明度：亮部像加光，暗處仍蓋得住背景
const BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true };

const drawHeight = new THREE.Vector2();
function makeSparks(count, w, h, power, time, seed) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => hash2(i, seed + 91)), 4));
  const scale = { value: 540 };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, ...BLEND, uniforms: { uTime: time, uPower: power, uSize: { value: new THREE.Vector2(w, h) }, uScale: scale },
  }));
  points.frustumCulled = false;
  points.onBeforeRender = (renderer) => { scale.value = renderer.getDrawingBufferSize(drawHeight).y * 0.5; };
  return points;
}

export function createFire({ w, h, sparks = 14, smoke = true, seed = 1, flat = false }) {
  const group = new THREE.Group();
  const time = { value: 0 };
  const power = { value: 1 };
  const card = (cw, ch, z, frag, uniforms, order) => {
    const geo = new THREE.PlaneGeometry(cw, ch);
    geo.translate(0, ch / 2, z);
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: FLAME_VERT, fragmentShader: frag, ...BLEND, side: THREE.DoubleSide, uniforms: { uPower: power, uTime: time, ...uniforms } }));
    mesh.renderOrder = order;
    group.add(mesh);
    return mesh;
  };
  if (smoke) card(w * 1.3 + 1, h * 3.2, -0.7, SMOKE_FRAG, { uSeed: { value: seed * 5.3 }, uHalf: { value: 1 } }, 1);
  const clocks = (flat ? LAYERS.slice(1, 2) : LAYERS).map(({ z, kw, kh, speed, alpha }, i) => {
    const [lw, lh] = [w * kw, h * kh];
    const clock = { value: 0 };
    card(lw * 1.25, lh * HEADROOM, flat ? 0 : z, FLAME_FRAG, { uTime: clock, uSeed: { value: seed * 3.7 + i * 11.3 }, uHalf: { value: lw / 2 / lh }, uAlpha: { value: alpha } }, 2 + i);
    return { clock, speed: speed / Math.sqrt(Math.max(0.6, lh / 1.6)) }; // 大火翻得慢，小火跳得快
  });
  if (sparks) group.add(makeSparks(sparks, w, h, power, time, seed));
  return {
    group,
    update(t, k = 1) {
      group.visible = k > 0.01;
      power.value = k;
      time.value = t / FPS;
      clocks.forEach((c) => { c.clock.value = (t / FPS) * c.speed; });
    },
  };
}

// 火光忽明忽暗：不規則、偶爾一沉，不是固定的呼吸
export function flicker(t, seed = 0) {
  const at = (rate, k) => {
    const x = t * rate;
    const i = Math.floor(x);
    const f = x - i;
    return lerp(hash2(i, seed + k), hash2(i + 1, seed + k), f * f * (3 - 2 * f));
  };
  return 0.72 + at(0.16, 1) * 0.3 + at(0.37, 2) * 0.16;
}
