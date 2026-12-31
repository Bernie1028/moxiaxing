// ===== 寒江：整片江水（近處墨青、遠處化進月霧）、月光碎影、燈火倒影，以及渡船離岸後的行進感 =====
// 坑裡看得到的就是這片江水：水面不透明，角色落水後會沉到水面下。
import * as THREE from 'three';
import { windUniforms } from '../../toon.js';

export const WATER_Y = 1.0;
const FRONT_Z = 12;
const BACK_Z = -120;
const MAX_LAMPS = 24;

// 渡船行駛的距離（格）：船本身不動，靠江水、小洲與江霧往後退表現前進
export const sail = { x: 0, speed: 0, last: null, from: 0 };
const SAIL_SPEED = 0.05; // 全速時每一格畫面前進多少
const SAIL_EASE = 0.03;
const sailing = () => !!G.ambush && G.ambush.id === '渡船';

export function updateSail(t) {
  const frames = sail.last === null ? 0 : Math.min(4, Math.max(0, t - sail.last));
  sail.last = t;
  sail.speed = lerp(sail.speed, sailing() ? SAIL_SPEED : 0, 1 - (1 - SAIL_EASE) ** frames);
  sail.x += sail.speed * frames;
  if (!G.ropes.some((r) => r.type === 'boat' && r.away)) sail.from = sail.x; // 還靠在岸邊
}

// 原來的岸邊往後退了多遠（格，往左為負）；船靠岸時是 0
export const shoreShift = () => sail.from - sail.x;
const EAST_SHORE = 103;
export const driftOf = (tx) => (tx >= EAST_SHORE && tx < 120 ? shoreShift() : 0);

const NOISE = `
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
  }`;

export function createRiver(group, land, level) {
  const lamps = level.props.slice(0, MAX_LAMPS).map((p) => ({ tx: p.tx, x: p.tx + 0.5 }));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: windUniforms.uTime,
      uSail: { value: 0 },
      uFog: { value: new THREE.Color() },
      uMoon: { value: 0 }, // 月亮在畫面上的左右方向（相對鏡頭的斜率）
      uLamps: { value: Array.from({ length: MAX_LAMPS }, (_, i) => (lamps[i] ? lamps[i].x : -999)) },
    },
    vertexShader: `
      varying vec3 vW; varying float vDepth;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vec4 mv = viewMatrix * w;
        vW = w.xyz; vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uSail; uniform vec3 uFog; uniform float uMoon; uniform float uLamps[${MAX_LAMPS}];
      varying vec3 vW; varying float vDepth;
      ${NOISE}
      void main() {
        float far = smoothstep(16.0, 95.0, vDepth);
        vec3 c = mix(vec3(0.010, 0.024, 0.042), vec3(0.035, 0.068, 0.105), smoothstep(14.0, 40.0, vDepth));
        // 橫向的長水紋：近粗遠細，像乾筆掃過
        vec2 p = vec2(vW.x + uSail + uTime * 0.25, vW.z);
        float w = n2(vec2(p.x * 0.42, p.y * 2.1 - uTime * 0.35)) * 0.6 + n2(vec2(p.x * 1.3 + 7.0, p.y * 5.0 + uTime * 0.5)) * 0.4;
        c = mix(c, vec3(0.085, 0.14, 0.19), smoothstep(0.60, 0.74, w) * mix(0.55, 0.3, far));
        c *= 1.0 - 0.45 * smoothstep(0.42, 0.28, w);
        // 月光碎影：從月亮正下方一路鋪到眼前
        float side = (vW.x - cameraPosition.x) / max(1.0, cameraPosition.z - vW.z) - uMoon;
        float path = exp(-side * side * 90.0);
        float glint = smoothstep(0.56, 0.7, n2(vec2(p.x * 1.8, p.y * 4.5 + uTime * 0.9)));
        c += vec3(0.80, 0.88, 0.92) * path * (glint * 0.75 + 0.06);
        c = mix(c, uFog, far);
        // 岸上燈火的倒影：只在水邊，隨水紋斷開
        if (vW.z > 0.4) {
          float lamp = 0.0;
          for (int i = 0; i < ${MAX_LAMPS}; i++) { float d = vW.x - uLamps[i] - 0.5 + (w - 0.5) * 0.9; lamp += exp(-d * d * 3.2); }
          c += vec3(1.0, 0.52, 0.16) * lamp * smoothstep(0.35, 0.62, w) * smoothstep(8.0, 1.0, vW.z) * 0.8;
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const geo = new THREE.PlaneGeometry(land.width + 400, FRONT_Z - BACK_Z);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(land.width / 2, WATER_Y, (FRONT_Z + BACK_Z) / 2);
  group.add(mesh);
  return (fog, moonSlope) => {
    mat.uniforms.uSail.value = sail.x;
    lamps.forEach(({ tx, x }, i) => { mat.uniforms.uLamps.value[i] = x + driftOf(tx); }); // 倒影跟著退走的石岸
    mat.uniforms.uFog.value.copy(fog);
    mat.uniforms.uMoon.value = moonSlope;
  };
}
