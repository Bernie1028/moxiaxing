// ===== 沒入雲海：材質越靠近雲面越淡進霧裡，邊緣隨霧翻動。雪坡、岩壁共用同一組數值 =====
import * as THREE from 'three';
import { NOISE_GLSL } from './noise.js';

export const mistUniforms = { uSeaY: { value: 0 }, uMist: { value: new THREE.Color() }, uMistTime: { value: 0 } };
const REACH = 4.4; // 雲面以上幾格開始變淡

// 在材質原有的改寫之後再加一段；材質必須會受霧影響（fog 不可關）
export function sinkIntoMist(material) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, mistUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMistAt;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  vec4 mistAt = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    mistAt = instanceMatrix * mistAt;
  #endif
  vMistAt = (modelMatrix * mistAt).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMistAt;\nuniform float uSeaY;\nuniform vec3 uMist;\nuniform float uMistTime;\n${shader.fragmentShader.includes('float noise3') ? '' : NOISE_GLSL}`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
  float curl = noise3(vMistAt * vec3(0.5, 0.35, 0.5) + vec3(uMistTime * 0.12, -uMistTime * 0.08, 0.0)) - 0.5;
  float sunk = 1.0 - smoothstep(0.4, ${REACH.toFixed(1)}, vMistAt.y - uSeaY + curl * 3.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uMist, sunk);`);
  };
  material.customProgramCacheKey = () => `${key}|mist`;
  return material;
}
