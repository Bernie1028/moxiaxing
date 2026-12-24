"""主角建模共用：材質（只帶名稱與底色，遊戲裡換成卡通材質）、選取工具、基本形體。"""
import bpy
from mathutils import Vector

# 配色依設定圖：炭灰偏藍的破袍、近黑燈籠褲、米白纏布、皮革護腕與腰包、草編斗笠；
# 朱紅腰帶保留為遊戲裡的識別色
COLORS = {
    'Skin': '#c3906c', 'Robe': '#3a4458', 'RobeDark': '#2c3242', 'Inner': '#a9a59a', 'Sash': '#b8432f',
    'Rope': '#8a6a44', 'Pants': '#23252c', 'Wrap': '#c4baa2', 'Leather': '#5e4130', 'Sandal': '#7a5638',
    'Hat': '#b8945a', 'HatDark': '#7e6236', 'Hair': '#17161a', 'Steel': '#8e96a0', 'Hilt': '#3a2c24',
    'Scabbard': '#4e3424', 'Blade': '#e0e6ee', 'Mouth': '#5a2e26', 'Face': '#ffffff',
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


def add_mesh(op, name, mat, loc, scale=(1, 1, 1), rot=(0, 0, 0), smooth=True, **kw):
    op(location=loc, rotation=rot, **kw)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(material(mat))
    if smooth:
        bpy.ops.object.shade_smooth()
    return obj


def segment(name, mat, a, b, radius, vertices=10):
    """兩點之間的圓柱（刀鞘、繩子、護腕等）"""
    a, b = Vector(a), Vector(b)
    d = b - a
    obj = add_mesh(bpy.ops.mesh.primitive_cylinder_add, name, mat, (a + b) / 2, vertices=vertices, radius=radius, depth=d.length)
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    return obj
