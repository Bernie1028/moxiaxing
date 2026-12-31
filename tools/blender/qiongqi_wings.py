"""窮奇的羽翼與尾。尾巴上的火不在模型裡。"""
import math

from mathutils import Vector

from creature_kit import catmull, chain_weight
from qiongqi_palette import PLUME, SPIKE
from qiongqi_rig import TAIL, WING

SIDES = ((1, 'L'), (-1, 'R'))
# 每一層羽毛：（根數, 長度, 半寬, 往外疊的距離, 從手臂的哪一段到哪一段）
LAYERS = ((21, 1.5, 0.105, 0.0, 0.05, 1.0), (17, 0.85, 0.095, 0.035, 0.03, 0.96), (14, 0.45, 0.085, 0.065, 0.0, 0.92))


def feather_dir(s):
    """肩邊的羽毛往後下垂，越靠翼尖越往後上方張開"""
    a = math.radians(-52 + 82 * s)
    return Vector((0.1 * s, math.cos(a), math.sin(a)))


def wing(kit, side, name):
    arm = [Vector((x * side, y, z)) for x, y, z in WING]
    bones = ['wing%d.%s' % (i + 1, name) for i in range(3)]
    weight = chain_weight(arm, bones)
    kit.tube(weight, arm, [0.17, 0.13, 0.095, 0.03], '#2a1510', 11, 5)
    path = catmull(arm, 16)
    for layer, (count, length, width, lift, s0, s1) in enumerate(LAYERS):
        for i in range(count):
            s = s0 + (s1 - s0) * i / (count - 1)
            root = path[round(s * (len(path) - 1))] + Vector((lift * side, 0, 0))
            d = feather_dir(s)
            d.x *= side
            reach = length * (0.62 + 0.5 * math.sin(math.pi * min(1, s * 0.62 + 0.12))) * (0.92 + 0.16 * ((i * 5) % 3) / 2)
            droop = Vector((0.05 * side, 0, -0.12 * reach))
            pts = [root, root + d * reach * 0.45 + Vector((0.03 * side, 0, 0.03)), root + d * reach * 0.8 + droop * 0.4, root + d * reach + droop]
            hold = weight(root)
            kit.tube(lambda p, h=hold: h, pts, [width * 0.5, width, width * 0.85, 0], PLUME, 6, 3, (1, 0.16), (1, 0, 0))
            if layer == 0 and i % 2:  # 主羽尖端還在燒
                kit.tube(lambda p, h=hold: h, [pts[2].lerp(pts[3], 0.45), pts[3] + d * 0.05], [0.028, 0], '#ff6a14', 5, 1, (1, 0.5), (1, 0, 0), mat='Ember')
    for k in range(6):  # 翼骨前緣的倒刺
        p = path[4 + k * 7]
        kit.tube(weight, [p, p + Vector((0.04 * side, -0.12, 0.05)), p + Vector((0.05 * side, -0.17, 0.17))], [0.045, 0.03, 0], SPIKE, 6, 2)


def tail(kit):
    bones = ['tail%d' % (i + 1) for i in range(len(TAIL) - 1)]
    weight = chain_weight(TAIL, bones)
    kit.tube(weight, TAIL, [0.15, 0.125, 0.105, 0.09, 0.08, 0.07, 0.06, 0.04], ('#241009', '#a8431a'), 11, 4)
    path = catmull(TAIL, 6)
    for i in range(2, len(path) - 3, 2):
        p, d = path[i], (path[i + 1] - path[i - 1]).normalized()
        out = Vector((0, d.z, -d.y))  # 尾背
        for s in (-1, 1):
            kit.tube(weight, [p, p + out * 0.09 + d * 0.06 + Vector((0.05 * s, 0, 0)), p + out * 0.16 + d * 0.2 + Vector((0.06 * s, 0, 0))], [0.05, 0.036, 0], SPIKE, 6, 2)
    for s in (-1, 1):  # 外半截燒得透紅，火焰由遊戲端即時算出（src/render3d/chars/qiongqi.js）
        crack = [path[i] + Vector((0.07 * s, 0.03 * (-1) ** i, 0)) for i in range(len(path) // 2, len(path) - 1)]
        kit.tube(weight, crack, [0.012, 0.03, 0.036, 0.03], '#ff6a14', 5, 1, mat='Ember')


def build_wings(kit):
    for side, name in SIDES:
        wing(kit, side, name)
    tail(kit)
