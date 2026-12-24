// ===== 掉格自動降解析度：連續跑不到約 50 格時，把繪製解析度降一階；操作順暢優先於銳利 =====
// 降了卻沒變快（例如 iPhone 省電模式本來就鎖 30 格），表示瓶頸不在解析度，就退回原本的並不再嘗試。
const STEPS = [1, 0.85, 0.72, 0.6];
const SLOW_MS = 20.5; // 平均每格超過這個毫秒數算掉格
const SAMPLE_FRAMES = 60; // 每次評估用幾格
const SETTLE_FRAMES = 20; // 換解析度後先略過幾格（重建畫布那一下不算）
const PAUSE_MS = 250; // 間隔比這還長是切換分頁或載入，不列入
const MIN_GAIN = 0.94; // 降階後每格時間要低於原本的這個比例，才算有效

export function createAutoScale(apply) {
  let step = 0;
  let skip = SETTLE_FRAMES;
  let frames = 0;
  let total = 0;
  let before = 0; // 降階前的平均每格時間；0 表示沒有待驗證的降階
  let locked = false;

  function change(next) {
    step = next;
    skip = SETTLE_FRAMES;
    apply();
  }

  function evaluate(avg) {
    if (before && avg > before * MIN_GAIN) {
      locked = true;
      change(step - 1);
      return;
    }
    before = 0;
    if (avg <= SLOW_MS || step === STEPS.length - 1) return;
    before = avg;
    change(step + 1);
  }

  return {
    get scale() { return STEPS[step]; },
    // 每畫一格呼叫一次，ms 為與上一格的間隔
    sample(ms) {
      if (locked || ms > PAUSE_MS) return;
      if (skip > 0) { skip--; return; }
      total += ms;
      if (++frames < SAMPLE_FRAMES) return;
      const avg = total / frames;
      frames = 0;
      total = 0;
      evaluate(avg);
    },
    // 玩家自己換畫質時重新開始評估
    reset() { step = 0; skip = SETTLE_FRAMES; frames = 0; total = 0; before = 0; locked = false; },
  };
}
