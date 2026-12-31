// ===== 鏡頭：略微俯視的透視鏡頭，跟隨 2D 鏡頭位置；魔王登場與擊破時推近運鏡 =====
import * as THREE from 'three';
import { wx, wy } from './util.js';

const FOV = 30;
const PITCH = THREE.MathUtils.degToRad(9);
// 讓 z = 0（遊戲平面）的可見寬度剛好等於原本 2D 的 480px（30 格）
const DIST = (VH / TILE) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));

// 鏡頭拉近倍率：畫面只顯示遊戲邏輯可視範圍（VW×VH）的 1/ZOOM，角色與物件看起來更大。
// 手機橫向（畫面高度小於 SMALL_SCREEN 點）再拉近一些
const ZOOM_DESKTOP = 1.45;
const ZOOM_MOBILE = 1.6;
const SMALL_SCREEN = 520;
const zoom = () => (window.innerHeight < SMALL_SCREEN ? ZOOM_MOBILE : ZOOM_DESKTOP);
const PUNCH_ZOOM = 0.07; // 重擊瞬間鏡頭推近的比例
const ARENA_PULLBACK = 1.1; // 魔王戰至少拉遠這麼多
const ARENA_EASE = 5; // 封場、放行時鏡頭移到定位的速度（每秒）
const ARENA_MARGIN = 16; // 魔王場地左右各多露出的像素，牆邊的主角與魔王不貼畫面邊緣
// 跟隨速度（每秒），依實際經過時間計算：掉格或高更新率螢幕上快慢都一樣
const FOLLOW_X = 14;
const FOLLOW_Y = 6;
const PLAYER_AHEAD = 0.05; // 取景中心略偏角色前方（與 2D 鏡頭一致）
const PLAYER_AHEAD_TOUCH = 0.12; // 觸控時多看前方：主角偏左，避免右下的「躍」「斬」擋住來敵
const aheadRatio = () => (typeof TOUCH !== 'undefined' && TOUCH.active ? PLAYER_AHEAD_TOUCH : PLAYER_AHEAD);
const TIDE_PULL = 1.2; // 墨潮追來時拉遠，看得到身後的墨與前方的路
const STORY_EASE = 1.1; // 看風景時鏡頭拉遠、收回的速度（每秒），刻意很慢
const CLOSEUP_EASE = 0.05; // 推近鏡頭每次繪製靠近的比例；劇情運鏡慢一半
const STORY_CLOSEUP_EASE = 0.025;
const PLAYER_BELOW_CENTER = 0.15; // 角色略低於畫面中央，頭上留多一點空間

export function createCamera() {
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.5, 900);
  const closeup = { mix: 0, x: 0, y: 0, dist: DIST };
  const focus = new THREE.Vector3();
  const titlePose = { x: 0, y: 0, dist: DIST }; // 標題畫面最後的鏡位，啟程時從這裡滑到主角（js/depart.js）
  let debug = null; // 除錯：臨時把鏡頭推近到指定位置
  const follow = { x: null, y: null }; // 平滑後的取景中心（2D 像素座標）
  const smooth = (prev, target, k) => (prev === null ? target : lerp(prev, target, k));

  // 水平取景中心：拉近後畫面比遊戲邏輯的可視範圍窄，所以直接跟著角色（略偏前方）；
  // 標題畫面與魔王戰鎖定時沿用 2D 鏡頭
  function targetX(cam2D, alpha) {
    const p = G.player;
    if (G.state === 'title' || !p) return cam2D + VW / 2;
    const free = lerp(p.prevX, p.x, alpha) + p.w / 2 + VW * aheadRatio() + (G.look || 0);
    return lerp(free, arena.center, arena.mix);
  }

  // 魔王戰、圍攻戰：取景對準場地中央，並依畫面寬高比拉遠到整個場地都入鏡（16:9 小螢幕也不會切到）。
  // mix 是「跟著主角 0 → 鎖定場地 1」的比例，封場與放行時平順過渡
  const arena = { mix: 0, center: 0, pull: 1 };
  function trackArena(k) {
    if (G.arenaLock) {
      arena.center = (arenaLeft() + arenaRight()) / 2;
      arena.pull = arenaPull();
    }
    arena.mix = lerp(arena.mix, G.arenaLock ? 1 : 0, k);
    return lerp(1, arena.pull, arena.mix);
  }
  function arenaPull() {
    const needHalfW = (arenaRight() - arenaLeft()) / 2 + ARENA_MARGIN;
    const halfWAtOne = (VH / (2 * zoom())) * camera.aspect;
    return Math.max(ARENA_PULLBACK, needHalfW / halfWAtOne);
  }

  // 對付會飛的凶獸時鏡頭往上抬，頭頂上方也要看得清楚（0～1）
  let skyward = 0;
  const viewUp = () => (bossActive() && bossKind(G.boss).viewUp) || 0;

  // 拉近後的取景中心：跟著角色移動，並限制在關卡範圍內（不露出關卡外）
  let lastPlayer = null;
  let scenic = 1; // 看風景時的拉遠倍率（story.js）
  let last = performance.now();
  const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
  function framing(cam2D, alpha) {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const p = G.player;
    const fresh = p !== lastPlayer && G.state !== 'title';
    scenic = fresh ? 1 : lerp(scenic, tideRolling() ? TIDE_PULL : storyPull(), ease(STORY_EASE, dt));
    const pull = trackArena(fresh ? 1 : ease(ARENA_EASE, dt)) * scenic;
    const halfH = (VH * pull) / (2 * zoom());
    const halfW = halfH * camera.aspect;
    // 開場或重生（角色換新）時直接對準，不從舊位置慢慢滑過來
    if (fresh) {
      follow.x = null;
      follow.y = null;
      lastPlayer = p;
    }
    skyward = fresh ? 0 : lerp(skyward, viewUp() ? 1 : 0, ease(ARENA_EASE, dt));
    const lift = viewUp() * skyward * TILE; // 和場地拉遠一起慢慢抬上去
    const wantY = p && G.state !== 'title' ? lerp(p.prevY, p.y, alpha) + p.h / 2 - halfH * PLAYER_BELOW_CENTER - lift : G.camY + VH / 2;
    follow.x = smooth(follow.x, clamp(targetX(cam2D, alpha), halfW, level.width * TILE - halfW), ease(FOLLOW_X, dt));
    follow.y = smooth(follow.y, clamp(wantY, level.top * TILE + halfH, LH * TILE - halfH), ease(FOLLOW_Y, dt));
    return { x: follow.x / TILE, y: wy(follow.y), pull };
  }

  function bossCloseup() {
    const b = G.boss;
    if (!b || G.state === 'title') return null;
    const center = { x: wx(b.x + b.w / 2), y: wy(b.y + b.h / 2) + 1.2 };
    if (b.state === 'intro' && b.t < BOSS.introFrames - 10) return { ...center, dist: 15 };
    if (b.state === 'dying') return { ...center, dist: 18 };
    return null;
  }

  // 劇情運鏡（story.js）：位置由 2D 像素換成格，左右不露出關卡外
  function storyCloseup() {
    const shot = storyShot();
    if (!shot) return null;
    const halfW = shot.dist * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * camera.aspect;
    return { x: clamp(wx(shot.x), halfW, level.width - halfW), y: wy(shot.y), dist: shot.dist };
  }

  function update(alpha) {
    const cam2D = lerp(G.prevCamX, G.camX, alpha);
    const { x: baseX, y: baseY, pull } = framing(cam2D, alpha);
    const target = debug || storyCloseup() || bossCloseup();
    closeup.mix = lerp(closeup.mix, target ? 1 : 0, storyHolding() ? STORY_CLOSEUP_EASE : CLOSEUP_EASE);
    if (target) Object.assign(closeup, { x: target.x, y: target.y, dist: target.dist });
    const m = closeup.mix;
    const glide = G.state === 'title' ? 1 : departGlide(alpha);
    const x = lerp(titlePose.x, lerp(baseX, closeup.x, m), glide);
    const y = lerp(titlePose.y, lerp(baseY, closeup.y, m), glide);
    const baseDist = (DIST * pull) / zoom();
    const dist = lerp(titlePose.dist, lerp(baseDist, closeup.dist, m), glide) * (1 - PUNCH_ZOOM * G.punch * G.punch);
    if (G.state === 'title') Object.assign(titlePose, { x, y, dist });
    const shake = G.shake > 0 ? G.shake * 0.045 : 0;
    const sx = (G.frame % 2 ? 1 : -1) * shake;
    const sy = (Math.floor(G.frame / 2) % 2 ? 1 : -1) * shake * 0.5;
    focus.set(x + sx, y + sy, 0);
    camera.position.set(focus.x, focus.y + dist * Math.sin(PITCH), dist * Math.cos(PITCH));
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    return focus;
  }

  const v = new THREE.Vector3();
  // 世界（2D 像素座標）→ HUD 座標（VW×VH）
  function project(px, py) {
    v.set(wx(px), wy(py), 0).project(camera);
    return { x: (v.x + 1) / 2 * VW, y: (1 - v.y) / 2 * VH };
  }

  // 換關後直接對準新位置，不從上一關滑過來
  function snap() {
    follow.x = null;
    follow.y = null;
  }

  function setDebug(px, py, dist) {
    debug = px === undefined ? null : { x: wx(px), y: wy(py), dist };
  }

  return { camera, update, project, snap, setDebug, skyward: () => skyward };
}
