"""饕餮的甲冑：胸甲與雲雷紋、背脊甲片、帶眼肩甲（《山海經》的「目在腋下」）、刺護腕、
獸面腰牌與裙甲、脛甲、臀側盾甲、尾甲。鑲邊與紋樣都是貼著曲面的立體浮雕。
"""
import math

from mathutils import Vector

from creature_kit import TAU, frame, key_path, round_poly, smooth, spiral_path, surface_at
from taotie_palette import BRONZE, BRONZE_DARK, FANG, GOLD
from taotie_rig import LEGS, TAIL, arm_points

SIDES = ((1, 'L'), (-1, 'R'))
CY = -0.25  # 人形上身的前後中心


def edge(kit, bone, surf, v, radius=0.013, u0=0.0, u1=1.0, n=20):
    kit.relief(bone, surf, [(u0 + (u1 - u0) * i / n, v) for i in range(n + 1)], radius, GOLD, 0.008, 5, 1)


def cuirass(kit):
    def surf(u, v):
        a = (u - 0.5) * TAU
        front = max(0.0, math.cos(a))
        z = 1.27 + 0.385 * v - 0.07 * front ** 4 * (1 - v)
        k = smooth(1.2, 1.46, z)
        top = smooth(1.52, 1.68, z)
        rx, ry = 0.315 + 0.105 * k - 0.13 * top, 0.21 + 0.04 * k - 0.05 * top
        pec = sum(math.exp(-((a - s * 0.62) / 0.42) ** 2 - ((v - 0.5) / 0.3) ** 2) for s in (1, -1)) * 0.045
        return (math.sin(a) * (rx + pec), CY - math.cos(a) * (ry + pec), z)
    kit.shell('chest', surf, 44, 9, BRONZE, 0.03, closed=True)
    edge(kit, 'chest', surf, 0.02, 0.017, n=44)
    edge(kit, 'chest', surf, 0.95, 0.016, n=40)
    kit.relief('chest', surf, [(0.5, t / 8) for t in range(1, 8)], 0.017, GOLD, 0.01, 6, 1)
    for s, _ in SIDES:
        # 胸前大渦紋、往肩頭延伸的雲氣
        kit.relief('chest', surf, spiral_path(0.5 + s * 0.092, 0.53, 0.05, 1.7, s, start=0 if s > 0 else math.pi, ry=0.24, n=22), 0.0115, GOLD, 0.014, 5, 1)
        kit.relief('chest', surf, [(0.5 + s * 0.02, 0.8), (0.5 + s * 0.09, 0.86), (0.5 + s * 0.15, 0.7), (0.5 + s * 0.165, 0.45), (0.5 + s * 0.12, 0.2), (0.5 + s * 0.03, 0.12)], 0.01, GOLD, 0.014, 5, 3)
        # 背甲：六角牌
        p, n = surface_at(surf, 0.5 + s * 0.41, 0.55)
        n = n if n.y > 0 else -n
        p = p + n * 0.012
        hexa = [(math.cos(k * TAU / 6) * 0.085, math.sin(k * TAU / 6) * 0.1) for k in range(6)]
        kit.slab('chest', round_poly(hexa, 2), 0.022, frame(p, n), BRONZE, GOLD, 0.2, 0.01)
    # 領口高甲：護住後頸
    def collar(u, v):
        a = 0.95 + u * (TAU - 1.9)
        return (math.sin(a) * (0.25 + 0.03 * v), CY - 0.01 - math.cos(a) * (0.18 + 0.03 * v), 1.62 + v * 0.13 * (0.35 + 0.65 * smooth(1.0, 2.6, min(a, TAU - a))))
    kit.shell('chest', collar, 22, 3, BRONZE_DARK, 0.026)
    edge(kit, 'chest', collar, 0.97, 0.013, n=22)
    for k in range(6):  # 上身背脊的重疊甲片
        z = 1.68 - k * 0.115
        y = CY + 0.225 + 0.025 * smooth(1.2, 1.5, z)
        w = 0.105 - abs(k - 2) * 0.006
        m = frame((0, y, z), (0, 1, 0.28))
        kit.slab('chest' if z > 1.24 else 'waist', round_poly([(-w, 0.06), (w, 0.06), (w * 0.9, -0.03), (0, -0.1), (-w * 0.9, -0.03)], 3), 0.032, m, BRONZE, GOLD, 0.17, 0.014,
                 warp=lambda v: Vector((v.x, v.y, v.z - v.x * v.x * 2)))
        kit.tube('chest' if z > 1.24 else 'waist', [(0, y + 0.03, z - 0.03), (0, y + 0.08, z - 0.03), (0, y + 0.115, z + 0.01)], [0.026, 0.017, 0], BRONZE_DARK, 6, 2)


def belt(kit):
    def ring(u, v):
        a = (u - 0.5) * TAU
        return (math.sin(a) * (0.285 - 0.01 * v), CY - math.cos(a) * (0.215 - 0.01 * v), 0.93 + 0.12 * v)
    kit.shell('pelvis', ring, 36, 2, BRONZE_DARK, 0.03, closed=True)
    for v in (0.05, 0.95):
        edge(kit, 'pelvis', ring, v, 0.013, n=36)
    for k in range(16):
        kit.relief('pelvis', ring, key_path((k + 0.5) / 16, 0.5, 0.036, 0.5), 0.006, GOLD, 0.014, 5, 1)
    # 獸面腰牌：小饕餮
    c = Vector((0, -0.475, 0.965))
    kit.blob('pelvis', c, (0.115, 0.05, 0.105), BRONZE, 22, 14, sculpt=[
        *[((s * 0.55, -1, 0.15), 0.3, -0.2, '#0c1512') for s, _ in SIDES], *[((s * 0.5, -1, 0.65), 0.35, 0.16, None) for s, _ in SIDES],
        ((0, -1, -0.55), 0.42, -0.22, '#0c0a08')])
    for s, side in SIDES:
        kit.blob('pelvis', c + Vector((0.05 * s, -0.045, 0.02)), (0.02, 0.012, 0.013), '#ffc030', 9, 6, mat='Eye')
        kit.tube('pelvis', [c + Vector(p) for p in ((0.02 * s, -0.055, 0.045), (0.06 * s, -0.055, 0.065), (0.11 * s, -0.03, 0.075), (0.13 * s, -0.02, 0.12), (0.1 * s, -0.02, 0.145))], [0.014, 0.018, 0.016, 0.012, 0], GOLD, 7, 3)
        m = frame(c + Vector((0.095 * s, -0.035, -0.03)), (0.5 * s, -1, 0))
        kit.line('pelvis', m, spiral_path(0, 0, 0.033, 1.4, s, n=14), 0.004, 0.0075, GOLD)
        kit.tube('pelvis', [c + Vector((0.04 * s, -0.045, -0.035)), c + Vector((0.042 * s, -0.055, -0.08))], [0.011, 0], FANG, 6, 1)
    kit.blob('pelvis', c + Vector((0, -0.055, -0.005)), (0.024, 0.02, 0.018), GOLD, 9, 6)


def tassets(kit):
    # 正面三層人字甲
    for k in range(3):
        z = 0.86 - k * 0.095
        w = 0.112 - k * 0.012
        m = frame((0, -0.475 - 0.012 * (2 - k), z), (0, -1, 0.12))
        kit.slab('tasF', round_poly([(-w, 0.08), (w, 0.08), (w * 0.95, -0.02), (0, -0.115), (-w * 0.95, -0.02)], 3), 0.03, m, BRONZE, GOLD, 0.17, 0.01)
        kit.line('tasF', m, [(-w * 0.55, 0.03), (0, -0.045), (w * 0.55, 0.03)], 0.03, 0.007, GOLD)
    # 左右與後側：兩排方甲，甲面刻回紋
    for s, side in SIDES:
        for row in range(2):
            for a in (0.72, 1.3, 1.9):
                z = 0.85 - row * 0.15
                r = 0.03 + row * 0.045
                n = Vector((math.sin(a) * s, -math.cos(a), 0.28))
                p = Vector((math.sin(a) * (0.29 + r) * s, CY - math.cos(a) * (0.215 + r), z))
                m = frame(p, n)
                kit.slab('tas.' + side, round_poly([(-0.082, 0.085), (0.082, 0.085), (0.092, -0.08), (-0.092, -0.08)], 3), 0.03, m, BRONZE, GOLD, 0.16, 0.0)
                kit.line('tas.' + side, m, key_path(0, 0, 0.085 * s, 0.085), 0.02, 0.0075, GOLD)


def pauldron(kit, s, side):
    bone = 'shoulder.' + side
    c = Vector((0.475 * s, CY, 1.5))
    axis = Vector((0.72 * s, -0.12, 0.68)).normalized()
    m = frame((0, 0, 0), axis, (0, -1, 0)).to_3x3()  # 本地 Y 朝前

    def dome(u, v):
        a = u * TAU
        th = 0.05 + v * 1.42
        d = m @ Vector((math.sin(th) * math.cos(a), math.sin(th) * math.sin(a), math.cos(th)))
        return c + Vector((d.x * 0.225, d.y * 0.25, d.z * 0.235))
    kit.shell(bone, dome, 34, 8, BRONZE, 0.028, closed=True)
    edge(kit, bone, dome, 0.98, 0.02, n=40)
    edge(kit, bone, dome, 0.78, 0.009, n=40)
    # 肩上之目：朝前外側。金色眼瞼、雲氣眉
    p, n = surface_at(dome, 0.25, 0.52)
    if n.dot(p - c) < 0:
        n = -n
    e = frame(p, n)
    kit.blob(bone, e @ Vector((0, 0, 0.0)), (0.066, 0.06, 0.05), '#0c1512', 14, 9)
    kit.blob('sEye.' + side, e @ Vector((0, 0, 0.04)), (0.034, 0.03, 0.032), '#ffc030', 12, 8, mat='Eye')
    lids = [(math.cos(k * TAU / 14) * 0.066, math.sin(k * TAU / 14) * 0.047) for k in range(15)]
    kit.line(bone, e, lids, 0.022, 0.014, GOLD)
    kit.line(bone, e, [(-0.1, 0.035), (-0.05, 0.082), (0.02, 0.085), (0.085, 0.05), (0.12, 0.075)], 0.012, 0.014, GOLD)
    for u, v, d in ((0.08, 0.5, 1), (0.42, 0.5, -1), (0.62, 0.45, 1), (0.88, 0.45, -1)):
        kit.relief(bone, dome, spiral_path(u, v, 0.055, 1.5, d, ry=0.17, n=16), 0.0095, GOLD, 0.013, 5, 1)
    # 肩上彎刺
    top = c + Vector((0.09 * s, 0.02, 0.2))
    kit.tube(bone, [top, top + Vector((0.05 * s, 0.0, 0.12)), top + Vector((0.07 * s, 0.0, 0.23)), top + Vector((0.035 * s, -0.01, 0.34))], [0.066, 0.055, 0.032, 0], BRONZE, 9, 4)
    kit.tube(bone, [top + Vector((0.0, 0, 0.0)), top + Vector((0.012 * s, 0, 0.028))], [0.076, 0.07], GOLD, 10, 1)
    kit.tube(bone, [c + Vector((0.2 * s, 0.08, 0.1)), c + Vector((0.27 * s, 0.1, 0.17)), c + Vector((0.28 * s, 0.11, 0.26))], [0.045, 0.028, 0], BRONZE_DARK, 7, 3)
    # 上臂兩層護片
    S, E, _w, _h = arm_points(s)
    for k in range(2):
        def lame(u, v, k=k):
            a = (u - 0.5) * 3.7
            q = S.lerp(E, 0.36 + 0.24 * k + 0.32 * v)
            r = 0.185 - 0.018 * k + 0.014 * v
            return (q.x + math.cos(a) * r * s, q.y + math.sin(a) * r, q.z + 0.03 - 0.03 * math.cos(a))
        kit.shell('upperarm.' + side, lame, 16, 2, BRONZE, 0.024)
        edge(kit, 'upperarm.' + side, lame, 0.95, 0.013, n=16)



def bracer(kit, s, side):
    _s, E, W, H = arm_points(s)
    bone = 'forearm.' + side
    d = (W - E).normalized()
    m = frame((0, 0, 0), d, (s, 0, 0)).to_3x3()  # 本地 Y 朝外側

    def tube(u, v):
        a = u * TAU
        r = 0.145 - 0.035 * v + 0.02 * smooth(0.75, 1, v) + 0.012 * smooth(0.25, 0, v)
        return E.lerp(W, 0.12 + 0.86 * v) + m @ Vector((math.cos(a) * r, math.sin(a) * r, 0))
    kit.shell(bone, tube, 22, 5, BRONZE, 0.024, closed=True)
    for v in (0.03, 0.97):
        edge(kit, bone, tube, v, 0.016, n=24)
    for u, turn in ((0.25, 1), (0.0, -1), (0.5, 1)):
        kit.relief(bone, tube, spiral_path(u, 0.52, 0.085, 1.6, turn, ry=0.26, n=18), 0.009, GOLD, 0.011, 5, 1)
    for k, (t, l) in enumerate(((0.12, 0.23), (0.45, 0.17), (0.74, 0.12))):  # 外側三根逆刺
        base = E.lerp(W, t) + Vector((0.12 * s, 0.03, 0))
        kit.tube(bone, [base, base + Vector((0.06 * s, 0.025, l * 0.35)), base + Vector((0.075 * s, 0.03, l))], [0.05, 0.034, 0], BRONZE_DARK, 7, 3, (1, 0.8))
    kit.slab('hand.' + side, round_poly([(-0.075, 0.07), (0.075, 0.07), (0.07, -0.05), (0, -0.085), (-0.07, -0.05)], 2), 0.028, frame(W.lerp(H, 0.42) + Vector((0.075 * s, 0, 0)), (s, 0, 0.1)), BRONZE, GOLD, 0.18, 0.015)


def greaves(kit, name, s, side):
    hip, knee, ankle = (Vector((p[0] * s, p[1], p[2])) for p in LEGS[name])
    bone = 'shin%s.%s' % (name, side)
    front = name == 'F'

    def tube(u, v):
        a = (u - 0.5) * TAU
        r = 0.148 - 0.028 * v + 0.022 * smooth(0.8, 1, v)
        q = knee.lerp(ankle, 0.1 + 0.8 * v)
        peak = 0.07 * max(0.0, math.cos(a)) ** 6 * (1 - v)  # 前緣往上尖起，護住膝蓋
        return (q.x + math.sin(a) * r, q.y - math.cos(a) * r, q.z + peak)
    kit.shell(bone, tube, 22, 5, BRONZE, 0.024, closed=True)
    for v in (0.03, 0.97):
        edge(kit, bone, tube, v, 0.015, n=24)
    for k in (1, -1):
        kit.relief(bone, tube, spiral_path(0.5 + k * 0.1, 0.5, 0.07, 1.5, k, ry=0.24, n=16), 0.009, GOLD, 0.011, 5, 1)
    y = 0.13 if front else 0.12
    kit.tube(bone, [knee + Vector((0.02 * s, y - 0.02, -0.02)), knee + Vector((0.03 * s, y + 0.05, 0.03)), knee + Vector((0.03 * s, y + 0.06, 0.13))], [0.045, 0.03, 0], BRONZE_DARK, 7, 3)


def rump_plate(kit, s, side):
    """臀側盾甲：大片雲雷紋，遠看就認得出來"""
    hip = Vector((0.2 * s, 0.7, 0.86))
    m = frame(hip + Vector((0.155 * s, -0.03, -0.05)), (s, 0, 0.12))
    outline = [(-0.02, 0.21), (0.12, 0.18), (0.185, 0.06), (0.15, -0.1), (0.05, -0.23), (-0.08, -0.2), (-0.16, -0.06), (-0.15, 0.1)]
    if s < 0:
        outline = [(-x, y) for x, y in outline]
    kit.slab('thighH.' + side, round_poly(outline, 3), 0.045, m, BRONZE, GOLD, 0.13, 0.03, warp=lambda v: Vector((v.x, v.y, v.z - v.x * v.x * 1.3 - v.y * v.y * 0.6)))
    for cy, r, turn in ((0.065, 0.08, 1), (-0.075, 0.06, -1)):
        kit.line('thighH.' + side, m, spiral_path(0.0, cy, r, 1.8, turn * s, start=1.57, n=22), 0.052 - 0.01 * (cy < 0), 0.011, GOLD)


def back_scutes(kit):
    """獸軀背脊：一片壓一片的鞍形甲"""
    for i in range(7):
        y0 = 0.02 + i * 0.135
        half = 1.15 - 0.03 * i
        rx, rz = 0.265 - 0.012 * abs(i - 3), 0.255 - 0.006 * abs(i - 3)
        bone = 'pelvis' if i == 0 else 'rump'

        def saddle(u, v, y0=y0, half=half, rx=rx, rz=rz):
            a = (u - 0.5) * 2 * half
            k = 1 + 0.12 * v
            return (math.sin(a) * rx * k, y0 + 0.17 * v + 0.05 * math.cos(a) * v, 0.895 + math.cos(a) * rz * k + 0.012)
        kit.shell(bone, saddle, 16, 3, BRONZE, 0.026)
        edge(kit, bone, saddle, 0.96, 0.013, n=16)
        top = Vector((0, y0 + 0.16, 1.175))
        kit.tube(bone, [top, top + Vector((0, 0.045, 0.06)), top + Vector((0, 0.1, 0.115))], [0.04, 0.026, 0], BRONZE_DARK, 7, 2)


def tail_scutes(kit):
    pts = [Vector(p) for p in TAIL]
    radii = [0.15, 0.14, 0.125, 0.11, 0.095, 0.08, 0.062, 0.045]
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        d = (b - a).normalized()
        up = Vector((1, 0, 0)).cross(d)
        up = up if up.z > 0 or d.z > 0.7 else -up
        if i >= 6:
            up = Vector((0, -d.z, d.y)) if d.y > 0 else up
        for half in (0, 1):
            t0 = half * 0.5
            r = radii[i] * (1.14 - 0.06 * half)

            def ring(u, v, a=a, b=b, d=d, up=up, r=r, t0=t0):
                g = (u - 0.5) * 2.9
                k = 1 + 0.13 * v
                return a.lerp(b, t0 + 0.62 * v) + (Vector((1, 0, 0)) * math.sin(g) + up * math.cos(g)) * r * k
            kit.shell('tail%d' % (i + 1), ring, 10, 1, BRONZE, 0.016)
            edge(kit, 'tail%d' % (i + 1), ring, 0.95, 0.008, n=10)
        p = a.lerp(b, 0.55) + up * radii[i] * 1.1
        kit.tube('tail%d' % (i + 1), [p, p + up * radii[i] * 0.5 + d * 0.02, p + up * radii[i] * 0.95 + d * 0.07], [radii[i] * 0.32, radii[i] * 0.2, 0], BRONZE_DARK, 6, 2)
    # 尾尖：分岔的青銅鉤
    tip = pts[-1]
    for x, y, z, l in ((0, -0.05, 0.16, 0.03), (0.06, 0.05, 0.1, 0.025), (-0.06, 0.05, 0.1, 0.025), (0, 0.1, 0.05, 0.022)):
        kit.tube('tail8', [tip + Vector((0, 0, -0.05)), tip + Vector((x * 0.6, y * 0.3 + 0.02, z * 0.5)), tip + Vector((x, y, z))], [0.03, l, 0], BRONZE, 7, 3)


def build_armor(kit):
    cuirass(kit)
    belt(kit)
    tassets(kit)
    back_scutes(kit)
    tail_scutes(kit)
    for s, side in SIDES:
        pauldron(kit, s, side)
        bracer(kit, s, side)
        greaves(kit, 'F', s, side)
        greaves(kit, 'H', s, side)
        rump_plate(kit, s, side)
