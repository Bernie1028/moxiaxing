"""主角的身體與衣著：寬肩收腰的軀幹、交領、破邊短袖、結實的手臂與手、燈籠褲、綁腿、草鞋、兩層破下擺。
所有部件依骨頭權重蒙皮；關節附近做平滑過渡。"""
import math

from mathutils import Vector

from creature_kit import catmull, flip, mix, rgb, smooth
from hero_palette import (CLOTH, INNER, LAPEL, LEATHER, PANTS, ROBE_DARK, ROPE, SIDES, SKIN_DARK, robe_color, skin_color, tooth, wraps)

# 軀幹截面 (x, y, 高度, 半寬, 半厚)：胸肩寬、腰收緊，截面偏方
TORSO = [
    (0, 0, 0.55, 0.13, 0.095), (0, 0, 0.63, 0.122, 0.09), (0, -0.003, 0.72, 0.146, 0.103), (0, -0.006, 0.81, 0.178, 0.117),
    (0, 0, 0.875, 0.186, 0.106), (0, 0.006, 0.915, 0.142, 0.084), (0, 0.01, 0.945, 0.082, 0.068),
]
TORSO_ROWS = catmull(TORSO, 5)
POWER = 2.9


def torso_weight(p):
    k = smooth(0.6, 0.72, p[2])
    return {'hips': 1 - k, 'spine': k}


def chest(x, z, lift=0.0, back=False):
    """軀幹表面上的點（依左右位置與高度），給領口、背繩等貼著身體的東西用"""
    row = TORSO_ROWS[-1]
    for a, b in zip(TORSO_ROWS, TORSO_ROWS[1:]):
        if a[2] <= z <= b[2]:
            row = a.lerp(b, (z - a[2]) / max(1e-6, b[2] - a[2]))
            break
    k = max(0.0, 1 - abs(x / row[3]) ** POWER) ** (1 / POWER)
    return Vector((x, row[1] + (1 if back else -1) * (row[4] * k + lift), z))


def torso(kit):
    kit.loft(torso_weight, TORSO, robe_color, seg=36, power=POWER, sub=5)
    kit.tube('neck', [(0, 0.016, 0.9), (0, 0.012, 0.97), (0, 0.008, 1.05)], [0.062, 0.056, 0.056], (SKIN_DARK, '#8f5d40'), seg=14, sub=2)
    # 領口：米白裡衣疊成 V 字，中間露出胸口的皮膚
    def neckline(half, low, lift):
        rows = [low + (0.94 - low) * k / 5 for k in range(6)]
        verts = [chest(half * k / 5 * side, z, lift) for k, z in enumerate(rows) for side in (-1, 1)]
        return verts, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(5)]

    for half, low, lift, color in ((0.066, 0.77, 0.004, INNER), (0.036, 0.845, 0.009, SKIN_DARK)):
        verts, faces = neckline(half, low, lift)
        kit.add('spine', verts, faces, [rgb(color)] * len(verts), surface=color)
    # 交領：角色左襟壓右襟，一路斜到腰
    for side, low, lift in ((-1, (0.05, 0.72), 0.006), (1, (-0.085, 0.655), 0.012)):
        pts = [Vector((0.062 * side, 0.035, 0.972)), Vector((0.07 * side, -0.042, 0.95)), chest(0.055 * side, 0.89, lift),
               chest(0.02 * side, 0.81, lift), chest(*low, lift)]
        kit.tube(torso_weight, pts, [0.021, 0.022, 0.023, 0.022, 0.02], (LAPEL, '#3f485a'), seg=6, sub=4, flat=(1, 0.38), up=(0, -1, 0.25))
    kit.tube('spine', [(0.062, 0.035, 0.972), (0, 0.075, 0.98), (-0.062, 0.035, 0.972)], [0.021] * 3, LAPEL, seg=6, sub=4, flat=(1, 0.4), up=(0, 1, 0.3))


def limb_weight(joint, upper, lower, axis, width=0.045):
    """關節兩側平滑過渡：沿 axis 方向過了 joint 就換到下一根骨頭"""
    j, d = Vector(joint), Vector(axis).normalized()

    def weight(p):
        k = smooth(-width, width, (Vector(p) - j).dot(d))
        return {upper: 1 - k, lower: k}
    return weight


def arm(kit, side, s):
    shoulder, elbow, wrist = (flip(p, side) for p in ((0.19, 0, 0.872), (0.285, 0.01, 0.73), (0.325, -0.015, 0.575)))
    upper, fore = 'upperarm.' + s, 'forearm.' + s
    w = limb_weight(elbow, upper, fore, Vector(wrist) - Vector(shoulder))
    bicep = flip((0.246, -0.002, 0.795), side)
    mid = flip((0.302, 0.004, 0.68), side)
    kit.tube(w, [shoulder, bicep, elbow, mid, wrist], [0.055, 0.056, 0.043, 0.049, 0.032], skin_color, seg=12, sub=4)
    sleeve(kit, side, s, Vector(shoulder), Vector(elbow))
    hand(kit, side, s)


def sleeve(kit, side, s, shoulder, elbow):
    """短袖蓋到上臂中段，袖口撕破；肩頭另疊一片翹起的破布，讓肩線有稜角"""
    d = (elbow - shoulder).normalized()
    x = d.cross(Vector((0, 1, 0))).normalized()
    y = x.cross(d)

    def weight(p):
        k = smooth(-0.045, 0.05, (Vector(p) - shoulder).dot(d))
        return {'spine': 1 - k, 'upperarm.' + s: k}

    def tube(u, v):
        a = u * math.tau
        length = -0.05 + v * 0.172 - (0.034 * tooth(u, 3 + side, 7) if v > 0.9 else 0)
        r = 0.05 + 0.033 * smooth(0, 0.35, v) + 0.012 * v + 0.004 * math.cos(a * 6) * v
        return shoulder + d * length + x * (math.cos(a) * r) + y * (math.sin(a) * r)

    def flap(u, v):
        a = (u - 0.5) * 2.5  # 以肩頭上方為中心
        r = 0.088 + 0.02 * v
        length = -0.055 + v * 0.115 - (0.03 * tooth(u, 6 + side, 5) if v > 0.9 else 0)
        up = x if x.z > 0 else -x
        return shoulder + d * length + up * (math.cos(a) * r) + y * (math.sin(a) * r) + Vector((0.012 * side * v, 0, 0.006))

    kit.shell(weight, tube, 35, 6, robe_color, thick=0.008, closed=True)
    kit.shell(weight, flap, 20, 4, lambda p, t: mix(robe_color(p, t), rgb(LAPEL), 0.35), thick=0.009)


def hand(kit, side, s):
    """半握的手：手背、四指、拇指分開，不再是一顆球"""
    bone = 'hand.' + s
    at = lambda x, y, z: Vector(flip((x, y, z), side))
    kit.tube(bone, [at(0.323, -0.013, 0.585), at(0.331, -0.02, 0.55), at(0.337, -0.026, 0.515)], [0.03, 0.036, 0.036], skin_color, seg=8, sub=2, flat=(0.72, 1.05), up=(0, 1, 0))
    for k in range(4):
        y = -0.056 + k * 0.021
        kit.tube(bone, [at(0.343, y, 0.522), at(0.35, y - 0.003, 0.492), at(0.332, y - 0.005, 0.472), at(0.316, y - 0.004, 0.484)],
                 [0.0125, 0.0125, 0.011, 0.008], skin_color, seg=6, sub=2)
    kit.tube(bone, [at(0.322, -0.045, 0.548), at(0.314, -0.07, 0.52), at(0.318, -0.072, 0.49)], [0.014, 0.0125, 0.008], skin_color, seg=6, sub=2)


def forearm_gear(kit):
    """左前臂皮護腕（扣帶、纏布襯底）、右前臂整段纏布"""
    lw, rw = 'forearm.L', 'forearm.R'
    a, b = Vector((0.291, 0.007, 0.708)), Vector((0.324, -0.014, 0.582))
    wraps(kit, lw, a, b, (0.055, 0.041), CLOTH, 5, seed=1)
    kit.tube(lw, [a.lerp(b, 0.2), a.lerp(b, 0.55), a.lerp(b, 0.95)], [0.062, 0.056, 0.047], LEATHER, seg=10, sub=2)
    for t in (0.32, 0.78):
        kit.tube(lw, [a.lerp(b, t - 0.05), a.lerp(b, t + 0.05)], [0.064 - t * 0.014] * 2, '#38251a', seg=10, sub=1)
    ra, rb = (Vector(flip(p, -1)) for p in (a, b))
    wraps(kit, rw, ra, rb, (0.056, 0.042), CLOTH, 7, seed=4)
    kit.tube(rw, [ra.lerp(rb, 0.9), rb + Vector((-0.02, 0.03, -0.03)), rb + Vector((-0.012, 0.05, -0.075))], [0.012, 0.013, 0.004], CLOTH, seg=4, sub=2, flat=(1, 0.3))


def leg(kit, side, s):
    at = lambda x, y, z: Vector(flip((x, y, z), side))
    thigh, shin, foot = 'thigh.' + s, 'shin.' + s, 'foot.' + s
    knee = at(0.11, -0.02, 0.33)
    w = limb_weight(knee, thigh, shin, (0, 0, -1), 0.05)

    def pants_weight(p):
        k = smooth(0.5, 0.58, p[2])  # 大腿根跟著骨盆
        return {'hips': k, **{b: v * (1 - k) for b, v in w(p).items()}}

    # 燈籠褲：大腿合身、膝下最鼓，再被綁腿收緊
    kit.tube(pants_weight, [at(0.068, 0, 0.6), at(0.088, 0, 0.5), at(0.104, -0.012, 0.4), at(0.114, -0.02, 0.32), at(0.115, -0.008, 0.255), at(0.112, 0, 0.225)],
             [0.075, 0.09, 0.09, 0.095, 0.092, 0.052], PANTS, seg=14, sub=4, flat=(0.92, 1.0))

    def frill(u, v):  # 綁腿上緣翻出的破布
        a = u * math.tau
        r = 0.058 + 0.024 * v
        return at(0.112, 0, 0.245) + Vector((math.cos(a) * r, math.sin(a) * r, -v * 0.05 - (0.028 * tooth(u, side, 6) if v > 0.9 else 0)))

    kit.shell(shin, frill, 24, 3, CLOTH, thick=0.007, closed=True)
    kit.tube(shin, [at(0.112, 0, 0.247), at(0.112, 0, 0.232)], [0.063, 0.063], ROPE, seg=12, sub=1)
    wraps(kit, shin, at(0.112, 0, 0.21), at(0.112, 0, 0.075), (0.055, 0.044), CLOTH, 6, seed=2 + side)
    sandal(kit, at, foot)


def sandal(kit, at, foot):
    kit.tube(foot, [at(0.112, 0.028, 0.044), at(0.112, -0.02, 0.05), at(0.113, -0.075, 0.046), at(0.115, -0.125, 0.038)],
             [0.034, 0.04, 0.043, 0.036], skin_color, seg=10, sub=3, flat=(1, 0.72))
    for k in range(4):  # 腳趾
        kit.blob(foot, at(0.09 + k * 0.0165, -0.146 + k * 0.006, 0.027), (0.0095, 0.017, 0.011), skin_color, seg=7, rings=5)

    def sole(u, v):
        a = u * math.tau
        y = math.sin(a) * 0.112
        return at(0.114, -0.055, 0.004 + 0.018 * v) + Vector((math.cos(a) * (0.049 - 0.012 * (y / 0.112)), y, 0))

    kit.shell(foot, sole, 20, 1, '#5b4229', thick=0.012, closed=True)
    rim = [sole(k / 20, 1) for k in range(20)]
    kit.add(foot, rim, [tuple(range(20))], [rgb('#8d6b41')] * 20, surface='straw')
    kit.add(foot, [sole(k / 20, 0) for k in range(20)], [tuple(range(20))[::-1]], [rgb('#5b4229')] * 20, surface='straw')  # 鞋底
    for y0, y1 in ((-0.015, -0.1), (-0.1, -0.035)):  # 交叉的鞋帶
        kit.tube(foot, [at(0.068, y0, 0.022), at(0.092, (y0 * 2 + y1) / 3, 0.088 + y0 * 0.15), at(0.132, (y0 + y1 * 2) / 3, 0.086 + y1 * 0.15), at(0.157, y1, 0.022)],
                 [0.0075] * 4, ROPE, seg=5, sub=3)


def skirt_weight(p):
    """下擺跟著大腿擺動：越低跟得越多，左右各跟自己那條腿"""
    k = smooth(0.58, 0.36, p[2]) * 0.8
    left = smooth(-0.07, 0.07, p[0])
    return {'hips': 1 - k, 'thigh.L': k * left, 'thigh.R': k * (1 - left)}


def skirt(kit):
    """兩層破下擺：內層長、前方開衩；外層短、更破。下緣都是長短不一的撕裂尖角"""
    def layer(top, low, gap, r0, r1, seed, teeth, depth):
        def surf(u, v):
            a = -math.pi / 2 + gap + u * (math.tau - 2 * gap)
            z = top + (low - top) * v
            r = r0 + (r1 - r0) * v + 0.007 * math.cos(a * 9 + seed) * smooth(0.1, 0.9, v)
            if v > 0.7:
                z += depth * (0.5 - tooth(u, seed, teeth)) * smooth(0.7, 1, v)
            return Vector((math.cos(a) * r, math.sin(a) * r * 0.8, z))
        return surf

    inner = lambda p, t: mix(robe_color(p, t), rgb(ROBE_DARK), 0.4)
    kit.shell(skirt_weight, layer(0.62, 0.33, 0.24, 0.128, 0.205, 1, 9, 0.11), 72, 8, inner, thick=0.009)
    kit.shell(skirt_weight, layer(0.63, 0.47, 0.5, 0.139, 0.192, 4, 8, 0.08), 64, 6, robe_color, thick=0.009)
    # 前襟：交領一路垂下來的淺色長條，邊緣也破了
    pts = [chest(-0.03, 0.62, 0.02), Vector((-0.036, -0.148, 0.5)), Vector((-0.045, -0.168, 0.4)), Vector((-0.05, -0.172, 0.315))]
    kit.tube(skirt_weight, pts, [0.03, 0.033, 0.034, 0.012], (LAPEL, '#3a4152'), seg=6, sub=4, flat=(1, 0.2), up=(0, -1, 0))


def build_body(kit):
    torso(kit)
    for side, s in SIDES:
        arm(kit, side, s)
        leg(kit, side, s)
    forearm_gear(kit)
    skirt(kit)
