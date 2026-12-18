"""產生介面用的兩套字型子集 js/fonts.js（內嵌 base64，離線可用）：
  - 行書（大字：標題、章節名、魔王名號、「躍」「斬」）：Zhi Mang Xing
  - 楷書（小字：分數、時辰、說明、小按鈕）：霞鶩文楷 TC（LXGW WenKai TC）

用法（在專案根目錄）：
  1. 從 https://github.com/google/fonts 下載
       ofl/zhimangxing/ZhiMangXing-Regular.ttf
       ofl/lxgwwenkaitc/LXGWWenKaiTC-Regular.ttf
  2. python3 -I tools/font/build_fonts.py <ZhiMangXing-Regular.ttf> <LXGWWenKaiTC-Regular.ttf>
需要 fontTools（pip install fonttools）。介面新增文字後重跑一次即可。

做法：掃描 js/ 介面程式字串裡用到的字，兩套字型都只留這些字。
Zhi Mang Xing 只有簡體字，缺的繁體字借用對應簡體字形（大字才用行書，影響有限）。
"""
import base64
import os
import re
import subprocess
import sys
import tempfile

from fontTools.ttLib import TTFont

UI_FILES = ['js/hud.js', 'js/main.js', 'js/entities.js', 'js/touch.js', 'js/boss.js', 'js/health.js']
EXTRA = '0123456789×/:：　・'
# 行書字型沒有的繁體字 → 借用的簡體字形
T2S = dict(zip(
    '來俠側內兩劍動勝區啟圓塊塚將幾徑換擊敗數斬時暢暫楓樂標機橫欄殺滿瀏為無獲獸畫筆約紅經緣繼續華處螢覽觸誅誤請質躍輕轉遊過達遠邊鈕銅錢鍵長開關陰離頂題驗驛體點齒書',
    '来侠侧内两剑动胜区启圆块冢将几径换击败数斩时畅暂枫乐标机横栏杀满浏为无获兽画笔约红经缘继续华处萤览触诛误请质跃轻转游过达远边钮铜钱键长开关阴离顶题验驿体点齿书',
))
HEADER = """'use strict';
// ===== 介面字型（內嵌，離線可用）——由 tools/font/build_fonts.py 產生，請勿手動修改 =====
// 行書（大字）：Zhi Mang Xing（魏志芒行書），Copyright 2018 The Zhi Mang Xing Project Authors；
//   原字型只有簡體字，缺的繁體字借用對應簡體字形（例：俠→侠）。
// 楷書（小字）：霞鶩文楷 TC（LXGW WenKai TC），Copyright 2024 The LXGW WenKai Project Authors。
// 兩者皆為 SIL Open Font License 1.1，授權全文見 licenses/。
const CALLI_FONT = 'MoXiaXingCalli';
const KAI_FONT = 'MoXiaXingKai';
"""
FOOTER = """
// 註冊字型：介面畫布與觸控按鈕都使用；載入失敗時退回系統字型
(function loadUiFonts() {
  if (!window.FontFace) return;
  [[CALLI_FONT, CALLI_FONT_DATA], [KAI_FONT, KAI_FONT_DATA]].forEach(([name, data]) => {
    const face = new FontFace(name, `url(data:font/woff;base64,${data})`);
    document.fonts.add(face);
    face.load().catch((err) => console.warn(`字型 ${name} 載入失敗，改用系統字型：`, err));
  });
}());
"""


def collect_chars(root):
    chars = set(EXTRA)
    for path in UI_FILES:
        src = open(os.path.join(root, path), encoding='utf-8').read()
        src = re.sub(r'//[^\n]*', '', src)
        src = re.sub(r'/\*.*?\*/', '', src, flags=re.S)
        for m in re.finditer(r"'([^'\n]*)'|\"([^\"\n]*)\"|`([^`]*)`", src):
            s = next(g for g in m.groups() if g is not None)
            chars.update(c for c in s if ord(c) > 0x2E7F)
    return ''.join(sorted(chars))


def map_traditional(font):
    for table in font['cmap'].tables:
        if not table.isUnicode():
            continue
        for trad, simp in T2S.items():
            glyph = table.cmap.get(ord(simp))
            if ord(trad) not in table.cmap and glyph:
                table.cmap[ord(trad)] = glyph


def subset_b64(font, chars, tmp, name):
    """回傳（base64 字串, 字型沒有的字）"""
    cmap = font.getBestCmap()
    missing = ''.join(c for c in chars if ord(c) not in cmap)
    src = os.path.join(tmp, f'{name}.ttf')
    text_file = os.path.join(tmp, 'chars.txt')
    woff = os.path.join(tmp, f'{name}.woff')
    font.save(src)
    open(text_file, 'w', encoding='utf-8').write(chars)
    subprocess.run([
        'pyftsubset', src, f'--text-file={text_file}', '--unicodes=U+0020-007E', '--flavor=woff',
        f'--output-file={woff}', '--layout-features=', '--no-hinting', '--desubroutinize',
    ], check=True)
    return base64.b64encode(open(woff, 'rb').read()).decode(), missing


def main():
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    chars = collect_chars(root)
    calli = TTFont(sys.argv[1])
    map_traditional(calli)
    kai = TTFont(sys.argv[2])
    with tempfile.TemporaryDirectory() as tmp:
        calli_b64, calli_missing = subset_b64(calli, chars, tmp, 'calli')
        kai_b64, kai_missing = subset_b64(kai, chars, tmp, 'kai')
    out = os.path.join(root, 'js', 'fonts.js')
    body = f"const CALLI_FONT_DATA = '{calli_b64}';\nconst KAI_FONT_DATA = '{kai_b64}';\n"
    open(out, 'w', encoding='utf-8').write(HEADER + body + FOOTER)
    print(f'{len(chars)} 字；行書 {len(calli_b64) // 1024} KB（缺：{calli_missing or "無"}），'
          f'楷書 {len(kai_b64) // 1024} KB（缺：{kai_missing or "無"}）')


if __name__ == '__main__':
    main()
