"""窮奇的骨架尺寸：血肉、羽翼、動作共用同一份。1 單位＝遊戲裡 1 格，面向 -Y、.L 在 +X。"""
from mathutils import Vector

PIVOT = (0, 0.25, 1.4)  # root 的旋轉中心
# 腿的（上關節、中關節、下關節）：前腿的肘往後彎，後腿的膝往前彎
LEGS = {
    'F': ((0.44, -0.55, 1.42), (0.54, -0.3, 0.9), (0.55, -0.62, 0.24)),
    'H': ((0.34, 0.95, 1.36), (0.46, 0.6, 0.86), (0.45, 1.14, 0.5)),
}
BEND = {'F': 1, 'H': -1}
PAWS = {'F': (0.56, -0.82, 0.08), 'H': (0.46, 0.92, 0.08)}
TAIL = [(0, 1.2, 1.5), (0, 1.62, 1.42), (0, 2.04, 1.44), (0, 2.42, 1.62), (0, 2.66, 1.94), (0, 2.7, 2.3), (0, 2.66, 2.62), (0, 2.82, 2.9)]
WING = [(0.3, -0.35, 1.86), (0.62, -0.05, 2.5), (0.92, 0.12, 3.02), (1.12, 0.85, 3.42)]  # 肩、肘、腕、翼尖
HEAD_PIVOT, HEAD_SCALE = Vector((0, -1.05, 1.92)), 1.34  # 頭放大：遊玩距離要看得清那張臉


def scaled(p):
    return tuple(HEAD_PIVOT + (Vector(p) - HEAD_PIVOT) * HEAD_SCALE)


def _bones():
    out = {
        'root': (PIVOT, (0, 0.25, 1.55), None),
        'chest': ((0, 0.05, 1.5), (0, -0.5, 1.55), 'root'),
        'neck': ((0, -0.72, 1.68), (0, -1.0, 1.88), 'chest'),
        'head': (tuple(HEAD_PIVOT), (0, -1.05, 2.3), 'neck'),
        'jaw': (scaled((0, -1.17, 1.86)), scaled((0, -1.6, 1.74)), 'head'),
        'eye.L': (scaled((0.14, -1.5, 2.09)), scaled((0.14, -1.56, 2.09)), 'head'),
        'rump': ((0, 0.45, 1.46), (0, 1.0, 1.44), 'root'),
    }
    for name, (a, b, c) in LEGS.items():
        out['thigh%s.L' % name] = (a, b, 'root')
        out['shin%s.L' % name] = (b, c, 'thigh%s.L' % name)
        out['foot%s.L' % name] = (c, PAWS[name], 'shin%s.L' % name)
    for i, (a, b) in enumerate(zip(WING, WING[1:])):
        out['wing%d.L' % (i + 1)] = (a, b, 'wing%d.L' % i if i else 'chest')
    for i, (a, b) in enumerate(zip(TAIL, TAIL[1:])):
        out['tail%d' % (i + 1)] = (a, b, 'tail%d' % i if i else 'rump')
    return out


BONES = _bones()
