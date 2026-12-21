'use strict';
// ===== 過關評等與最佳紀錄 =====
// 評等依「用時、銅錢收集率、受傷與死亡」三項各給 0～2 分：5 分以上甲、3 分以上乙、其餘丙。
// 接關過的評等最高乙。結算時顯示各項得分，並提示「怎樣可以拿到下一級」。
// 最佳分數、最快用時與最佳評等存在瀏覽器（localStorage）；無痕模式或被封鎖時只是不保存，不影響遊玩。

const RATING = { fastSec: 90, okSec: 140, coinsGood: 0.8, coinsOk: 0.5, hurtsOk: 3 };
const GRADE_PTS = { 甲: 5, 乙: 3 };
const GRADE_RANK = { 甲: 3, 乙: 2, 丙: 1 };
const PART_MARK = ['△', '○', '◎']; // 0、1、2 分
const RECORD_KEY = 'moxiaxing.records.v1';

function loadRecords() {
  try {
    const raw = window.localStorage.getItem(RECORD_KEY);
    const rec = raw ? JSON.parse(raw) : null;
    if (rec && typeof rec === 'object') {
      return {
        bestScore: Number(rec.bestScore) || 0,
        bestTime: Number(rec.bestTime) || 0,
        bestGrade: GRADE_RANK[rec.bestGrade] ? rec.bestGrade : '',
      };
    }
  } catch (err) {
    console.warn('讀取最佳紀錄失敗：', err);
  }
  return { bestScore: 0, bestTime: 0, bestGrade: '' };
}

function saveRecords(rec) {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(rec));
  } catch (err) {
    console.warn('儲存最佳紀錄失敗（可能是無痕模式）：', err);
  }
}

function speedPts(sec) { return sec <= RATING.fastSec ? 2 : sec <= RATING.okSec ? 1 : 0; }
function coinPts(rate) { return rate >= RATING.coinsGood ? 2 : rate >= RATING.coinsOk ? 1 : 0; }
function hurtPts(hurts, deaths) { return hurts === 0 && deaths === 0 ? 2 : hurts <= RATING.hurtsOk ? 1 : 0; }

// 每一項「往上提升一級或兩級」各要做到什麼
function improvements(sec, coins, total, parts) {
  const list = [];
  const speedTargets = [RATING.okSec, RATING.fastSec];
  for (let to = parts.speed + 1; to <= 2; to++) {
    list.push({ kind: 'speed', gain: to - parts.speed, text: `再快 ${Math.ceil(sec - speedTargets[to - 1])} 秒` });
  }
  const coinTargets = [RATING.coinsOk, RATING.coinsGood];
  for (let to = parts.coin + 1; to <= 2; to++) {
    list.push({ kind: 'coin', gain: to - parts.coin, text: `再拾 ${Math.ceil(coinTargets[to - 1] * total) - coins} 枚銅錢` });
  }
  if (parts.hurt < 2) list.push({ kind: 'hurt', gain: 2 - parts.hurt, text: '無傷無失手' });
  if (parts.hurt < 1) list.push({ kind: 'hurt', gain: 1, text: `受傷 ${RATING.hurtsOk} 次以內` });
  return list;
}

// 提示文字：一項就夠時挑一項（銅錢、速度、受傷的順序），不夠時合併兩項
function nextGradeHint(points, grade, options) {
  if (grade === '甲') return '';
  const next = grade === '乙' ? '甲' : '乙';
  const need = GRADE_PTS[next] - points;
  const order = ['coin', 'speed', 'hurt'];
  const byOrder = (a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.gain - b.gain;
  const single = options.filter((o) => o.gain >= need).sort(byOrder)[0];
  if (single) return `${single.text}可得${next}`;
  const sorted = [...options].sort(byOrder);
  for (const a of sorted) {
    const b = sorted.find((o) => o.kind !== a.kind && a.gain + o.gain >= need);
    if (b) return `${a.text}，並${b.text}可得${next}`;
  }
  return '';
}

// 抵達終點時呼叫：決定評等（分數要等剩餘時辰加分完才定案，見 finalizeRecords）
function rateRun() {
  const sec = G.runFrames / 60;
  const total = Math.max(1, G.totalEmbers);
  const parts = {
    speed: speedPts(sec),
    coin: coinPts(G.emberCount / total),
    hurt: hurtPts(G.hurtCount, G.deathCount),
  };
  const points = parts.speed + parts.coin + parts.hurt;
  let grade = points >= GRADE_PTS.甲 ? '甲' : points >= GRADE_PTS.乙 ? '乙' : '丙';
  if (G.continued && grade === '甲') grade = '乙';
  const hint = G.continued ? '接關過關：評等最高為乙'
    : nextGradeHint(points, grade, improvements(sec, G.emberCount, total, parts));
  G.result = {
    grade, sec, parts, hint, continued: !!G.continued,
    hurts: G.hurtCount, deaths: G.deathCount,
    saved: false, newScore: false, newTime: false, best: loadRecords(),
  };
}

// 過關結算加分完畢後呼叫一次：比較並保存最佳紀錄
function finalizeRecords() {
  const r = G.result;
  if (!r || r.saved) return;
  const best = r.best;
  r.newScore = G.score > best.bestScore;
  r.newTime = !best.bestTime || r.sec < best.bestTime;
  const betterGrade = (GRADE_RANK[r.grade] || 0) > (GRADE_RANK[best.bestGrade] || 0);
  r.best = {
    bestScore: Math.max(best.bestScore, G.score),
    bestTime: r.newTime ? r.sec : best.bestTime,
    bestGrade: betterGrade ? r.grade : best.bestGrade,
  };
  r.saved = true;
  saveRecords(r.best);
  summaryCache = null;
}

// 標題畫面用：有過關紀錄時回傳一行摘要，沒有則回傳空字串（每格都會呼叫，結果快取到下次存檔）
let summaryCache = null;
function recordSummary() {
  if (summaryCache !== null) return summaryCache;
  const best = loadRecords();
  summaryCache = best.bestGrade
    ? `最佳評等 ${best.bestGrade}　最高分 ${best.bestScore}　最快 ${formatTime(best.bestTime)}` : '';
  return summaryCache;
}

function partMarks(parts) {
  return `速 ${PART_MARK[parts.speed]}　錢 ${PART_MARK[parts.coin]}　傷 ${PART_MARK[parts.hurt]}`;
}

function formatTime(sec) {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
