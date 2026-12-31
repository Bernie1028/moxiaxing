"""產生持盾墨俑模型 assets/models/guard.glb（骨架與動作）。

用法（專案根目錄）：npm run model:guard

造型（原創）：浸過墨的陶俑兵卒，約 4 頭身（接近主角的比例，略矮、更厚實）——斜髻、陶面裂紋、片片相疊的札甲、短裙甲、
一人高的木胎皮盾（盾面朱紅十字縛帶與青銅圓釘），右手持短矛。
陶俑不會變形，所有部件都直接掛在骨頭上；骨架沿用 hero_rig.py 的建立方式與軸向慣例。
Blender 座標：Z 朝上、角色面向 -Y。
"""
import os
import sys

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hero_common  # noqa: E402
from hero_common import add_mesh, fit_proportions, segment  # noqa: E402
from hero_rig import build_armature  # noqa: E402
from guard_actions import LEG, build_guard_actions  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'assets', 'models', 'guard.glb')
M = bpy.ops.mesh

hero_common.COLORS.update({
    'Clay': '#a07a5e', 'ClayDark': '#6e5344', 'Armor': '#3b3a46', 'ArmorEdge': '#5c5a68', 'Lace': '#b8432f',
    'Ink': '#17151b', 'Shield': '#4a3428', 'ShieldRim': '#221c20', 'Bronze': '#8f8a55', 'SpearHead': '#c9cfd2',
    'Glow': '#ff5a34', 'Cloth': '#54343a',
})

BONES = {
    'root': ((0, 0, 0), (0, 0, 0.15), None),
    'hips': ((0, 0, 0.42), (0, 0, 0.52), 'root'),
    'spine': ((0, 0, 0.52), (0, 0, 0.8), 'hips'),
    'head': ((0, 0, 0.84), (0, 0, 1.2), 'spine'),
    'upperarm.L': ((0.21, 0, 0.76), (0.27, 0, 0.62), 'spine'),
    'forearm.L': ((0.27, 0, 0.62), (0.29, -0.02, 0.48), 'upperarm.L'),
    'hand.L': ((0.29, -0.02, 0.48), (0.3, -0.03, 0.4), 'forearm.L'),
    'upperarm.R': ((-0.21, 0, 0.76), (-0.27, 0, 0.62), 'spine'),
    'forearm.R': ((-0.27, 0, 0.62), (-0.29, -0.02, 0.48), 'upperarm.R'),
    'hand.R': ((-0.29, -0.02, 0.48), (-0.3, -0.03, 0.4), 'forearm.R'),
    'thigh.L': ((0.1, 0, 0.42), (0.105, -0.01, 0.25), 'hips'),
    'shin.L': ((0.105, -0.01, 0.25), (0.105, 0, 0.05), 'thigh.L'),
    'foot.L': ((0.105, 0, 0.05), (0.105, -0.1, 0.03), 'shin.L'),
    'thigh.R': ((-0.1, 0, 0.42), (-0.105, -0.01, 0.25), 'hips'),
    'shin.R': ((-0.105, -0.01, 0.25), (-0.105, 0, 0.05), 'thigh.R'),
    'foot.R': ((-0.105, 0, 0.05), (-0.105, -0.1, 0.03), 'shin.R'),
    'shield': ((0.12, -0.3, 0.55), (0.12, -0.3, 0.75), 'root'),
}
SIDES = ((1, 'L'), (-1, 'R'))
TORSO = 1.12  # 軀幹拉長多少
HIP_Z = 0.42
NECK_Z = 0.84


def proportion(bone, _part):
    """上面的座標是原本 3 頭身的陶俑；這裡把腿與軀幹拉長、肩膀加寬、頭縮小，盾跟著加高"""
    rise = HIP_Z * (LEG - 1)
    if bone == 'root':
        return (1, 1, 1), (0, 0, 0), (0, 0, 0)
    if bone.split('.')[0] in ('thigh', 'shin', 'foot'):
        return (1.1, 1.1, LEG), (0, 0, 0), (0, 0, 0)
    if bone == 'head':
        return (0.86, 0.86, 0.88), (0, 0, NECK_Z), (0, 0, rise + (NECK_Z - HIP_Z) * (TORSO - 1))
    if bone == 'shield':
        return (1.1, 1, 1.2), (0.12, -0.3, 0.15), (0, 0, 0)
    return (1.12, 1.08, TORSO), (0, 0, HIP_Z), (0, 0, rise)


def cube(name, mat, loc, size, rot=(0, 0, 0), bevel=0.0):
    obj = add_mesh(M.primitive_cube_add, name, mat, loc, size, rot, smooth=False, size=1)
    if bevel:
        mod = obj.modifiers.new('Bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier='Bevel')
    return obj


def sphere(name, mat, loc, scale, radius):
    return add_mesh(M.primitive_uv_sphere_add, name, mat, loc, scale, segments=20, ring_count=12, radius=radius)


def head():
    z = 1.02
    out = [
        sphere('Head', 'Clay', (0, 0, z), (1, 0.95, 1.08), 0.185),
        sphere('HairCap', 'Ink', (0, 0.03, z + 0.05), (1.06, 1.0, 1.0), 0.185),
        sphere('Bun', 'Ink', (-0.07, 0.03, z + 0.26), (1, 1, 1.25), 0.065),
        add_mesh(M.primitive_torus_add, 'BunTie', 'Lace', (-0.065, 0.03, z + 0.205), major_radius=0.05, minor_radius=0.014),
        add_mesh(M.primitive_torus_add, 'Band', 'Lace', (0, 0.008, z + 0.09), (1, 0.97, 1.3), major_radius=0.176, minor_radius=0.015),
        cube('Nose', 'Clay', (0, -0.185, z - 0.02), (0.035, 0.04, 0.07), (0.2, 0, 0), 0.008),
        cube('Beard', 'Ink', (0, -0.17, z - 0.115), (0.1, 0.03, 0.045), (-0.3, 0, 0), 0.01),
        # 陶面裂紋：墨從裂縫滲出
        cube('Crack1', 'Ink', (0.105, -0.134, z - 0.05), (0.008, 0.02, 0.09), (0, 0.45, 0.6)),
        cube('Crack2', 'Ink', (0.12, -0.1, z - 0.1), (0.008, 0.02, 0.06), (0, -0.5, 0.7)),
    ]
    for s, _ in SIDES:
        out.append(cube('Brow', 'Ink', (0.07 * s, -0.172, z + 0.055), (0.085, 0.02, 0.022), (0, 0.35 * s, 0.3 * s)))
        out.append(sphere('Socket', 'Ink', (0.068 * s, -0.153, z + 0.012), (1.1, 0.5, 0.75), 0.038))
        out.append(sphere('EyeGlow', 'Glow', (0.068 * s, -0.17, z + 0.01), (1.2, 0.5, 0.6), 0.022))
        out.append(sphere('Ear', 'Clay', (0.182 * s, 0, z - 0.01), (0.4, 0.8, 1.2), 0.038))
    return [(o, 'head') for o in out]


def torso():
    out = [
        (add_mesh(M.primitive_cone_add, 'Chest', 'Armor', (0, 0, 0.66), (1, 0.74, 1), vertices=16, radius1=0.185, radius2=0.215, depth=0.3), 'spine'),
        (sphere('Collar', 'Cloth', (0, 0, 0.81), (1.15, 0.9, 0.5), 0.12), 'spine'),
        (add_mesh(M.primitive_torus_add, 'Belt', 'Lace', (0, 0, 0.51), (1.05, 0.8, 1.6), major_radius=0.18, minor_radius=0.02), 'hips'),
        (add_mesh(M.primitive_cone_add, 'Skirt', 'Cloth', (0, 0, 0.4), (1, 0.8, 1), vertices=16, radius1=0.25, radius2=0.18, depth=0.2), 'hips'),
    ]
    # 札甲：前後各三排甲片，下排壓上排，邊緣一枚朱繩結
    for row in range(3):
        z = 0.77 - row * 0.085
        for k in range(4):
            x = (k - 1.5) * 0.092
            curve = 0.16 - abs(x) * 0.28
            for face in (-1, 1):
                out.append((cube('Plate', 'ArmorEdge', (x, face * (curve + 0.012 + row * 0.004), z), (0.082, 0.02, 0.095), (face * 0.1, 0, -face * x * 1.6), 0.008), 'spine'))
                if row < 2 and face < 0:
                    out.append((cube('Knot', 'Lace', (x, -(curve + 0.026), z - 0.012), (0.014, 0.012, 0.024)), 'spine'))
    # 裙甲
    for k in range(5):
        x = (k - 2) * 0.085
        for face in (-1, 1):
            out.append((cube('Tasset', 'ArmorEdge', (x, face * (0.19 - abs(x) * 0.25), 0.4), (0.075, 0.018, 0.17), (-face * 0.28, 0, -face * x * 1.6), 0.008), 'hips'))
    return out


def limbs():
    out = []
    for s, side in SIDES:
        out += [
            (sphere('Pauldron', 'ArmorEdge', (0.235 * s, 0, 0.76), (1, 1.05, 0.8), 0.088), 'upperarm.%s' % side),
            (segment('UpperArm', 'Cloth', (0.22 * s, 0, 0.75), (0.27 * s, 0, 0.61), 0.052, 10), 'upperarm.%s' % side),
            (segment('ForeArm', 'Clay', (0.27 * s, 0, 0.63), (0.29 * s, -0.02, 0.48), 0.046, 10), 'forearm.%s' % side),
            (sphere('Hand', 'Clay', (0.297 * s, -0.025, 0.44), (1, 1, 1.05), 0.05), 'hand.%s' % side),
            (segment('Thigh', 'Cloth', (0.1 * s, 0, 0.42), (0.105 * s, -0.01, 0.24), 0.075, 10), 'thigh.%s' % side),
            (segment('Shin', 'ClayDark', (0.105 * s, -0.01, 0.26), (0.105 * s, 0, 0.05), 0.06, 10), 'shin.%s' % side),
            (cube('Shoe', 'Ink', (0.105 * s, -0.045, 0.03), (0.115, 0.22, 0.065), bevel=0.02), 'shin.%s' % side),
        ]
    return out


def shield():
    """一人高的長盾：上緣山形、中脊隆起，朱紅十字縛帶與青銅圓釘。獨立一根骨頭，方便被斬時震動、破盾時甩開"""
    x, y, z = 0.12, -0.3, 0.55
    out = [
        cube('ShieldBody', 'Shield', (x, y, z), (0.46, 0.045, 0.8), bevel=0.03),
        cube('ShieldTop', 'Shield', (x, y, z + 0.4), (0.27, 0.044, 0.27), (0, 0.785, 0), 0.02),
        segment('ShieldRidge', 'ShieldRim', (x, y - 0.03, z - 0.38), (x, y - 0.03, z + 0.52), 0.022, 8),
        cube('StrapA', 'Lace', (x, y - 0.028, z + 0.04), (0.58, 0.012, 0.035), (0, 0.75, 0)),
        cube('StrapB', 'Lace', (x, y - 0.028, z + 0.04), (0.58, 0.012, 0.035), (0, -0.75, 0)),
        add_mesh(M.primitive_uv_sphere_add, 'Boss', 'Bronze', (x, y - 0.035, z + 0.04), (1, 0.55, 1), segments=16, ring_count=10, radius=0.085),
    ]
    for sx in (-1, 1):
        out.append(cube('RimSide', 'ShieldRim', (x + sx * 0.23, y, z), (0.03, 0.06, 0.8), bevel=0.01))
        for dz in (-0.3, 0.32):
            out.append(sphere('Stud', 'Bronze', (x + sx * 0.15, y - 0.026, z + dz), (1, 0.6, 1), 0.024))
    out.append(cube('RimLow', 'ShieldRim', (x, y, z - 0.4), (0.49, 0.06, 0.03), bevel=0.01))
    return [(o, 'shield') for o in out]


def spear():
    g = (-0.3, -0.03, 0.44)
    tip = add_mesh(M.primitive_cone_add, 'SpearHead', 'SpearHead', (g[0], g[1] - 0.72, g[2]), (0.35, 1, 1), (1.5708, 0, 0), vertices=4, radius1=0.055, radius2=0.0, depth=0.24)
    return [(o, 'hand.R') for o in (
        segment('Shaft', 'ClayDark', (g[0], g[1] + 0.42, g[2]), (g[0], g[1] - 0.6, g[2]), 0.016, 8),
        tip,
        sphere('Tassel', 'Lace', (g[0], g[1] - 0.58, g[2] - 0.015), (1, 1, 1.3), 0.034),
    )]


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
    pieces = head() + torso() + limbs() + shield() + spear()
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
    build_guard_actions(arm)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=OUT, export_format='GLB', export_yup=True, export_animations=True, export_animation_mode='ACTIONS',
        export_force_sampling=True, export_materials='EXPORT', export_normals=True, export_texcoords=False,
        export_cameras=False, export_lights=False,
    )
    print('匯出完成：', OUT, os.path.getsize(OUT), 'bytes', '網格', len(parts))


main()
