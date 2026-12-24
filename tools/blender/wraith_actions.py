"""墨魘的動作：Float（飄浮逼近的循環）、Claw（舉爪蓄勢後揮下）、Hit（被斬飛：弓身、四肢甩開）。
袍擺、長髮、袖口各自落後身體一點，像泡在水裡的墨。
"""
import math

from creature_kit import add_pose, bake, sym, track

# 前傾獵食的姿勢：上身壓低、頭抬起盯著目標、兩爪舉在身前
STALK = sym({
    'spine': (14, 0, 0), 'head': (-10, 0, 0), 'jaw': (6, 0, 0),
    'upperarm.L': (-38, 4, 0), 'forearm.L': (-42, 0, -8), 'hand.L': (-8, 0, 0), 'claw.L': (10, 0, 0),
    'skirtF1': (12, 0, 0), 'skirtF2': (14, 0, 0), 'skirtB1': (16, 0, 0), 'skirtB2': (22, 0, 0),
    'skirt1.L': (14, 0, 0), 'skirt2.L': (18, 0, 0), 'hairB1': (10, 0, 0), 'hairB2': (14, 0, 0), 'hair.L': (8, 0, 0),
})
LOOP = 60


def wave(f, amp, lag=0.0, times=1):
    return amp * math.sin(math.tau * (f / LOOP * times - lag))


def flutter(f):
    """布與髮的飄動：每一節比上一節晚一點"""
    out = {}
    for i, n in enumerate(('skirtF', 'skirtB')):
        out[n + '1'] = (wave(f, 5, 0.1 + i * 0.2), 0, wave(f, 3, 0.3))
        out[n + '2'] = (wave(f, 11, 0.28 + i * 0.2), wave(f, 5, 0.1 * i), 0)
    for i, s in enumerate('LR'):
        out['skirt1.' + s] = (wave(f, 5, 0.2 + i * 0.35), wave(f, 4, 0.1 + i * 0.5), 0)
        out['skirt2.' + s] = (wave(f, 12, 0.38 + i * 0.35), wave(f, 7, 0.3 + i * 0.5), 0)
        out['sleeve.' + s] = (wave(f, 12, 0.3 + i * 0.4), wave(f, 6, 0.1 * i), 0)
        out['hair.' + s] = (wave(f, 5, 0.25), wave(f, 4, 0.2 + i * 0.3), 0)
    out['hairB1'] = (wave(f, 4, 0.2), wave(f, 3, 0.1), 0)
    out['hairB2'] = (wave(f, 9, 0.36), wave(f, 6, 0.25), 0)
    return out


def float_pose(f):
    body = {
        'root': (0, 0, 0, 0, 0, wave(f, 0.035)),
        'spine': (wave(f, 3, 0.15), wave(f, 2, 0.4), wave(f, 5, 0.1)),
        'head': (wave(f, 3, 0.3), wave(f, 5, 0.55), wave(f, -5, 0.15)),
        'jaw': (4 + wave(f, 5, 0.2, 2), 0, 0),
    }
    for i, s in enumerate('LR'):
        lag = i * 0.42
        body['upperarm.' + s] = (wave(f, 9, lag), 0, 0)
        body['forearm.' + s] = (wave(f, 10, lag + 0.12), 0, 0)
        body['hand.' + s] = (wave(f, 9, lag + 0.2), 0, 0)
        body['claw.' + s] = (wave(f, 18, lag + 0.25), 0, 0)
    return add_pose(STALK, body, flutter(f))


HIT = sym({
    'root': (-18, 0, 0), 'spine': (-30, 0, 0), 'head': (-34, 0, 10), 'jaw': (30, 0, 0),
    'upperarm.L': (-60, -38, 0), 'forearm.L': (-10, 0, 0), 'claw.L': (-30, 0, 0), 'sleeve.L': (-30, 0, 0),
    'skirtF1': (-30, 0, 0), 'skirtF2': (-34, 0, 0), 'skirtB1': (-22, 0, 0), 'skirtB2': (-30, 0, 0), 'skirt1.L': (-26, 0, 0), 'skirt2.L': (-30, 0, 0),
    'hairB1': (-30, 0, 0), 'hairB2': (-30, 0, 0), 'hair.L': (-24, 0, 0),
})
LIMP = sym({
    'root': (-30, 0, 0), 'spine': (10, 0, 0), 'head': (24, 0, -14), 'jaw': (22, 0, 0),
    'upperarm.L': (-20, -60, 0), 'forearm.L': (-30, 0, 0), 'claw.L': (20, 0, 0),
    'skirtF1': (-10, 0, 0), 'skirtF2': (-46, 0, 0), 'skirtB1': (-10, 0, 0), 'skirtB2': (-46, 0, 0), 'skirt1.L': (-10, 0, 0), 'skirt2.L': (-46, 0, 0),
    'hairB1': (-16, 0, 0), 'hairB2': (-40, 0, 0), 'hair.L': (-20, 0, 0),
})


# 蓄勢：身體後仰拉高、雙爪高舉過頭，剪影要和平常前傾的樣子明顯不同
REAR = sym({
    'root': (-10, 0, 0, 0, 0, 0.1), 'spine': (-20, 0, 0), 'head': (12, 0, 0), 'jaw': (26, 0, 0),
    'upperarm.L': (-150, -20, 0), 'forearm.L': (-38, 0, 0), 'hand.L': (-20, 0, 0), 'claw.L': (-28, 0, 0), 'sleeve.L': (24, 0, 0),
    'skirtF1': (18, 0, 0), 'skirtF2': (22, 0, 0), 'skirtB1': (4, 0, 0), 'skirtB2': (-6, 0, 0),
    'hairB1': (18, 0, 0), 'hairB2': (22, 0, 0), 'hair.L': (12, 0, 0),
})
# 揮下：整個人往前撲，雙爪由上往下撕開
RAKE = sym({
    'root': (22, 0, 0), 'spine': (26, 0, 0), 'head': (-34, 0, 0), 'jaw': (30, 0, 0),
    'upperarm.L': (-58, 10, 0), 'forearm.L': (-6, 0, 0), 'hand.L': (12, 0, 0), 'claw.L': (30, 0, 0), 'sleeve.L': (-34, 0, 0),
    'skirtF1': (26, 0, 0), 'skirtF2': (30, 0, 0), 'skirtB1': (34, 0, 0), 'skirtB2': (46, 0, 0), 'skirt1.L': (20, 0, 0), 'skirt2.L': (34, 0, 0),
    'hairB1': (30, 0, 0), 'hairB2': (40, 0, 0), 'hair.L': (22, 0, 0),
})


def build_wraith_actions(arm):
    bake(arm, 'Float', LOOP, float_pose)
    bake(arm, 'Claw', 40, track([(0, float_pose(0)), (16, REAR), (24, REAR), (29, RAKE), (34, RAKE), (40, float_pose(0))]))
    bake(arm, 'Hit', 20, track([(0, float_pose(0)), (3, HIT), (9, HIT), (20, LIMP)]))
