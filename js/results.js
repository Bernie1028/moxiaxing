'use strict';
// ===== 過關評等與最佳紀錄 =====
// 評等依「用時、銅錢收集率、受傷與死亡」三項各給 0～2 分：5 分以上甲、3 分以上乙、其餘丙。
// 最佳分數與最快用時存在瀏覽器（localStorage）；無痕模式或被封鎖時只是不保存，不影響遊玩。

const RATING = { fastSec: 90, okSec: 140, coinsGood: 0.8, coinsOk: 0.5, hurtsOk: 3 };
const RECORD_KEY = 'moxiaxing.records.v1';

function loadRecords() {
  try {
    const raw = window.localStorage.getItem(RECORD_KEY);
    const rec = raw ? JSON.parse(raw) : null;
    if (rec && typeof rec === 'object') return { bestScore: Number(rec.bestScore) || 0, bestTime: Number(rec.bestTime) || 0 };
  } catch (err) {
    console.warn('讀取最佳紀錄失敗：', err);
  }
  return { bestScore: 0, bestTime: 0 };
}

function saveRecords(rec) {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(rec));
  } catch (err) {
    console.warn('儲存最佳紀錄失敗（可能是無痕模式）：', err);
  }
}

// 抵達終點時呼叫：決定評等（分數要等剩餘時辰加分完才定案，見 finalizeRecords）
function rateRun() {
  const sec = G.runFrames / 60;
  const coinRate = G.emberCount / Math.max(1, G.totalEmbers);
  const clean = G.hurtCount === 0 && G.deathCount === 0;
  let pts = sec <= RATING.fastSec ? 2 : sec <= RATING.okSec ? 1 : 0;
  pts += coinRate >= RATING.coinsGood ? 2 : coinRate >= RATING.coinsOk ? 1 : 0;
  pts += clean ? 2 : G.hurtCount <= RATING.hurtsOk ? 1 : 0;
  const grade = pts >= 5 ? '甲' : pts >= 3 ? '乙' : '丙';
  G.result = { grade, sec, hurts: G.hurtCount, deaths: G.deathCount, saved: false, newScore: false, newTime: false, best: loadRecords() };
}

// 過關結算加分完畢後呼叫一次：比較並保存最佳紀錄
function finalizeRecords() {
  const r = G.result;
  if (!r || r.saved) return;
  const best = r.best;
  r.newScore = G.score > best.bestScore;
  r.newTime = !best.bestTime || r.sec < best.bestTime;
  r.best = { bestScore: Math.max(best.bestScore, G.score), bestTime: r.newTime ? r.sec : best.bestTime };
  r.saved = true;
  saveRecords(r.best);
}

function formatTime(sec) {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
