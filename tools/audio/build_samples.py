"""把真實錄音裁切、校音、壓縮，打包成 resources/samples.js，並產生 licenses/AUDIO-SOURCES.md

用法：python3 -I tools/audio/build_samples.py <原始錄音資料夾>
需要 ffmpeg 與 numpy。原始錄音全部是 CC0（公眾領域），出處見下方 SOURCES；
各檔在資料夾裡的位置就是下方 CLIPS 的路徑：fs/<編號>.ogg 是 Freesound 的試聽檔，lib/ 與 suona/ 取自 GitHub 音源庫，
foot/ 與 steps/ 是 OpenGameArt 壓縮檔的內容。
遊戲要能雙擊 index.html 離線遊玩，不能用 fetch 讀檔，所以錄音以 base64 寫進 .js。產生後執行 npm run stamp。
"""
import base64
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
RATE = 44100
FADE_IN = 0.004
LOOP_MARGIN = 0.25  # 循環音前後各多留一段，避開 MP3 開頭與結尾的空白
CROSSFADE = 1.5  # 循環接縫交叉淡化的秒數
PITCH_SEARCH = 0.7  # 實際音高在標示音高上下幾個半音內尋找

# 來源代號 → (名稱, 作者, 網址, 用途)
FREESOUND = 'https://freesound.org/s/'
VCSL = 'https://github.com/sgossner/VCSL'
XSXB = 'https://github.com/sparklecatta-lang/XSXB-Band-Samples'
SOURCES = {
    'guzheng': ('LOVELY CHINESE GUZHENG PLUCKED（切片取自 XSXB-Band-Samples）', 'Pufermufin、sparklecatta-lang', f'{FREESOUND}396868/ 、 {XSXB}', '古箏'),
    'dizi2': ('DIZI FLUTE 02', 'CarlosCarty', f'{FREESOUND}339357/', '笛'),
    'dizichops': ('Dizi Flute Chops 2', 'f-r-a-g-i-l-e', f'{FREESOUND}594071/', '笛（低音）'),
    'suona': ('suona', 'jiemojiemo', f'{FREESOUND}514114/', '嗩吶（高音）'),
    'reed': ('VSCO 2 CE 雙簧管錄音，由 XSXB-Band-Samples 調整成接近嗩吶的音色', 'Versilian Studios、sparklecatta-lang', f'https://github.com/sgossner/VSCO-2-CE 、 {XSXB}', '嗩吶（中低音）'),
    'vcsl': ('Versilian Community Sample Library', 'Versilian Studios', VCSL, '大鼓、小鼓、鑼、鈸、木魚'),
    'steps': ("Fantozzi's Footsteps", 'Fantozzi', 'https://opengameart.org/content/fantozzis-footsteps-grasssand-stone', '草地與石地腳步'),
    'wood': ('Different steps on wood, stone, leaves, gravel and mud', 'TinyWorlds', 'https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud', '木板腳步'),
    'sheath': ('sheath_sword', 'Qat', f'{FREESOUND}107590/', '收刀'),
    'wind': ('Wind rustling leaves through tree Cardiff', 'gsparrysound', f'{FREESOUND}848978/', '風'),
    'creek': ('Tiny trickling forest creek (loopable)', 'Mjeno', f'{FREESOUND}405138/', '溪水'),
    'fall': ('Ambiance_Waterfall_Small_Close_Loop_02', 'Nox_Sound', f'{FREESOUND}698306/', '瀑布'),
    'bamboo': ('bamboo forest (2)', 'Codly', f'{FREESOUND}546986/', '竹林'),
    'crickets': ('cherping summer night crickets', 'Dashman71', f'{FREESOUND}477863/', '蟲鳴'),
    'chimes': ('Truc Lam Zen Monastery Wind Chimes (Short)', 'EliasArtista', f'{FREESOUND}840816/', '古廟風鈴'),
}


def note(name, src, path, midi, start=0.0, dur=2.2, fade=0.6, level=-17):
    return dict(name=name, src=src, path=path, midi=midi, start=start, dur=dur, fade=fade, level=level)


def hit(name, src, path, dur, fade=0.1, level=-14, start=0.0):
    return dict(name=name, src=src, path=path, start=start, dur=dur, fade=fade, level=level)


def loop(name, src, path, dur, highpass, start=None):
    return dict(name=name, src=src, path=path, dur=dur, highpass=highpass, start=start, loop=True, level=-22)


# 古箏：每根弦挑音準穩定的撥奏；常用的弦有兩種，輪流使用
ZHENG = ['38-v1-rr1', '45-v1-rr1', '50-v1-rr1', '55-v1-rr2', '57-v1-rr1', '57-v1-rr2', '60-v1-rr1', '60-v1-rr2', '62-v1-rr1', '62-v1-rr2',
         '67-v2-rr1', '67-v1-rr2', '72-v1-rr2', '72-v1-rr3', '74-v1-rr1', '74-v1-rr2', '86-v1-rr1']
REED = {'F3': 65, 'As3': 70, 'D4': 74, 'F4': 77, 'As4': 82, 'D5': 86, 'F5': 89}
STEP_FEET = ['L1', 'R1', 'L2', 'R2']

CLIPS = [
    *[note(f'zheng{i}', 'guzheng', f'lib/guzheng-{k}.flac', int(k[:2]), level=-18) for i, k in enumerate(ZHENG)],
    # 笛：從樂句裡取出音高穩定的長音
    note('dizi0', 'dizichops', 'fs/594071.ogg', 73.1, 11.08, 1.8, 0.15),
    note('dizi1', 'dizi2', 'fs/339357.ogg', 76.2, 14.28, 3.6, 0.3),
    note('dizi2', 'dizi2', 'fs/339357.ogg', 79.55, 12.62, 1.34, 0.12),
    note('dizi3', 'dizi2', 'fs/339357.ogg', 81.35, 11.12, 1.2, 0.12),
    note('dizi4', 'dizi2', 'fs/339357.ogg', 84.2, 5.63, 2.7, 0.2),
    note('dizi5', 'dizi2', 'fs/339357.ogg', 88.05, 2.84, 2.2, 0.2),
    *[note(f'reed{i}', 'reed', f'suona/Oboe_Sus_{k}_v3_Main-suona.flac', midi, 0, 2.2, 0.4) for i, (k, midi) in enumerate(REED.items())],
    note('suona0', 'suona', 'fs/514114.ogg', 88.2, 0.04, 3.2, 0.3),
    *[hit(f'drumBig{i}', 'vcsl', f'lib/BDrumNew_hit_v7_rr{i + 1}_Sum.wav', 1.1, 0.5) for i in range(2)],
    *[hit(f'drumSkin{i}', 'vcsl', f'lib/HDrumL_Hit_v3_rr{i + 1}_Sum.wav', 0.8, 0.4) for i in range(2)],
    *[hit(f'drumSmall{i}', 'vcsl', f'lib/HDrumS_Hit_v3_rr{i + 1}_Sum.wav', 0.6, 0.3) for i in range(2)],
    hit('wood0', 'vcsl', 'lib/wood_click_f_rr1.wav', 0.3),
    hit('wood1', 'vcsl', 'lib/wood_click_f_rr2.wav', 0.3),
    hit('cymbal0', 'vcsl', 'lib/cymbal_crash1_short1.wav', 0.8, 0.4),
    hit('cymbal1', 'vcsl', 'lib/cymbal_crash1_short2.wav', 0.8, 0.4),
    hit('gong0', 'vcsl', 'lib/gong_f.wav', 5, 2.5),
    *[hit(f'stepGrass{i}', 'steps', f'foot/Fantozzi-footsteps/flac/Fantozzi-Sand{k}.flac', 0.35) for i, k in enumerate(STEP_FEET)],
    *[hit(f'stepStone{i}', 'steps', f'foot/Fantozzi-footsteps/flac/Fantozzi-Stone{k}.flac', 0.35) for i, k in enumerate(STEP_FEET)],
    *[hit(f'stepWood{i}', 'wood', f'steps/wood0{i + 1}.ogg', 0.3) for i in range(3)],
    hit('sheath0', 'sheath', 'fs/107590.ogg', 0.62),
    loop('wind', 'wind', 'fs/848978.ogg', 14, 130),
    loop('creek', 'creek', 'fs/405138.ogg', 12, 200),
    loop('fall', 'fall', 'fs/698306.ogg', 10, 100),
    loop('bamboo', 'bamboo', 'fs/546986.ogg', 16, 200),
    loop('crickets', 'crickets', 'fs/477863.ogg', 10, 1500, 0.3),
    loop('chimes', 'chimes', 'fs/840816.ogg', 20, 250, 0.5),
]


def decode(path, channels, highpass=None):
    cmd = ['ffmpeg', '-v', 'error', '-i', str(path), '-ac', str(channels), '-ar', str(RATE)]
    if highpass:
        cmd += ['-af', f'highpass=f={highpass},highpass=f={highpass}']
    raw = subprocess.run([*cmd, '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, channels).astype(np.float64)


def rms_blocks(x, seconds):
    n = int(RATE * seconds)
    blocks = x[:len(x) // n * n].reshape(-1, n * x.shape[1])
    return np.sqrt(np.mean(blocks ** 2, axis=1)) + 1e-9


def normalized(x, level):
    """最大聲的 50 毫秒調到 level dB；峰值不超過 -1 dB"""
    gain = 10 ** (level / 20) / rms_blocks(x, 0.05).max()
    return x * min(gain, 0.89 / np.abs(x).max())


def onset(x):
    """第一個聽得到聲音的位置"""
    return int(np.argmax(np.abs(x).max(axis=1) > 0.02 * np.abs(x).max()))


def pitch(x, near):
    """中段的實際音高（MIDI 音號，可帶小數）：在標示音高 near 附近找自相關的高峰"""
    n = min(16384, len(x) // 2)
    begin = min(len(x) // 4, int(RATE * 0.12))
    w = x[begin:begin + n, 0] * np.hanning(n)
    ac = np.fft.irfft(np.abs(np.fft.rfft(w, 4 * n)) ** 2)[:n]
    lag = lambda midi: RATE / (440 * 2 ** ((midi - 69) / 12))
    lo, hi = int(lag(near + PITCH_SEARCH)), int(lag(near - PITCH_SEARCH)) + 2
    k = lo + int(np.argmax(ac[lo:hi]))
    best = k + 0.5 * (ac[k - 1] - ac[k + 1]) / (ac[k - 1] - 2 * ac[k] + ac[k + 1])  # 拋物線內插出小數位置
    return 69 + 12 * np.log2(RATE / best / 440)


def cut(clip, folder):
    x = decode(folder / clip['path'], 1)[int(clip['start'] * RATE):]
    x = x[onset(x):][:int(clip['dur'] * RATE)].copy()
    n_in, n_out = int(FADE_IN * RATE), min(int(clip['fade'] * RATE), len(x))
    if clip['start']:  # 從樂句中間切出的音才需要淡入；敲擊聲保留完整起音
        x[:n_in] *= np.linspace(0, 1, n_in)[:, None]
    x[-n_out:] *= np.linspace(1, 0, n_out)[:, None] ** 1.5
    return normalized(x, clip['level'])


def steadiest(x, seconds):
    """起伏最小的一段，避免循環時聽出突兀的聲響"""
    level = 20 * np.log10(rms_blocks(x, 0.5))
    n = int(seconds * 2)
    return int(min(range(len(level) - n + 1), key=lambda i: np.std(level[i:i + n])) * RATE / 2)


def make_loop(clip, folder):
    x = decode(folder / clip['path'], 2, clip['highpass'])
    size, fade, margin = (int(s * RATE) for s in (clip['dur'], CROSSFADE, LOOP_MARGIN))
    if len(x) < size + fade:
        size = len(x) - fade
    start = min(int(clip['start'] * RATE), len(x) - size - fade) if clip['start'] is not None else steadiest(x, (size + fade) / RATE)
    x = x[start:start + size + fade]
    ramp = np.sqrt(np.linspace(0, 1, fade))[:, None]
    body = x[:size].copy()
    body[:fade] = body[:fade] * ramp + x[size:] * ramp[::-1]  # 結尾之後的聲音疊進開頭，接縫連續
    body = normalized(body, clip['level'])
    return np.concatenate([body[-margin:], body, body[:margin]]), size / RATE


def encode(x, bitrate):
    cmd = ['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', str(x.shape[1]), '-i', '-',
           '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', bitrate, '-f', 'mp3', '-']
    return subprocess.run(cmd, input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout


def build(clip, folder):
    if clip.get('loop'):
        x, seconds = make_loop(clip, folder)
        return {'loop': [LOOP_MARGIN, round(LOOP_MARGIN + seconds, 4)]}, encode(x, '80k')
    x = cut(clip, folder)
    info = {'midi': round(float(pitch(x, clip['midi'])), 2)} if 'midi' in clip else {}
    return info, encode(x, '64k')


def write_sources():
    rows = [f'| {use} | {title} | {author} | {url} |' for title, author, url, use in SOURCES.values()]
    text = ('# 錄音來源\n\n配樂樂器、環境聲與腳步聲使用下列真實錄音，授權皆為 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)（公眾領域，可自由使用，不需署名）。\n'
            '錄音經過裁切、校音與壓縮，由 `tools/audio/build_samples.py` 產生 `resources/samples.js`。\n\n| 用途 | 錄音 | 作者 | 網址 |\n|---|---|---|---|\n')
    (ROOT / 'licenses/AUDIO-SOURCES.md').write_text(text + '\n'.join(rows) + '\n', encoding='utf8')


def main():
    folder = Path(sys.argv[1])
    lines, total = [], 0
    for clip in CLIPS:
        info, data = build(clip, folder)
        total += len(data)
        print(f"{clip['name']:12} {len(data) / 1024:6.1f} KB {info}")
        lines.append(f"  {clip['name']}: {{ {''.join(f'{k}: {json.dumps(v)}, ' for k, v in info.items())}mp3: '{base64.b64encode(data).decode()}' }},")
    (ROOT / 'resources/samples.js').write_text(
        "// ===== 真實錄音（MP3，base64）：由 tools/audio/build_samples.py 產生，請勿手動修改。來源見 licenses/AUDIO-SOURCES.md =====\n"
        "putResource('samples', {\n" + '\n'.join(lines) + '\n});\n', encoding='utf8')
    write_sources()
    print(f'共 {len(CLIPS)} 段，{total / 1024:.0f} KB')


if __name__ == '__main__':
    main()
