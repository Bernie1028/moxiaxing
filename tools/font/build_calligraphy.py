"""產生介面用的行書字型子集 js/calligraphy.js（內嵌 base64，離線可用）。

用法（在專案根目錄）：
  1. 從 https://github.com/google/fonts/tree/main/ofl/zhimangxing 下載 ZhiMangXing-Regular.ttf
  2. python3 -I tools/font/build_calligraphy.py <ZhiMangXing-Regular.ttf 的路徑>
需要 fontTools（pip install fonttools）。介面新增文字後重跑一次即可。

做法：掃描 js/ 介面程式字串裡用到的字；字型只有簡體字，缺的繁體字借用對應簡體字形；
再用 pyftsubset 只留這些字，輸出成 js/calligraphy.js。
"""
import base64
import os
import re
import subprocess
import sys
import tempfile

from fontTools.ttLib import TTFont

UI_FILES = ['js/hud.js', 'js/main.js', 'js/entities.js', 'js/touch.js', 'js/boss.js', 'js/health.js']
EXTRA = '0123456789×/:：　'
# 繁體 → 簡體：字型沒有的繁體字，借用簡體字形顯示
T2S = dict(zip(
    '來俠側內兩劍動勝區啟圓塊塚將幾徑換擊敗數斬時暢暫楓樂標機橫欄殺滿瀏為無獲獸畫筆約紅經緣繼續華處螢覽觸誅誤請質躍輕轉遊過達遠邊鈕銅錢鍵長開關陰離頂題驗驛體點齒書',
    '来侠侧内两剑动胜区启圆块冢将几径换击败数斩时畅暂枫乐标机横栏杀满浏为无获兽画笔约红经缘继续华处萤览触诛误请质跃轻转游过达远边钮铜钱键长开关阴离顶题验驿体点齿书',
))
HEADER = """'use strict';
// ===== 介面行書字型（內嵌，離線可用）——由 tools/font/build_calligraphy.py 產生，請勿手動修改 =====
// Zhi Mang Xing（魏志芒行書），Copyright 2018 The Zhi Mang Xing Project Authors，
// SIL Open Font License 1.1，授權全文見 licenses/OFL-ZhiMangXing.txt。
// 原字型只有簡體字：介面用到而字型沒有的繁體字，借用對應簡體字形（例：俠→侠）。
const CALLI_FONT = 'MoXiaXingCalli';
"""
FOOTER = """
// 註冊字型：介面畫布與觸控按鈕都使用；載入失敗時退回系統字型
(function loadCalligraphy() {
  if (!window.FontFace) return;
  const face = new FontFace(CALLI_FONT, `url(data:font/woff;base64,${CALLI_FONT_DATA})`);
  document.fonts.add(face);
  face.load().catch((err) => console.warn('行書字型載入失敗，改用系統字型：', err));
}());
"""


def collect_chars(root):
    chars = set(EXTRA)
    for path in UI_FILES:
        src = open(os.path.join(root, path), encoding='utf-8').read()
        src = re.sub(r'//[^\n]*', '', src)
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


def main():
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    font = TTFont(sys.argv[1])
    map_traditional(font)
    chars = collect_chars(root)
    cmap = font.getBestCmap()
    missing = ''.join(c for c in chars if ord(c) not in cmap)
    with tempfile.TemporaryDirectory() as tmp:
        mapped = os.path.join(tmp, 'mapped.ttf')
        text_file = os.path.join(tmp, 'chars.txt')
        woff = os.path.join(tmp, 'calli.woff')
        font.save(mapped)
        open(text_file, 'w', encoding='utf-8').write(chars)
        subprocess.run([
            'pyftsubset', mapped, f'--text-file={text_file}', '--unicodes=U+0020-007E', '--flavor=woff',
            f'--output-file={woff}', '--layout-features=', '--no-hinting', '--desubroutinize',
        ], check=True)
        data = base64.b64encode(open(woff, 'rb').read()).decode()
    out = os.path.join(root, 'js', 'calligraphy.js')
    open(out, 'w', encoding='utf-8').write(HEADER + f"const CALLI_FONT_DATA = '{data}';\n" + FOOTER)
    print(f'{len(chars)} 字，woff base64 {len(data) // 1024} KB；字型沒有、改由系統字型顯示：{missing or "無"}')


if __name__ == '__main__':
    main()
