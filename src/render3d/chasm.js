// ===== 坑洞：崩落的立體岩壁（往下沒入墨黑）、坑後緩坡、每個坑各自的來由（景色資料的 chasms） =====
// 掉下去就是死，所以坑一定要「一眼看出是深淵」：下半部全黑、坑內沒有平台狀的東西、最亮的只有兩側落腳邊緣。
// 岩壁與細節不受光（明暗直接算進頂點色），任何畫質下深度都一樣清楚；所有坑併成一個網格。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { floorTexture } from './textures.js';
import { RIM_Z, BANK_REACH, FLOOR_Y } from './land.js';

const COLUMN = 0.5; // 岩壁每欄寬
const OVERLAP = 0.5; // 左右伸入土坡，不露縫
const ROWS = [0, 0.1, 0.32, 0.62, 0.95, 1.35, 1.8, 2.3, 2.9, 3.8]; // 每一列在坑緣以下多深
const DEEP = -13;
const WALL_NEAR = -0.75; // 岩面最凸到這裡，不靠近角色平面
const WALL_FAR = -1.4;
const VOID = new THREE.Color('#050304');
const LIGHT_DIR = new THREE.Vector3(0.5, 0.72, 0.48).normalize();

// 依高度沒入黑暗：坑緣全亮，往下約兩格半只剩墨黑
const DEPTH_KEYS = [[2.6, 1], [2.0, 0.6], [1.4, 0.28], [0.8, 0.09], [0.1, 0]];
function depthLight(y) {
  if (y >= DEPTH_KEYS[0][0]) return 1;
  for (let i = 1; i < DEPTH_KEYS.length; i++) {
    const [y1, v1] = DEPTH_KEYS[i];
    const [y0, v0] = DEPTH_KEYS[i - 1];
    if (y >= y1) return THREE.MathUtils.lerp(v1, v0, (y - y1) / (y0 - y1));
  }
  return 0;
}

const PLAIN_STORY = { rim: ['#7a4e30'], rock: ['#7c5236'] }; // 景色沒有指定來由時：一般土石斷面
const across = (colors, k) => {
  const c = new THREE.Color(colors[0]);
  return colors.length > 1 ? c.lerp(new THREE.Color(colors[1]), k) : c;
};

// 收集幾何並把「面向＋深度」的明暗寫進頂點色
class Painter {
  constructor(land) {
    this.parts = [];
    this.land = land;
  }

  // 坑緣在 x 的高度
  rimAt(p, x) { return p.rim + this.land.rimOffset(x); }

  add(geo, colorAt) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.computeVertexNormals(); // 不共用頂點：每個面各自一個方向，像斧劈皴的塊面
    const { position: pos, normal: nrm } = g.attributes;
    const colors = new Float32Array(pos.count * 3);
    const n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      n.fromBufferAttribute(nrm, i);
      const c = colorAt(pos.getX(i), pos.getY(i));
      const lit = 0.17 + 0.36 * Math.max(0, n.dot(LIGHT_DIR));
      c.multiplyScalar(lit).lerp(VOID, 1 - depthLight(pos.getY(i)));
      colors.set([c.r, c.g, c.b], i * 3);
    }
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name); // 法線留給環境光遮蔽，少了會整片發黑
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(g);
  }

  piece(geo, color, [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
    geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    this.add(geo, () => new THREE.Color(color));
  }

  // 垂掛的樹根、竹根：從坑緣往下彎
  root(x, y, length, color, sway = 0.2, r = 0.045) {
    const pts = [[0, 0.12, -1.3], [0.02, -0.06, -0.86], [sway * 0.6, -length * 0.5, -0.74], [sway, -length, -0.78]];
    const curve = new THREE.CatmullRomCurve3(pts.map(([dx, dy, z]) => new THREE.Vector3(x + dx, y + dy, z)));
    this.add(new THREE.TubeGeometry(curve, 8, r, 5), () => new THREE.Color(color));
  }
}

function wall(paint, p, story, index) {
  const xs = [];
  for (let x = p.x0 - OVERLAP; x <= p.x1 + OVERLAP + 0.01; x += COLUMN) xs.push(x);
  const point = (i, r) => {
    const x = xs[i];
    const rim = paint.rimAt(p, x);
    if (r === 0) return [x, rim, RIM_Z];
    if (r === ROWS.length) return [x, DEEP, WALL_FAR];
    const jag = hash2(i + index * 50, r + 7);
    const step = story.strata && r % 2 ? 0.16 : 0; // 岩層一階階凸出
    const z = r === 1 ? -1.22 + jag * 0.16 : THREE.MathUtils.clamp(WALL_FAR + jag * 0.5 + step, WALL_FAR, WALL_NEAR);
    const dx = story.strata ? 0 : (hash2(r, i + index * 31) - 0.5) * 0.28;
    return [x + dx, rim - ROWS[r] * (0.9 + hash2(i, r + 90) * 0.2), z];
  };
  const pos = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    for (let r = 0; r < ROWS.length; r++) {
      const [a, b, c, d] = [point(i, r), point(i + 1, r), point(i, r + 1), point(i + 1, r + 1)];
      const flip = hash2(i, r) < 0.5;
      pos.push(...(flip ? [a, c, b, b, c, d] : [a, c, d, a, d, b]).flat());
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  paint.add(geo, (x, y) => {
    const k = THREE.MathUtils.clamp((x - p.x0) / (p.x1 - p.x0), 0, 1);
    const below = THREE.MathUtils.smoothstep(p.rim - y, 0.1, 0.55);
    return across(story.rim, k).lerp(across(story.rock, k), below);
  });
}

// 坑緣的墨線：把斷口輪廓勾出來
function rimLine(paint, p) {
  const pts = [];
  for (let x = p.x0 - OVERLAP; x <= p.x1 + OVERLAP + 0.01; x += COLUMN) pts.push(new THREE.Vector3(x, paint.rimAt(p, x), RIM_Z + 0.02));
  const curve = new THREE.CurvePath();
  for (let i = 0; i + 1 < pts.length; i++) curve.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
  paint.add(new THREE.TubeGeometry(curve, (pts.length - 1) * 2, 0.018, 4), () => new THREE.Color('#1c140f'));
}

// 坑後緩坡：沿用地坪的貼圖，從坑緣慢慢降回地坪高度
const BANK_STEP = 0.5;
const FLOOR_TILE = 4; // 地坪貼圖一格的長度，與 scenery.js 相同
function bankGeometry(p, groundAt) {
  const x0 = p.x0 - OVERLAP - Math.ceil(BANK_REACH.side / BANK_STEP) * BANK_STEP;
  const nx = Math.round((p.x1 + BANK_REACH.side + OVERLAP - x0) / BANK_STEP);
  const nz = Math.round((RIM_Z - BANK_REACH.back) / BANK_STEP);
  const pos = [];
  const uv = [];
  const idx = [];
  for (let j = 0; j <= nz; j++) {
    const z = RIM_Z - (j / nz) * (RIM_Z - BANK_REACH.back);
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * BANK_STEP;
      const y = groundAt(x, z);
      pos.push(x, y > FLOOR_Y + 0.02 ? y : y - 0.03, z); // 和地坪同高的地方沉到地坪下，不互相閃爍
      uv.push(x / FLOOR_TILE, -z / FLOOR_TILE);
      if (i < nx && j < nz) {
        const a = j * (nx + 1) + i;
        idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// stories：依關卡順序，各坑的 { rim 坑緣土色, rock 岩面色（兩個顏色表示由左往右漸變）, strata 岩層, build(paint, p) 專屬細節 }
export function createChasms(group, land, stories) {
  if (!land.pits.length) return;
  const paint = new Painter(land);
  land.pits.forEach((p, i) => {
    const story = stories[Math.min(i, stories.length - 1)] || PLAIN_STORY;
    wall(paint, p, story, i);
    rimLine(paint, p);
    if (story.build) story.build(paint, p);
  });
  const rock = new THREE.Mesh(mergeGeometries(paint.parts), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
  const bank = new THREE.Mesh(mergeGeometries(land.pits.map((p) => bankGeometry(p, land.groundAt))), new THREE.MeshLambertMaterial({ map: floorTexture() }));
  bank.receiveShadow = true;
  group.add(rock, bank);
}
