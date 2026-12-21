"""主角的可變形部位（會跟著骨架彎曲）：衣袍上身＋破邊短袖、裸露的手臂與拳、寬鬆燈籠褲、
纏布小腿、草鞋、頸，以及破邊前開衩的長下擺。全部由 Skin 修改器從關節線長出圓順的形體。

比例依設定圖做「半 Q 版」：約 4.5 頭身、寬肩窄腰的成年刀客（不是娃娃臉的 3.5 頭身）。
腿是剛性分段（legs_rigid），膝蓋繞關節乾淨地彎曲；只有褲腰到大腿根跨髖關節做平滑變形。
Blender 座標：Z 朝上、角色面向 -Y；.L 在 +X。
"""
import math

import bmesh
import bpy

from hero_common import activate, material


def skin_part(name, verts, edges, radii, mat, subdiv=2):
    """由關節點與骨段長出圓順的管狀網格。radii：每個點的 (x 半徑, y 半徑)。"""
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
    bpy.ops.object.modifier_apply(modifier='Skin')
    bpy.ops.object.modifier_apply(modifier='Subdiv')
    obj.data.materials.append(material(mat))
    bpy.ops.object.shade_smooth()
    return obj


def mirror_pts(points):
    return [(-x, y, z) for (x, y, z) in points]


def robe_top():
    """衣袍上身：寬肩、胸廓、收腰；短袖到上臂中段、袖口外擴"""
    torso = [(0, 0, 0.62), (0, 0, 0.74), (0, 0, 0.9), (0, 0, 1.0)]
    sleeve = [(0.2, 0, 0.97), (0.3, 0.01, 0.83)]
    verts = torso + sleeve + mirror_pts(sleeve)
    edges = [(0, 1), (1, 2), (2, 3), (2, 4), (4, 5), (2, 6), (6, 7)]
    radii = [(0.16, 0.115), (0.14, 0.105), (0.19, 0.125), (0.08, 0.075),
             (0.085, 0.08), (0.095, 0.09), (0.085, 0.08), (0.095, 0.09)]
    obj = skin_part('RobeTop', verts, edges, radii, 'Robe')
    tatter_sleeves(obj)
    return obj


def tatter_sleeves(obj):
    """袖口破邊：把袖口一圈頂點上下錯開，像撕裂的布"""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for v in bm.verts:
        x, y, z = v.co
        if abs(x) > 0.27 and z < 0.86:
            k = math.sin(math.atan2(y, x) * 9 + x * 40)
            v.co.z += 0.025 * k
    bm.to_mesh(obj.data)
    bm.free()


def arms():
    """裸露的上臂（藏在袖內）、前臂與拳：一條連續的形體，手和手臂之間不會有縫"""
    parts = []
    for side in (1, -1):
        pts = [(0.2 * side, 0, 0.96), (0.3 * side, 0.01, 0.82), (0.345 * side, -0.01, 0.66),
               (0.36 * side, -0.02, 0.6), (0.365 * side, -0.03, 0.55)]
        radii = [(0.065, 0.062), (0.058, 0.056), (0.046, 0.044), (0.062, 0.066), (0.055, 0.06)]
        parts.append(skin_part('Arm' + ('L' if side > 0 else 'R'), pts, [(0, 1), (1, 2), (2, 3), (3, 4)], radii, 'Skin'))
    return parts


def pelvis():
    """褲腰到大腿根：唯一跨髖關節變形的褲子部位（自動權重），蓋住大腿段的接縫"""
    verts = [(0, 0, 0.66), (0.085, 0, 0.58), (-0.085, 0, 0.58)]
    radii = [(0.15, 0.11), (0.1, 0.096), (0.1, 0.096)]
    return skin_part('Pelvis', verts, [(0, 1), (0, 2)], radii, 'Pants')


KNEE = (0.105, -0.02, 0.38)


def legs_rigid():
    """腿拆成剛性分段：大腿褲管掛大腿骨；膝蓋接頭、膝下褲管、綁腿、腳掌掛小腿骨。
    膝蓋因此乾淨地繞關節彎曲，不會像整條平滑變形那樣在膝蓋處糊成橡皮。回傳 [(物件, 骨頭)]"""
    out = []
    for side in (1, -1):
        s = 'L' if side > 0 else 'R'
        knee = (KNEE[0] * side, KNEE[1], KNEE[2])
        thigh = skin_part('Thigh' + s, [(0.09 * side, 0, 0.6), knee], [(0, 1)], [(0.1, 0.096), (0.088, 0.085)], 'Pants')
        # 膝下燈籠褲：膝蓋處最鼓、往下收進綁腿（設定圖的寬褲在膝下紮起）
        joint = skin_part('Knee' + s, [knee, (0.103 * side, -0.012, 0.31), (0.1 * side, 0, 0.25)], [(0, 1), (1, 2)],
                          [(0.092, 0.09), (0.09, 0.088), (0.068, 0.066)], 'Pants')
        wrap = skin_part('Wrap' + s, [(0.1 * side, 0, 0.27), (0.1 * side, 0, 0.08)], [(0, 1)], [(0.07, 0.068), (0.055, 0.058)], 'Wrap', 1)
        foot = skin_part('Foot' + s, [(0.1 * side, 0.005, 0.1), (0.1 * side, -0.05, 0.05), (0.1 * side, -0.12, 0.04)],
                         [(0, 1), (1, 2)], [(0.055, 0.052), (0.052, 0.04), (0.046, 0.032)], 'Skin', 1)
        out.append((thigh, 'thigh.' + s))
        out += [(o, 'shin.' + s) for o in (joint, wrap, foot)]
    return out


def neck():
    return skin_part('Neck', [(0, 0, 0.98), (0, -0.005, 1.07)], [(0, 1)], [(0.07, 0.066), (0.065, 0.06)], 'Skin', 1)


def long_skirt():
    """及膝長下擺：腰下開始外擴的布筒，前方開衩、下緣撕成長短不一的破布條"""
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=1, depth=1, end_fill_type='NOTHING', location=(0, 0, 0))
    obj = bpy.context.active_object
    obj.name = 'Skirt'
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    top_z, bottom_z = 0.68, 0.34
    for v in bm.verts:
        a = math.atan2(v.co.y, v.co.x)
        t = v.co.z + 0.5  # 0 下緣、1 上緣
        r = 0.175 + (1 - t) * 0.05
        z = bottom_z + t * (top_z - bottom_z)
        if t < 0.5:
            z += (abs(math.sin(a * 7.0)) * 0.05 + abs(math.sin(a * 13.0 + 1.0)) * 0.03) * (0.5 - t) * 2
        v.co.x, v.co.y, v.co.z = math.cos(a) * r, math.sin(a) * r * 0.78, z
    # 前方開衩：刪掉正前方（-Y）一窄條面
    front = [f for f in bm.faces if f.calc_center_median().y < -0.12 and abs(f.calc_center_median().x) < 0.035]
    bmesh.ops.delete(bm, geom=front, context='FACES')
    bm.to_mesh(obj.data)
    bm.free()
    solid = obj.modifiers.new('Solid', 'SOLIDIFY')
    solid.thickness = 0.012
    activate(obj)
    bpy.ops.object.modifier_apply(modifier='Solid')
    obj.data.materials.append(material('RobeDark'))
    bpy.ops.object.shade_smooth()
    return obj


def build_body():
    """回傳 (自動權重綁定的身體, [(剛性腿部件, 骨頭)])"""
    legs = legs_rigid()
    parts = [robe_top(), *arms(), pelvis(), neck(), long_skirt()]
    activate(parts[0])
    for p in parts:
        p.select_set(True)
    bpy.ops.object.join()
    body = bpy.context.view_layer.objects.active
    body.name = 'HeroBody'
    return body, legs
