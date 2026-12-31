// ===== 舞台：一關的所有固定景物（地形、擺設、佈景、植被、遠景、天色）。換關時整個釋放、重建 =====
import * as THREE from 'three';
import { createLand } from './land.js';
import { sceneOf } from './scenes/index.js';
import { createMood } from './mood.js';
import { createScenery } from './scenery.js';
import { createTerrain } from './terrain.js';
import { createChasms } from './chasm.js';
import { createProps } from './props.js';
import { createSets } from './sets/index.js';
import { createVegetation } from './vegetation.js';
import { disposeTree } from './util.js';

export function createStage(scene, level) {
  const look = sceneOf(level);
  const land = createLand(level, look);
  const group = new THREE.Group();
  // 景色可以自帶背景、植被、建物與終點；沒有寫的就用共用的那一套
  const scenery = (look.backdrop || createScenery)(group, land, level);
  const terrain = createTerrain(group, land, level, look);
  const props = createProps(group, level, look);
  const sets = createSets(group, land, look.sets);
  if (!look.water) createChasms(group, land, look.chasms);
  (look.flora || createVegetation)(group, land, look);
  const extras = (look.extras || []).map((make) => make(group, land, level));
  const updates = extras.filter((x) => x.update);
  scene.add(group);
  scene.background = scenery.sky;

  return {
    levelId: level.id,
    look,
    lights: [...props.lights, ...sets.lights, ...extras.flatMap((x) => x.lights || [])],
    moodAt: createMood(look.moods, look.dawn),
    // grid：目前這一局的圖塊
    update(t, camera, mood, grid) {
      terrain.update(t, grid);
      props.update(t);
      scenery.update(t, camera, mood);
      updates.forEach((x) => x.update(t));
    },
    dispose() {
      scene.remove(group);
      scene.background = null;
      scenery.sky.dispose();
      disposeTree(group);
    },
  };
}
