"""把整首配樂轉成 js/trackData.js（內嵌 base64，離線可用）。

用法（在專案根目錄，需要 ffmpeg）：
  python3 -I tools/audio/build_track.py <音檔>
目前的音檔：〈踏葉行（重編）〉，由本專案的〈踏葉行〉樂譜經 Suno 重新編曲。
換別首時，下面的拍點、循環點與音量都要重新量。
"""
import base64
import json
import os
import subprocess
import sys
import tempfile

SONG = 'field'
KEEP_SECONDS = 137  # 只需要播到循環點
FILTERS = 'volume=-5dB,bass=g=6:f=110'  # 原檔低音偏弱：先留餘裕再加強低頻
BITRATE = '96k'  # 再低高音會變悶（80k 時 10 kHz 以上少約 4 dB）
GAIN = 2.1  # 讓平均響度與其他樂曲相近
EVERY_BARS = 4
# 每 4 小節開頭在第幾秒：這首的速度從每分鐘 132 拍慢慢加到 134 拍
BARS = [0.4147, 7.6823, 14.9506, 22.2199, 29.474, 36.7222, 43.9736, 51.2223, 58.4592, 65.6872, 72.9, 80.1095,
        87.3113, 94.4922, 101.6722, 108.8418, 116.0084, 123.1727, 130.3367, 137.5005]
LOOP_BAR = 14  # 第 75 小節起和第 14 小節起的旋律相同，接起來聽不出接縫
END_BAR = 75


def main():
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, 'track.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-t', str(KEEP_SECONDS), '-map', '0:a',
                        '-map_metadata', '-1', '-af', FILTERS, '-b:a', BITRATE, out], check=True)
        mp3 = base64.b64encode(open(out, 'rb').read()).decode()
    data = {SONG: {'gain': GAIN, 'everyBars': EVERY_BARS, 'bars': BARS, 'loopBar': LOOP_BAR, 'endBar': END_BAR, 'mp3': mp3}}
    with open(os.path.join(root, 'js', 'trackData.js'), 'w', encoding='utf-8') as f:
        f.write("'use strict';\n// ===== 整首配樂的音檔（MP3，base64）：由 tools/audio/build_track.py 產生，請勿手動修改 =====\n")
        f.write(f'const TRACK_DATA = {json.dumps(data)};\n')
    print(f'{SONG}：{len(mp3) // 1024} KB')


if __name__ == '__main__':
    main()
