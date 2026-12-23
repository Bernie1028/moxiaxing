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
    for side in (1, -1):
        out.append(add_mesh(M.primitive_uv_sphere_add, 'Ear', 'Skin', (0.143 * side, 0.005, HEAD_Z - 0.01), (0.45, 0.75, 1), segments=12, ring_count=8, radius=0.032))
    # 五官改成畫在臉上的動畫風貼圖（遊戲裡繪製並切換表情），這裡只做貼圖用的「臉皮」
    out.append(face_decal())
    return [(o, 'head') for o in out]


# 臉皮：和頭部同形、略大一點的球面，只保留正面一塊，並展開成 0～1 的貼圖座標
FACE_YAW = 1.05  # 左右各涵蓋的角度（弧度）
FACE_Z = (-0.8, 0.55)  # 上下範圍（以頭部半高為 1）
HEAD_R = 0.145
HEAD_SCALE = (1, 0.98, 1.12)


def face_decal():
    lift = 1.012
    obj = add_mesh(M.primitive_uv_sphere_add, 'Face', 'Face', (0, 0, HEAD_Z),
                   tuple(s * lift for s in HEAD_SCALE), segments=48, ring_count=24, radius=HEAD_R)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    rz = HEAD_R * HEAD_SCALE[2] * lift

    def inside(co):
        return abs(math.atan2(co.x, -co.y)) < FACE_YAW and FACE_Z[0] < co.z / rz < FACE_Z[1] and co.y < 0

    drop = [f for f in bm.faces if not all(inside(v.co) for v in f.verts)]
    bmesh.ops.delete(bm, geom=drop, context='FACES')
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            u = 0.5 + math.atan2(co.x, -co.y) / (2 * FACE_YAW)
            v = (co.z / rz - FACE_Z[0]) / (FACE_Z[1] - FACE_Z[0])
            loop[uv].uv = (u, v)
    bm.to_mesh(obj.data)
    bm.free()
    return obj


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
    out = [cap, bun]
    # 一束束帶尖端的瀏海：從髮際往前下方垂，長短錯落；兩側鬢髮垂到臉頰
    # 瀏海貼著髮際往下垂（只略往前），不要像梳子齒一樣朝外突出
    for k, (x, length, tilt) in enumerate(((-0.08, 0.06, 0.22), (-0.035, 0.08, 0.08), (0.01, 0.07, -0.04), (0.055, 0.085, -0.14), (0.09, 0.055, -0.28))):
        out.append(add_mesh(M.primitive_cone_add, 'Bang%d' % k, 'Hair', (x, -0.122, HEAD_Z + 0.075 - length * 0.4),
                            (1.5, 0.4, 1), (math.pi - 0.12, 0, tilt), vertices=6, radius1=0.03, radius2=0.002, depth=length))
    # 鬢髮收在耳前、靠後一點，3/4 側面時不會穿過臉頰
    for side in (1, -1):
        out.append(add_mesh(M.primitive_cone_add, 'SideLock', 'Hair', (0.13 * side, 0.0, HEAD_Z - 0.02),
                            (0.8, 0.6, 1), (math.pi - 0.05, 0, side * 0.1), vertices=6, radius1=0.022, radius2=0.002, depth=0.11))
    return [(o, 'head') for o in out]


HAT_BACK = 0.035  # 斗笠往後戴
HAT_TILT = (-0.18, 0, 0)  # 前緣上翹


def straw_hat():
    """草編斗笠：寬扁圓錐、下緣撕得參差不齊；兩圈暗色編紋；兩側垂下的布繩"""
    rnd = random.Random(7)
    # Q 版放大頭部後斗笠也跟著放大：縮小並戴在頭頂偏後、前緣上翹，露出眉眼（表情要讀得到）
    hat = add_mesh(M.primitive_cone_add, 'Hat', 'Hat', (0, HAT_BACK, HEAD_Z + 0.235), rot=HAT_TILT, vertices=56, radius1=0.34, radius2=0.012, depth=0.16)
    bm = bmesh.new()
    bm.from_mesh(hat.data)
    for v in bm.verts:
        r = math.hypot(v.co.x, v.co.y)
        if r > 0.3:  # 帽簷外緣（斗笠半徑 0.34）
            k = 1 + rnd.uniform(-0.06, 0.03)
            v.co.x *= k
            v.co.y *= k
            v.co.z += rnd.uniform(-0.015, 0.01)
    bm.to_mesh(hat.data)
    bm.free()
    out = [hat]
    out.append(add_mesh(M.primitive_cone_add, 'HatUnder', 'HatDark', (0, HAT_BACK, HEAD_Z + 0.223), rot=HAT_TILT, vertices=48, radius1=0.325, radius2=0.012, depth=0.14))
    for r, z in ((0.23, HEAD_Z + 0.21), (0.13, HEAD_Z + 0.26)):
        out.append(add_mesh(M.primitive_torus_add, 'HatBand', 'HatDark', (0, HAT_BACK, z), rot=HAT_TILT, major_radius=r, minor_radius=0.005, major_segments=48, minor_segments=4))
    for side in (1, -1):
        out.append(segment('HatCord', 'Wrap', (0.24 * side, 0.02, HEAD_Z + 0.17), (0.25 * side, 0.01, HEAD_Z + 0.0), 0.005, 6))
        out.append(add_mesh(M.primitive_cube_add, 'HatCordEnd', 'Wrap', (0.25 * side, 0.01, HEAD_Z - 0.03), (0.016, 0.004, 0.05), size=1))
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
