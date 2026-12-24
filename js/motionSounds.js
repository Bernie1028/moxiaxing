'use strict';
// ===== 動作聲：腳步、落地、收刀。聲音本身在 sfx.js，這裡決定何時播、踩在什麼上面 =====
const SHEATH_DELAY = 14; // 出刀結束後幾格沒有接下一刀，就收刀
const STEP_GAP = 6; // 兩步至少相隔幾格，走路轉成跑步的瞬間才不會連響兩聲
const LANDING = { min: 2, max: 6.5 }; // 落下速度：低於 min 不出聲，到 max 最大聲

let lastStepFrame = 0;

// 腳下的材質：grass 草地、stone 石地、wood 木板
function surfaceUnder(p) {
  if (p.ride) return 'stone'; // 浮石
  const tx = Math.floor((p.x + p.w / 2) / TILE);
  const tile = tileAt(tx, Math.floor((p.y + p.h + 1) / TILE));
  if (tile === '=') return 'wood';
  if (tile !== '#') return 'stone';
  return level.surfaces.reduce((type, s) => (tx >= s.from ? s.type : type), 'grass');
}

// 由主角的走跑動畫在腳掌著地的瞬間呼叫（render3d/chars/heroModel.js）
function footstep(p) {
  if (G.state !== 'play' || !p.onGround || Math.abs(G.frame - lastStepFrame) < STEP_GAP) return;
  lastStepFrame = G.frame;
  SFX.step(p.x, { surface: surfaceUnder(p), run: Math.abs(p.vx) > PHYS.walk });
}

function landingSound(p, fallSpeed) {
  if (fallSpeed < LANDING.min) return;
  SFX.land(p.x, { surface: surfaceUnder(p), force: Math.min(1, fallSpeed / LANDING.max) });
}

function updateSheath(p) {
  if (p.attack > 0) { p.sheathT = SHEATH_DELAY; return; }
  if (p.sheathT > 0 && --p.sheathT === 0) SFX.sheath(p.x);
}
