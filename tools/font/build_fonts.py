"""產生介面用的兩套字型子集 js/fonts.js（內嵌 base64，離線可用）：
  - 行書（大字：標題、章節名、魔王名號、「躍」「斬」）：正風毛筆 MasaFont Medium
    （以青柳衡山「衡山毛筆フォント行書」為基礎、補齊繁體字）
  - 楷書（小字：分數、時辰、說明、小按鈕）：霞鶩文楷 TC（LXGW WenKai TC）

用法（在專案根目錄）：
  1. 下載
       https://github.com/max32002/masafont 的 tw/MasaFont-Medium.ttf
       https://github.com/google/fonts 的 ofl/lxgwwenkaitc/LXGWWenKaiTC-Regular.ttf
  2. python3 -I tools/font/build_fonts.py <MasaFont-Medium.ttf> <LXGWWenKaiTC-Regular.ttf>
需要 fontTools（pip install fonttools）。介面新增文字後重跑一次即可。

做法：掃描 js/ 介面程式字串裡用到的字，兩套字型都只留這些字。
兩套字型都是繁體字形；若有缺字會在輸出時列出，請改字或換字型。
"""
import base64
import os
import re
import subprocess
import sys
import tempfile

from fontTools.ttLib import TTFont

UI_FILES = ['js/ink.js', 'js/hud.js', 'js/screens.js', 'js/hints.js', 'js/main.js', 'js/entities.js', 'js/combat.js', 'js/guard.js', 'js/touch.js', 'js/boss.js', 'js/bosses/taotie.js', 'js/bosses/qiongqi.js', 'js/levelBuilder.js', 'js/health.js', 'js/fullscreen.js', 'js/results.js', 'js/chapters.js', 'js/story.js']
LEVEL_DIR = 'js/levels'  # 關卡檔裡的章節名、過關文字等也要納入
EXTRA = '0123456789×/:：　・'
HEADER = """'use strict';
// ===== 介面字型（內嵌，離線可用）——由 tools/font/build_fonts.py 產生，請勿手動修改 =====
// 行書（大字）：正風毛筆 MasaFont（基於青柳衡山「衡山毛筆フォント行書」），
//   Copyright (c) 2020, Chun yu Yao, with Reserved Font Name KouzanBrushFontGyousyo。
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
    levels = [f'{LEVEL_DIR}/{f}' for f in sorted(os.listdir(os.path.join(root, LEVEL_DIR))) if f.endswith('.js')]
    for path in UI_FILES + levels:
        src = open(os.path.join(root, path), encoding='utf-8').read()
        src = re.sub(r'//[^\n]*', '', src)
        src = re.sub(r'/\*.*?\*/', '', src, flags=re.S)
        for m in re.finditer(r"'([^'\n]*)'|\"([^\"\n]*)\"|`([^`]*)`", src):
            s = next(g for g in m.groups() if g is not None)
            chars.update(c for c in s if ord(c) > 0x2E7F)
    return ''.join(sorted(chars))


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
