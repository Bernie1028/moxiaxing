'use strict';
// ===== 存檔：進行到哪一章、每章的最佳紀錄（存在瀏覽器 localStorage） =====
// 無痕模式或被封鎖時只是不保存，不影響遊玩。有某一章的紀錄就代表那一章過關過。
const SAVE_KEY = 'moxiaxing.save.v2';
const OLD_RECORD_KEY = 'moxiaxing.records.v1'; // 只有一章時的紀錄；讀得到就當成第一章的
const OLD_RECORD_LEVEL = 'ch1';
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key); // 舊版 Safari 沒有 Object.hasOwn
const GRADE_RANK = { 甲: 3, 乙: 2, 丙: 1 };

function readStore(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    console.warn(`讀取 ${key} 失敗：`, err);
    return fallback;
  }
}

function writeStore(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`儲存 ${key} 失敗（可能是無痕模式）：`, err);
  }
}

// 內容不可信（可能被改過或壞掉）：只留看得懂的欄位；沒有用時就不算過關紀錄
function cleanRecord(rec) {
  const bestTime = rec && typeof rec === 'object' ? Number(rec.bestTime) : 0;
  if (!(bestTime > 0)) return null;
  return { bestTime, bestScore: Number(rec.bestScore) || 0, bestGrade: has(GRADE_RANK, rec.bestGrade) ? rec.bestGrade : '' };
}

function loadSave() {
  const saved = readStore(SAVE_KEY, null) || { records: { [OLD_RECORD_LEVEL]: readStore(OLD_RECORD_KEY, null) } };
  const entries = Object.entries(saved.records || {}).map(([id, rec]) => [id, cleanRecord(rec)]).filter(([, rec]) => rec);
  return { chapter: typeof saved.chapter === 'string' ? saved.chapter : '', records: Object.fromEntries(entries) };
}

let save = loadSave();

function updateSave(changes) {
  save = { ...save, ...changes };
  writeStore(SAVE_KEY, save);
}

const recordOf = (id) => (has(save.records, id) ? save.records[id] : null);
const saveRecord = (id, record) => updateSave({ records: { ...save.records, [id]: record } });
