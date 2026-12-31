'use strict';
// ===== 遊玩以外的畫面：標題、暫停、失敗、過關 =====
// 共同規則：一個大字主題、一個下一步（按鍵或點畫面都能繼續），「回標題」放在角落。
const breathe = () => 0.82 + 0.18 * Math.sin(G.frame * 0.06); // 「下一步」文字緩慢明滅

const NOT_READY = 0.4; // 角色還在載入時，「啟程」先是淡的，底下一筆墨跡慢慢畫滿

const drawTitle = () => drawTitleText(1);

// alpha：啟程時整組淡去（depart.js）
function drawTitleText(alpha) {
  faded(alpha, () => { text('墨俠行', VW / 2, 92, 74); seal('俠', VW / 2 + 128, 112, 17); });
  drawChapterPick(alpha);
  const ready = chapterReady(level.id);
  faded(alpha * (ready ? breathe() : NOT_READY), () => text('啟 程', VW / 2, 212, 20));
  if (!ready) drawWaiting(chapterModels(chapterDef(level.id)), 232);
}

// 解鎖第二章後才出現：目前的章節與最佳評等，左右有章節可換的那一側畫箭頭
const PICK = { y: 166, edge: 34, arrowY: 135, arrow: 9 };
function drawChapterPick(alpha) {
  const sides = [-1, 1].filter(chapterBeside);
  if (!sides.length) return;
  const best = recordOf(level.id);
  faded(alpha, () => {
    text(`${level.chapter}　${level.title}`, VW / 2, PICK.y, 17);
    if (best && best.bestGrade) seal(best.bestGrade, VW / 2 + 92, PICK.y, 16);
  });
  for (const dir of sides) {
    const x = dir < 0 ? SAFE.l + PICK.edge : VW - SAFE.r - PICK.edge;
    faded(alpha * breathe(), () => arrow(x, PICK.arrowY, PICK.arrow, dir));
  }
}

// 三個絕技都用「斬」觸發，忘了可以在暫停時看
const ARTS_NOTE = [['疾行近敵　斬', '穿敵而過'], ['彈刀之後　斬', '反擊'], ['刀泛金光　按住斬', '墨斬']];

const SCREENS = {
  paused() {
    wash(0.5);
    text('暫 停', VW / 2, 96, 44);
    ARTS_NOTE.forEach(([when, art], i) => {
      text(when, VW / 2 - 8, 146 + i * 18, 12, MOONLIT, { align: 'right' });
      text(art, VW / 2 + 8, 146 + i * 18, 12, EMBER, { align: 'left' });
    });
    drawNext('繼 續');
  },
  gameover() {
    wash(Math.min(0.7, G.stateTimer / 60));
    text('四十人還在等', VW / 2, 118, 34);
    if (screenReady()) drawNext('再 戰');
  },
  clear() {
    wash(Math.min(0.55, G.stateTimer / 60));
    text(level.clearText, VW / 2, 80, 42);
    drawResult();
    if (screenReady()) drawNext(nextChapter() ? '下 一 章' : '再 戰');
  },
};

function drawScreen() {
  const draw = SCREENS[G.state];
  if (draw) draw();
}

function drawNext(label) {
  faded(breathe(), () => text(label, VW / 2, 228, 20));
  // 觸控裝置用的「回標題」是真正的按鈕（touch.js），這裡只畫鍵盤說明
  const back = hint('T　回標題', '');
  if (back) text(back, VW - SAFE.r - 16, 20, SMALL_TEXT, MOONLIT, { align: 'right' });
}

// 評等印章、用時與銅錢；最下面一行是新紀錄，與怎樣拿到下一級
function drawResult() {
  const r = G.result;
  if (!r) return;
  seal(r.grade, VW / 2, 132, 42);
  text(`${formatTime(r.sec)}　　銅錢 ${G.emberCount} / ${G.totalEmbers}`, VW / 2, 173, 12);
  const note = [r.newTime && '新紀錄', r.hint].filter(Boolean).join('　');
  if (note) text(note, VW / 2, 193, SMALL_TEXT, EMBER);
}
