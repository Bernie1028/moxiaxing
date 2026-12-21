// ===== 氛圍：高度霧 =====
// three.js 內建的霧只看距離。這裡改寫共用的霧著色片段：除了遠近，越貼近地面越濃，
// 遠處的地坪、樹腳、岩石會沉進暮色霧氣，層次拉開（遠景貼片本身 fog: false，不受影響）。
// 必須在任何材質第一次編譯前呼叫。
import * as THREE from 'three';

// 遊玩平面離鏡頭約 15～25 單位；高度霧只作用在更遠的背景（地坪、樹腳、岩石），不碰到角色與土坡
const FOG = {
  baseY: 0.4, // 霧最濃的高度（世界座標，背景地坪的高度）
  falloff: 4.5, // 往上多少單位淡到沒有
  density: 0.55, // 高度霧最濃時的覆蓋比例
  nearStart: 30, // 離鏡頭多遠才開始有高度霧
  nearEnd: 70,
};

export function installHeightFog() {
  const c = THREE.ShaderChunk;
  c.fog_pars_vertex = `
#ifdef USE_FOG
  varying float vFogDepth;
  varying float vFogWorldY;
#endif`;
  c.fog_vertex = `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  // 由視圖座標反推世界高度：所有著色器（含精靈、點雲、實例化）都有 mvPosition，不依賴 transformed
  vFogWorldY = ( inverse( viewMatrix ) * vec4( mvPosition.xyz, 1.0 ) ).y;
#endif`;
  c.fog_pars_fragment = `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying float vFogWorldY;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif`;
  c.fog_fragment = `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  float fogHeight = clamp( ( ${FOG.baseY.toFixed(2)} + ${FOG.falloff.toFixed(2)} - vFogWorldY ) / ${FOG.falloff.toFixed(2)}, 0.0, 1.0 );
  float fogReach = smoothstep( ${FOG.nearStart.toFixed(1)}, ${FOG.nearEnd.toFixed(1)}, vFogDepth );
  fogFactor = max( fogFactor, fogHeight * fogHeight * fogReach * ${FOG.density.toFixed(2)} );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;
}
