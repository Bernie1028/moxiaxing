"""魔王饕餮的動作。每一段的長度＝遊戲裡該狀態的格數 ÷ 2（30 fps），關鍵時刻對準 js/boss.js 的判定：
咬合第 3 格合嘴、落地第 1 格最低、吐焰在第 1、15、29 格噴出。

四條腿用反向運動學：指定腳踝位置，由髖與膝反算角度，身體起伏時腳仍踩在地上。
"""
import math

from creature_kit import add_pose, bake, scale_pose, smooth, sym
from taotie_rig import LEGS, PIVOT

TAU = math.tau
FEET = ('F.L', 'F.R', 'H.L', 'H.R')
ARMS = sym({'upperarm.L': (-4, -12, 0), 'forearm.L': (-26, 0, 0), 'hand.L': (-6, 0, 0), 'grip.L': (0, 12, 0)})
STAND = add_pose(ARMS, {'waist': (5, 0, 0), 'chest': (7, 0, 0), 'neck': (0, 0, 0), 'head': (-8, 0, 0)})


# ---------- 腿的反向運動學 ----------
def rot(v, deg):
    """側面平面（y, z）上的旋轉，正值＝往前倒，和姿勢的 rx 同方向"""
    a = math.radians(deg)
    return (v[0] * math.cos(a) - v[1] * math.sin(a), v[0] * math.sin(a) + v[1] * math.cos(a))


def leg_pose(name, root, foot):
    """root＝(前傾角, 前後位移, 上下位移)；foot＝(踝的前後位移, 上下位移, 腳掌角度)"""
    pitch, ry, rz = root
    hip, knee, ankle = (p[1:] for p in LEGS[name[0]])
    h = rot((hip[0] - PIVOT[1], hip[1] - PIVOT[2]), pitch)
    h = (h[0] + PIVOT[1] + ry, h[1] + PIVOT[2] + rz)
    dy, dz = ankle[0] + foot[0] - h[0], ankle[1] + foot[1] - h[1]
    l1, l2 = math.dist(hip, knee), math.dist(knee, ankle)
    dist = max(abs(l1 - l2) + 0.02, min(l1 + l2 - 0.002, math.hypot(dy, dz)))
    aim = math.atan2(dz, dy)
    bend1 = math.acos((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist))
    bend2 = math.acos((l2 * l2 + dist * dist - l1 * l1) / (2 * l2 * dist))
    # 膝蓋永遠往前彎（-Y 側）
    thigh = math.degrees(aim - bend1 - math.atan2(knee[1] - hip[1], knee[0] - hip[0]))
    shin = math.degrees(aim + bend2 - math.atan2(ankle[1] - knee[1], ankle[0] - knee[0]))
    thigh, shin = wrap(thigh), wrap(shin)
    return {'thigh' + name: (thigh - pitch, 0, 0), 'shin' + name: (shin - thigh, 0, 0), 'foot' + name: (foot[2] - shin, 0, 0)}


def wrap(a):
    return (a + 180) % 360 - 180


def build(upper, root=(0, 0, 0), feet=None, tail=(0, 0)):
    """組合一格：上身姿勢＋身體起伏＋四隻腳＋尾巴（抬起角度, 左右擺動）"""
    feet = feet or {}
    out = add_pose(upper, {'root': (root[0], 0, 0, 0, root[1], root[2])})
    for n in FEET:
        out = add_pose(out, leg_pose(n, root, feet.get(n, (0, 0, 0))))
    return add_pose(out, {'tail%d' % (i + 1): (tail[0] * (0.5 + 0.1 * i), 0, tail[1] * (0.4 + 0.15 * i)) for i in range(8)})


def tail_wave(f, loop, amp):
    return {'tail%d' % (i + 1): (0.35 * amp * math.sin(TAU * f / loop - i * 0.55 + 1), 0, amp * math.sin(TAU * f / loop - i * 0.55)) for i in range(8)}


def timeline(keys, sway=4, loop=40):
    """keys：[(格, 上身, root, feet, tail)]，數值全部平滑補間後才算腿的角度，補間途中腳也不會滑"""
    def at(f):
        for a, b in zip(keys, keys[1:]):
            if f <= b[0]:
                k = smooth(a[0], b[0], f)
                break
        else:
            a = b = keys[-1]
            k = 1
        lerp3 = lambda p, q: tuple(x + (y - x) * k for x, y in zip(p, q))
        feet = {n: lerp3(a[3].get(n, (0, 0, 0)), b[3].get(n, (0, 0, 0))) for n in FEET}
        upper = add_pose(scale_pose(a[1], 1 - k), scale_pose(b[1], k), tail_wave(f, loop, sway))
        return build(upper, lerp3(a[2], b[2]), feet, tuple(x + (y - x) * k for x, y in zip(a[4], b[4])))
    return at


def breath(pose, f, loop, amp=1.0):
    w, v = math.sin(TAU * f / loop), math.sin(TAU * f / loop - 0.7)
    return add_pose(pose, sym({'chest': (1.6 * w * amp, 0, 0), 'head': (-1.8 * v * amp, 0, 0), 'shoulder.L': (0, -2.2 * w * amp, 0),
                               'upperarm.L': (1.5 * v * amp, 0, 0), 'forearm.L': (-3 * v * amp, 0, 0), 'grip.L': (0, 5 * v * amp, 0), 'jaw': (3 + 2 * w, 0, 0)}))


# ---------- 上身姿勢 ----------
LOW = add_pose(sym({'upperarm.L': (34, -22, 0), 'forearm.L': (-46, 0, 0), 'grip.L': (0, 40, 0)}),
               {'waist': (26, 0, 0), 'chest': (26, 0, 0), 'neck': (-4, 0, 0), 'head': (-14, 0, 0), 'jaw': (4, 0, 0)})
GULP = add_pose(sym({'upperarm.L': (36, -48, 0), 'forearm.L': (-52, 0, 0), 'hand.L': (-14, 0, 0), 'grip.L': (0, -22, 0), 'shoulder.L': (0, -8, 0)}),
                {'waist': (-10, 0, 0), 'chest': (-12, 0, 0), 'neck': (8, 0, 0), 'head': (4, 0, 0), 'jaw': (38, 0, 0)})
SNAP = add_pose(sym({'upperarm.L': (-84, 10, 0), 'forearm.L': (-26, 0, 0), 'hand.L': (10, 0, 0), 'grip.L': (0, 46, 0)}),
                {'waist': (30, 0, 0), 'chest': (24, 0, 0), 'neck': (6, 0, 0), 'head': (-26, 0, 0), 'jaw': (-4, 0, 0)})
RAISE = add_pose(sym({'shoulder.L': (0, -14, 0), 'upperarm.L': (-158, -16, 0), 'forearm.L': (-34, 0, 0), 'grip.L': (0, 30, 0)}),
                 {'waist': (-14, 0, 0), 'chest': (-16, 0, 0), 'head': (18, 0, 0), 'jaw': (24, 0, 0)})
SLAM = add_pose(sym({'upperarm.L': (-46, -16, 0), 'forearm.L': (-8, 0, 0), 'hand.L': (20, 0, 0), 'grip.L': (0, 50, 0)}),
                {'waist': (34, 0, 0), 'chest': (30, 0, 0), 'neck': (-6, 0, 0), 'head': (-34, 0, 0), 'jaw': (14, 0, 0)})
DAZED = add_pose(sym({'upperarm.L': (6, -4, 0), 'forearm.L': (-14, 0, 0), 'grip.L': (0, 6, 0), 'shoulder.L': (0, 8, 0)}),
                 {'waist': (20, 0, 0), 'chest': (22, 0, 0), 'neck': (12, 0, 0), 'head': (20, 0, 10), 'jaw': (18, 0, 0)})
ROAR = add_pose(sym({'shoulder.L': (0, -8, 0), 'upperarm.L': (34, -56, 0), 'forearm.L': (-50, 0, 0), 'hand.L': (-16, 0, 0), 'grip.L': (0, 34, 0)}),
                {'waist': (-12, 0, 0), 'chest': (-16, 0, 0), 'neck': (-6, 0, 0), 'head': (-6, 0, 0), 'jaw': (44, 0, 0)})


def idle(f):
    return add_pose(build(breath(STAND, f, 60), (0, 0, -0.012 + 0.01 * math.sin(TAU * f / 60))), tail_wave(f, 60, 6))


def walk(f, loop=28):
    """四拍踏步：同側前後腳錯開四分之一；著地占六成"""
    feet = {}
    for n, lag in (('F.L', 0), ('H.R', 0.25), ('F.R', 0.5), ('H.L', 0.75)):
        t = (f / loop + lag) % 1
        if t < 0.6:
            feet[n] = (-0.26 + 0.52 * t / 0.6, 0, 0)
        else:
            k = (t - 0.6) / 0.4
            feet[n] = (0.26 - 0.52 * smooth(0, 1, k), 0.17 * math.sin(math.pi * k), 26 * math.sin(math.pi * k) * (1 - 1.4 * k))
    w = TAU * f / loop
    upper = add_pose(breath(STAND, f, loop, 0.5), {
        'waist': (3, 3 * math.sin(w), 7 * math.cos(w)), 'chest': (0, 0, 5 * math.cos(w)), 'head': (0, 0, -9 * math.cos(w)),
        'upperarm.L': (-16 * math.cos(w), 0, 0), 'upperarm.R': (16 * math.cos(w), 0, 0), 'forearm.L': (-8, 0, 0), 'forearm.R': (-8, 0, 0)})
    return add_pose(build(upper, (0, 0, -0.03 + 0.02 * math.cos(2 * w)), feet), tail_wave(f, loop, 8))


def charge(f, loop=12):
    """奔牛：後腿一起蹬、前腿一起接，身體前後起伏；頭始終壓低用角頂"""
    feet = {}
    for n, lag in (('F.L', 0), ('F.R', 0.12), ('H.L', 0.5), ('H.R', 0.62)):
        t = (f / loop + lag) % 1
        if t < 0.45:
            feet[n] = (-0.36 + 0.72 * t / 0.45, 0, 0)
        else:
            k = (t - 0.45) / 0.55
            feet[n] = (0.36 - 0.72 * smooth(0, 1, k), 0.3 * math.sin(math.pi * k), 60 * math.sin(math.pi * k) * (0.7 - k))
    w = TAU * f / loop
    upper = add_pose(LOW, sym({'upperarm.L': (8 * math.sin(w), 0, 0), 'chest': (3 * math.sin(w), 0, 0), 'head': (-4 * math.sin(w), 0, 0), 'tasF': (-14 + 10 * math.sin(w + 1), 0, 0), 'tas.L': (12 + 8 * math.sin(w + 1), 0, 0)}))
    return add_pose(build(upper, (5 * math.sin(w + 0.6), 0, -0.06 + 0.045 * math.cos(w)), feet, (22, 0)), tail_wave(f, loop, 7))


CROUCH = {n: (0, 0, 0) for n in FEET}
AIR_UP = {'F.L': (0.02, 0.34, 30), 'F.R': (0.06, 0.28, 30), 'H.L': (0.4, 0.05, 55), 'H.R': (0.46, 0.08, 55)}
AIR_DOWN = {'F.L': (-0.3, 0.1, -14), 'F.R': (-0.26, 0.14, -14), 'H.L': (-0.12, 0.24, -6), 'H.R': (-0.08, 0.28, -6)}


def attacks(arm):
    # 衝撞預備（44 格）：後退蓄力、壓低、右前腳刨地兩次
    paw = lambda y, z: {'F.R': (y, z, 30 * (z > 0))}
    bake(arm, 'WindCharge', 22, timeline([
        (0, STAND, (0, 0, 0), {}, (0, 0)), (5, LOW, (6, 0.12, -0.1), paw(-0.12, 0.16), (20, 0)), (8, LOW, (6, 0.14, -0.11), paw(0.3, 0), (22, 0)),
        (12, LOW, (7, 0.15, -0.12), paw(-0.12, 0.16), (22, 0)), (15, LOW, (7, 0.16, -0.13), paw(0.3, 0), (24, 0)),
        (18, LOW, (7, 0.18, -0.15), {}, (26, 0)), (22, LOW, (8, 0.24, -0.17), {}, (30, 0))]))
    bake(arm, 'Charge', 12, charge)
    # 撞牆暈眩（56 格）：反彈後仰，再搖頭晃腦，最後站穩
    reel = add_pose(DAZED, {'waist': (-34, 0, 0), 'chest': (-30, 0, 0), 'head': (-34, 0, 0)})
    left, right = ({'chest': (0, s * 5, 0), 'neck': (0, s * 6, 0), 'head': (0, s * 12, s * 12)} for s in (1, -1))
    bake(arm, 'Stunned', 28, timeline([
        (0, LOW, (6, -0.05, -0.1), {}, (20, 0)), (2, reel, (-7, 0.14, -0.03), {'F.L': (0, 0.12, 20)}, (30, 0)), (7, add_pose(DAZED, left), (3, 0.05, -0.13), {}, (-6, 0)),
        (13, add_pose(DAZED, right), (3, 0.05, -0.12), {}, (-8, 0)), (19, add_pose(DAZED, left), (3, 0.05, -0.13), {}, (-6, 0)), (28, STAND, (0, 0, 0), {}, (0, 0))], 3))
    # 鯨吞（96 格）：先蓄勢，再張口後仰、雙臂大張；吸氣越久身體越壓低
    strong = add_pose(GULP, sym({'upperarm.L': (0, -10, 0), 'jaw': (6, 0, 0)}))
    bake(arm, 'Inhale', 48, timeline([
        (0, STAND, (0, 0, 0), {}, (0, 0)), (6, GULP, (-4, 0.06, -0.05), {}, (14, 0)), (20, strong, (-4, 0.08, -0.08), {}, (18, 0)),
        (32, GULP, (-5, 0.1, -0.1), {}, (20, 0)), (48, strong, (-6, 0.16, -0.12), {}, (26, 0))], 7, 16))
    # 咬合（14 格）：第 3 格合嘴，正好在判定時間內
    lunge = {'F.L': (-0.22, 0, 0), 'F.R': (-0.1, 0, 0)}
    bake(arm, 'Bite', 14, timeline([
        (0, strong, (-6, 0.16, -0.12), {}, (26, 0)), (2.4, add_pose(SNAP, {'jaw': (40, 0, 0)}), (9, -0.2, -0.12), lunge, (24, 0)),
        (3.4, SNAP, (10, -0.24, -0.14), lunge, (20, 0)), (14, SNAP, (9, -0.2, -0.14), lunge, (6, 0))], 2))
    bake(arm, 'BiteRecover', 28, timeline([
        (0, SNAP, (9, -0.2, -0.14), lunge, (6, 0)), (10, add_pose(SNAP, {'jaw': (10, 0, 0)}), (8, -0.16, -0.13), lunge, (0, 0)),
        (20, scale_pose(SNAP, 0.5), (4, -0.08, -0.07), {'F.L': (-0.1, 0.09, 14)}, (0, 0)), (28, STAND, (0, 0, 0), {}, (0, 0))]))
    # 躍擊：深蹲蓄力（28 格）→ 騰空舉雙拳（約 42 格）→ 砸地（42 格）
    squat = add_pose(LOW, sym({'upperarm.L': (22, -8, 0), 'jaw': (6, 0, 0)}))
    bake(arm, 'WindLeap', 14, timeline([(0, STAND, (0, 0, 0), {}, (0, 0)), (7, squat, (-2, 0.06, -0.24), CROUCH, (-10, 0)), (14, squat, (-4, 0.08, -0.29), CROUCH, (-14, 0))], 2))
    fist = add_pose(RAISE, {'waist': (30, 0, 0), 'chest': (22, 0, 0), 'head': (-30, 0, 0)})
    bake(arm, 'Leap', 21, timeline([(0, squat, (-10, 0.05, -0.12), CROUCH, (-14, 0)), (4, RAISE, (-20, 0, 0), AIR_UP, (-20, 0)), (12, RAISE, (-8, 0, 0), AIR_UP, (10, 0)), (21, fist, (10, 0, 0), AIR_DOWN, (34, 0))], 3))
    bake(arm, 'Land', 21, timeline([
        (0, fist, (10, 0, -0.1), AIR_DOWN, (34, 0)), (1, SLAM, (10, -0.04, -0.3), CROUCH, (30, 0)), (7, SLAM, (9, -0.03, -0.27), CROUCH, (-12, 0)),
        (14, scale_pose(SLAM, 0.6), (5, 0, -0.14), CROUCH, (0, 0)), (21, STAND, (0, 0, 0), {}, (0, 0))], 3))
    # 吐焰：仰頭鼓氣（28 格）→ 三連噴（50 格，第 1、15、29 格各一發）
    cheek = add_pose(GULP, {'waist': (-8, 0, 0), 'chest': (-10, 0, 0), 'head': (-10, 0, 0), 'jaw': (-34, 0, 0)})
    spew = add_pose(SNAP, sym({'upperarm.L': (100, -34, 0), 'forearm.L': (-20, 0, 0), 'jaw': (42, 0, 0), 'waist': (-14, 0, 0), 'chest': (-8, 0, 0), 'head': (12, 0, 0)}))
    ready = add_pose(scale_pose(cheek, 0.5), scale_pose(spew, 0.5))
    bake(arm, 'WindSpit', 14, timeline([(0, STAND, (0, 0, 0), {}, (0, 0)), (9, cheek, (-7, 0.12, -0.04), {}, (16, 0)), (14, cheek, (-9, 0.16, -0.06), {}, (22, 0))], 2))
    keys = [(0, spew, (5, -0.08, -0.08), {}, (18, 0))]
    for start in (0, 7, 14):
        keys += [(start + 1.5, spew, (6, -0.1, -0.08), {}, (18, 0))] + ([(start + 5, ready, (-2, 0.05, -0.05), {}, (18, 0)), (start + 7, spew, (5, -0.08, -0.08), {}, (18, 0))] if start < 14 else [])
    bake(arm, 'Spit', 25, timeline([*keys, (25, STAND, (0, 0, 0), {}, (0, 0))], 2))


def scenes(arm):
    # 登場（170 格）：低伏升起，第 70 格仰天長嘯，再壓回戰鬥姿態
    shake = [(35 + i * 3, add_pose(ROAR, {'head': (0, 0, 5 * (-1) ** i), 'jaw': (3 * (-1) ** i, 0, 0)}), (-5, 0.06, -0.04), {}, (24, 0)) for i in range(9)]
    bake(arm, 'Intro', 85, timeline([(0, scale_pose(LOW, 0.8), (4, 0, -0.16), {}, (0, 0)), (28, scale_pose(LOW, 0.9), (5, 0.04, -0.18), {}, (0, 0)), *shake, (72, STAND, (0, 0, -0.03), {}, (4, 0)), (85, STAND, (0, 0, 0), {}, (0, 0))], 5))
    # 伏誅（160 格）：仰天、前腳跪下、上身垂倒
    kneel = {'F.L': (0.26, 0.05, 48), 'F.R': (0.22, 0.05, 48), 'H.L': (0, 0, 0), 'H.R': (0.05, 0, 0)}
    fallen = add_pose(DAZED, sym({'waist': (22, 0, 0), 'chest': (18, 0, 0), 'head': (26, 0, 6), 'upperarm.L': (-30, -10, 0), 'jaw': (12, 0, 0)}))
    bake(arm, 'Dying', 80, timeline([(0, STAND, (0, 0, 0), {}, (0, 0)), (4, ROAR, (-10, 0.12, -0.02), {}, (30, 0)), (18, add_pose(ROAR, {'head': (-8, 0, 8)}), (-8, 0.12, -0.05), {}, (24, 0)),
                                     (32, DAZED, (10, 0, -0.26), kneel, (0, 0)), (48, fallen, (12, -0.02, -0.34), kneel, (-14, 0)), (80, fallen, (12, -0.02, -0.37), kneel, (-18, 0))], 2, 60))


def build_taotie_actions(arm):
    bake(arm, 'Idle', 60, idle)
    bake(arm, 'Walk', 28, walk)
    attacks(arm)
    scenes(arm)
