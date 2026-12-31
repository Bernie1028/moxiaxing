// ===== 後製：環境光遮蔽 → 移軸景深 → 泛光 → 調色 → 色調映射 → 反鋸齒 =====
// 依畫質等級開關較重的效果（見 QUALITY_LEVELS），手機在「標準」也能維持流暢。
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';
import { TiltShiftShader, GradeShader, DEFAULT_GRADE } from './postShaders.js';

// 各畫質等級的後製設定：ao 環境光遮蔽、tilt 移軸景深、bloom 泛光強度
export const POST_LEVELS = [
  { ao: false, tilt: false, bloom: 0.24 }, // 流暢
  { ao: false, tilt: true, bloom: 0.3 }, // 標準
  { ao: true, tilt: true, bloom: 0.32 }, // 高
  { ao: true, tilt: true, bloom: 0.34 }, // 極致
];
const SKY_FOCUS = { center: 0.55, half: 0.42 }; // 對付會飛的凶獸時的清楚範圍（0 畫面底、1 頂）
const AO_RADIUS = 0.6;
const AO_INTENSITY = 0.85;
const BLOOM_RES = new THREE.Vector2(512, 288);

// GTAOPass 算法線與深度時只會隱藏點與線；半透明貼片（光暈、霧帶、遠景）、精靈、鏤空的草葉卡片
// 會被當成實心方塊，在畫面上留下黑色方框。改寫它的隱藏規則，把這些也排除（描邊殼也排除，省一半繪製）。
// 注意：覆寫的是 GTAOPass 的內部方法，升級 three.js 時要確認名稱沒變
function skipForAO(o) {
  if (o.isPoints || o.isLine || o.isLine2 || o.isSprite) return true;
  const m = o.material;
  if (!m || Array.isArray(m)) return false;
  return m.transparent || m.alphaTest > 0 || !!m.userData.isOutline;
}
function excludeFromAO(gtao) {
  gtao._overrideVisibility = function overrideVisibility() {
    const cache = this._visibilityCache;
    this.scene.traverse((o) => {
      if (o.visible && skipForAO(o)) {
        o.visible = false;
        cache.push(o);
      }
    });
  };
}

// 場景先畫到多重取樣的畫布（每像素取 4 點），再交給後製：斜邊、墨線與葉片邊緣才不會呈階梯狀。
// 只有這一步用多重取樣，後面的全螢幕效果照常單取樣，手機負擔較小
const MSAA_SAMPLES = 4;
class SmoothRenderPass extends RenderPass {
  constructor(scene, camera) {
    super(scene, camera);
    this.target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: MSAA_SAMPLES });
    this.copy = new FullScreenQuad(new THREE.ShaderMaterial({ ...CopyShader, uniforms: { tDiffuse: { value: this.target.texture }, opacity: { value: 1 } }, depthTest: false, depthWrite: false }));
  }

  setSize(w, h) { this.target.setSize(w, h); } // EffectComposer 傳入的已是實際像素

  render(renderer, writeBuffer, readBuffer) {
    super.render(renderer, writeBuffer, this.target);
    renderer.setRenderTarget(readBuffer);
    this.copy.render(renderer);
  }
}

export function createPost(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new SmoothRenderPass(scene, camera));
  const gtao = new GTAOPass(scene, camera, 512, 288);
  gtao.updateGtaoMaterial({ radius: AO_RADIUS, distanceExponent: 1.5, thickness: 1, scale: 1 });
  gtao.blendIntensity = AO_INTENSITY;
  excludeFromAO(gtao);
  composer.addPass(gtao);
  // 移軸景深：上下兩條帶漸漸模糊、中間一條清楚，像拍攝精緻的微縮模型；水平、垂直各模糊一次
  const tiltH = new ShaderPass(TiltShiftShader);
  const tiltV = new ShaderPass(TiltShiftShader);
  // 對付會飛的凶獸時，清楚的範圍往上擴到整個天空
  const focusRange = { center: tiltH.uniforms.uFocus.value, half: tiltH.uniforms.uBand.value };
  const setSkyward = (k) => [tiltH, tiltV].forEach(({ uniforms }) => {
    uniforms.uFocus.value = lerp(focusRange.center, SKY_FOCUS.center, k);
    uniforms.uBand.value = lerp(focusRange.half, SKY_FOCUS.half, k);
  });
  composer.addPass(tiltH);
  composer.addPass(tiltV);
  const bloom = new UnrealBloomPass(BLOOM_RES, 0.32, 0.5, 0.78);
  composer.addPass(bloom);
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  composer.addPass(new OutputPass());
  const smaa = new SMAAPass();
  composer.addPass(smaa);

  function setSize(w, h) {
    composer.setSize(w, h);
    // AO 以半解析度計算，效能約為全解析度的四分之一，畫面差異不大
    gtao.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    const pr = renderer.getPixelRatio();
    tiltH.uniforms.uDelta.value.set(1 / (w * pr), 0);
    tiltV.uniforms.uDelta.value.set(0, 1 / (h * pr));
  }

  return {
    composer,
    setSize,
    setLevel(level) {
      const cfg = POST_LEVELS[level];
      gtao.enabled = cfg.ao;
      tiltH.enabled = cfg.tilt;
      tiltV.enabled = cfg.tilt;
      bloom.strength = cfg.bloom;
    },
    // 分離色調：low 暗部、high 亮部的染色，saturation 飽和度；null 為預設
    setGrade(tone) {
      const { low, high, saturation } = tone || DEFAULT_GRADE;
      grade.uniforms.uLow.value.set(...low);
      grade.uniforms.uHigh.value.set(...high);
      grade.uniforms.uSaturation.value = saturation;
    },
    setSkyward,
    render(t) {
      grade.uniforms.uTime.value = t * 0.01;
      composer.render();
    },
  };
}
