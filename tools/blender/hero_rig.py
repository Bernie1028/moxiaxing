"""主角骨架：具名骨頭（Blender 座標，Z 朝上、角色面向 -Y）。
名稱沿用 Blender 慣例：.L 在 +X（角色的左手邊）、.R 在 -X；刀拿在 hand.R。
"""
import bpy

# 名稱：(頭, 尾, 父骨頭)
BONES = {
    'root': ((0, 0, 0), (0, 0, 0.2), None),
    'hips': ((0, 0, 0.56), (0, 0, 0.68), 'root'),
    'spine': ((0, 0, 0.68), (0, 0, 0.94), 'hips'),
    'neck': ((0, 0, 0.94), (0, 0, 1.04), 'spine'),
    'head': ((0, 0, 1.04), (0, 0, 1.45), 'neck'),
    'upperarm.L': ((0.15, 0, 0.9), (0.29, 0.01, 0.73), 'spine'),
    'forearm.L': ((0.29, 0.01, 0.73), (0.34, -0.01, 0.6), 'upperarm.L'),
    'hand.L': ((0.34, -0.01, 0.6), (0.37, -0.03, 0.45), 'forearm.L'),
    'upperarm.R': ((-0.15, 0, 0.9), (-0.29, 0.01, 0.73), 'spine'),
    'forearm.R': ((-0.29, 0.01, 0.73), (-0.34, -0.01, 0.6), 'upperarm.R'),
    'hand.R': ((-0.34, -0.01, 0.6), (-0.37, -0.03, 0.45), 'forearm.R'),
    'thigh.L': ((0.09, 0, 0.58), (0.1, -0.02, 0.32), 'hips'),
    'shin.L': ((0.1, -0.02, 0.32), (0.1, 0, 0.1), 'thigh.L'),
    'foot.L': ((0.1, 0, 0.1), (0.1, -0.1, 0.03), 'shin.L'),
    'thigh.R': ((-0.09, 0, 0.58), (-0.1, -0.02, 0.32), 'hips'),
    'shin.R': ((-0.1, -0.02, 0.32), (-0.1, 0, 0.1), 'thigh.R'),
    'foot.R': ((-0.1, 0, 0.1), (-0.1, -0.1, 0.03), 'shin.R'),
}


def build_armature():
    data = bpy.data.armatures.new('HeroRig')
    arm = bpy.data.objects.new('HeroRig', data)
    bpy.context.collection.objects.link(arm)
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (head, tail, _parent) in BONES.items():
        eb = data.edit_bones.new(name)
        eb.head = head
        eb.tail = tail
        eb.roll = 0
    for name, (_head, _tail, parent) in BONES.items():
        if parent:
            eb = data.edit_bones[name]
            eb.parent = data.edit_bones[parent]
            eb.use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in arm.pose.bones:
        pb.rotation_mode = 'XYZ'
    return arm
