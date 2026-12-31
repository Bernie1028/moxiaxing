"""把整首配樂轉成 resources/song-<代號>.js（base64，離線可用），拍點寫進 js/trackData.js。一次換一首，其他首保留。

用法（在專案根目錄，需要 ffmpeg）：
  python3 -I tools/audio/build_track.py <樂曲代號> <音檔>
目前的音檔都由本專案的樂譜經 Suno 重新編曲，見 licenses/AUDIO-SOURCES.md。
換別首音檔時，SETTINGS 裡的拍點、循環點與音量都要重新量。產生後執行 npm run stamp。
"""
import base64
import json
import os
import subprocess
import sys
import tempfile

BITRATE = '96k'  # 再低高音會變悶（80k 時 10 kHz 以上少約 4 dB）
EVERY_BARS = 4
PREFIX = 'const TRACK_DATA = '
HEADER = "'use strict';\n// ===== 整首配樂的拍點與循環點：由 tools/audio/build_track.py 產生，請勿手動修改。音檔在 resources/song-*.js =====\n"

# start    從原檔第幾秒開始取，用來剪掉太慢的開場；省略就是從頭
# seconds  取多長：只留到循環點，後面用不到
# filters  加強低音；先降音量留餘裕，才不會破音
# gain     讓平均響度與原本的樂譜相近
# bars     每 4 小節開頭在第幾秒（剪完後的秒數；音檔的速度會慢慢變）
# loopBar、endBar  播到 endBar 跳回 loopBar；選兩處旋律相同的小節，才聽不出接縫
SETTINGS = {
    'field': {
        'seconds': 137, 'filters': 'volume=-5dB,bass=g=6:f=110', 'gain': 2.1, 'loopBar': 14, 'endBar': 75,
        'bars': [0.4147, 7.6823, 14.9506, 22.2199, 29.474, 36.7222, 43.9736, 51.2223, 58.4592, 65.6872, 72.9, 80.1095,
                 87.3113, 94.4922, 101.6722, 108.8418, 116.0084, 123.1727, 130.3367, 137.5005],
    },
    'boss': {
        'seconds': 97, 'filters': 'volume=-5dB,bass=g=6:f=110', 'gain': 3.0, 'loopBar': 24, 'endBar': 56,
        'bars': [0.3588, 7.154, 13.9979, 20.833, 27.6646, 34.465, 41.2636, 48.0624, 54.8586, 61.6497, 68.4418, 75.2306,
                 82.0136, 88.7964, 95.5715],
    },
    'rage': {
        'start': 16.9, 'seconds': 91.5, 'filters': 'volume=-5dB,bass=g=10:f=110', 'gain': 2.8, 'loopBar': 20, 'endBar': 60,
        'bars': [0.0974, 6.0904, 12.0911, 18.0971, 24.0893, 30.0836, 36.0895, 42.0962, 48.0822, 54.0904, 60.0922, 66.0897,
                 72.0897, 78.0894, 84.0924, 90.0879],
    },
}


def encode(source, start, seconds, filters):
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, 'track.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-i', source, '-t', str(seconds),
                        '-map', '0:a', '-map_metadata', '-1', '-af', filters, '-b:a', BITRATE, out], check=True)
        with open(out, 'rb') as f:
            return base64.b64encode(f.read()).decode()


def read_tracks(path):
    if not os.path.exists(path):
        return {}
    with open(path, encoding='utf-8') as f:
        return json.loads(f.read().split(PREFIX, 1)[1].rstrip().rstrip(';'))


def main():
    song, source = sys.argv[1:]
    s = SETTINGS[song]
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    path = os.path.join(root, 'js', 'trackData.js')
    track = {'gain': s['gain'], 'everyBars': EVERY_BARS, 'bars': s['bars'], 'loopBar': s['loopBar'], 'endBar': s['endBar']}
    mp3 = encode(source, s.get('start', 0), s['seconds'], s['filters'])
    with open(os.path.join(root, 'resources', f'song-{song}.js'), 'w', encoding='utf-8') as f:
        f.write(f"putResource('song-{song}', '{mp3}');\n")
    tracks = {**read_tracks(path), song: track}
    with open(path, 'w', encoding='utf-8') as f:
        f.write(f'{HEADER}{PREFIX}{json.dumps(tracks, indent=2)};\n')
    print(f'{song} {len(mp3) // 1024} KB')


if __name__ == '__main__':
    main()
