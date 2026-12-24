// ===== 溪流：溪谷段從遠山流向坑洞，越過坑緣的缺口落入深淵；水紋流動、映著暮色 =====
import * as THREE from 'three';
import { windUniforms } from '../toon.js';
import { FALL, RIM_Z, groundAt } from '../pits.js';

const STREAM = { x: 63.5, z0: RIM_Z, z1: -52, width: 7, lift: 0.07, steps: 60 };
// 靠近坑洞時河道收窄、對準坑緣的缺口（z 從 GORGE[0] 到 GORGE[1] 之間過渡）
const GORGE = [-11, -2.5];
const depthOf = (z) => (z - STREAM.z0) / (STREAM.z1 - STREAM.z0);
const narrow = (z) => THREE.MathUtils.smoothstep(z, GORGE[0], GORGE[1]);
// 河道中線隨深度左右蜿蜒；遠處略窄
const center = (z) => {
  const d = depthOf(z);
  return THREE.MathUtils.lerp(STREAM.x + Math.sin(d * 5.2) * 6 * d - d * 9, FALL.x, narrow(z));
};
const halfWidth = (z) => {
  const d = depthOf(z);
  return THREE.MathUtils.lerp((STREAM.width / 2) * (1 - d * 0.25 + Math.sin(d * 17) * 0.08), FALL.half, narrow(z));
};
// 瀑布：越過坑緣後落下的截面 [離坑緣多深, z, 剩餘亮度]；很快沒入黑暗，坑底看不到水面
const CASCADE = [[0.03, -1.2, 0.8], [0.2, -0.86, 0.62], [0.6, -0.68, 0.36], [1.1, -0.62, 0.17], [1.6, -0.6, 0.06], [2.1, -0.6, 0.01], [2.6, -0.6, 0], [3.4, -0.6, 0]];
const ACROSS = 6; // 河面橫向分段，貼合地面起伏

function ribbon() {
  const pos = [];
  const uv = [];
  const shade = [];
  const idx = [];
  const row = (cx, half, at, v, light) => {
    for (let i = 0; i <= ACROSS; i++) {
      const s = (i / ACROSS) * 2 - 1;
      pos.push(...at(cx + s * half));
      uv.push(s, v);
      shade.push(light);
    }
  };
  for (let i = STREAM.steps; i >= 0; i--) { // 由遠到近；近處較密
    const z = THREE.MathUtils.lerp(STREAM.z0, STREAM.z1, (i / STREAM.steps) ** 1.7);
    row(center(z), halfWidth(z), (x) => [x, groundAt(x, z) + STREAM.lift, z], depthOf(z) * 50, 1);
  }
  const lip = groundAt(FALL.x, STREAM.z0) + STREAM.lift;
  CASCADE.forEach(([drop, z, light]) => row(FALL.x, FALL.half * (1 - drop * 0.06), (x) => [x, lip - drop, z], -drop * 1.6, light));
  const rows = STREAM.steps + 1 + CASCADE.length;
  for (let r = 0; r + 1 < rows; r++) {
    for (let i = 0; i < ACROSS; i++) {
      const a = r * (ACROSS + 1) + i;
      const b = a + ACROSS + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals(); // 環境光遮蔽要用；少了水面會整片發黑
  return geo;
}

export function createStream() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: windUniforms.uTime, uDeep: { value: new THREE.Color('#3c6478') }, uSky: { value: new THREE.Color('#e8b498') } },
    vertexShader: 'attribute float shade; varying float vShade; varying vec2 vUv; void main() { vUv = uv; vShade = shade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime; uniform vec3 uDeep; uniform vec3 uSky; varying vec2 vUv; varying float vShade;
      void main() {
        float flow = vUv.y + uTime * 0.7;
        float a = sin(flow * 2.3 + sin(vUv.x * 4.0 + uTime * 0.4) * 1.4);
        float b = sin(flow * 5.1 - vUv.x * 7.0 + sin(flow * 1.7));
        vec3 c = mix(uDeep, uSky, 0.35 + 0.18 * a);
        c = mix(c, vec3(0.95, 0.8, 0.66), smoothstep(0.86, 0.95, a * 0.5 + b * 0.5));   // 水光
        c = mix(c, vec3(0.72, 0.68, 0.62), smoothstep(0.92, 0.98, abs(vUv.x) + b * 0.03)); // 岸邊白沫
        float fall = 1.0 - smoothstep(0.8, 1.0, vShade);
        float streak = 0.75 + 0.35 * sin(vUv.x * 19.0 + sin(vUv.x * 7.0) * 3.0); // 落水的直條紋
        c = mix(c, c * streak, fall);
        gl_FragColor = vec4(mix(vec3(0.004, 0.003, 0.004), c, vShade), 1.0);
      }`,
  });
  return new THREE.Mesh(ribbon(), mat);
}
export const inStream = (x, z, margin = 1) => z <= STREAM.z0 && z >= STREAM.z1 && Math.abs(x - center(z)) < halfWidth(z) + margin;
