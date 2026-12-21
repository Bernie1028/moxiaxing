// ===== 後製：景深、泛光、鮮豔暖色調色（提高飽和、暖亮部、青暗部）、淡暗角 =====
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uSaturation: { value: 0.22 },
    uVignette: { value: 0.35 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uSaturation;
    uniform float uVignette;
    varying vec2 vUv;
    float rand(vec2 co) { return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(vec3(l), c.rgb, 1.0 + uSaturation);
      // 青色暗部、暖金亮部（黃昏的冷暖對比）
      c.rgb *= mix(vec3(0.93, 0.98, 1.06), vec3(1.10, 0.98, 0.84), smoothstep(0.2, 0.75, l));
      vec2 d = vUv - 0.5;
      float v = smoothstep(0.9, 0.3, length(d * vec2(1.25, 1.0)));
      c.rgb *= mix(1.0 - uVignette * 0.6, 1.0, v);
      c.rgb += (rand(vUv * 913.0 + uTime) - 0.5) * 0.008;
      gl_FragColor = c;
    }`,
};

export function createPost(renderer, scene, camera, focusDist) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bokeh = new BokehPass(scene, camera, { focus: focusDist, aperture: 0.0013, maxblur: 0.007 });
  composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 288), 0.32, 0.5, 0.78);
  composer.addPass(bloom);
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  return {
    composer,
    setSize(w, h) {
      composer.setSize(w, h);
    },
    setQuality(high) {
      bokeh.enabled = high;
      bloom.strength = high ? 0.32 : 0.26;
    },
    setFocus(dist) {
      bokeh.uniforms.focus.value = dist;
    },
    render(t) {
      grade.uniforms.uTime.value = t * 0.01;
      composer.render();
    },
  };
}
