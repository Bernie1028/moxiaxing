// ===== 天色：依鏡頭位置在景色的各個天色關鍵點之間平滑過渡 =====
import * as THREE from 'three';

const COLOR_KEYS = ['fog', 'hemi', 'bounce', 'sun', 'rim', 'disc', 'backdrop'];
const NUMBER_KEYS = ['hemiI', 'sunI', 'lantern'];

const parse = (m) => ({
  ...m,
  ...Object.fromEntries(COLOR_KEYS.map((k) => [k, new THREE.Color(m[k])])),
  sky: m.sky.map((c) => new THREE.Color(c)),
});

// 回傳 (x) => 天色；每格重複使用同一份物件，避免一直產生垃圾
export function createMood(moods) {
  const points = moods.map(parse);
  const mood = parse(moods[0]);
  return (x) => {
    let i = 0;
    while (i < points.length - 2 && x > points[i + 1].x) i++;
    const a = points[i];
    const b = points[Math.min(i + 1, points.length - 1)]; // 只有一個關鍵點時整關同一種天色
    const k = THREE.MathUtils.smoothstep(x, a.x, b.x);
    COLOR_KEYS.forEach((key) => mood[key].lerpColors(a[key], b[key], k));
    NUMBER_KEYS.forEach((key) => { mood[key] = THREE.MathUtils.lerp(a[key], b[key], k); });
    mood.sky.forEach((c, n) => c.lerpColors(a.sky[n], b.sky[n], k));
    return mood;
  };
}
