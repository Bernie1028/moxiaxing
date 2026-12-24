// ===== 分段景色：全關分六段，各有天色、霧色、光色與植被比例；段與段之間平滑過渡 =====
import * as THREE from 'three';

// 每段的範圍（格）與植被設定：maple 楓樹密度、pine 松樹密度、bare 枯樹密度、leaves 樹葉可用的顏色編號（見 vegetation.js 的 AUTUMN）
export const ZONES = [
  { name: '楓林農舍', from: -20, to: 46, maple: 1, pine: 0.6, bare: 0, leaves: [0, 1, 2, 3, 4, 5], ground: '#ffffff' },
  { name: '溪谷斷橋', from: 46, to: 72, maple: 0.6, pine: 1, bare: 0.1, leaves: [2, 3, 4], ground: '#e6ecd8' },
  { name: '驛站小鎮', from: 72, to: 98, maple: 0.55, pine: 0.3, bare: 0, leaves: [1, 2, 3], ground: '#fff0dc' },
  { name: '竹海山亭', from: 98, to: 134, maple: 0.15, pine: 0.8, bare: 0, leaves: [3, 4], ground: '#cfe6b4' },
  { name: '荒村古戰場', from: 134, to: 154, maple: 0.12, pine: 0.15, bare: 1, leaves: [5, 6], ground: '#c8b4ac' },
  { name: '饕餮古廟', from: 154, to: 230, maple: 0.55, pine: 0.3, bare: 0.5, leaves: [0, 5, 6], ground: '#dca898' },
];

export const zoneIndexAt = (x) => {
  const i = ZONES.findIndex((z) => x >= z.from && x < z.to);
  return i < 0 ? (x < 0 ? 0 : ZONES.length - 1) : i;
};
export const zoneAt = (x) => ZONES[zoneIndexAt(x)];

// 天色關鍵點：鏡頭中心走到 x（格）時的顏色，兩點之間線性過渡。
// sky 由天頂到地平線五個顏色；backdrop 乘在遠山上；lantern 是燈籠亮度（天色越暗越亮）
const MOODS = [
  { x: 22, sky: ['#4a4f8e', '#8a7ab8', '#e8a090', '#f6b070', '#ffd090'], fog: '#e8b890', hemi: '#9a90c8', bounce: '#8a6a42', hemiI: 1.1, sun: '#ffb070', sunI: 2.5, rim: '#ff9a5a', disc: '#fff4d8', backdrop: '#ffffff', lantern: 0.35 },
  { x: 58, sky: ['#46588e', '#7f8cc0', '#d8a8a8', '#f0b48c', '#ffd8a8'], fog: '#dcb8a4', hemi: '#94a0d0', bounce: '#7a7050', hemiI: 1.15, sun: '#ffba80', sunI: 2.4, rim: '#ffa468', disc: '#fff0d8', backdrop: '#eef2ff', lantern: 0.36 },
  { x: 84, sky: ['#3c3f7c', '#7a62a4', '#d88480', '#f09a5c', '#ffc278'], fog: '#dca078', hemi: '#8c80c0', bounce: '#8a6242', hemiI: 1.05, sun: '#ffa060', sunI: 2.4, rim: '#ff8a4a', disc: '#ffe8bc', backdrop: '#ffe6dc', lantern: 0.42 },
  { x: 114, sky: ['#2f4a6e', '#5c7c98', '#b8a890', '#e8b070', '#ffd088'], fog: '#c4b088', hemi: '#88a8b8', bounce: '#6a7a42', hemiI: 1.1, sun: '#ffc070', sunI: 2.4, rim: '#ffb060', disc: '#fff0c0', backdrop: '#dcece4', lantern: 0.36 },
  { x: 143, sky: ['#2c2c50', '#5a4a74', '#a8707c', '#d08868', '#e8a878'], fog: '#b08c84', hemi: '#8880b0', bounce: '#6a5048', hemiI: 1.1, sun: '#f0986c', sunI: 2.1, rim: '#ff8058', disc: '#ffd8a8', backdrop: '#d8c4d4', lantern: 0.42 },
  { x: 170, sky: ['#241c40', '#5a2e5c', '#a83c4c', '#e0603c', '#ff9850'], fog: '#b06a58', hemi: '#8a78b4', bounce: '#7a4438', hemiI: 1.15, sun: '#ff8a50', sunI: 2.3, rim: '#ff6a3a', disc: '#ffb070', backdrop: '#e8a8a8', lantern: 0.45 },
];
const COLOR_KEYS = ['fog', 'hemi', 'bounce', 'sun', 'rim', 'disc', 'backdrop'];
const NUMBER_KEYS = ['hemiI', 'sunI', 'lantern'];
const MOOD_COLORS = MOODS.map((m) => ({
  ...Object.fromEntries(COLOR_KEYS.map((k) => [k, new THREE.Color(m[k])])),
  sky: m.sky.map((c) => new THREE.Color(c)),
}));

// 目前天色（每格重複使用同一份物件，避免一直產生垃圾）
export function createMood() {
  const mood = { sky: MOODS[0].sky.map(() => new THREE.Color()) };
  COLOR_KEYS.forEach((k) => { mood[k] = new THREE.Color(); });
  return (x) => {
    let i = 0;
    while (i < MOODS.length - 2 && x > MOODS[i + 1].x) i++;
    const k = THREE.MathUtils.smoothstep(x, MOODS[i].x, MOODS[i + 1].x);
    COLOR_KEYS.forEach((key) => mood[key].lerpColors(MOOD_COLORS[i][key], MOOD_COLORS[i + 1][key], k));
    NUMBER_KEYS.forEach((key) => { mood[key] = THREE.MathUtils.lerp(MOODS[i][key], MOODS[i + 1][key], k); });
    mood.sky.forEach((c, n) => c.lerpColors(MOOD_COLORS[i].sky[n], MOOD_COLORS[i + 1].sky[n], k));
    return mood;
  };
}
