"""骷髏鴉的動作：Fly（拍翅循環）、Fall（被擊落：翅膀往上翻、身體蜷縮）。
拍翅：下拍快而有力、上收較慢；翼尖比翼根晚，下拍時身體往上頂。
"""
import math

from creature_kit import add_pose, bake, sym, track

LOOP = 20
PERCH = sym({
    'spine': (24, 0, 0), 'head': (-20, 0, 0), 'tail': (-18, 0, 0),
    'upperarm.L': (-20, -8, 0), 'forearm.L': (-30, 0, 0), 'claw.L': (-10, 0, 0),
    'thigh.L': (-34, 0, 0), 'shin.L': (62, 0, 0), 'foot.L': (30, 0, 0),
})


def beat(f, lag=0.0):
    """-1（最高）～1（最低）；下拍占循環的四成"""
    t = (f / LOOP - lag) % 1
    return -math.cos(math.pi * t / 0.4) if t < 0.4 else math.cos(math.pi * (t - 0.4) / 0.6)


def fly_pose(f):
    b, tip, end = beat(f), beat(f, 0.1), beat(f, 0.18)
    w = math.sin(math.tau * f / LOOP)
    return add_pose(PERCH, sym({
        'root': (0, 0, 0, 0, 0, 0.045 * beat(f, 0.12)),
        'spine': (-4 * b, 0, 0), 'head': (4 * beat(f, 0.12), 0, 0), 'jaw': (6 + 5 * w, 0, 0), 'tail': (10 * beat(f, 0.2), 0, 0),
        # ry 正值把左翼往下壓；上收時翼面往後收攏
        'wing1.L': (0, 6 + 38 * b, 10 - 10 * b), 'wing2.L': (0, -10 + 26 * tip, 0), 'wing3.L': (0, -4 + 24 * end, 0),
        'tag.L': (10 * w, -30 - 30 * tip, 0),
        'thigh.L': (5 * w, 0, 0), 'shin.L': (8 * beat(f, 0.25), 0, 0), 'upperarm.L': (6 * beat(f, 0.2), 0, 0), 'claw.L': (10 * w, 0, 0),
    }))


STRUCK = sym({
    'root': (-14, 0, 0), 'spine': (-22, 0, 0), 'head': (-30, 0, 12), 'jaw': (34, 0, 0), 'tail': (30, 0, 0),
    'wing1.L': (0, -46, 26), 'wing2.L': (0, -34, 0), 'wing3.L': (0, -30, 0), 'tag.L': (0, -60, 0),
    'upperarm.L': (-60, -30, 0), 'forearm.L': (-20, 0, 0), 'thigh.L': (-60, 0, 0), 'shin.L': (30, 0, 0), 'foot.L': (40, 0, 0),
})
CURL = sym({
    'spine': (36, 0, 0), 'head': (28, 0, -10), 'jaw': (16, 0, 0), 'tail': (-30, 0, 0),
    'wing1.L': (0, -20, 40), 'wing2.L': (0, 44, 0), 'wing3.L': (0, 40, 0),
    'upperarm.L': (-50, 0, 0), 'forearm.L': (-60, 0, 0), 'thigh.L': (-80, 0, 0), 'shin.L': (90, 0, 0), 'foot.L': (30, 0, 0),
})


def build_crow_actions(arm):
    bake(arm, 'Fly', LOOP, fly_pose)
    bake(arm, 'Fall', 20, track([(0, fly_pose(0)), (3, STRUCK), (8, STRUCK), (20, CURL)]))
