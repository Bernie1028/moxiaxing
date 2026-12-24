"""饕餮的骨架尺寸：關節位置集中在這裡，血肉、甲冑、動作（腳的反向運動學）共用同一份。"""
from mathutils import Vector

# 腿：前腿 F（人形粗腿）、後腿 H（獸足）的（髖、膝、踝），.L 側
LEGS = {
    'F': ((0.2, -0.22, 0.86), (0.235, -0.29, 0.5), (0.235, -0.2, 0.14)),
    'H': ((0.2, 0.7, 0.86), (0.25, 0.6, 0.5), (0.25, 0.76, 0.14)),
}
TAIL = [(0, 0.9, 0.95), (0, 1.08, 0.95), (0, 1.24, 0.87), (0, 1.38, 0.76), (0, 1.52, 0.66), (0, 1.67, 0.6), (0, 1.82, 0.62), (0, 1.93, 0.71), (0, 1.97, 0.86)]
HEAD_PIVOT, HEAD_SCALE = Vector((0, -0.34, 1.72)), 1.2  # 頭放大：臉是這隻魔王的招牌，遊玩距離要讀得到
PIVOT = (0, 0.2, 0.88)  # root 的旋轉中心：整個身體前傾、後仰都繞這裡


def arm_points(s):
    """肩、肘、腕、指根"""
    return (Vector((0.45 * s, -0.25, 1.52)), Vector((0.6 * s, -0.22, 1.2)), Vector((0.63 * s, -0.35, 0.92)), Vector((0.64 * s, -0.4, 0.76)))


def _bones():
    S, E, W, H = (tuple(p) for p in arm_points(1))
    out = {
        'root': (PIVOT, (0, 0.2, 1.0), None),
        'pelvis': ((0, -0.25, 0.86), (0, -0.25, 1.02), 'root'),
        'waist': ((0, -0.25, 1.04), (0, -0.25, 1.24), 'pelvis'),
        'chest': ((0, -0.25, 1.26), (0, -0.25, 1.62), 'waist'),
        'neck': ((0, -0.27, 1.64), (0, -0.33, 1.76), 'chest'),
        'head': ((0, -0.33, 1.78), (0, -0.36, 2.05), 'neck'),
        'jaw': ((0, -0.33, 1.76), (0, -0.55, 1.68), 'head'),
        'eye.L': ((0.095, -0.56, 1.88), (0.095, -0.62, 1.88), 'head'),
        'shoulder.L': ((0.3, -0.25, 1.55), S, 'chest'),
        'upperarm.L': (S, E, 'shoulder.L'),
        'forearm.L': (E, W, 'upperarm.L'),
        'hand.L': (W, H, 'forearm.L'),
        'grip.L': (H, (H[0], H[1] - 0.02, H[2] - 0.14), 'hand.L'),
        'sEye.L': ((0.56, -0.46, 1.52), (0.58, -0.52, 1.52), 'shoulder.L'),
        'tasF': ((0, -0.45, 0.94), (0, -0.5, 0.6), 'pelvis'),
        'tas.L': ((0.27, -0.27, 0.95), (0.36, -0.27, 0.65), 'pelvis'),
        'rump': ((0, 0.3, 0.9), (0, 0.8, 0.92), 'root'),
    }
    for name in ('jaw', 'eye.L'):
        h, t, parent = out[name]
        out[name] = (*(tuple(HEAD_PIVOT + (Vector(p) - HEAD_PIVOT) * HEAD_SCALE) for p in (h, t)), parent)
    for name, (hip, knee, ankle) in LEGS.items():
        out['thigh%s.L' % name] = (hip, knee, 'root')
        out['shin%s.L' % name] = (knee, ankle, 'thigh%s.L' % name)
        out['foot%s.L' % name] = (ankle, (ankle[0], ankle[1] - 0.18, 0.05), 'shin%s.L' % name)
    for i, (a, b) in enumerate(zip(TAIL, TAIL[1:])):
        out['tail%d' % (i + 1)] = (a, b, 'tail%d' % i if i else 'rump')
    return out


BONES = _bones()
