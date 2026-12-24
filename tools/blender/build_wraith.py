"""產生墨魘模型 assets/models/wraith.glb。用法（專案根目錄）：npm run model:wraith

依設定圖：裂紋骷髏鬼面、一對血角、外翻獠牙、披散長髮、撕裂的墨色長袍（下擺轉血紅再化成墨煙）、
敞開的胸口露出肋骨、白骨前臂與彎勾利爪。飄浮、沒有腳。約 3 頭身。
"""
import math
import os
import random
import sys

import bpy
from mathutils import Euler, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from creature_kit import Kit, TAU, build_rig, export, flip, mirrored, mix, mottled, reset_pose, rgb, smooth  # noqa: E402
from wraith_actions import build_wraith_actions  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'assets', 'models', 'wraith.glb')
SIDES = ((1, 'L'), (-1, 'R'))
RND = random.Random(11)
HEAD = Vector((0, -0.04, 1.14))

BONES = mirrored({
    'root': ((0, 0, 0.4), (0, 0, 0.5), None),
    'hips': ((0, 0, 0.5), (0, 0, 0.6), 'root'),
    'spine': ((0, 0, 0.6), (0, 0, 0.88), 'hips'),
    'head': ((0, 0, 0.93), (0, -0.02, 1.3), 'spine'),
    'jaw': ((0, -0.02, 1.05), (0, -0.2, 0.98), 'head'),
    'eye.L': ((0.078, -0.215, 1.16), (0.078, -0.26, 1.16), 'head'),
    'hairB1': ((0, 0.12, 1.2), (0, 0.2, 1.0), 'head'),
    'hairB2': ((0, 0.2, 1.0), (0, 0.24, 0.72), 'hairB1'),
    'hair.L': ((0.17, 0.02, 1.16), (0.21, 0.03, 0.85), 'head'),
    'upperarm.L': ((0.2, 0, 0.85), (0.33, 0.01, 0.68), 'spine'),
    'forearm.L': ((0.33, 0.01, 0.68), (0.41, -0.07, 0.47), 'upperarm.L'),
    'sleeve.L': ((0.36, 0.03, 0.62), (0.42, 0.08, 0.36), 'forearm.L'),
    'hand.L': ((0.41, -0.07, 0.47), (0.43, -0.1, 0.38), 'forearm.L'),
    'claw.L': ((0.43, -0.1, 0.38), (0.43, -0.13, 0.28), 'hand.L'),
    'skirtF1': ((0, -0.1, 0.5), (0, -0.16, 0.28), 'hips'),
    'skirtF2': ((0, -0.16, 0.28), (0, -0.18, 0.02), 'skirtF1'),
    'skirtB1': ((0, 0.1, 0.5), (0, 0.18, 0.28), 'hips'),
    'skirtB2': ((0, 0.18, 0.28), (0, 0.24, 0.02), 'skirtB1'),
    'skirt1.L': ((0.13, 0, 0.5), (0.22, 0.02, 0.28), 'hips'),
    'skirt2.L': ((0.22, 0.02, 0.28), (0.27, 0.04, 0.02), 'skirt1.L'),
})

BONE = mottled('#ddd0b0', '#94805e', 10, 0.55)
INK = mottled('#241d25', '#5a1b20', 7, 0.55, -0.12)
RED = '#7c1f22'


def robe_color(p, t):
    """長袍：墨黑底、血漬，越往下擺越紅，最末端又化成墨"""
    c = INK(p, t)
    c = mix(c, rgb('#8a2422'), smooth(0.42, 0.16, p.z) * 0.85)
    return mix(c, rgb('#120e14'), smooth(0.12, -0.02, p.z))


def skirt_weight(p):
    """袍擺權重：依方位分給前後左右四條骨鏈，依高度分給上下兩節"""
    a = math.atan2(p.x, -p.y)
    side = {'F': max(0, math.cos(a)), 'B': max(0, -math.cos(a)), 'L': max(0, math.sin(a)), 'R': max(0, -math.sin(a))}
    total = sum(v * v for v in side.values())
    top = smooth(0.52, 0.42, p.z)
    low = smooth(0.36, 0.2, p.z)
    out = {'hips': 1 - top}
    for k, v in side.items():
        w = v * v / total * top
        n1, n2 = ('skirt%s1' % k, 'skirt%s2' % k) if k in 'FB' else ('skirt1.' + k, 'skirt2.' + k)
        out[n1] = w * (1 - low)
        out[n2] = w * low
    return out


def skull(kit):
    sockets = [((s * 0.42, -1, 0.1), 0.4, -0.27, '#0c0405') for s, _ in SIDES]
    kit.blob('head', HEAD, (0.2, 0.19, 0.205), BONE, 34, 22, sculpt=[
        *sockets,
        *[((s * 0.45, -1, 0.42), 0.34, 0.11, None) for s, _ in SIDES],      # 眉骨
        *[((s * 0.75, -1, -0.32), 0.34, 0.1, None) for s, _ in SIDES],      # 顴骨
        *[((s * 1, -0.5, 0.05), 0.35, -0.09, '#a08a68') for s, _ in SIDES],  # 太陽穴凹陷
        ((0, -1, -0.3), 0.2, -0.2, '#0c0405'),                          # 鼻孔
        ((0, -1, 0.05), 0.12, 0.05, None),
    ])
    for s, side in SIDES:
        kit.blob('eye.' + side, (0.077 * s, -0.163, HEAD.z + 0.012), (0.037, 0.024, 0.033), '#ff3a22', 10, 7, mat='Glow')
    for s, _ in SIDES:  # 鼻孔
        kit.tube('head', [(0.004 * s, -0.232, 1.105), (0.018 * s, -0.226, 1.06)], [0.006, 0.013], '#0c0405', 6, 1)
    # 上顎骨與上排牙
    kit.loft('head', [(0, -0.12, 0.985, 0.075, 0.075), (0, -0.125, 1.03, 0.095, 0.085), (0, -0.11, 1.08, 0.1, 0.08)], BONE, 18, 2.4, 2)
    for k in range(7):
        a = (k - 3) * 0.3
        x, y = math.sin(a) * 0.072, -0.12 - math.cos(a) * 0.075
        kit.tube('head', [(x, y, 0.995), (x * 1.02, y - 0.004, 0.955)], [0.013, 0.007], ('#e8dcc0', '#c8b48c'), 5, 1)
    # 下顎：U 形骨，帶一排下牙與外翻的大獠牙
    pts = [(-0.125, 0.0, 1.05), (-0.115, -0.05, 0.96), (-0.075, -0.15, 0.925), (0, -0.195, 0.915), (0.075, -0.15, 0.925), (0.115, -0.05, 0.96), (0.125, 0.0, 1.05)]
    kit.tube('jaw', pts, [0.02, 0.03, 0.032, 0.034, 0.032, 0.03, 0.02], BONE, 8, 3, (1, 1))
    for k in range(6):
        a = (k - 2.5) * 0.32
        x, y = math.sin(a) * 0.075, -0.115 - math.cos(a) * 0.075
        kit.tube('jaw', [(x, y, 0.93), (x, y, 0.972)], [0.012, 0.004], '#e0d2b0', 5, 1)
    for s, _ in SIDES:
        kit.tube('jaw', [(0.085 * s, -0.145, 0.93), (0.12 * s, -0.19, 0.95), (0.125 * s, -0.2, 1.0), (0.11 * s, -0.195, 1.045)],
                 [0.022, 0.02, 0.013, 0], ('#d8c69c', '#f4ead0'), 7, 3)
    # 口腔暗部
    kit.blob('head', (0, -0.09, 0.975), (0.075, 0.07, 0.045), '#2a0a0c', 12, 7)
    # 頭骨裂紋
    for path in (((0.03, 1.33), (0.015, 1.29), (0.04, 1.26), (0.02, 1.225)), ((-0.1, 1.29), (-0.075, 1.26), (-0.085, 1.235)), ((0.13, 1.11), (0.115, 1.08), (0.13, 1.06))):
        line = []
        for x, z in path:
            k = max(0.0, 1 - (x / 0.2) ** 2 - ((z - HEAD.z) / 0.205) ** 2)
            line.append((x, HEAD.y - 0.192 * math.sqrt(k), z))
        kit.tube('head', line, [0.004, 0.004], '#3a2a20', 4, 1)


def horns_and_ears(kit):
    for s, _ in SIDES:
        path = [(0.105 * s, -0.08, 1.28), (0.165 * s, -0.11, 1.36), (0.185 * s, -0.1, 1.46), (0.155 * s, -0.07, 1.57)]
        kit.tube('head', path, [0.05, 0.043, 0.028, 0], lambda p, t: mix(rgb('#8a5a48'), rgb('#5e1518'), smooth(0.1, 0.7, t)), 9, 5)
        for k in range(3):  # 角根的環紋
            t = 0.2 + k * 0.28
            a, b = Vector(path[0]), Vector(path[1])
            c = a.lerp(b, t)
            d = (b - a).normalized()
            kit.tube('head', [c - d * 0.006, c + d * 0.006], [0.052 - k * 0.002] * 2, '#4a2a24', 9, 1)
        kit.tube('head', [(0.17 * s, -0.02, 1.13), (0.24 * s, 0.0, 1.17), (0.33 * s, 0.05, 1.22)], [0.04, 0.034, 0], ('#4a1518', '#7a2a2a'), 6, 3, (0.45, 1), (0, 1, 0))


def hair(kit):
    kit.blob('head', (0, 0.03, 1.17), (0.205, 0.185, 0.2), '#17121a', 20, 12, Euler((-0.45, 0, 0)))
    for k in range(32):
        a = RND.uniform(-1, 1) * 1.75  # 0 為正後方
        lift = RND.random()
        start = Vector((math.sin(a) * 0.185, 0.03 + math.cos(a) * 0.16, 1.17 + 0.16 * lift * (1 - abs(a) / 3)))
        out = Vector((math.sin(a), math.cos(a), 0))
        length = RND.uniform(0.3, 0.6) * (1 - 0.28 * smooth(0.9, 1.75, abs(a)))
        curl = RND.uniform(-0.08, 0.08)
        side = Vector((out.y, -out.x, 0))
        pts = [start - out * 0.03, start + out * 0.075 + Vector((0, 0, -length * 0.18)),
               start + out * 0.09 + side * curl + Vector((0, 0.04, -length * 0.6)), start + out * (0.15 + 0.1 * lift) + side * curl * 2.4 + Vector((0, 0.06, -length))]
        bone = hair_weight(a)
        kit.tube(bone, pts, [0.03, 0.036, 0.024, 0], ('#141017', '#33262c') if k % 4 else ('#241920', '#4a2a2c'), 5, 3, (1, 0.45), tuple(out))
    # 頭頂往後撥的亂髮、額前兩側的髮絲
    for k in range(9):
        x = (k - 4) * 0.04
        kit.tube('head', [(x, -0.06, 1.315 - abs(x) * 0.25), (x * 1.25, 0.05, 1.365 + 0.012 * (k % 3) - abs(x) * 0.3), (x * 1.7, 0.18, 1.32 - abs(x) * 0.3), (x * 2.2, 0.31 + 0.03 * (k % 2), 1.22 + 0.03 * (k % 3))],
                 [0.022, 0.034, 0.024, 0], ('#141017', '#3a2a30'), 5, 3, (1, 0.5))
    for s, side in SIDES:
        for k in range(3):
            kit.tube('hair.' + side, [((0.15 + 0.012 * k) * s, 0.0 + 0.04 * k, 1.27), ((0.205 + 0.01 * k) * s, 0.02 + 0.05 * k, 1.12), ((0.2 + 0.02 * k) * s, 0.01 + 0.05 * k, 0.98), ((0.235 + 0.03 * k) * s, -0.02 + 0.07 * k, 0.85 - 0.03 * k)],
                     [0.018, 0.026, 0.016, 0], ('#141017', '#33262c'), 5, 3, (0.5, 1))


def hair_weight(a):
    def weight(p):
        side = smooth(0.9, 1.5, abs(a))
        k1 = smooth(1.2, 1.05, p.z)
        k2 = smooth(1.02, 0.85, p.z) * (1 - side)
        out = {'head': 1 - k1, 'hairB1': k1 * (1 - side) - k2, 'hairB2': k2}
        out['hair.L' if a > 0 else 'hair.R'] = k1 * side
        return {k: v for k, v in out.items() if v > 0}
    return weight


def chest(kit):
    flesh = mottled('#6a1c22', '#a2424a', 14, 0.6)
    kit.loft('spine', [(0, 0, 0.56, 0.12, 0.085), (0, 0, 0.7, 0.14, 0.1), (0, 0, 0.83, 0.17, 0.105), (0, 0, 0.9, 0.09, 0.075), (0, -0.01, 1.02, 0.065, 0.065)], flesh, 18, 2.3, 3)
    for k in range(4):  # 胸骨兩側的肋骨
        z = 0.875 - k * 0.052
        for s, _ in SIDES:
            kit.tube('spine', [(0.008 * s, -0.112, z), (0.06 * s, -0.116, z + 0.012), (0.115 * s, -0.09, z - 0.012)], [0.011, 0.012, 0.006], ('#d49a90', '#a8505a'), 5, 3)
    kit.tube('spine', [(0, -0.108, 0.89), (0, -0.114, 0.8), (0, -0.108, 0.7)], [0.012, 0.012, 0.008], '#cf9488', 5, 2)
    for k in range(5):  # 頸椎兩側的筋
        kit.tube('spine', [((k - 2) * 0.026, -0.075, 0.9), ((k - 2) * 0.02, -0.075, 1.0)], [0.012, 0.01], '#8a2c34', 5, 1)


def robe(kit):
    def upper(u, v):
        """上身袍：從左襟繞背到右襟，前面留 V 形開口（往上越開）"""
        gap = 0.12 + 0.62 * smooth(0.1, 1, v)
        a = gap + u * (TAU - 2 * gap)
        rx, ry = 0.165 + 0.065 * smooth(0.1, 0.8, v) - 0.07 * smooth(0.85, 1, v), 0.12 + 0.02 * math.sin(v * 3)
        return (math.sin(a) * rx, -math.cos(a) * ry, 0.56 + 0.34 * v + 0.025 * smooth(0.8, 1, v) * abs(math.cos(a)))

    kit.shell('spine', upper, 28, 7, robe_color, 0.016)
    for u in (0.0, 1.0):  # 交領
        kit.relief('spine', upper, [(u, t / 6) for t in range(7)], 0.017, ('#4a3830', '#5c463a'), 0.002, 5, 2)
    # 腰帶：三圈舊布
    for k in range(3):
        kit.tube('hips', [(math.sin(a) * (0.172 + 0.004 * k), -math.cos(a) * 0.13, 0.555 + k * 0.024 + 0.006 * math.sin(a * 2 + k)) for a in (i * TAU / 20 for i in range(21))],
                 [0.017, 0.017], ('#4a3a32', '#5e4a3c'), 5, 1)
    for x, l in ((0.05, 0.2), (0.075, 0.15)):
        kit.tube('skirtF1', [(x, -0.14, 0.56), (x + 0.015, -0.165, 0.5), (x + 0.03, -0.185, 0.56 - l)], [0.018, 0.022, 0.008], ('#5e4a3c', '#3a2c28'), 5, 3, (1, 0.3), (0, 1, 0))

    def hem(a):
        """下擺撕裂的長度：大裂口加小鋸齒"""
        big = 0.5 + 0.5 * math.sin(a * 5 + 0.7)
        small = abs(math.sin(a * 10.5 + 1.3))
        return 0.04 + 0.1 * big + 0.13 * small

    def skirt(u, v):
        a = 0.1 + u * (TAU - 0.2)
        k = max(0.0, v) ** 0.8
        z = 0.57 + (hem(a) - 0.57) * v
        fold = 1 + 0.07 * math.sin(a * 9) * v
        return (math.sin(a) * (0.165 + 0.13 * k) * fold, -math.cos(a) * (0.12 + 0.11 * k) * fold + 0.05 * v * v, z)

    kit.shell(skirt_weight, skirt, 64, 7, robe_color, 0.013)
    # 內層血紅破布：從裂口透出
    def inner(u, v):
        x, y, _z = skirt(u, v)
        a = 0.1 + u * (TAU - 0.2)
        return (x * 0.88, y * 0.88, 0.55 + (hem(a + 0.35) - 0.03 - 0.55) * v)
    kit.shell(skirt_weight, inner, 44, 4, lambda p, t: mix(rgb('#4a1216'), rgb('#9a2a26'), t), 0.01)
    # 腰際短擺：前後各一片撕破的外層
    def peplum(u, v):
        a = 0.5 + u * (TAU - 1.0)
        z = 0.56 - v * (0.13 + 0.09 * abs(math.sin(a * 4.5)))
        return (math.sin(a) * (0.182 + 0.075 * v), -math.cos(a) * (0.138 + 0.07 * v), z)
    kit.shell(skirt_weight, peplum, 40, 3, lambda p, t: mix(INK(p, t), rgb('#3c2a2c'), t * 0.6), 0.012)
    # 末端化成墨煙的長布條，往後飄
    for k in range(15):
        a = k / 15 * TAU + RND.uniform(-0.12, 0.12)
        x, y = math.sin(a) * 0.255, -math.cos(a) * 0.21 + 0.03
        l = RND.uniform(0.16, 0.3)
        sway = RND.uniform(-0.05, 0.05)
        kit.tube(skirt_weight, [(x * 0.9, y * 0.9, 0.27), (x * 1.05, y * 1.05 + 0.01, 0.16), (x * 1.08 + sway, y * 1.1 + 0.07, 0.16 - l * 0.5), (x * 1.1 - sway, y * 1.1 + 0.2, 0.15 - l)],
                 [0.034, 0.036, 0.02, 0], lambda p, t: mix(rgb('#7a2022'), rgb('#100c12'), smooth(0.15, 0.7, t)), 5, 4, (1, 0.35), (math.sin(a), -math.cos(a), 0.2))


def arm(kit, s, side):
    up, fore, slv, hand, claw = ('%s.%s' % (n, side) for n in ('upperarm', 'forearm', 'sleeve', 'hand', 'claw'))
    S, E, W = Vector((0.17 * s, 0, 0.86)), Vector((0.33 * s, 0.01, 0.68)), Vector((0.41 * s, -0.07, 0.47))

    def sleeve(u, v):
        a = u * TAU
        c = S.lerp(E, v / 0.55) if v < 0.55 else E.lerp(W, (v - 0.55) / 0.45 * 0.62)
        r = 0.075 + 0.055 * v
        drop = smooth(0.6, 1, v) * (0.05 + 0.13 * abs(math.sin(a * 3.5)))
        back = 0.5 + 0.5 * math.cos(a)
        return (c.x + math.cos(a) * r * 0.55 * s, c.y + math.sin(a) * r * 0.95 + 0.03 * v, c.z + math.cos(a) * r * 0.75 - drop - 0.02 * back * v)

    def sleeve_weight(p):
        k = smooth(0.2, 0.32, abs(p.x)) if p.z > 0.6 else 1
        low = smooth(0.6, 0.5, p.z)
        return {up: 1 - k, fore: k * (1 - low), slv: k * low}

    def sleeve_color(p, t):
        c = mix(INK(p, t), rgb('#8a2422'), smooth(0.62, 1, t) * 0.9)
        return c

    kit.shell(sleeve_weight, sleeve, 24, 8, sleeve_color, 0.012, closed=True)
    # 肩頭翻起的破布尖
    for k in range(5):
        y = (k - 2) * 0.045
        kit.tube(up, [(0.17 * s, y, 0.9), (0.225 * s, y * 1.3, 0.925), ((0.275 + 0.015 * (k % 2)) * s, y * 1.6, 0.96 - 0.015 * abs(k - 2))], [0.035, 0.026, 0], ('#2a2028', '#7c2422'), 5, 2, (1, 0.4), (s, 0, 1))
    # 尺骨與橈骨
    d = (W - E).normalized()
    side_v = Vector((0.55 * s, 0.8, 0)).normalized()
    for k in (-1, 1):
        off = side_v * 0.017 * k
        kit.tube(fore, [E + off, E.lerp(W, 0.5) + off * 1.5, W + off * 0.9], [0.021, 0.013, 0.018], BONE, 7, 3)
    kit.blob(fore, W, (0.034, 0.032, 0.024), BONE, 10, 6)
    # 掌骨與彎勾長指
    palm = Vector((0.425 * s, -0.095, 0.41))
    kit.blob(hand, palm, (0.032, 0.046, 0.045), BONE, 10, 7)
    for k in range(5):
        thumb = k == 4
        y = -0.045 + k * 0.03 if not thumb else -0.06
        base = palm + Vector((0.004 * s, y * 0.9, -0.03 if not thumb else 0.0))
        bend = -0.07 if not thumb else -0.09
        a1 = base + Vector((0.035 * s, y * 0.7, -0.06)) if not thumb else base + Vector((-0.045 * s, -0.045, -0.02))
        a2 = a1 + Vector((-0.008 * s, bend * 0.35 + y * 0.3, -0.065))
        tip = a2 + Vector((-0.06 * s, bend * 0.45, -0.055))
        kit.tube(hand, [base, a1], [0.013, 0.012], BONE, 6, 1)
        kit.blob(hand, a1, (0.017, 0.017, 0.017), BONE, 7, 5)
        kit.tube(claw, [a1, a2], [0.012, 0.01], BONE, 6, 1)
        kit.blob(claw, a2, (0.014, 0.014, 0.014), '#b89a78', 7, 5)
        kit.tube(claw, [a2, a2.lerp(tip, 0.5) + Vector((0.012 * s, 0, -0.012)), tip], [0.012, 0.009, 0], ('#8a4a3c', '#4a1416'), 6, 3)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30
    kit = Kit({'Paint': '#ffffff', 'Glow': '#ff1a08'})
    skull(kit)
    horns_and_ears(kit)
    hair(kit)
    chest(kit)
    robe(kit)
    for s, side in SIDES:
        arm(kit, s, side)
    rig = build_rig(BONES)
    kit.build(rig)
    build_wraith_actions(rig)
    reset_pose(rig)
    export(OUT)
    print('匯出完成：', OUT, os.path.getsize(OUT), 'bytes')


main()
