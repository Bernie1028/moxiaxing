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
  const scenery = createScenery(group, land);
  const terrain = createTerrain(group, land, level);
  const props = createProps(group, level);
  const sets = createSets(group, land, look.sets);
  createChasms(group, land, look.chasms);
  createVegetation(group, land, look);
  scene.add(group);
  scene.background = scenery.sky;

  return {
    levelId: level.id,
    lights: [...props.lights, ...sets.lights],
    moodAt: createMood(look.moods),
    // grid：目前這一局的圖塊
    update(t, camera, mood, grid) {
      terrain.update(t, grid);
      props.update(t);
      scenery.update(t, camera, mood);
    },
    dispose() {
      scene.remove(group);
      scene.background = null;
      scenery.sky.dispose();
      disposeTree(group);
    },
  };
}
