"""主角的硬物部件（直接掛在骨頭上、不變形）：頭臉、頭髮、斗笠、衣領與斜背繩、腰帶與腰包、
護腕與纏布、背後斜背的環首刀、手中的刀。回傳 [(物件, 骨頭名)]。

臉依設定圖做成剛毅的成年刀客：濃眉下壓、細長眼、鼻樑、緊抿的嘴、山羊鬚、方下顎。
"""
import math
import random

import bmesh
import bpy
from mathutils import Vector

from hero_common import add_mesh

M = bpy.ops.mesh
HEAD_Z = 1.22


def segment(name, mat, a, b, radius, vertices=10):
    """兩點之間的圓柱（刀鞘、繩子、護腕等）"""
    a, b = Vector(a), Vector(b)
    d = b - a
    obj = add_mesh(M.primitive_cylinder_add, name, mat, (a + b) / 2, vertices=vertices, radius=radius, depth=d.length)
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    return obj


def head_and_face():
    out = []
    out.append(add_mesh(M.primitive_uv_sphere_add, 'Head', 'Skin', (0, 0, HEAD_Z), (1, 0.98, 1.12), segments=32, ring_count=16, radius=0.145))
    out.append(add_mesh(M.primitive_uv_sphere_add, 'Jaw', 'Skin', (0, -0.02, HEAD_Z - 0.075), (0.86, 0.82, 0.62), segments=24, ring_count=12, radius=0.125))
    for side in (1, -1):
        out.append(add_mesh(M.primitive_uv_sphere_add, 'Ear', 'Skin', (0.143 * side, 0.005, HEAD_Z - 0.01), (0.45, 0.75, 1), segments=12, ring_count=8, radius=0.032))
        # 細長眼＋往眉心下壓的濃眉（怒目；眉毛外端高、內端低）
        out.append(add_mesh(M.primitive_uv_sphere_add, 'Eye', 'Hair', (0.05 * side, -0.137, HEAD_Z + 0.005), (1.35, 0.45, 0.75), segments=12, ring_count=8, radius=0.022))
        out.append(add_mesh(M.primitive_cube_add, 'Brow', 'Hair', (0.052 * side, -0.142, HEAD_Z + 0.036), (0.07, 0.02, 0.02), (0, -side * 0.38, 0), size=1))
    out.append(add_mesh(M.primitive_cone_add, 'Nose', 'Skin', (0, -0.158, HEAD_Z - 0.02), (0.8, 1, 1), (math.pi / 2, 0, 0), vertices=8, radius1=0.022, radius2=0.004, depth=0.05))
    out.append(add_mesh(M.primitive_cube_add, 'Mouth', 'Mouth', (0, -0.14, HEAD_Z - 0.085), (0.045, 0.008, 0.007), size=1))
    out.append(add_mesh(M.primitive_cone_add, 'Goatee', 'Hair', (0, -0.118, HEAD_Z - 0.14), (1, 0.7, 1), (math.pi, 0, 0), vertices=8, radius1=0.022, radius2=0.002, depth=0.06))
    return [(o, 'head') for o in out]


def hair():
    """頭髮：後腦與頭頂的髮蓋（前額露出），頭頂髮髻"""
    cap = add_mesh(M.primitive_uv_sphere_add, 'Hair', 'Hair', (0, 0.012, HEAD_Z + 0.005), (1.04, 1.03, 1.14), segments=32, ring_count=16, radius=0.15)
    bm = bmesh.new()
    bm.from_mesh(cap.data)
    # 網格座標是物件本地座標（球心在原點）：前額以下、以及後頸以下的頂點刪掉
    drop = [v for v in bm.verts if (v.co.z < 0.065 and v.co.y < -0.03) or (v.co.z < 0.0 and v.co.y < 0.05) or v.co.z < -0.12]
    bmesh.ops.delete(bm, geom=drop, context='VERTS')
    bm.to_mesh(cap.data)
    bm.free()
    bun = add_mesh(M.primitive_uv_sphere_add, 'Bun', 'Hair', (0, 0.04, HEAD_Z + 0.17), (1, 1, 0.85), segments=12, ring_count=8, radius=0.045)
    return [(cap, 'head'), (bun, 'head')]


def straw_hat():
    """草編斗笠：寬扁圓錐、下緣撕得參差不齊；兩圈暗色編紋；兩側垂下的布繩"""
    rnd = random.Random(7)
    hat = add_mesh(M.primitive_cone_add, 'Hat', 'Hat', (0, 0, HEAD_Z + 0.2), vertices=56, radius1=0.44, radius2=0.015, depth=0.19)
    bm = bmesh.new()
    bm.from_mesh(hat.data)
    for v in bm.verts:
        r = math.hypot(v.co.x, v.co.y)
        if r > 0.4:
            k = 1 + rnd.uniform(-0.06, 0.03)
            v.co.x *= k
            v.co.y *= k
            v.co.z += rnd.uniform(-0.015, 0.01)
    bm.to_mesh(hat.data)
    bm.free()
    out = [hat]
    out.append(add_mesh(M.primitive_cone_add, 'HatUnder', 'HatDark', (0, 0, HEAD_Z + 0.185), vertices=48, radius1=0.42, radius2=0.015, depth=0.165))
    for r, z in ((0.3, HEAD_Z + 0.163), (0.17, HEAD_Z + 0.225)):
        out.append(add_mesh(M.primitive_torus_add, 'HatBand', 'HatDark', (0, 0, z), major_radius=r, minor_radius=0.006, major_segments=48, minor_segments=4))
    for side in (1, -1):
        out.append(segment('HatCord', 'Wrap', (0.3 * side, -0.02, HEAD_Z + 0.12), (0.31 * side, -0.03, HEAD_Z - 0.06), 0.006, 6))
        out.append(add_mesh(M.primitive_cube_add, 'HatCordEnd', 'Wrap', (0.31 * side, -0.03, HEAD_Z - 0.09), (0.018, 0.004, 0.06), size=1))
    return [(o, 'head') for o in out]


def chest_details():
    """交領（淺灰內衣領口成 V 字）與斜背的麻繩（刀的背帶）"""
    out = []
    for side in (1, -1):
        out.append(segment('Collar', 'Inner', (0.075 * side, -0.07, 1.0), (-0.02 * side, -0.13, 0.8), 0.016, 6))
    out.append(segment('Strap', 'Rope', (-0.17, -0.1, 0.99), (0.15, -0.125, 0.69), 0.012, 6))
    out.append(segment('StrapBack', 'Rope', (-0.17, 0.08, 0.99), (0.15, 0.11, 0.69), 0.012, 6))
    return [(o, 'spine') for o in out]


def belt():
    """朱紅腰帶（遊戲識別色）＋麻繩腰繩＋垂下的帶尾＋右腰的皮製腰包"""
    out = []
    out.append(add_mesh(M.primitive_torus_add, 'Sash', 'Sash', (0, 0, 0.7), (1.08, 0.82, 1.9), major_radius=0.145, minor_radius=0.024))
    out.append(add_mesh(M.primitive_torus_add, 'RopeBelt', 'Rope', (0, 0, 0.655), (1.12, 0.86, 1), major_radius=0.15, minor_radius=0.009))
    out.append(add_mesh(M.primitive_uv_sphere_add, 'SashKnot', 'Sash', (0.05, -0.125, 0.69), (1.2, 0.6, 0.9), segments=12, ring_count=8, radius=0.035))
    for k, (x, length) in enumerate(((0.04, 0.24), (0.075, 0.19))):
        out.append(add_mesh(M.primitive_cube_add, 'SashTail%d' % k, 'Sash', (x, -0.13, 0.69 - length / 2), (0.04, 0.008, length), (0, 0.08 * (k + 1), 0), size=1))
    out.append(add_mesh(M.primitive_cube_add, 'Pouch', 'Leather', (-0.165, -0.06, 0.6), (0.06, 0.05, 0.07), size=1))
    return [(o, 'hips') for o in out]


def forearm_gear():
    """左前臂皮護腕、右前臂纏布（依設定圖）"""
    return [
        (segment('Bracer', 'Leather', (0.31, 0.005, 0.79), (0.345, -0.012, 0.67), 0.052, 12), 'forearm.L'),
        (segment('ArmWrap', 'Wrap', (-0.31, 0.005, 0.79), (-0.345, -0.012, 0.67), 0.049, 12), 'forearm.R'),
    ]


def back_sword():
    """背後斜背的刀：刀鞘從左腰斜到右肩後，環首刀柄從右肩後探出（設定圖最醒目的剪影）"""
    low = Vector((0.2, 0.14, 0.5))
    high = Vector((-0.17, 0.15, 1.05))
    d = (high - low).normalized()
    hilt_end = high + d * 0.17
    out = [
        segment('Scabbard', 'Scabbard', low, high, 0.03, 10),
        segment('BackHilt', 'Hilt', high + d * 0.02, hilt_end, 0.02, 8),
        segment('BackGuard', 'Steel', high, high + d * 0.02, 0.05, 8),
    ]
    ring = add_mesh(M.primitive_torus_add, 'BackRing', 'Steel', hilt_end + d * 0.03, major_radius=0.03, minor_radius=0.007)
    ring.rotation_mode = 'QUATERNION'
    ring.rotation_quaternion = Vector((0, 1, 0)).rotation_difference(Vector((1, 0, 0)))
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    out.append(ring)
    return [(o, 'spine') for o in out]


def hand_sword():
    """手中的刀（出招時顯示）：沿 -Y（前方）伸出"""
    grip = Vector((-0.36, -0.03, 0.58))
    return [(o, 'hand.R') for o in (
        segment('Hilt', 'Hilt', grip + Vector((0, 0.07, 0)), grip + Vector((0, -0.07, 0)), 0.02, 8),
        add_mesh(M.primitive_cube_add, 'Guard', 'Steel', grip + Vector((0, -0.085, 0)), (0.07, 0.012, 0.06), size=1),
        add_mesh(M.primitive_cube_add, 'Blade', 'Blade', grip + Vector((0, -0.42, 0.01)), (0.012, 0.66, 0.048), size=1),
    )]


def sandals():
    """草鞋鞋底：掛在小腿骨上（腳掌網格的自動權重也落在小腿），兩者一起抬起與踏下、不會分離"""
    return [(add_mesh(M.primitive_cube_add, 'Sandal', 'Sandal', (0.1 * side, -0.04, 0.012), (0.11, 0.24, 0.024), size=1, smooth=False),
             'shin.L' if side > 0 else 'shin.R') for side in (1, -1)]


def build_rigid_parts():
    return [*head_and_face(), *hair(), *straw_hat(), *chest_details(), *belt(), *forearm_gear(), *back_sword(), *hand_sword(), *sandals()]
