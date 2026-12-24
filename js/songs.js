'use strict';
// ===== 樂譜：純資料，皆為原創。播放在 music.js，樂器在 audio.js =====
// 旋律用簡譜，一個字串是一小節、八個八分音符，以空白分隔：
//   6 1' 2'   音高（6 = A4；加 ' 高八度，加 , 低八度；全曲用五聲音階 1 2 3 5 6）
//   -         延長前一個音        0   休止
// 段落 section：
//   melody    每小節一個字串        lead   主奏樂器（省略則用樂曲的 lead）
//   roots     每小節的低音（五聲音階級數，0 = A），不足時循環
//   zheng     古箏伴奏型，見 ZHENG_PATTERNS
//   perc      鼓點，每小節一個字串、不足時循環：D 大鼓 d 小鼓 w 木魚 c 鈸 . 空
//   opening   段落開頭的裝飾：gliss 古箏刮奏、gong 鑼
// 樂曲 song：tempo 每分鐘拍數；loopFrom 從第幾段開始循環（前面的段落只在開頭播一次）

const ZHENG_PATTERNS = {
  flow: [0, 2, 4, 5, 7, 5, 4, 2],
  rise: [0, 4, 5, 7, 9, 7, 5, 4],
  sparse: [0, null, null, 4, null, null, 7, null],
  drive: [0, 5, 0, 5, 0, 5, 0, 5],
  gallop: [0, 0, 5, 0, 0, 5, 0, 7],
};

const SONGS = {
  // 〈煙雨竹林〉：起、承、轉、合四段，約 98 秒
  field: compileSong('field', {
    tempo: 78,
    lead: 'dizi',
    base: 110,
    drums: { D: 0.45, d: 0.18, w: 0.1, c: 0.05 },
    sections: [
      { // 起：主題
        melody: ["3' - - - 2' - 1' -", "2' - - - - - - -", "6 - 1' - 2' - 3' -", "5' - - - 3' - - -",
          "6' - - 5' 3' - 2' -", "3' - - - - - 1' 2'", "1' - 6 - 5 - 6 -", '6 - - - - - - -'],
        roots: [0, 2, 0, 3, 1, 4, 2, 0], zheng: 'flow', perc: ['D...d...', 'D...d.w.'], opening: 'gliss',
      },
      { // 承：音區拉高，情緒揚起
        melody: ["6' - - 5' 6' - 1'' -", "2'' - - - 1'' - 6' -", "5' - 6' - 3' - - -", "5' - - - - - 3' 5'",
          "6' - - 1'' 6' - 5' -", "3' - 2' - 3' - 5' -", "2' - - 1' 2' - 3' -", "3' - - - - - - -"],
        roots: [3, 0, 1, 4, 3, 2, 4, 3], zheng: 'rise', perc: ['D..dd...', 'D..dd.w.'], opening: 'gliss',
      },
      { // 轉：留白，只剩洞簫與疏落的古箏
        melody: ['0 - - - - - - -', "6 - - - 1' - 2' -", "3' - - - - - - -", "0 - - - 2' - 1' -",
          '6 - - - - - - -', "5 - 6 - 1' - - -", "2' - - - 1' - 6 -", '5 - - - 3 - - -'],
        roots: [0, 0, 3, 2, 0, 1, 2, 3], lead: 'xiao', zheng: 'sparse', perc: ['D.......', '......w.'],
      },
      { // 合：主題再現，加花
        melody: ["3' - - 5' 3' - 2' 1'", "2' - - - - - 1' 2'", "6 - 1' - 2' - 3' 5'", "6' - - - 5' - 3' -",
          "6' - 1'' 6' 5' - 3' -", "3' - - - 2' - 1' -", "1' - 6 - 5 - 3 -", '6 - - - - - - -'],
        roots: [0, 2, 0, 3, 1, 4, 2, 0], zheng: 'flow', perc: ['D...d...', 'D..dd.w.'], opening: 'gliss',
      },
    ],
  }),

  // 〈饕餮〉：鼓樂引子之後，嗩吶主題、應答、鼓段
  boss: compileSong('boss', {
    tempo: 140,
    lead: 'suona',
    base: 55,
    drums: { D: 0.7, d: 0.3, w: 0.06, c: 0.08 },
    loopFrom: 1,
    sections: [
      { // 引子：配合登場演出
        melody: ['0 - - - - - - -', '0 - - - - - - -'],
        roots: [0], perc: ['D...D...', 'D.D.DdDd'], opening: 'gong',
      },
      {
        melody: ["6 - 6 1' 2' - 1' 6", '5 - 3 - 6 - - -', "3' - 2' 3' 5' - 3' 2'", "1' - 2' 1' 6 - 5 -"],
        roots: [0, 0, -2, -1], zheng: 'drive', perc: ['Dw.Ddw.D'], opening: 'gong',
      },
      {
        melody: ["6' - 5' 6' 3' - 2' 3'", "5' - 3' - 2' - - -", "1' 2' 3' - 2' 1' 6 -", '5 - 6 - - - - -'],
        roots: [2, 1, -2, 0], zheng: 'drive', perc: ['Dw.Ddw.D', 'Dw.Ddwdd'],
      },
      { // 鼓段：旋律退開，讓鼓說話
        melody: ['0 - - - - - - -', "0 - - - 6 - 1' -", "2' - - - - - - -", "3' - 2' - 1' - 5 -"],
        roots: [0, 0, 1, -1], zheng: 'gallop', perc: ['D.dDd.Dd', 'DdD.D.dd', 'D.dDd.Dd', 'DdDdDdDD'],
      },
      {
        melody: ["6 - 6 1' 2' - 1' 6", '5 - 3 - 6 - - -', "3' - 5' 3' 6' - 5' 3'", "2' - 1' 5 6 - - -"],
        roots: [0, 0, -2, 0], zheng: 'drive', perc: ['Dw.Ddw.D', 'Dw.DdwdD'],
      },
    ],
  }),

  // 〈饕餮・狂怒〉：半血之後，更快、音區更高、鼓與鈸全開
  rage: compileSong('rage', {
    tempo: 160,
    lead: 'suona',
    base: 55,
    drums: { D: 0.75, d: 0.34, w: 0.07, c: 0.1 },
    sections: [
      {
        melody: ["6' 6' 5' 6' 3' - 6' -", "6' 5' 3' 5' 6' - - -", "1'' - 6' 5' 3' 5' 6' 5'", "3' - 2' 3' 6 - - -"],
        roots: [0, 0, 2, 0], zheng: 'gallop', perc: ['DcDDdcDD', 'DcDDdcdD'], opening: 'gong',
      },
      {
        melody: ["2' 3' 5' 3' 2' 1' 6 1'", "2' - 3' - 5' - 6' -", "1'' - - 6' 5' - 3' -", "2' 3' 1' 2' 6 - - -"],
        roots: [-2, -1, 1, 0], zheng: 'gallop', perc: ['DcDDdcDD', 'DcdDDcdD'],
      },
      { // 頓挫：齊奏切分，製造壓迫感
        melody: ["6 6 0 6 6 0 6 1'", "2' 2' 0 2' 2' 0 2' 3'", "5' - 3' - 2' - 1' -", '6 - - - - - - -'],
        roots: [0, 1, 2, 0], zheng: 'drive', perc: ['DD.DD.Dd', 'DD.DD.Dd', 'DcDcDcDc', 'DdDdDDDD'],
      },
      {
        melody: ["6' 6' 5' 6' 3' - 6' -", "6' 5' 3' 5' 1'' - - -", "2'' - 1'' 6' 5' 6' 1'' 6'", "5' - 3' 5' 6' - - -"],
        roots: [0, 0, 2, 0], zheng: 'gallop', perc: ['DcDDdcDD', 'DcDDdcdD'], opening: 'gong',
      },
    ],
  }),
};

// 戰鬥鼓點：疊在一般曲上，有敵人靠近時淡入（music.js）
const BATTLE_PERC = { bars: ['D..Dd.D.', 'D..DdwDd'], drums: { D: 0.6, d: 0.34, w: 0.12, c: 0.06 } };
