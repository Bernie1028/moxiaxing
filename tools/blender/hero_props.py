"""主角的配件：朱紅腰帶與麻繩、腰包、斜背繩、背後的環首大刀，以及出招時拿在手上的刀。
手上的刀（Sword）與背後的刀柄（BackHilt）各自是一個網格，遊戲裡依是否出招切換顯示。"""
import math

from mathutils import Vector

from creature_kit import mix, rgb, smooth
from hero_body import chest, skirt_weight, torso_weight
from hero_palette import CLOTH, LEATHER, ROPE, SASH, STEEL, wraps


def ellipse(z, rx, ry, n=28, tilt=0.0):
    return [Vector((math.cos(k / n * math.tau) * rx, math.sin(k / n * math.tau) * ry, z + tilt * math.cos(k / n * math.tau))) for k in range(n + 1)]


def belt(kit):
    for z, tilt, r in ((0.662, 0.004, 0.017), (0.638, -0.005, 0.019), (0.614, 0.003, 0.017)):  # 纏了三圈的布腰帶
        kit.tube(torso_weight, ellipse(z, 0.131, 0.098, tilt=tilt), [r, r], SASH, seg=6, sub=1, flat=(0.75, 1), up=(0, 0, 1))
    kit.tube('hips', ellipse(0.592, 0.146, 0.112, tilt=-0.012), [0.0075, 0.0075], ROPE, seg=5, sub=1)
    kit.blob('hips', (0.052, -0.118, 0.638), (0.03, 0.018, 0.024), SASH, seg=10, rings=6)
    for x, low, w in ((0.045, 0.41, 0.024), (0.078, 0.45, 0.02)):  # 垂下的帶尾
        kit.tube(skirt_weight, [(0.052, -0.125, 0.64), (x, -0.158, 0.56), (x + 0.008, -0.182, 0.48), (x + 0.014, -0.186, low)], [0.014, w, w, w * 0.55],
                 SASH, seg=5, sub=3, flat=(1, 0.22), up=(0, -1, 0))
    kit.tube(skirt_weight, [(-0.012, -0.122, 0.6), (-0.004, -0.165, 0.52), (0.0, -0.186, 0.43)], [0.012, 0.015, 0.006], CLOTH, seg=5, sub=3, flat=(1, 0.25), up=(0, -1, 0))
    # 皮腰包：方身、蓋片、扣繩
    kit.loft('hips', [(-0.15, -0.07, 0.505, 0.03, 0.022), (-0.15, -0.072, 0.53, 0.038, 0.029), (-0.148, -0.068, 0.585, 0.033, 0.024)], LEATHER, seg=16, power=3.5, sub=2)
    kit.loft('hips', [(-0.15, -0.076, 0.55, 0.039, 0.029), (-0.148, -0.072, 0.592, 0.037, 0.028)], '#6e4a31', seg=16, power=3.5, sub=1)


def strap(kit):
    """背刀的麻繩：右肩斜到左腰，前後各一段，胸前打結"""
    line = [(-0.13, 0.898), (-0.085, 0.845), (-0.02, 0.785), (0.05, 0.725), (0.115, 0.665)]
    front = [chest(x, z, 0.019) for x, z in line]
    back = [chest(x, z, 0.012, True) for x, z in line]
    over = [front[0], Vector((-0.137, -0.03, 0.932)), Vector((-0.137, 0.04, 0.93)), back[0]]
    for pts in (front, back, over):
        kit.tube(torso_weight, pts, [0.0095] * len(pts), ROPE, seg=6, sub=4)
    knot = chest(-0.085, 0.845, 0.024)
    kit.blob('spine', knot, (0.016, 0.012, 0.016), ROPE, seg=8, rings=5)
    for dx in (-0.012, 0.01):
        kit.tube('spine', [knot, knot + Vector((dx, -0.006, -0.04)), knot + Vector((dx * 1.8, -0.002, -0.075))], [0.006, 0.006, 0.002], ROPE, seg=4, sub=2)


def ring_points(center, x, y, r, n=14):
    return [center + x * (math.cos(k / n * math.tau) * r) + y * (math.sin(k / n * math.tau) * r) for k in range(n + 1)]


def back_sword(kit):
    """環首大刀：寬刀鞘從左腰斜到右肩後，刀柄從右肩外側探出、避開斗笠"""
    low, high = Vector((0.225, 0.165, 0.37)), Vector((-0.2, 0.142, 0.9))
    d = (high - low).normalized()
    out = Vector((0, 1, 0))
    wide = d.cross(out).normalized()
    kit.tube('spine', [low, low + d * 0.09, high], [0.026, 0.05, 0.043], LEATHER, seg=8, sub=3, flat=(1, 0.42), up=out)
    kit.tube('spine', [low - d * 0.055 + wide * 0.018, low + d * 0.03], [0.002, 0.034], STEEL, seg=6, sub=2, flat=(1, 0.2), up=out)  # 破鞘露出的刀尖
    for t in (0.24, 0.55, 0.86):
        a = low.lerp(high, t)
        wraps(kit, 'spine', a - d * 0.03, a + d * 0.03, (0.052, 0.05), ROPE, 3, flat=(1, 0.52), seed=t * 9, up=out)
    hilt(kit, 'spine', high, d, out, wide, 'BackHilt')


def hilt(kit, bone, base, d, flat_axis, wide, mat):
    """刀柄：方護手、纏布柄、環首、兩條布穗"""
    kit.tube(bone, [base, base + d * 0.022], [0.06, 0.056], STEEL, seg=8, sub=1, flat=(1, 0.5), up=flat_axis, mat=mat)
    top = base + d * 0.215
    wraps(kit, bone, base + d * 0.022, top, (0.021, 0.019), CLOTH, 7, mat=mat)
    c = top + d * 0.03
    kit.tube(bone, ring_points(c, d, wide, 0.03), [0.0075, 0.0075], STEEL, seg=6, sub=1, mat=mat)
    drop = Vector((0, 0, -1)) if abs(d.z) > 0.3 else -d
    for k in (0.014, -0.012):
        kit.tube(bone, [top, top + wide * k * 2 + drop * 0.05, top + wide * k * 2.6 + drop * (0.12 + k)], [0.008, 0.011, 0.003], CLOTH, seg=4, sub=2, flat=(1, 0.3), mat=mat)


def blade_color(p, t):
    edge = smooth(-0.004, -0.03, p.z - GRIP.z - 0.004)  # 刀刃在下緣，比刀背亮
    return mix(rgb('#8d97a3'), rgb('#f1f5fa'), edge)


GRIP = Vector((-0.337, -0.045, 0.497))


def hand_sword(kit):
    """手上的大刀：沿 -Y（前方）伸出，刀身往前漸寬、刀尖上挑"""
    d, up = Vector((0, -1, 0)), Vector((0, 0, 1))
    base = GRIP + d * 0.075
    kit.tube('hand.R', [base, base + d * 0.02], [0.055, 0.052], STEEL, seg=8, sub=1, flat=(0.45, 1), up=up, mat='Sword')
    wraps(kit, 'hand.R', base, GRIP - d * 0.105, (0.019, 0.018), CLOTH, 7, mat='Sword')
    kit.tube('hand.R', ring_points(GRIP - d * 0.135, d, up, 0.03), [0.0075, 0.0075], STEEL, seg=6, sub=1, mat='Sword')
    # 刀身截面：刀背厚、刀刃薄
    spine_line = [(0.02, 0.024), (0.3, 0.026), (0.55, 0.034), (0.68, 0.052), (0.735, 0.066)]
    edge_line = [(0.02, -0.026), (0.3, -0.034), (0.55, -0.044), (0.67, -0.03), (0.735, 0.062)]
    verts, faces = [], []
    for (y0, z0), (y1, z1) in zip(spine_line, edge_line):
        a, b = base + d * y0 + up * z0, base + d * y1 + up * z1
        mid = a.lerp(b, 0.35)
        verts += [a, mid + Vector((0.0085, 0, 0)), b, mid - Vector((0.0085, 0, 0))]
    for i in range(len(spine_line) - 1):
        for k in range(4):
            p, q = i * 4 + k, i * 4 + (k + 1) % 4
            faces.append((p, q, q + 4, p + 4))
    faces += [(3, 2, 1, 0), tuple(len(verts) - 4 + k for k in range(4))]
    kit.add('hand.R', verts, faces, [blade_color(p, 0) for p in verts], 'Sword', surface='metal')


def build_props(kit):
    belt(kit)
    strap(kit)
    back_sword(kit)
    hand_sword(kit)
