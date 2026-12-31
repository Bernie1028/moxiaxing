"""產生墨弩手模型 assets/models/archer.glb（骨架與動作）。

用法（專案根目錄）：npm run model:archer

造型（原創）：江上的水寇弩手，約 3.8 頭身（和主角同一套比例，略瘦）——壓低的寬簷斗笠、蒙面黑巾、只露兩點冷光；
肩披蓑衣、長袍分衩、綁腿，雙手平舉一把長弩，腰後一筒箭。剪影和矮壯持盾的墨俑、長髮撲爪的墨魘都不同。
部件是剛性的，直接掛在骨頭上。雙臂和弩同屬 bow 骨頭（支點在兩肩之間），舉弩、放下時手不會離開弩。
Blender 座標：Z 朝上、角色面向 -Y。
"""
import math
import os
import sys

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hero_common  # noqa: E402
from hero_common import add_mesh, fit_proportions, segment  # noqa: E402
from hero_rig import build_armature  # noqa: E402
from archer_actions import LEG, build_archer_actions  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'assets', 'models', 'archer.glb')
M = bpy.ops.mesh

hero_common.COLORS.update({
    'Robe': '#2f3a4c', 'RobeDark': '#1f2734', 'Straw': '#7d7458', 'StrawDark': '#5a5340', 'Hat': '#a08c5c', 'HatRim': '#6b5c3c',
    'Mask': '#15161c', 'Skin': '#8f8a86', 'Wrap': '#8d8f8c', 'Boot': '#1a1a20', 'Wood': '#6a4630', 'WoodDark': '#3e2a20',
    'Iron': '#6f7680', 'String': '#d8d4c4', 'Glow': '#ff6a34', 'Fletch': '#c9c4b4', 'Belt': '#4a3328',
})

SHOULDER_Z = 1.05
BONES = {
    'root': ((0, 0, 0), (0, 0, 0.2), None),
    'hips': ((0, 0, 0.7), (0, 0, 0.8), 'root'),
    'spine': ((0, 0, 0.8), (0, 0, 1.08), 'hips'),
    'head': ((0, 0, 1.14), (0, 0, 1.44), 'spine'),
    'bow': ((0, 0, SHOULDER_Z), (0, 0, SHOULDER_Z + 0.2), 'spine'),
    'cape': ((0, 0.04, 1.1), (0, 0.04, 0.9), 'spine'),
    'tail': ((0, 0.06, 0.78), (0, 0.08, 0.4), 'hips'),
    'thigh.L': ((0.085, 0, 0.7), (0.095, -0.01, 0.39), 'hips'),
    'shin.L': ((0.095, -0.01, 0.39), (0.095, 0, 0.06), 'thigh.L'),
    'thigh.R': ((-0.085, 0, 0.7), (-0.095, -0.01, 0.39), 'hips'),
    'shin.R': ((-0.095, -0.01, 0.39), (-0.095, 0, 0.06), 'thigh.R'),
}
SIDES = ((1, 'L'), (-1, 'R'))
HIP_Z = 0.7
NECK_Z = 1.14


def proportion(bone, part):
    """上面的座標是原本 5 頭身的瘦高身形；這裡把頭放大、腿縮短、肩膀與腿加粗"""
    drop = (0, 0, HIP_Z * (LEG - 1))
    if bone == 'root':
        return (1, 1, 1), (0, 0, 0), (0, 0, 0)
    if bone.split('.')[0] in ('thigh', 'shin'):
        return (1.2, 1.2, LEG), (0, 0, 0), (0, 0, 0)
    if bone == 'head':
        wide = 0.98 if part and part.startswith('Hat') else 1.38  # 斗笠本來就寬，寬度不跟著放大
        return (wide, wide, 1.38), (0, 0, NECK_Z), drop
    if bone == 'tail':
        return (1.12, 1.12, LEG), (0, 0, 0.78), drop
    if bone in ('spine', 'cape', 'hips'):
        return (1.12, 1.12, 1), (0, 0, 0), drop
    return (1, 1, 1), (0, 0, 0), drop


def cube(name, mat, loc, size, rot=(0, 0, 0), bevel=0.0):
    obj = add_mesh(M.primitive_cube_add, name, mat, loc, size, rot, smooth=False, size=1)
    if bevel:
        mod = obj.modifiers.new('Bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier='Bevel')
    return obj


def sphere(name, mat, loc, scale, radius):
    return add_mesh(M.primitive_uv_sphere_add, name, mat, loc, scale, segments=18, ring_count=11, radius=radius)


def cone(name, mat, loc, r1, r2, depth, scale=(1, 1, 1), rot=(0, 0, 0), vertices=18):
    return add_mesh(M.primitive_cone_add, name, mat, loc, scale, rot, vertices=vertices, radius1=r1, radius2=r2, depth=depth)


def head():
    z = 1.27
    tilt = 0.16  # 斗笠往前壓低
    out = [
        sphere('Skull', 'Skin', (0, 0, z), (0.92, 0.95, 1.1), 0.118),
        sphere('MaskLow', 'Mask', (0, -0.012, z - 0.045), (0.98, 1.02, 0.85), 0.118),
        sphere('Hood', 'Mask', (0, 0.022, z + 0.03), (1.02, 1.0, 1.05), 0.122),
        cone('ScarfNeck', 'Mask', (0, 0, z - 0.155), 0.13, 0.09, 0.11, (1, 0.9, 1)),
        cube('ScarfTail', 'Mask', (0.05, 0.16, z - 0.16), (0.07, 0.2, 0.03), (0.5, 0, 0.2), 0.008),
        cone('HatTop', 'Hat', (0, -0.012, z + 0.15), 0.335, 0.02, 0.2, rot=(tilt, 0, 0), vertices=26),
        add_mesh(M.primitive_torus_add, 'HatRim', 'HatRim', (0, 0.004, z + 0.052), (1, 1, 0.8), (tilt, 0, 0), major_radius=0.332, minor_radius=0.013),
        sphere('HatKnob', 'HatRim', (0, -0.028, z + 0.255), (1, 1, 0.9), 0.026),
    ]
    for r, dz in ((0.235, 0.112), (0.14, 0.168)):  # 斗笠的編圈
        out.append(add_mesh(M.primitive_torus_add, 'HatRing', 'HatRim', (0, -0.006 - dz * 0.1, z + dz), (1, 1, 0.8), (tilt, 0, 0), major_radius=r, minor_radius=0.007))
    for s, _ in SIDES:
        out.append(sphere('EyeGlow', 'Glow', (0.046 * s, -0.107, z + 0.012), (1.5, 0.5, 0.55), 0.017))
    return [(o, 'head') for o in out]


def straw_layer(z, r, length, count, mat, tilt, bone):
    """一圈蓑草：扁平的草束繞著身體往外垂，長短不齊；正前方留空給手臂"""
    out = []
    for k in range(count):
        a = (k + 0.5) / count * 2 * math.pi
        jitter = 0.86 + 0.28 * ((k * 37) % 11) / 10
        long = length * jitter * (0.62 if math.cos(a - math.pi * 1.5) > 0.75 else 1)
        x, y = math.cos(a) * r * 1.12, math.sin(a) * r * 0.86
        out.append((cube('Straw', mat if k % 3 else 'StrawDark', (x * 1.08, y * 1.08, z - long / 2), (0.085, 0.022, long), (tilt, 0, a + math.pi / 2), 0.006), bone))
    return out


def torso():
    out = [
        (cone('Chest', 'Robe', (0, 0, 0.95), 0.125, 0.165, 0.32, (1.08, 0.78, 1)), 'spine'),
        (sphere('ShoulderYoke', 'Robe', (0, 0, 1.07), (1.6, 0.85, 0.6), 0.12), 'spine'),
        (add_mesh(M.primitive_torus_add, 'Belt', 'Belt', (0, 0, 0.79), (1.05, 0.8, 1.9), major_radius=0.13, minor_radius=0.02), 'hips'),
        (cone('Skirt', 'Robe', (0, 0, 0.67), 0.19, 0.13, 0.24, (1.0, 0.82, 1)), 'hips'),
        (cube('Flap', 'RobeDark', (0, -0.125, 0.56), (0.13, 0.02, 0.42), (-0.12, 0, 0), 0.008), 'hips'),
    ]
    out += straw_layer(1.13, 0.15, 0.25, 15, 'Straw', 0.55, 'cape')
    out += straw_layer(1.0, 0.185, 0.3, 17, 'Straw', 0.3, 'cape')
    # 袍尾：後方兩片長衩
    for s, _ in SIDES:
        out.append((cube('CoatTail', 'Robe', (0.085 * s, 0.13, 0.5), (0.17, 0.022, 0.54), (0.14, 0, 0.12 * s), 0.01), 'tail'))
        out.append((cube('CoatHem', 'RobeDark', (0.085 * s, 0.168, 0.25), (0.172, 0.026, 0.05), (0.14, 0, 0.12 * s), 0.006), 'tail'))
    # 腰後箭筒：斜背，露出三支箭羽
    out.append((segment('Quiver', 'Belt', (-0.1, 0.2, 0.66), (0.16, 0.24, 1.0), 0.055, 12), 'hips'))
    for k in range(3):
        dx = (k - 1) * 0.03
        out.append((segment('Bolt', 'Wood', (0.14 + dx, 0.24, 0.98), (0.2 + dx, 0.25, 1.09), 0.008, 6), 'hips'))
        out.append((cube('Vane', 'Fletch', (0.205 + dx, 0.25, 1.1), (0.012, 0.045, 0.07), (0, 0.5, 0), 0.0), 'hips'))
    return out


def legs():
    out = []
    for s, side in SIDES:
        out += [
            (segment('Thigh', 'RobeDark', (0.085 * s, 0, 0.71), (0.095 * s, -0.01, 0.37), 0.068, 12), 'thigh.' + side),
            (segment('Shin', 'Wrap', (0.095 * s, -0.01, 0.4), (0.095 * s, 0, 0.08), 0.045, 12), 'shin.' + side),
            (cube('Boot', 'Boot', (0.095 * s, -0.045, 0.035), (0.09, 0.215, 0.07), bevel=0.02), 'shin.' + side),
        ]
        for k in range(4):  # 綁腿的斜繞
            out.append((add_mesh(M.primitive_torus_add, 'WrapLine', 'RobeDark', (0.095 * s, -0.005, 0.13 + k * 0.07), rot=(0.25, 0.2 * s, 0), major_radius=0.046, minor_radius=0.005, major_segments=14, minor_segments=5), 'shin.' + side))
    return out


def crossbow():
    """長弩：臂身粗直、弩臂帶弧、弓弦拉滿、一支上弦的箭。弩臂略微側傾，從側面看也有寬度"""
    z = 1.0
    out = [
        cube('Stock', 'Wood', (0, -0.28, z), (0.052, 0.8, 0.06), bevel=0.012),
        cube('Butt', 'WoodDark', (0, 0.12, z - 0.03), (0.05, 0.14, 0.12), (0.2, 0, 0), 0.012),
        cube('Lock', 'Iron', (0, -0.1, z + 0.035), (0.045, 0.11, 0.035), bevel=0.008),
        cube('Trigger', 'Iron', (0, -0.09, z - 0.065), (0.014, 0.03, 0.08), (0.3, 0, 0)),
        cube('Nose', 'Iron', (0, -0.66, z), (0.066, 0.05, 0.075), bevel=0.01),
        segment('Bolt', 'WoodDark', (0, -0.12, z + 0.05), (0, -0.74, z + 0.05), 0.011, 8),
        cone('BoltTip', 'Glow', (0, -0.78, z + 0.05), 0.026, 0.0, 0.1, rot=(math.pi / 2, 0, 0), vertices=8),
    ]
    roll = 0.62  # 弩臂側傾
    tips = []
    for s in (-1, 1):
        pts = [(0, -0.63), (0.17, -0.64), (0.32, -0.57), (0.43, -0.44)]
        world = [(s * u * math.cos(roll), v, z + s * u * math.sin(roll)) for u, v in pts]
        for k in range(3):
            out.append(segment('Limb', 'WoodDark', world[k], world[k + 1], 0.028 - k * 0.006, 10))
            if k:
                out.append(sphere('Joint', 'Iron', world[k], (1, 1, 1), 0.031 - k * 0.006))
        tips.append(world[3])
    for tip in tips:
        out.append(segment('String', 'String', tip, (0, -0.14, z + 0.045), 0.006, 6))
    # 雙臂：袖子由肩到手，左手托弩身、右手扣扳機
    for shoulder, elbow, hand in (((0.17, 0, 1.06), (0.2, -0.19, 0.93), (0.02, -0.39, z - 0.03)), ((-0.17, 0, 1.06), (-0.23, 0.02, 0.87), (-0.02, -0.08, z - 0.05))):
        out.append(segment('Sleeve', 'Robe', shoulder, elbow, 0.052, 12))
        out.append(sphere('Elbow', 'Robe', elbow, (1, 1, 1), 0.055))
        out.append(segment('Bracer', 'Belt', elbow, hand, 0.04, 12))
        out.append(sphere('Hand', 'Skin', hand, (1, 1.15, 1), 0.042))
    return [(o, 'bow') for o in out]


def join_by_bone_and_material(parts):
    """同一根骨頭、同一材質的部件併成一個網格，減少繪製次數"""
    groups = {}
    for obj, bone in parts:
        groups.setdefault((bone, obj.data.materials[0].name), []).append(obj)
    out = []
    for (bone, mat), objs in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        if len(objs) > 1:
            bpy.ops.object.join()
        objs[0].name = '%s_%s' % (bone.replace('.', ''), mat)
        out.append((objs[0], bone))
    return out


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30
    pieces = head() + torso() + legs() + crossbow()
    bones = fit_proportions(pieces, BONES, proportion)
    parts = join_by_bone_and_material(pieces)
    arm = build_armature(bones)
    bpy.context.view_layer.update()
    for obj, bone in parts:
        mw = obj.matrix_world.copy()
        obj.parent = arm
        obj.parent_type = 'BONE'
        obj.parent_bone = bone
        obj.matrix_world = mw
    build_archer_actions(arm)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=OUT, export_format='GLB', export_yup=True, export_animations=True, export_animation_mode='ACTIONS',
        export_force_sampling=True, export_materials='EXPORT', export_normals=True, export_texcoords=False,
        export_cameras=False, export_lights=False,
    )
    print('匯出完成：', OUT, os.path.getsize(OUT), 'bytes', '網格', len(parts))


main()
