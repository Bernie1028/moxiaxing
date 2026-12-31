'use strict';
// ===== 打擊回饋：命中停頓、慢動作、畫面震動、鏡頭推近、手機震動，全部由 feel() 觸發 =====
// 調手感改這張表就好；三段刀與絕技各自的停頓、震動寫在招式資料裡（combat.js 的 SLASHES、arts.js 的 ARTS），會和這裡取較大的。
//   hitstop 世界凍結幾格　slowmo 慢動作幾格　shake 畫面震動幅度　punch 鏡頭推近（0～1）　buzz 手機震動毫秒數
const FEEL = {
  // 主角
  hit: { buzz: 12 },
  heavyHit: { hitstop: 9, shake: 7, punch: 1, buzz: 30 }, // 第三刀、疾行斬、絕技
  parry: { hitstop: 8, slowmo: 18, shake: 5, buzz: 22 },
  blocked: { hitstop: 3 }, // 被盾牌擋下
  cutShot: { hitstop: 3 }, // 斬破飛行物
  stomp: { hitstop: 5, shake: 3 },
  relay: { hitstop: 5, shake: 5 }, // 被擊飛的敵人撞倒同伴
  burstCharge: { slowmo: 22 }, // 墨斬蓄勢
  burstRelease: { shake: 12, punch: 1, buzz: 70 },
  touched: { buzz: 45 }, // 受到傷害的瞬間（包含倒下的那一擊）
  hurt: { hitstop: 4, shake: 4 },
  die: { shake: 8 },
  // 場景
  bump: { shake: 1.5 },
  rune: { hitstop: 4 }, // 頂出銅錢
  goal: { shake: 6 },
  ambushStart: { shake: 5 },
  ropeCut: { hitstop: 5, shake: 3, buzz: 14 }, // 斬斷繩索
  ropeDrop: { shake: 7 }, // 吊橋、懸木落地
  lampFall: { hitstop: 3, shake: 5 }, // 燈落地燒起來
  brazierFall: { hitstop: 10, slowmo: 40, shake: 10, punch: 1, buzz: 60 }, // 大火盆
  tideRise: { shake: 8 }, // 墨潮湧出
  bellRing: { hitstop: 5, shake: 5, buzz: 24 }, // 敲響銅鐘
  snowBreak: { hitstop: 3, shake: 3, buzz: 10 }, // 斬碎雪球
  iceFall: { shake: 4 }, // 冰柱、冰簾碎裂
  bellBreak: { hitstop: 12, slowmo: 20, shake: 12, punch: 1, buzz: 60 }, // 窮奇撞毀銅鐘
  hookBite: { shake: 3 }, // 鉤索勾住船舷
  ambushClear: { hitstop: 12, slowmo: 34, punch: 1 }, // 圍攻最後一擊
  // 魔王
  bossHit: { hitstop: 6, shake: 5, buzz: 12 },
  bossHeavyHit: { hitstop: 13, shake: 5, punch: 1, buzz: 30 },
  bossDie: { hitstop: 30, shake: 12 },
  bossCrumble: { shake: 4 }, // 倒下途中
  bossRoar: { shake: 8 },
  bossStep: { shake: 1.5 },
  bossBite: { shake: 6 },
  bossCrash: { hitstop: 4, shake: 9 }, // 衝撞到牆
  bossTremble: { shake: 2.5 }, // 怒吼、蓄力、貼地俯衝時持續的顫動
  bossWing: { shake: 2 }, // 振翅、風刃落地
  bossGale: { shake: 5, buzz: 10 }, // 射出風刃
  bossQuake: { hitstop: 5, shake: 15, punch: 1, buzz: 60 }, // 巨獸墜地
  bossLand: { hitstop: 3, shake: 10 },
};
const SHAKE_DECAY = 0.5; // 每格減少多少
const PUNCH_DECAY = 0.06;

// 同時發生多個回饋時各項取較大的：小的一擊不會打斷大的
function feel({ hitstop = 0, slowmo = 0, shake = 0, punch = 0, buzz = 0 }) {
  G.hitstop = Math.max(G.hitstop, hitstop);
  G.slowmo = Math.max(G.slowmo, slowmo);
  G.shake = Math.max(G.shake, shake);
  G.punch = Math.max(G.punch, punch);
  if (buzz) vibrate(buzz);
}

// 手機震動（Android 支援；iPhone 的瀏覽器不提供，自動略過）
function vibrate(ms) {
  if (TOUCH.active && navigator.vibrate) navigator.vibrate(ms);
}

// 重生時清掉；畫面震動留著自然停下
function resetFeel() {
  G.hitstop = 0;
  G.slowmo = 0;
  G.punch = 0;
}

// 慢動作：每兩格才讓世界前進一格
const slowmoSkips = () => G.slowmo % 2 === 1;
// 這一格世界會不會停住
const worldFrozen = () => G.hitstop > 0 || slowmoSkips();

// 每個遊玩格呼叫一次：倒數停頓與慢動作，回傳這一格世界是否停住
function tickFreeze() {
  const frozen = worldFrozen();
  if (G.hitstop > 0) G.hitstop--;
  else if (G.slowmo > 0) G.slowmo--;
  return frozen;
}

// 震動與鏡頭推近逐格減弱
function fadeFeel() {
  G.shake = Math.max(0, G.shake - SHAKE_DECAY);
  G.punch = Math.max(0, G.punch - PUNCH_DECAY);
}
