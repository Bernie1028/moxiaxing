// ===== 角色模型的來源：從資源包（js/resources.js）取得 glb 並解析，同一個模型只做一次 =====
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const sources = {};

// 回傳 { gltf, settled }：解析完成後 gltf 才有內容，在那之前角色先不顯示。
// settled 表示不必再等了；失敗時也算，才不會永遠停在標題
export function modelSource(name, label, prepare = () => {}) {
  if (sources[name]) return sources[name];
  const source = { gltf: null, settled: false };
  sources[name] = source;
  openResource(`model-${name}`)
    .then((text) => new GLTFLoader().parseAsync(base64Bytes(text), ''))
    .then((gltf) => { prepare(gltf); source.gltf = gltf; })
    .catch((err) => console.warn(`${label}模型載入失敗：`, err))
    .then(() => { source.settled = true; });
  return source;
}
