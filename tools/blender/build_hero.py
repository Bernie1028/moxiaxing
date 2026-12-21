"""產生主角刀客模型 assets/models/hero.glb（含骨架與動作）。

用法（專案根目錄）：
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/blender/build_hero.py

做法：
  - 身體用 Skin 修改器從「骨架線」長出圓順的軀幹與四肢（衣袍、褲、手、腳各一段，分材質），再細分。
  - 具名骨架（root／hips／spine／neck／head／手臂／腿），身體以自動權重綁定；
    斗笠、臉、腰帶、下擺、刀等硬物直接掛在骨頭上。
  - 動作在腳本裡打關鍵影格：Idle／Walk／Run／Jump／Fall／Attack／Hurt／Dead。
  - Blender 座標：Z 朝上、角色面向 -Y；匯出 glTF 後為 Y 朝上、面向 +Z（和遊戲裡的舊模型一致）。
  - 材質只帶名稱與底色，遊戲裡依名稱換成卡通明暗材質。
"""
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero_rig import BONES, build_armature  # noqa: E402
from hero_actions import build_actions  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'assets', 'models', 'hero.glb')

COLORS = {
    'Skin': '#c99a78', 'Robe': '#2a3a66', 'RobeDark': '#232a40', 'Inner': '#a29f96', 'Sash': '#b8432f',
    'Pants': '#25283a', 'Wrap': '#b8ae98', 'Sandal': '#6a4a32', 'Hat': '#b48e54', 'HatDark': '#866636',
    'Hair': '#1b1a1e', 'Steel': '#8e96a0', 'Hilt': '#3a2c24', 'Scabbard': '#4a2e22', 'Blade': '#e0e6ee',
}


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def material(name):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    h = COLORS[name].lstrip('#')
    rgb = [srgb_to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)]
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*rgb, 1)
    bsdf.inputs['Roughness'].default_value = 0.8
    mat.diffuse_color = (*rgb, 1)
    return mat


def activate(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def skin_part(name, verts, edges, radii, mat, subdiv=2):
    """由頂點（關節）與邊（骨段）長出圓順的管狀網格。radii：每個頂點的 (x 半徑, y 半徑)。"""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, edges, [])
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    activate(obj)
    skin = obj.modifiers.new('Skin', 'SKIN')
    skin.use_smooth_shade = True
    for i, r in enumerate(radii):
        mesh.skin_vertices[0].data[i].radius = r
    mesh.skin_vertices[0].data[0].use_root = True
    sub = obj.modifiers.new('Subdiv', 'SUBSURF')
    sub.levels = subdiv
    sub.render_levels = subdiv
    bpy.ops.object.modifier_apply(modifier='Skin')
    bpy.ops.object.modifier_apply(modifier='Subdiv')
    obj.data.materials.append(material(mat))
    bpy.ops.object.shade_smooth()
    return obj


def mirror_x(points):
    return [(-x, y, z) for (x, y, z) in points]


def build_body():
    parts = []
    # 衣袍上身＋袖子（寬鬆，比身體粗）
    torso = [(0, 0, 0.58), (0, 0, 0.7), (0, 0, 0.86), (0, 0, 0.97)]
    arm = [(0.15, 0, 0.9), (0.29, 0.01, 0.73), (0.34, -0.01, 0.6)]
    verts = torso + arm + mirror_x(arm)
    edges = [(0, 1), (1, 2), (2, 3), (2, 4), (4, 5), (5, 6), (2, 7), (7, 8), (8, 9)]
    radii = [(0.15, 0.12), (0.135, 0.11), (0.165, 0.125), (0.07, 0.07),
             (0.075, 0.07), (0.075, 0.07), (0.08, 0.075)] * 1
    radii = radii + radii[4:7]
    parts.append(skin_part('Robe', verts, edges, radii, 'Robe'))
    # 手（前臂下段＋拳）
    for side in (1, -1):
        hv = [(0.34 * side, -0.01, 0.6), (0.36 * side, -0.02, 0.5), (0.37 * side, -0.03, 0.45)]
        parts.append(skin_part('Hand' + ('L' if side > 0 else 'R'), hv, [(0, 1), (1, 2)],
                               [(0.04, 0.04), (0.045, 0.05), (0.04, 0.045)], 'Skin', 1))
    # 寬褲（袴）：腰到腳踝，膝下收窄
    leg = [(0.09, 0, 0.58), (0.1, -0.02, 0.32), (0.1, 0, 0.1)]
    verts = [(0, 0, 0.6)] + leg + mirror_x(leg)
    edges = [(0, 1), (1, 2), (2, 3), (0, 4), (4, 5), (5, 6)]
    radii = [(0.14, 0.11), (0.1, 0.095), (0.085, 0.08), (0.06, 0.06), (0.1, 0.095), (0.085, 0.08), (0.06, 0.06)]
    parts.append(skin_part('Pants', verts, edges, radii, 'Pants'))
    # 綁腿與草鞋
    for side in (1, -1):
        fv = [(0.1 * side, 0, 0.14), (0.1 * side, 0, 0.05), (0.1 * side, -0.1, 0.03)]
        parts.append(skin_part('Foot' + ('L' if side > 0 else 'R'), fv, [(0, 1), (1, 2)],
                               [(0.055, 0.055), (0.05, 0.055), (0.045, 0.04)], 'Wrap', 1))
    # 頸
    parts.append(skin_part('Neck', [(0, 0, 0.95), (0, 0, 1.04)], [(0, 1)], [(0.055, 0.055), (0.05, 0.05)], 'Skin', 1))
    activate(parts[0])
    for p in parts:
        p.select_set(True)
    bpy.ops.object.join()
    body = bpy.context.view_layer.objects.active
    body.name = 'HeroBody'
    return body


def add_mesh(op, name, mat, loc, scale=(1, 1, 1), rot=(0, 0, 0), **kw):
    op(location=loc, rotation=rot, **kw)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(material(mat))
    bpy.ops.object.shade_smooth()
    return obj


def build_rigid_parts():
    """掛在骨頭上的硬物：回傳 [(物件, 骨頭名)]"""
    m = bpy.ops.mesh
    out = []
    head_c = (0, 0, 1.22)
    out.append((add_mesh(m.primitive_uv_sphere_add, 'Head', 'Skin', head_c, (1, 0.95, 1.05), segments=32, ring_count=16, radius=0.23), 'head'))
    out.append((add_mesh(m.primitive_uv_sphere_add, 'HairCap', 'Hair', (0, 0.04, 1.27), (1.02, 1, 0.9), segments=24, ring_count=12, radius=0.235), 'head'))
    for side in (1, -1):
        # 眼睛：加大並貼近臉面，3/4 側面也看得到；濃眉往眉心壓低（怒目）
        out.append((add_mesh(m.primitive_uv_sphere_add, 'Eye', 'Hair', (0.075 * side, -0.208, 1.2), (1, 0.45, 1.4), segments=12, ring_count=8, radius=0.042), 'head'))
        out.append((add_mesh(m.primitive_cube_add, 'Brow', 'Hair', (0.08 * side, -0.205, 1.275), (0.075, 0.02, 0.02), (0, side * 0.32, 0), size=1), 'head'))
    # 斗笠：扁圓錐＋內圈暗色＋頂鈕
    out.append((add_mesh(m.primitive_cone_add, 'Hat', 'Hat', (0, 0, 1.43), (1, 1, 1), vertices=40, radius1=0.46, radius2=0.02, depth=0.2), 'head'))
    out.append((add_mesh(m.primitive_cone_add, 'HatUnder', 'HatDark', (0, 0, 1.415), (1, 1, 1), vertices=40, radius1=0.44, radius2=0.02, depth=0.17), 'head'))
    out.append((add_mesh(m.primitive_uv_sphere_add, 'HatKnob', 'HatDark', (0, 0, 1.54), (1, 1, 1), segments=10, ring_count=6, radius=0.025), 'head'))
    # 朱紅腰帶＋結＋兩條帶尾
    out.append((add_mesh(m.primitive_torus_add, 'Sash', 'Sash', (0, 0, 0.66), (1, 0.82, 1.6), major_radius=0.145, minor_radius=0.025), 'hips'))
    out.append((add_mesh(m.primitive_uv_sphere_add, 'SashKnot', 'Sash', (0.07, -0.11, 0.66), (1, 0.7, 1), segments=12, ring_count=8, radius=0.035), 'hips'))
    for k, (x, length) in enumerate(((0.08, 0.2), (0.11, 0.16))):
        out.append((add_mesh(m.primitive_cube_add, 'SashTail%d' % k, 'Sash', (x, -0.115, 0.66 - length / 2), (0.035, 0.008, length), size=1), 'hips'))
    # 衣袍下擺（前後兩片長擺，蓋到大腿）
    out.append((add_mesh(m.primitive_cone_add, 'Skirt', 'RobeDark', (0, 0, 0.5), (1, 0.85, 1), vertices=24, radius1=0.2, radius2=0.15, depth=0.24, end_fill_type='NOTHING'), 'hips'))
    # 背後的刀鞘
    out.append((add_mesh(m.primitive_cylinder_add, 'Scabbard', 'Scabbard', (0.02, 0.15, 0.82), (1, 1, 1), (0, 0.7, 0), vertices=10, radius=0.025, depth=0.62), 'spine'))
    out.append((add_mesh(m.primitive_cylinder_add, 'BackHilt', 'Hilt', (-0.2, 0.15, 1.04), (1, 1, 1), (0, 0.7, 0), vertices=8, radius=0.02, depth=0.16), 'spine'))
    # 手中的刀（出招時顯示）：刃＋護手＋柄，沿 -Y（前方）伸出
    blade_c = (-0.37, -0.36, 0.45)
    out.append((add_mesh(m.primitive_cube_add, 'Blade', 'Blade', blade_c, (0.012, 0.6, 0.045), size=1), 'hand.R'))
    out.append((add_mesh(m.primitive_cylinder_add, 'Guard', 'Steel', (-0.37, -0.06, 0.45), (1, 0.25, 1), (math.pi / 2, 0, 0), vertices=12, radius=0.045, depth=0.02), 'hand.R'))
    out.append((add_mesh(m.primitive_cylinder_add, 'Hilt', 'Hilt', (-0.37, 0.02, 0.45), (1, 1, 1), (math.pi / 2, 0, 0), vertices=8, radius=0.02, depth=0.14), 'hand.R'))
    return out


def parent_to_bone(obj, arm, bone):
    mw = obj.matrix_world.copy()
    obj.parent = arm
    obj.parent_type = 'BONE'
    obj.parent_bone = bone
    obj.matrix_world = mw


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30
    body = build_body()
    rigid = build_rigid_parts()
    arm = build_armature()
    # 身體自動權重綁定（熱擴散）
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    bpy.context.view_layer.update()
    for obj, bone in rigid:
        parent_to_bone(obj, arm, bone)
    build_actions(arm)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=OUT, export_format='GLB', export_yup=True, export_apply=False,
        export_animations=True, export_animation_mode='ACTIONS', export_skins=True,
        export_force_sampling=True, export_materials='EXPORT', export_normals=True,
        export_texcoords=False, export_cameras=False, export_lights=False,
    )
    print('匯出完成：', OUT, os.path.getsize(OUT), 'bytes', '骨頭', len(BONES))


main()
