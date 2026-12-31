"""魔王窮奇的動作。單次動作的長度＝遊戲裡該狀態的格數 ÷ 2（30 fps），關鍵時刻對準 js/bosses/qiongqi.js：
登場第 104 格落地、118 格怒吼；風刃在每輪第 1 格射出。循環動作由遊戲端決定播放速度。
在地上時腿用反向運動學，身體起伏腳仍踩著地；在空中則直接給角度。
"""
import math

from creature_kit import add_pose, bake, scale_pose, smooth, sym
from qiongqi_rig import BEND, LEGS, PIVOT

TAU = math.tau
FEET = ('F.L', 'F.R', 'H.L', 'H.R')


def rot(v, deg):
    a = math.radians(deg)
    return (v[0] * math.cos(a) - v[1] * math.sin(a), v[0] * math.sin(a) + v[1] * math.cos(a))


def wrap(a):
    return (a + 180) % 360 - 180


def leg_ik(name, root, foot):
    """root＝(前傾角, 前後, 上下)；foot＝(腳的前後, 上下)"""
    pitch, ry, rz = root
    top, mid, low = (p[1:] for p in LEGS[name[0]])
    h = rot((top[0] - PIVOT[1], top[1] - PIVOT[2]), pitch)
    h = (h[0] + PIVOT[1] + ry, h[1] + PIVOT[2] + rz)
    dy, dz = low[0] + foot[0] - h[0], low[1] + foot[1] - h[1]
    l1, l2 = math.dist(top, mid), math.dist(mid, low)
    dist = max(abs(l1 - l2) + 0.02, min(l1 + l2 - 0.002, math.hypot(dy, dz)))
    aim, bend = math.atan2(dz, dy), BEND[name[0]]
    b1 = math.acos((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist))
    b2 = math.acos((l2 * l2 + dist * dist - l1 * l1) / (2 * l2 * dist))
    thigh = wrap(math.degrees(aim + bend * b1 - math.atan2(mid[1] - top[1], mid[0] - top[0])))
    shin = wrap(math.degrees(aim - bend * b2 - math.atan2(low[1] - mid[1], low[0] - mid[0])))
    return {'thigh' + name: (thigh - pitch, 0, 0), 'shin' + name: (shin - thigh, 0, 0), 'foot' + name: (-shin, 0, 0)}


def ground(upper, root=(0, 0, 0), feet=None):
    out = add_pose(upper, {'root': (root[0], 0, 0, 0, root[1], root[2])})
    for n in FEET:
        out = add_pose(out, leg_ik(n, root, (feet or {}).get(n, (0, 0))))
    return out


def air(upper, pitch, lift=0.0, tuck=1.0):
    """空中：後腿收起、前爪往前探。tuck 0＝垂下準備落地，1＝收緊"""
    legs = sym({'thighF.L': (-34 * tuck, 0, 0), 'shinF.L': (-30 * tuck, 0, 0), 'footF.L': (38 * tuck, 0, 0),
                'thighH.L': (30 * tuck, 0, 0), 'shinH.L': (34 * tuck, 0, 0), 'footH.L': (30 * tuck, 0, 0)})
    return add_pose(upper, legs, {'root': (pitch, 0, 0, 0, 0, lift)})


def wings(drop, back=0.0, curl=0.0):
    """drop 往下壓幾度（0＝高舉）、back 往後收、curl 外段多彎幾度"""
    return sym({'wing1.L': (-back, drop, 0), 'wing2.L': (-back * 0.4, curl, 0), 'wing3.L': (0, curl * 0.8, 0)})


def tail(lift, f=0, loop=30, amp=9):
    return {'tail%d' % (i + 1): (lift * (0.6 + 0.1 * i), 0, amp * math.sin(TAU * f / loop - i * 0.6)) for i in range(7)}


def face(jaw, head=0.0, neck=0.0, turn=0.0):
    return {'jaw': (jaw, 0, 0), 'head': (head, 0, turn), 'neck': (neck, 0, turn * 0.6)}


def timeline(keys, solve=ground):
    """keys：[(格, 上身姿勢, root)]"""
    def at(f):
        for a, b in zip(keys, keys[1:]):
            if f <= b[0]:
                k = smooth(a[0], b[0], f)
                break
        else:
            a = b = keys[-1]
            k = 1
        upper = add_pose(scale_pose(a[1], 1 - k), scale_pose(b[1], k), tail(0, f))
        return solve(upper, tuple(x + (y - x) * k for x, y in zip(a[2], b[2])))
    return at


# ---------- 地上的姿勢：低頭弓肩，張口對著人 ----------
PROWL = (add_pose(face(17, 2, 12), wings(16, 12, 6), {'chest': (3, 0, 0)}), (4, 0, -0.12))
ROAR = (add_pose(face(40, -20, -6), wings(-6, -10, -8), {'chest': (-6, 0, 0)}, tail(-7, amp=0)), (-5, 0, -0.02))
CROUCH = (add_pose(face(6, 14, 16), wings(48, 24, 16), {'chest': (8, 0, 0)}), (8, 0, -0.42))
SPRAWL = (add_pose(face(20, 20, 34, 9), wings(82, 26, 22), {'chest': (8, 0, 0)}, tail(14, amp=0)), (3, 0, -0.68))


def idle(f):
    w = math.sin(TAU * f / 60)
    v = math.sin(TAU * f / 60 - 0.8)
    upper = add_pose(PROWL[0], {'chest': (1.6 * w, 0, 0), 'neck': (2 * v, 0, 0), 'head': (-1.5 * v, 0, 5 * math.sin(TAU * f / 60 + 0.5)), 'jaw': (4 * v, 0, 0)}, wings(4 * w, 0, 5 * v), tail(0, f, 60, 11))
    return ground(upper, (4, 0, -0.12 + 0.025 * w))


def fly(f):
    a = TAU * f / 20
    beat = 34 - 44 * math.cos(a)
    return air(add_pose(face(20, -4, 6), wings(beat, 4, -26 * math.sin(a)), tail(-4, f, 20)), 2 + 3 * math.sin(a), 0.12 * math.cos(a))


def glide(f):
    return air(add_pose(face(16, 2, 8), wings(34 + 3 * math.sin(TAU * f / 20), -4, 6), tail(-3, f, 20)), -8, 0, 0.25)


def swoop(f):
    s = math.sin(TAU * f / 10)
    return add_pose(air(add_pose(face(42, -14, 2), wings(30 + 4 * s, 34, 8), tail(-9, f, 10, 5)), 6, -0.25, 1.0), sym({'thighF.L': (-34, 0, 0), 'shinF.L': (16, 0, 0)}))


def wreck(f):
    return add_pose(swoop(f), {'root': (20, 0, 0, 0, 0, 0.25), 'head': (-12, 0, 0)})


def fall(f):
    a = TAU * f / 12
    legs = {'thighF.L': (-30 + 16 * math.sin(a), 0, 0), 'thighF.R': (-30 - 16 * math.sin(a), 0, 0), 'thighH.L': (-20 - 14 * math.sin(a), 0, 0), 'thighH.R': (-20 + 14 * math.sin(a), 0, 0)}
    return add_pose(air(add_pose(face(36, -24, -10, 8 * math.sin(a)), wings(-12 + 10 * math.sin(a), -16, -20)), -28, 0.2, 0.3), legs)


def dive_ready(f):
    k = smooth(0, 18, f)
    return air(add_pose(face(10 + 30 * k, -12 * k, 8), wings(20 - 34 * k, 6 - 20 * k, -14 * k), tail(-8 * k, f)), -14 + 34 * k, 0.1 * k)


def blade_ready(f):
    k = smooth(0, 14, f)
    return air(add_pose(face(8 + 14 * k, -8 * k, 4), wings(30 - 42 * k, -26 * k, -16 * k), tail(-6 * k, f)), -16 * k, 0.12 * k, 0.8)


def blade(f):
    """每輪一次：第 0 格雙翼前拍射出風刃，再收回蓄勢"""
    k = smooth(3, 14, f) if f > 3 else 1 - smooth(-1, 2, f)
    return air(add_pose(face(38 - 16 * k, -12, 6), wings(62 - 74 * k, 22 - 48 * k, 26 - 42 * k), tail(-6, f, 15)), 8 - 24 * k, 0.12 * k, 0.8)


def intro(f):
    if f < 46:
        return glide(f) if f > 12 else fly(f)
    keys = [(46, add_pose(face(16, 2, 8), wings(34, -4, 6)), (-8, 0, 0)), (52, *CROUCH), (57, *CROUCH), (62, *ROAR), (77, *ROAR), (85, *PROWL)]
    pose = timeline(keys)(f)
    if 62 <= f <= 77:  # 怒吼時全身震動
        pose = add_pose(pose, {'head': (2.2 * math.sin(f * 2.4), 0, 2 * math.sin(f * 1.9)), 'jaw': (3 * math.sin(f * 2.9), 0, 0)})
    return pose


def stunned(f):
    shake = math.sin(TAU * f / 18) * (1 - smooth(40, 58, f))
    return add_pose(timeline([(0, *CROUCH), (5, *SPRAWL), (46, *SPRAWL), (58, *PROWL)])(f), {'head': (0, 6 * shake, 9 * shake)})


def panting(f):
    breath = math.sin(TAU * f / 13) * (1 - smooth(20, 25, f))
    return add_pose(timeline([(0, *CROUCH), (19, *CROUCH), (25, *PROWL)])(f), {'jaw': (14 + 6 * breath, 0, 0), 'chest': (2.5 * breath, 0, 0)})


SKID_POSE = (add_pose(face(30, -8, 4), wings(12, -14, 4), {'chest': (-4, 0, 0)}), (-9, 0.16, -0.34))
SKID = timeline([(0, *SKID_POSE), (20, *SKID_POSE), (31, *PROWL)])
DYING = timeline([(0, *ROAR), (12, *ROAR), (34, *CROUCH), (48, *SPRAWL), (80, *SPRAWL)])

ACTIONS = [('Idle', 60, idle), ('Fly', 20, fly), ('Glide', 20, glide), ('Swoop', 10, swoop), ('Wreck', 10, wreck), ('Fall', 12, fall), ('DiveReady', 24, dive_ready), ('BladeReady', 18, blade_ready),
           ('Blade', 15, blade), ('Intro', 85, intro), ('Stunned', 58, stunned), ('Rest', 25, panting), ('Skid', 31, SKID), ('Dying', 80, DYING)]


def build_qiongqi_actions(arm):
    for name, frames, fn in ACTIONS:
        bake(arm, name, frames, fn)
