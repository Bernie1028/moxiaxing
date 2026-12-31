"""持盾墨俑的動作（30 fps；角度慣例同 hero_actions.py：x 正值往前、小腿與前臂負值＝彎曲）。
陶俑動作刻意頓挫：姿勢之間停得久、轉換得快。盾是獨立骨頭，用位移與旋轉表現舉盾、受震、被甩開。
"""
import math

import bpy

from hero_actions import new_action, pose_key

LEG = 1.36  # 腿比原本長多少；身體上下起伏跟著放大，腳底才踩得到地

GUARD_POSE = {
    'thigh.L': (18, 0, -4), 'shin.L': (-22, 0, 0), 'thigh.R': (-14, 0, 6), 'shin.R': (-14, 0, 0),
    'upperarm.L': (48, 0, 6), 'forearm.L': (-50, 0, 0),
    'upperarm.R': (-12, 0, 14), 'forearm.R': (-62, 0, 0), 'hand.R': (-45, 0, 0),
    'spine': (8, 14, 0), 'head': (-4, -12, 0),
}


def key(arm, frame, pose, root_z=0.0, root_rx=0.0, shield=((0, 0, 0), (0, 0, 0))):
    pose_key(arm, frame, pose, root_z * LEG, root_rx)
    loc, rot = shield
    pb = arm.pose.bones['shield']
    pb.location = loc
    pb.rotation_euler = [math.radians(a) for a in rot]
    pb.keyframe_insert('location', frame=frame, group='shield')
    pb.keyframe_insert('rotation_euler', frame=frame, group='shield')


def idle_and_walk(arm):
    new_action(arm, 'Idle')
    key(arm, 0, GUARD_POSE)
    key(arm, 20, {**GUARD_POSE, 'spine': (10, 14, 1), 'head': (-7, -12, -2)}, -0.012, 0, ((0, -0.015, 0), (0, 0, 1)))
    key(arm, 40, GUARD_POSE)
    # 沉重的墊步：盾始終朝前，每一步重踏時整個身體頓一下
    new_action(arm, 'Walk')
    left = {**GUARD_POSE, 'thigh.L': (32, 0, -4), 'shin.L': (-12, 0, 0), 'thigh.R': (-26, 0, 6), 'shin.R': (-16, 0, 0), 'spine': (9, 14, 4)}
    pass_l = {**GUARD_POSE, 'thigh.L': (4, 0, -4), 'shin.L': (-8, 0, 0), 'thigh.R': (24, 0, 6), 'shin.R': (-58, 0, 0)}
    right = {**GUARD_POSE, 'thigh.L': (-26, 0, -4), 'shin.L': (-16, 0, 0), 'thigh.R': (32, 0, 6), 'shin.R': (-12, 0, 0), 'spine': (9, 14, -4)}
    pass_r = {**GUARD_POSE, 'thigh.L': (24, 0, -4), 'shin.L': (-58, 0, 0), 'thigh.R': (4, 0, 6), 'shin.R': (-8, 0, 0)}
    low = ((0, -0.02, 0), (0, 0, 2))
    for frame, pose, z, sh in ((0, left, -0.03, low), (8, pass_l, 0.015, ((0, 0.02, 0), (0, 0, 0))), (16, right, -0.03, low),
                               (24, pass_r, 0.015, ((0, 0.02, 0), (0, 0, 0))), (32, left, -0.03, low)):
        key(arm, frame, pose, z, 0, sh)


def spear_thrust(arm):
    """舉矛（Wind，遊戲 30 格）與突刺＋收矛（Thrust，遊戲 42 格）"""
    side = ((0.1, 0, 0), (0, 14, 0))
    raised = {**GUARD_POSE, 'upperarm.R': (-62, 0, 24), 'forearm.R': (-98, 0, 0), 'hand.R': (-42, 0, 0),
              'spine': (-8, -24, 0), 'head': (4, 22, 0), 'thigh.R': (-26, 0, 6), 'shin.R': (-24, 0, 0)}
    new_action(arm, 'Wind')
    key(arm, 0, GUARD_POSE)
    key(arm, 5, raised, -0.03, 0, side)
    key(arm, 13, {**raised, 'upperarm.R': (-70, 0, 26)}, -0.045, 0, side)
    key(arm, 15, {**raised, 'upperarm.R': (-72, 0, 26)}, -0.05, 0, side)
    stab = {**GUARD_POSE, 'upperarm.R': (78, 0, -4), 'forearm.R': (-6, 0, 0), 'hand.R': (-60, 0, 0),
            'spine': (24, 4, 0), 'head': (-20, -4, 0), 'thigh.L': (52, 0, -4), 'shin.L': (-46, 0, 0), 'thigh.R': (-40, 0, 6), 'shin.R': (-8, 0, 0)}
    out = ((0.14, 0, 0.02), (0, 20, 0))
    new_action(arm, 'Thrust')
    key(arm, 0, {**raised, 'upperarm.R': (-72, 0, 26)}, -0.05, 0, side)
    key(arm, 1, stab, -0.07, 0, out)
    key(arm, 5, stab, -0.07, 0, out)
    key(arm, 13, GUARD_POSE, -0.02)
    key(arm, 21, GUARD_POSE)


def reactions(arm):
    """踉蹌：盾被盪到一旁、門戶大開，搖晃後才站穩（遊戲 60 格）；受擊短震（16 格）；碎裂倒下"""
    open_ = {**GUARD_POSE, 'upperarm.L': (20, 0, -70), 'forearm.L': (-20, 0, 0), 'upperarm.R': (-30, 0, 62), 'forearm.R': (-40, 0, 0),
             'spine': (-26, -10, 0), 'head': (-22, 8, 0), 'thigh.L': (30, 0, 0), 'shin.L': (-20, 0, 0), 'thigh.R': (-30, 0, 0), 'shin.R': (-34, 0, 0)}
    dizzy = {**open_, 'spine': (18, -8, 8), 'head': (20, 0, 14), 'upperarm.L': (10, 0, -38), 'upperarm.R': (5, 0, 34)}
    flung = ((0.1, -0.32, 0.1), (72, 0, -8))  # 盾被劈得往前倒下，露出整個上身
    new_action(arm, 'Stagger')
    key(arm, 0, GUARD_POSE)
    key(arm, 2, open_, -0.02, -6, flung)
    key(arm, 8, open_, -0.03, -6, flung)
    key(arm, 14, dizzy, -0.07, 0, ((0.1, -0.34, 0.08), (76, 0, -4)))
    key(arm, 20, {**dizzy, 'spine': (16, -8, -8), 'head': (18, 0, -14)}, -0.06, 0, ((0.1, -0.34, 0.08), (74, 0, -10)))
    key(arm, 25, {**dizzy, 'spine': (16, 0, 3), 'head': (10, 0, 4)}, -0.05, 0, ((0.06, -0.2, 0.05), (44, 0, -4)))
    key(arm, 30, GUARD_POSE)
    new_action(arm, 'Flinch')
    key(arm, 0, GUARD_POSE)
    key(arm, 1, {**GUARD_POSE, 'spine': (30, 10, 0), 'head': (24, -8, 0)}, -0.04, 4)
    key(arm, 8, GUARD_POSE)
    new_action(arm, 'Dead')
    key(arm, 0, open_, 0, -8, flung)
    key(arm, 6, {**open_, 'thigh.L': (50, 0, 0), 'shin.L': (-95, 0, 0), 'thigh.R': (40, 0, 0), 'shin.R': (-95, 0, 0)}, -0.18, -14, ((0.1, -0.42, 0.12), (82, 0, -8)))
    key(arm, 12, {**dizzy, 'thigh.L': (70, 0, 0), 'shin.L': (-120, 0, 0), 'thigh.R': (60, 0, 0), 'shin.R': (-120, 0, 0), 'spine': (46, 0, 8)}, -0.27, 0, ((0.1, -0.5, 0.14), (88, 0, -8)))


def build_guard_actions(arm):
    bpy.context.view_layer.objects.active = arm
    idle_and_walk(arm)
    spear_thrust(arm)
    reactions(arm)
    arm.animation_data.action = None
