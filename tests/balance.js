// ===== 配樂平衡檢查：每一段的主旋律都要蓋過全部伴奏的總和，低音也要夠 =====
//   node tests/balance.js   （會列出每段的數值，調整音量時使用）
const { withAudioPage } = require('./audioPage.js');

const STEPS = 32; // 每段量前四小節
const MIN_LEAD = 6; // 旋律至少比伴奏大聲幾 dB（250Hz 以上）
const MIN_LOW = { title: -47, field: -38, boss: -35, rage: -32 }; // 150Hz 以下的平均響度下限

// 旋律佔不到三分之二的段落（引子、鼓段）本來就由伴奏主導，不檢查
const startsOf = (id) => `SONGS.${id}.steps.flatMap((s, i) => {
  if (!s.first) return [];
  const part = SONGS.${id}.steps.slice(i, i + ${STEPS}).filter((p) => p.section === s.section);
  return part.reduce((n, p) => n + (p.note ? p.note.len : 0), 0) >= part.length * 2 / 3 ? [i] : [];
})`;

withAudioPage(async (evaluate) => {
  const rows = [];
  for (const id of await evaluate('Object.keys(SONGS)')) {
    for (const from of await evaluate(startsOf(id))) {
      const level = (part) => evaluate(`partLevel('${part}', '${id}', ${from}, ${STEPS})`);
      const melody = await level('melody');
      const backing = await level('backing');
      rows.push({ id, from, lead: Math.round((melody.mid - backing.mid) * 10) / 10, low: backing.low });
    }
  }
  console.table(rows);
  const check = (name, bad, detail) => {
    console.log(`${bad.length ? '✗' : '✓'} ${name}（${bad.map((r) => `${r.id} 第 ${r.from} 格`).join('、') || detail}）`);
    if (bad.length) process.exitCode = 1;
  };
  check('主旋律比全部伴奏清楚', rows.filter((r) => !(r.lead >= MIN_LEAD)), `最少大 ${Math.min(...rows.map((r) => r.lead))} dB`);
  check('大鼓與低音夠厚', rows.filter((r) => !(r.low >= MIN_LOW[r.id])), '各曲都達到下限');
}).catch((err) => { console.error(err); process.exitCode = 1; });
