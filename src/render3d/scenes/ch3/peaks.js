// ===== 雪嶺：真的有起伏的立體山脈（不是貼圖）。好幾重山前後遮擋，月光從一側打來，山谷裡積著霧 =====
// 縱深來自三件事：稜線互相交疊、受光面與背光面分明、每往後一重就更靠近霧色。
import * as THREE from 'three';
import { NOISE_GLSL } from '../../noise.js';

const SIZE = { halfW: 190, near: -122, far: -300 }; // 範圍（世界座標，near 在霧牆後面）
const GRID = { x: 300, z: 110 };
const RANGES = 3; // 前後幾重山
const HEIGHT = { near: 17, far: 39 }; // 最前與最後一重的高度
const OCTAVES = 4;
const MOON_DIR = new THREE.Vector3(0.78, 0.42, 0.3).normalize();

function valueNoise(x, y, seed) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const ease = (f) => f * f * (3 - 2 * f);
  const [u, v] = [ease(x - i), ease(y - j)];
  const at = (a, b) => hash2(a + b * 57, seed + b);
  return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
}

// 稜線雜訊：把起伏對折成尖脊，細節只長在脊上，山谷保持平緩
function ridged(x, y) {
  let sum = 0;
  let weight = 1;
  let [amp, freq] = [0.68, 1];
  for (let o = 0; o < OCTAVES; o++) {
    const n = 1 - Math.abs(valueNoise(x * freq, y * freq, 500 + o * 11) * 2 - 1);
    const r = n * n * weight;
    sum += r * amp;
    weight = Math.min(1, r * 1.9);
    amp *= 0.36;
    freq *= 2.07;
  }
  return sum;
}

function heightAt(x, z) {
  const k = (SIZE.near - z) / (SIZE.near - SIZE.far);
  const range = 0.5 - 0.5 * Math.cos(k * RANGES * Math.PI * 2); // 一重山、一道谷
  const warp = (valueNoise(x * 0.02, z * 0.02, 560) - 0.5) * 26; // 山脈不是一排直線
  const body = ridged((x + warp) * 0.021 + 3.4, z * 0.026);
  return lerp(HEIGHT.near, HEIGHT.far, k) * (0.12 + 0.88 * range) * body * 1.25 - 1.5;
}

function mountainGeometry() {
  const geo = new THREE.PlaneGeometry(SIZE.halfW * 2, SIZE.near - SIZE.far, GRID.x, GRID.z);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, (SIZE.near + SIZE.far) / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  return geo;
}

const VERT = `
varying vec3 vPos;
varying vec3 vN;
void main() {
  vPos = position;
  vN = normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// 雪積在平緩處與高處，陡坡露出岩石；法線加上細碎起伏，近看有岩脈
const FRAG = `
uniform vec3 uFog;
uniform vec3 uSnow;
uniform vec3 uShade;
uniform vec3 uRock;
uniform vec3 uMoon;
varying vec3 vPos;
varying vec3 vN;
${NOISE_GLSL}
void main() {
  vec3 q = vec3(vPos.x * 0.5 + vPos.y * 0.35, vPos.y * 0.12, vPos.z * 0.3); // 岩脈順著山坡往下拉長
  float n1 = noise3(q);
  float n2 = noise3(q * 2.7 + 7.0);
  vec3 n = normalize(vN + vec3(n1 - 0.5, 0.0, n2 - 0.5) * 0.34);
  float light = smoothstep(0.05, 0.85, dot(n, uMoon));
  float snow = smoothstep(0.36, 0.66, n.y + (n2 - 0.5) * 0.42 + vPos.y * 0.006);
  vec3 col = mix(uRock * (0.45 + 0.9 * light), mix(uShade, uSnow, light), snow);
  float depth = clamp((${SIZE.near.toFixed(1)} - vPos.z) / ${(SIZE.near - SIZE.far).toFixed(1)}, 0.0, 1.0);
  float air = mix(0.12, 0.5, depth);                       // 越後面越淡
  float valley = 1.0 - smoothstep(0.0, mix(7.0, 20.0, depth), vPos.y + (n1 - 0.5) * 2.0); // 谷裡的霧
  gl_FragColor = vec4(mix(col, uFog, max(air, valley)), 1.0);
}`;

export function createPeaks() {
  const material = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uFog: { value: new THREE.Color() },
      uSnow: { value: new THREE.Color('#7083ae') },
      uShade: { value: new THREE.Color('#192543') },
      uRock: { value: new THREE.Color('#0e1524') },
      uMoon: { value: MOON_DIR },
    },
  });
  const mesh = new THREE.Mesh(mountainGeometry(), material);
  mesh.frustumCulled = false;
  return { mesh, tint: (fog) => material.uniforms.uFog.value.copy(fog) };
}
