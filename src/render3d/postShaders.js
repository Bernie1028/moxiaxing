// ===== 後製用的自訂著色器：移軸景深、調色 =====
import * as THREE from 'three';

const QUAD_VERT = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// 移軸景深：依像素離「清楚帶」（畫面中段偏下，角色所在高度）多遠決定模糊半徑，
// 9 點高斯分佈；水平、垂直各跑一次就是二維模糊
export const TiltShiftShader = {
  uniforms: {
    tDiffuse: { value: null },
    uDelta: { value: new THREE.Vector2(1 / 1280, 0) },
    uFocus: { value: 0.42 }, // 清楚帶中心（0 = 畫面底、1 = 頂）
    uBand: { value: 0.2 }, // 清楚帶半寬
    uFade: { value: 0.32 }, // 從清楚到最模糊的過渡距離
    uMaxBlur: { value: 3.2 }, // 最大模糊半徑（像素，乘上取樣間隔）
  },
  vertexShader: QUAD_VERT,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uDelta;
    uniform float uFocus;
    uniform float uBand;
    uniform float uFade;
    uniform float uMaxBlur;
    varying vec2 vUv;
    void main() {
      float d = abs(vUv.y - uFocus);
      float amount = smoothstep(uBand, uBand + uFade, d);
      vec2 step = uDelta * uMaxBlur * amount;
      vec4 sum = texture2D(tDiffuse, vUv) * 0.2270270270;
      sum += texture2D(tDiffuse, vUv + step * 1.3846153846) * 0.3162162162;
      sum += texture2D(tDiffuse, vUv - step * 1.3846153846) * 0.3162162162;
      sum += texture2D(tDiffuse, vUv + step * 3.2307692308) * 0.0702702703;
      sum += texture2D(tDiffuse, vUv - step * 3.2307692308) * 0.0702702703;
      gl_FragColor = sum;
    }`,
};

// 調色：S 形對比、提高飽和、暗部偏青／亮部偏暖金（黃昏冷暖對比）、淡暗角、極細顆粒
export const DEFAULT_GRADE = { low: [0.92, 0.98, 1.07], high: [1.10, 0.98, 0.84], saturation: 0.2 };
export const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uLow: { value: new THREE.Vector3(...DEFAULT_GRADE.low) },
    uHigh: { value: new THREE.Vector3(...DEFAULT_GRADE.high) },
    uSaturation: { value: DEFAULT_GRADE.saturation },
    uContrast: { value: 0.12 },
    uVignette: { value: 0.38 },
  },
  vertexShader: QUAD_VERT,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec3 uLow;
    uniform vec3 uHigh;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uVignette;
    varying vec2 vUv;
    float rand(vec2 co) { return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(vec3(l), c.rgb, 1.0 + uSaturation);
      // 分離色調：暗部偏青、亮部偏暖金
      c.rgb *= mix(uLow, uHigh, smoothstep(0.15, 0.75, l));
      // S 形對比（以中灰為支點，在色調映射前的線性空間做，力道要小）
      c.rgb = mix(c.rgb, c.rgb * c.rgb * (3.0 - 2.0 * clamp(c.rgb, 0.0, 1.0)), uContrast);
      vec2 d = vUv - 0.5;
      float v = smoothstep(0.9, 0.3, length(d * vec2(1.25, 1.0)));
      c.rgb *= mix(1.0 - uVignette * 0.6, 1.0, v);
      c.rgb += (rand(vUv * 913.0 + uTime) - 0.5) * 0.008;
      gl_FragColor = c;
    }`,
};
