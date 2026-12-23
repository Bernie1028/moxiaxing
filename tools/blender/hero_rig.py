"""主角骨架：具名骨頭（Blender 座標，Z 朝上、角色面向 -Y）。
名稱沿用 Blender 慣例：.L 在 +X（角色的左手邊）、.R 在 -X；刀拿在 hand.R。
關節位置和 hero_body.py 的形體一致（約 4.5 頭身、寬肩窄腰）。
"""
import bpy

# 名稱：(頭, 尾, 父骨頭)
BONES = {
    'root': ((0, 0, 0), (0, 0, 0.2), None),
    'hips': ((0, 0, 0.62), (0, 0, 0.74), 'root'),
    'spine': ((0, 0, 0.74), (0, 0, 0.98), 'hips'),
    'neck': ((0, 0, 0.98), (0, -0.005, 1.07), 'spine'),
    'head': ((0, -0.005, 1.07), (0, 0, 1.42), 'neck'),
    'upperarm.L': ((0.2, 0, 0.96), (0.3, 0.01, 0.82), 'spine'),
    'forearm.L': ((0.3, 0.01, 0.82), (0.345, -0.01, 0.66), 'upperarm.L'),
    'hand.L': ((0.345, -0.01, 0.66), (0.365, -0.03, 0.55), 'forearm.L'),
    'upperarm.R': ((-0.2, 0, 0.96), (-0.3, 0.01, 0.82), 'spine'),
    'forearm.R': ((-0.3, 0.01, 0.82), (-0.345, -0.01, 0.66), 'upperarm.R'),
    'hand.R': ((-0.345, -0.01, 0.66), (-0.365, -0.03, 0.55), 'forearm.R'),
    'thigh.L': ((0.09, 0, 0.62), (0.105, -0.02, 0.38), 'hips'),
    'shin.L': ((0.105, -0.02, 0.38), (0.1, 0, 0.08), 'thigh.L'),
    'foot.L': ((0.1, 0, 0.08), (0.1, -0.11, 0.035), 'shin.L'),
    'thigh.R': ((-0.09, 0, 0.62), (-0.105, -0.02, 0.38), 'hips'),
    'shin.R': ((-0.105, -0.02, 0.38), (-0.1, 0, 0.08), 'thigh.R'),
    'foot.R': ((-0.1, 0, 0.08), (-0.1, -0.11, 0.035), 'shin.R'),
}


def build_armature(bones=BONES):
    data = bpy.data.armatures.new('HeroRig')
    arm = bpy.data.objects.new('HeroRig', data)
    bpy.context.collection.objects.link(arm)
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (head, tail, _parent) in bones.items():
        eb = data.edit_bones.new(name)
        eb.head = head
        eb.tail = tail
        # 明確指定滾轉：每根骨頭的本地 Z 軸都朝角色正前方（-Y）。
        # 不能用 roll = 0：接近垂直的骨頭（大腿、小腿）方向只要差一點，自動算出的本地軸就會左右顛倒，
        # 同樣的「膝蓋彎曲」角度在小腿上會變成往前折（實測過）。對齊後全身的 x 旋轉都是同一個前後方向
        eb.align_roll((0, -1, 0))
    for name, (_head, _tail, parent) in bones.items():
        if parent:
            eb = data.edit_bones[name]
            eb.parent = data.edit_bones[parent]
            eb.use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in arm.pose.bones:
        pb.rotation_mode = 'XYZ'
    return arm
