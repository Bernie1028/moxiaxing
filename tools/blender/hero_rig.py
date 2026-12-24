"""主角骨架：具名骨頭（Blender 座標，Z 朝上、角色面向 -Y）。
名稱沿用 Blender 慣例：.L 在 +X（角色的左手邊）、.R 在 -X；刀拿在 hand.R。
比例約 3.7 頭身：頭仍比真人大（表情讀得到），但肩寬腰窄、腿長，是成年刀客而不是娃娃。
"""
import bpy

# 名稱：(頭, 尾, 父骨頭)
BONES = {
    'root': ((0, 0, 0), (0, 0, 0.2), None),
    'hips': ((0, 0, 0.56), (0, 0, 0.66), 'root'),
    'spine': ((0, 0, 0.66), (0, 0, 0.9), 'hips'),
    'neck': ((0, 0.012, 0.92), (0, 0, 1.0), 'spine'),
    'head': ((0, 0, 1.0), (0, 0, 1.36), 'neck'),
    'upperarm.L': ((0.2, 0, 0.875), (0.285, 0.01, 0.73), 'spine'),
    'forearm.L': ((0.285, 0.01, 0.73), (0.325, -0.015, 0.575), 'upperarm.L'),
    'hand.L': ((0.325, -0.015, 0.575), (0.34, -0.03, 0.48), 'forearm.L'),
    'upperarm.R': ((-0.2, 0, 0.875), (-0.285, 0.01, 0.73), 'spine'),
    'forearm.R': ((-0.285, 0.01, 0.73), (-0.325, -0.015, 0.575), 'upperarm.R'),
    'hand.R': ((-0.325, -0.015, 0.575), (-0.34, -0.03, 0.48), 'forearm.R'),
    'thigh.L': ((0.09, 0, 0.55), (0.11, -0.02, 0.33), 'hips'),
    'shin.L': ((0.11, -0.02, 0.33), (0.112, 0, 0.075), 'thigh.L'),
    'foot.L': ((0.112, 0, 0.075), (0.112, -0.11, 0.03), 'shin.L'),
    'thigh.R': ((-0.09, 0, 0.55), (-0.11, -0.02, 0.33), 'hips'),
    'shin.R': ((-0.11, -0.02, 0.33), (-0.112, 0, 0.075), 'thigh.R'),
    'foot.R': ((-0.112, 0, 0.075), (-0.112, -0.11, 0.03), 'shin.R'),
}

FORWARD = (0, -1, 0)
# 腳掌本身就朝前，不能再用「朝前」當滾轉基準；改朝上後，x 正值＝腳尖往上勾
HERO_ROLL = {'foot.L': (0, 0, 1), 'foot.R': (0, 0, 1)}


def build_armature(bones=BONES, roll=None):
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
        eb.align_roll((roll or {}).get(name, FORWARD))
    for name, (_head, _tail, parent) in bones.items():
        if parent:
            eb = data.edit_bones[name]
            eb.parent = data.edit_bones[parent]
            eb.use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in arm.pose.bones:
        pb.rotation_mode = 'XYZ'
    return arm
