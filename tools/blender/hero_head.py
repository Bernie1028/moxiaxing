"""主角的頭：有顴骨、凹頰、方下顎與眉骨的成年男子臉型、耳、短髮，以及壓到眉上的草編斗笠。

頭是一張可計算的曲面 head_point(角度, 高度)；頭髮與五官貼圖用的「臉皮」都從同一張曲面往外浮，
所以永遠貼合。五官本身是遊戲裡畫的表情貼圖（src/render3d/chars/heroFace.js）。
"""
import math
import random

import bpy
from mathutils import Vector

from creature_kit import catmull, mix, rgb, smooth
from hero_palette import CLOTH, HAIR, ROPE, SIDES, SKIN, SKIN_DARK, STRAW, STRAW_DARK, register, tooth

CHIN, CROWN = 0.985, 1.362
# (高度, 半寬, 前深, 後深)：下巴窄、下顎角方、顴骨最寬、頭頂收
PROFILE = [
    (0.985, 0.034, 0.090, 0.015), (1.003, 0.062, 0.110, 0.045), (1.035, 0.092, 0.114, 0.072), (1.075, 0.106, 0.114, 0.092),
    (1.12, 0.117, 0.117, 0.112), (1.165, 0.12, 0.119, 0.126), (1.215, 0.121, 0.117, 0.134), (1.27, 0.113, 0.104, 0.128),
    (1.32, 0.084, 0.076, 0.098), (1.35, 0.046, 0.042, 0.055), (1.362, 0.001, 0.001, 0.001),
]
ROWS = catmull(PROFILE, 6)
# 臉部起伏：(角度, 高度, 角度範圍, 高度範圍, 凸起量)，左右對稱
RELIEF = [
    (0.34, 1.186, 0.34, 0.016, 0.010),   # 眉骨
    (0.42, 1.146, 0.24, 0.020, -0.009),  # 眼窩
    (0.86, 1.112, 0.28, 0.018, 0.008),   # 顴骨
    (0.84, 1.056, 0.32, 0.026, -0.011),  # 凹頰
    (1.25, 1.032, 0.26, 0.020, 0.008),   # 下顎角
    (0.0, 1.006, 0.30, 0.018, 0.009),    # 下巴
    (0.0, 1.047, 0.26, 0.010, 0.004),    # 嘴
]
FACE_YAW, FACE_Z = 1.0, (1.0, 1.22)  # 臉皮範圍；heroFace.js 的版面以此換算


def section(z):
    for a, b in zip(ROWS, ROWS[1:]):
        if a[0] <= z <= b[0]:
            k = (z - a[0]) / max(1e-6, b[0] - a[0])
            return a.lerp(b, k)
    return ROWS[0] if z < ROWS[0][0] else ROWS[-1]


def head_point(a, z, lift=0.0):
    """a：0 為正前方、正值往角色左側（+X）"""
    _z, w, front, back = section(z)
    s, c = math.sin(a), math.cos(a)
    p = 2.7 if z < 1.2 else 2.2
    depth = front if c > 0 else back
    r = (abs(s / w) ** p + abs(c / depth) ** p) ** (-1 / p)
    side = abs(math.atan2(s, c))
    for ra, rz, da, dz, h in RELIEF:
        r += h * math.exp(-((side - ra) / da) ** 2 - ((z - rz) / dz) ** 2)
    r += lift
    return Vector((s * r, -c * r, z))


def skull_color(p, t):
    c = mix(rgb(SKIN), rgb(SKIN_DARK), smooth(1.165, 1.215, p.z) * 0.8)  # 斗笠投在額頭上的影子
    side = abs(math.atan2(p.x, -p.y))
    hollow = math.exp(-((side - 0.9) / 0.3) ** 2 - ((p.z - 1.055) / 0.028) ** 2)
    stubble = smooth(1.05, 1.005, p.z) * 0.45
    return mix(c, rgb(SKIN_DARK), max(hollow * 0.6, stubble))


def grid(kit, surf, nu, nv, color, closed):
    """單面曲面（頭）"""
    cols = nu if closed else nu + 1
    verts, colors, faces = [], [], []
    for j in range(nv + 1):
        for i in range(cols):
            p = surf(i / nu, j / nv)
            verts.append(p)
            colors.append(color(p, j / nv))
    for j in range(nv):
        for i in range(nu):
            a, b = j * cols + i, j * cols + (i + 1) % cols
            faces.append((a, b, b + cols, a + cols))
    kit.add('head', verts, faces, colors, surface='skin')


def skull(kit):
    grid(kit, lambda u, v: head_point(u * math.tau, CHIN + v * (CROWN - CHIN)), 44, 34, skull_color, True)
    kit.add('head', [head_point(i / 44 * math.tau, CHIN) for i in range(44)], [tuple(range(44))[::-1]], [rgb(SKIN_DARK)] * 44, surface='skin')
    nose(kit)
    for side, _s in SIDES:
        kit.blob('head', (0.119 * side, 0.016, 1.118), (0.014, 0.024, 0.036), skull_color, seg=10, rings=7)
        kit.blob('head', (0.128 * side, 0.010, 1.120), (0.006, 0.013, 0.021), SKIN_DARK, seg=8, rings=5)


def nose(kit):
    """挺直的稜角鼻樑：側面剪影靠它"""
    half = [(0.010, -0.112, 1.172), (0.0105, -0.136, 1.118), (0.013, -0.149, 1.096), (0.022, -0.120, 1.088), (0.018, -0.108, 1.130)]
    verts = [Vector(p) for p in half] + [Vector((-x, y, z)) for x, y, z in half] + [Vector((0, -0.112, 1.080))]
    faces = [(0, 5, 6, 1), (1, 6, 7, 2), (0, 1, 4), (1, 2, 3, 4), (5, 9, 6), (6, 9, 8, 7), (2, 7, 10), (2, 10, 3), (7, 8, 10)]
    lit, dark = rgb('#b67c54'), rgb('#8a563a')
    kit.add('head', verts, faces, [lit, lit, lit, dark, dark] * 2 + [dark], surface='skin')


def face_decal(arm, nu=20, nv=20):
    """五官貼圖用的臉皮：比頭面高一點點，展開成 0～1 的貼圖座標"""
    verts, uvs, faces = [], [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            u, v = i / nu, j / nv
            verts.append(head_point((u * 2 - 1) * FACE_YAW, FACE_Z[0] + v * (FACE_Z[1] - FACE_Z[0]), 0.0025))
            uvs.append((u, v))
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i
            faces.append((a, a + 1, a + nu + 2, a + nu + 1))
    me = bpy.data.meshes.new('Face')
    me.from_pydata(verts, [], faces)
    layer = me.uv_layers.new(name='UV')
    for loop in me.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.materials.append(bpy.data.materials.new('Face'))
    obj = bpy.data.objects.new('Face', me)
    bpy.context.collection.objects.link(obj)
    obj.vertex_groups.new(name='head').add(range(len(verts)), 1.0, 'REPLACE')
    obj.parent = arm
    obj.modifiers.new('Armature', 'ARMATURE').object = arm


def hair(kit):
    """兩鬢到後腦的短髮，髮際線不齊；幾束亂髮從斗笠底下露出來"""
    start = 1.12

    def cap(u, v):
        a = start + u * (math.tau - 2 * start)
        back = smooth(1.35, 2.3, min(a, math.tau - a))
        low = 1.105 - 0.06 * back - 0.022 * tooth(u, 2, 13)
        return head_point(a, low + v * (1.33 - low), 0.009 + 0.006 * abs(math.sin(a * 9)) * (1 - v))

    kit.shell('head', cap, 44, 6, HAIR, thick=0.008)
    rnd = random.Random(5)
    for k in range(9):  # 後頸與側後方的亂髮
        a = 1.75 + k * (math.tau - 3.5) / 8
        p = head_point(a, 1.10, 0.004)
        out = Vector((p.x, p.y, 0)).normalized()
        n = 0.075 + rnd.random() * 0.035
        kit.tube('head', [p, p + out * 0.014 + Vector((0, 0, -n * 0.5)), p + out * (0.012 + rnd.random() * 0.03) + Vector((0, 0, -n))],
                 [0.017, 0.013, 0], HAIR, seg=5, sub=2, flat=(1, 0.6))
    for side, _s in SIDES:  # 耳前的鬢髮
        kit.tube('head', [head_point(1.02 * side, 1.2, 0.006), head_point(1.07 * side, 1.13, 0.009), head_point(1.0 * side, 1.055, 0.007)],
                 [0.014, 0.012, 0], HAIR, seg=5, sub=2, flat=(1, 0.6))
    for a, low in ((-0.62, 1.158), (-0.2, 1.182), (0.5, 1.166)):  # 額前散落的幾絲
        kit.tube('head', [head_point(a * 0.8, 1.245, 0.006), head_point(a, 1.21, 0.014), head_point(a * 1.12, low, 0.01)],
                 [0.012, 0.010, 0], HAIR, seg=5, sub=2, flat=(1, 0.6))


HAT_R, HAT_RIM, HAT_TOP = 0.35, 1.232, 1.452
HAT_PITCH = math.radians(5)  # 前緣略抬，眼神才不會被完全遮住
HAT_PIVOT = Vector((0, 0.012, 1.25))


def hat_point(r, a, z):
    p = Vector((math.sin(a) * r, -math.cos(a) * r, z)) + Vector((0, 0.012, 0)) - HAT_PIVOT
    c, s = math.cos(HAT_PITCH), math.sin(HAT_PITCH)
    return HAT_PIVOT + Vector((p.x, p.y * c + p.z * s, p.z * c - p.y * s))


def hat_surface(u, v):
    """v：0 尖頂、1 帽緣；錐面微凹，帽緣撕得參差"""
    a = u * math.tau
    ragged = (0.02 * tooth(u, 1, 17) + 0.012 * math.sin(a * 3)) * smooth(0.8, 1, v)
    r = 0.004 + (HAT_R - ragged) * v
    z = HAT_TOP - (HAT_TOP - HAT_RIM) * (max(v, 0) ** 0.88) + 0.0035 * math.cos(a * 28) * smooth(0.1, 0.5, v)
    return hat_point(r, a, z)


def straw_color(p, t):
    a = math.atan2(p.x, -p.y)
    weave = 0.5 + 0.5 * math.cos(a * 28)
    ring = smooth(0.6, 1.0, abs(math.sin(t * 26)))
    c = mix(rgb(STRAW), rgb('#94703a'), 0.45 * weave + 0.3 * ring)
    return mix(c, rgb(STRAW_DARK), smooth(0.86, 1.0, t) * 0.6)


register('skin', skull_color)
register('straw', straw_color)


def straw_hat(kit):
    kit.shell('head', hat_surface, 68, 9, straw_color, thick=0.011, closed=True)
    # 帽內的箍圈緊貼著頭，從側面與低角度看，斗笠是「戴著」而不是蓋在上面
    kit.shell('head', lambda u, v: head_point(u * math.tau, 1.236 + v * 0.045, 0.016), 36, 2, STRAW_DARK, thick=0.012, closed=True)
    for v in (0.36, 0.7):
        ring = [hat_surface(k / 40, v) + Vector((0, 0, 0.006)) for k in range(41)]
        kit.tube('head', ring, [0.006, 0.006], ROPE, seg=5, sub=1)
    rnd = random.Random(3)
    for k in range(15):  # 帽緣岔出的草莖
        u = (k + rnd.random() * 0.7) / 15
        a, b = hat_surface(u, 0.9), hat_surface(u + rnd.uniform(-0.01, 0.01), 1.0)
        kit.tube('head', [a, b + (b - a) * rnd.uniform(0.2, 0.75) + Vector((0, 0, -0.01))], [0.005, 0.001], STRAW, seg=4, sub=1)
    chin_cord(kit)


def chin_cord(kit):
    """帽繩：從帽內貼著臉頰繞到下巴打結，垂下兩截；帽緣另掛兩條破布"""
    knot = head_point(0, 0.99, 0.004) + Vector((0, 0.02, -0.012))
    for side, _s in SIDES:
        kit.tube('head', [head_point(1.38 * side, 1.225, 0.018), head_point(1.33 * side, 1.12, 0.012), head_point(1.22 * side, 1.035, 0.008),
                          head_point(0.75 * side, 0.996, 0.006), knot], [0.0062, 0.0062, 0.0062, 0.0062, 0.0062], ROPE, seg=5, sub=3)
        kit.tube('head', [knot, knot + Vector((0.012 * side, -0.012, -0.03)), knot + Vector((0.016 * side, -0.012, -0.068))], [0.006, 0.006, 0.003], ROPE, seg=5, sub=2)
        rim = hat_surface(0.5 + 0.2 * side, 0.97)
        kit.tube('head', [rim, rim + Vector((0.004 * side, 0.004, -0.05)), rim + Vector((0.012 * side, 0.012, -0.105 - 0.02 * side))],
                 [0.011, 0.012, 0.004], CLOTH, seg=4, sub=2, flat=(1, 0.25), up=(0, -1, 0))
    kit.blob('head', knot, (0.011, 0.009, 0.009), ROPE, seg=8, rings=5)


def build_head(kit):
    skull(kit)
    hair(kit)
    straw_hat(kit)
