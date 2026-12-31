'use strict';
// ===== 墨潮：走過起點後，一整片墨從身後追來。碰到會受傷，被吞進去就失去一命 =====
// 寫在關卡資料的 tide（見 docs/levels.md）。速度介於走與疾行之間；落地的燈火能擋住它一陣子，
// 斬落標記 endsTide 的大火盆就結束。失手後從最近的驛站重來時，墨潮也從驛站身後重新開始。
const TIDE = {
  lead: 190, // 出現時離主角多遠（像素）
  delay: 50, // 湧出後幾格才開始前進
  speed: 1.95, // 比疾行 2.4 慢、比走路 1.5 快
  far: 165, farSpeed: 3.2, // 被甩到畫面外就追快，一直維持在身後不遠
  near: 44, nearSpeed: 1.7, // 快追上時略慢，給人喘一口氣
  eat: 3, // 擋住墨潮的火，每格多燒掉幾格：約一秒多就被墨淹熄
  recoil: 72, hold: 45, // 碰到主角後退多遠、停幾格
  deep: 40, // 陷進去多深就被吞沒
  fade: 100, // 燒退後幾格消失
  dmg: 6,
};

const tideRolling = () => !!G.tide && !G.tide.ended;

function resetTide() {
  G.tide = null;
  G.tideDone = false;
}

function startTide(p) {
  G.tide = { x: p.x - TIDE.lead, t: 0, wait: TIDE.delay, ended: false, fade: 0, held: false };
  SFX.tideRise();
  feel(FEEL.tideRise);
}

function endTide() {
  G.tideDone = true;
  if (!G.tide) return;
  Object.assign(G.tide, { ended: true, fade: 0 });
  SFX.tideDie();
}

// 墨潮前緣正好碰到還在燒的燈火：停下來
const fireAhead = (tide) => G.ropes.find((r) => {
  const front = r.lampX - (r.big ? LAMP.reachBig : LAMP.reach);
  return lampBurning(r) && tide.x >= front - 6 && tide.x < r.lampX;
});

function tideSpeed(tide, p) {
  const gap = p.x - tide.x;
  if (gap > TIDE.far) return TIDE.farSpeed;
  return gap < TIDE.near ? TIDE.nearSpeed : TIDE.speed;
}

// 每個遊玩格呼叫一次
function updateTide() {
  if (!level.tide || (G.tideDone && !G.tide)) return;
  const p = G.player;
  const tide = G.tide;
  if (!tide) {
    if (p.onGround && p.x > level.tide.from * TILE) startTide(p);
    return;
  }
  tide.t++;
  if (tide.ended) {
    if (++tide.fade > TIDE.fade) G.tide = null;
    return;
  }
  const fire = fireAhead(tide);
  tide.held = !!fire;
  if (fire) fire.fire += TIDE.eat;
  if (tide.wait > 0) tide.wait--;
  else if (!tide.held) tide.x += tideSpeed(tide, p);
  swallowFoes(tide);
}

function swallowFoes(tide) {
  G.enemies = G.enemies.filter((e) => e.dead || e.x + e.w > tide.x - TIDE.near);
  G.arrows = G.arrows.filter((s) => s.x > tide.x);
}

// 回傳 false 表示主角被擊倒
function checkTide(p) {
  const tide = G.tide;
  if (!tide || tide.ended || p.x >= tide.x) return true;
  if (p.x < tide.x - TIDE.deep) { killPlayer(false); return false; }
  if (untouchable(p)) return true;
  if (!damagePlayer(TIDE.dmg, tide.x - TILE)) return false; // 往前推，不會被推回墨裡
  tide.x -= TIDE.recoil;
  tide.wait = TIDE.hold;
  return true;
}

// ---------- 關卡資料檢查 ----------
function checkTideData(def, report) {
  if (!def.tide) return;
  if (!(def.tide.from >= 0 && def.tide.from < def.width)) report('墨潮', '起點 from 要在關卡內');
  const enders = def.sections.flatMap((s) => s.ropes || []).filter((r) => r.endsTide);
  if (enders.length !== 1 || !(enders[0].x > def.tide.from)) report('墨潮', '起點右邊要有剛好一座 endsTide 的火盆，墨潮才會結束');
}
