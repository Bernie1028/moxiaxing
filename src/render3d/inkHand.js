// ===== 墨牆的畫面：從屋頂垂下的巨手，手掌壓在路上、手指扣住路面邊緣 =====
// 和墨潮是同一片濕亮的墨，手臂上浮著同樣的臉。燒到時手指先鬆開，再由下往上碎成餘燼。
// 擋路的範圍仍是關卡資料的 burns（js/lamps.js），手臂的粗細就是它的寬度。
import * as THREE from 'three';
import { inkMaterial, inkSurface } from './ink.js';
import { faceGeometry, faceMaterial } from './inkFace.js';
import { NOISE_GLSL } from './noise.js';

const { lerp, smoothstep } = THREE.MathUtils;
const EXTRA = 4; // 往上多長（格，伸進屋頂）
const WIDTH = 2; // 下面的尺寸以兩格寬的墨牆為準
const ASHES = 1.7; // burn 超過 1 之後，碎屑還要飄多久才算燒完
const FLAKES = 240;

// 座標：x 左右、y 離路面高度、z 往鏡頭；r 半徑（左右、前後）
const ARM = { points: [[0, 1.2, 0.32], [0, 1.75, 0.1], [0, 2.7, -0.15], [0.04, 4.6, -0.25], [-0.05, 7.5, -0.3], [0.05, 10, -0.35]], r: [[1.12, 0.36], [1.1, 0.46], [0.8, 0.5], [0.98, 0.74], [1, 0.85], [1.75, 1.1]] };
// 手指由指根往前伸、越過路緣再往下扣；拇指在主角後面撐著路面
const finger = (x, spread, len) => ({ side: [1, 0, 0], points: [[x, 1.2, 0.36], [x * spread, 1.28 * len, 0.95], [x * spread * 1.08, 0.5, 1.4], [x * spread * 1.04, -0.4 * len, 1.16], [x * spread * 0.96, -1.3 * len, 0.82]] });
const FINGERS = [
  { ...finger(-0.86, 1.32, 0.88), r: 0.25 }, { ...finger(-0.3, 1.36, 1.06), r: 0.275 }, { ...finger(0.3, 1.36, 1.1), r: 0.275 }, { ...finger(0.86, 1.3, 0.96), r: 0.25 },
  { side: [0, 0, 1], points: [[-0.75, 1.95, -0.1], [-1.35, 1.6, -0.42], [-1.75, 0.8, -0.5], [-1.72, 0.05, -0.42], [-1.6, -0.12, -0.38]], r: 0.26, thumb: true },
];
const KNUCKLES = [0.25, 0.52, 0.76]; // 指節在手指的哪裡
const CLAW_FROM = 0.72;
// 浮在手臂上的臉：y 高度、turn 朝哪一側、s 大小
const FACES = [{ y: 3.7, turn: -0.35, s: 1.05 }, { y: 5.5, turn: 0.45, s: 1.3 }, { y: 7.6, turn: -0.2, s: 1.15 }];
const FACE_SINK = 0.18; // 燒到這裡臉就沉回墨裡

// 沿曲線長出的管子；radius(v) 回傳 [左右, 前後]，pivot 是轉動的中心
function limb({ points, side, radius, pivot, segA = 16, segV = 40 }) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const sideways = new THREE.Vector3(...side);
  const [at, tangent, across, out] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  return inkSurface((a, v) => {
    curve.getPoint(v, at);
    curve.getTangent(v, tangent);
    out.crossVectors(tangent, sideways).normalize();
    across.crossVectors(out, tangent).normalize();
    const [ra, rb] = radius(v);
    const angle = a * Math.PI * 2;
    at.addScaledVector(across, Math.cos(angle) * ra).addScaledVector(out, Math.sin(angle) * rb);
    return [at.x - pivot[0], at.y - pivot[1], at.z - pivot[2]];
  }, segA, segV);
}

const armRadius = (v) => {
  const k = v * (ARM.r.length - 1);
  const i = Math.min(ARM.r.length - 2, Math.floor(k));
  const cap = Math.sqrt(Math.min(1, v * 16)); // 手掌前端收圓
  return [0, 1].map((n) => lerp(ARM.r[i][n], ARM.r[i + 1][n], smoothstep(k - i, 0, 1)) * cap);
};

function armGeometry(height) {
  const points = ARM.points.map(([x, y, z], i) => [x, i === ARM.points.length - 1 ? height : y, z]);
  return limb({
    points, side: [1, 0, 0], pivot: [0, 0, 0], segA: 56, segV: 110,
    radius: armRadius,
  });
}

function fingerGeometry(f) {
  const bump = (v) => KNUCKLES.reduce((s, k) => s + 0.3 * Math.exp(-(((v - k) / 0.045) ** 2)), 0);
  return limb({
    ...f, pivot: f.points[0],
    radius: (v) => {
      const claw = v > CLAW_FROM ? (1 - (v - CLAW_FROM) / (1 - CLAW_FROM)) ** 0.85 * 0.8 : 1;
      const r = f.r * (1.02 - v * 0.42 + bump(v)) * claw * Math.sqrt(Math.min(1, v * 20 + 0.1));
      return [r, r];
    },
  });
}

// 燒開時剝落的碎屑：由下往上依序離開手臂，帶著餘燼往上捲、變成灰
const FLAKE_VERT = `
  uniform float uBurn;
  uniform float uTop;
  uniform float uScale;
  attribute vec4 seed;
  varying float vLife;
  varying float vSeed;
  void main() {
    float high = seed.y * seed.y;
    float k = (uBurn - high * 0.6 - seed.x * 0.35) / 0.72;
    float angle = seed.z * 6.2832;
    vec3 p = vec3(cos(angle) * 1.05, high * uTop * 0.8, sin(angle) * 0.7 + 0.15);
    p += vec3(cos(angle) * 1.5 + sin(k * 7.0 + seed.w * 20.0) * 0.4, 1.0 + seed.w * 2.6, 0.3) * k;
    vLife = k > 0.0 && k < 1.0 ? 1.0 - k : 0.0;
    vSeed = seed.w * 40.0;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uScale * (0.07 + 0.2 * seed.x * seed.x) * sqrt(vLife) * projectionMatrix[1][1] / gl_Position.w;
  }`;
const FLAKE_FRAG = `
  precision highp float;
  varying float vLife;
  varying float vSeed;
  ${NOISE_GLSL}
  void main() {
    vec2 q = gl_PointCoord - 0.5;
    float edge = 0.42 - length(q) - (noise3(vec3(q * 7.0, vSeed)) - 0.4) * 0.35;
    if (vLife <= 0.0 || edge < 0.0) discard;
    float hot = smoothstep(0.35, 0.95, vLife);
    vec3 c = mix(vec3(0.012, 0.01, 0.012), vec3(1.5, 0.24, 0.012), hot * (0.35 + 0.65 * noise3(vec3(q * 5.0, vSeed + 9.0))));
    float a = smoothstep(0.0, 0.03, edge) * smoothstep(0.0, 0.25, vLife);
    gl_FragColor = vec4(c * a, a);
  }`;

const drawSize = new THREE.Vector2();
function makeFlakes(height) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: FLAKES * 4 }, (_, i) => hash2(i, 617)), 4));
  const uniforms = { uBurn: { value: 0 }, uTop: { value: height }, uScale: { value: 540 } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({ vertexShader: FLAKE_VERT, fragmentShader: FLAKE_FRAG, uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true }));
  points.frustumCulled = false;
  points.renderOrder = 4;
  points.onBeforeRender = (renderer) => { uniforms.uScale.value = renderer.getDrawingBufferSize(drawSize).y * 0.5; };
  return { points, uniforms };
}

// burns：墨牆的範圍（圖塊座標）。回傳的 update(t, burn) 中 burn 0～INK_HAND_GONE，超過就完全消失
export const INK_HAND_GONE = ASHES;
export function createInkHand({ x: [x0, x1], y: [y0, y1] }) {
  const w = x1 - x0 + 1;
  const height = y1 - y0 + 1 + EXTRA;
  const ink = inkMaterial({ amp: 0.12, freq: [1.5, 0.6, 1.5], flow: [0, 0.75, 0], top: height, warm: [0.75, 0.36, 0.12], shine: 2.6 });
  const group = new THREE.Group();
  group.position.set(x0 + w / 2, LH - y1 - 1, 0);
  group.scale.set(w / WIDTH, 1, 1);
  const body = new THREE.Group();
  body.add(new THREE.Mesh(armGeometry(height), ink.material));
  const fingers = FINGERS.map((f) => {
    const mesh = new THREE.Mesh(fingerGeometry(f), ink.material);
    mesh.position.set(...f.points[0]);
    body.add(mesh);
    return mesh;
  });
  const [faceGeo, pale] = [faceGeometry(), faceMaterial()];
  const faces = FACES.map((f) => {
    const mesh = new THREE.Mesh(faceGeo, pale);
    body.add(mesh);
    return mesh;
  });
  const flakes = makeFlakes(height);
  group.add(body, flakes.points);

  return {
    group,
    update(t, burn) {
      group.visible = burn < ASHES;
      if (!group.visible) return;
      body.visible = burn < 1;
      flakes.points.visible = burn > 0;
      flakes.uniforms.uBurn.value = burn;
      ink.update(t, Math.min(1, burn));
      const open = smoothstep(burn, 0, 0.5);
      body.position.y = open * 0.7; // 被燙到，往上一縮
      faces.forEach((mesh, i) => {
        const f = FACES[i];
        const surface = Math.sin(t * 0.02 + i * 2.3) * 0.05 - smoothstep(burn, 0, FACE_SINK) * 0.6; // 慢慢浮出、又沉回墨裡
        mesh.visible = burn < FACE_SINK;
        mesh.scale.setScalar(f.s);
        mesh.position.set(Math.sin(f.turn) * 0.75, f.y, Math.cos(f.turn) * 0.62 - 0.45 + surface);
        mesh.rotation.set(Math.sin(t * 0.025 + i) * 0.1, f.turn, Math.sin(t * 0.03 + i * 2) * 0.12);
      });
      fingers.forEach((mesh, i) => {
        // 平時一根一根緩緩收緊
        const squeeze = Math.max(0, Math.sin(t * 0.035 - i * 0.7)) ** 3 * 0.07;
        const turn = open * (0.8 + i * 0.12) - squeeze;
        if (FINGERS[i].thumb) mesh.rotation.z = -turn * 0.7;
        else mesh.rotation.x = -turn;
      });
    },
  };
}
