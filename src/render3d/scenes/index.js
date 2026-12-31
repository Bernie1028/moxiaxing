// ===== 景色登錄：關卡資料的 scene 對應到這裡的名稱 =====
import ch1 from './ch1/index.js';
import ch2 from './ch2/index.js';
import ch3 from './ch3/index.js';
import ch4 from './ch4/index.js';
import plain from './plain.js';

const SCENES = { ch1, ch2, ch3, ch4, plain };
const DEFAULT_SCENE = 'plain';

export function sceneOf(level) {
  const name = level.scene || DEFAULT_SCENE;
  if (!Object.hasOwn(SCENES, name)) throw new Error(`關卡 ${level.id} 指定的景色「${name}」不存在，請在 src/render3d/scenes/index.js 登錄`);
  return SCENES[name];
}
