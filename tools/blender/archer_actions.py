"""墨弩手的動作（30 fps；角度慣例同 hero_actions.py：x 正值往前）。
bow 骨頭帶著雙臂與弩：x 正值＝弩口朝下。平時壓低，瞄準時舉平並定住，放箭後往上彈。
"""
import bpy

from hero_actions import new_action
from hero_actions import pose_key as hero_pose_key

LEG = 0.83  # 腿比原本短多少；身體上下起伏跟著縮小，腳底才踩得到地


def pose_key(arm, frame, pose, root_z=0.0, root_rx=0.0):
    hero_pose_key(arm, frame, pose, root_z * LEG, root_rx)


STAND = {
    'thigh.L': (16, 0, -5), 'shin.L': (-18, 0, 0), 'thigh.R': (-14, 0, 6), 'shin.R': (-10, 0, 0),
    'spine': (4, 0, 0), 'head': (4, 0, 0), 'bow': (40, 0, 0), 'cape': (0, 0, 0), 'tail': (-4, 0, 0),
}
# 沉成弓步、弩身舉平；弩口高度要對上遊戲裡箭飛出的高度（js/archer.js 的 hand）
AIM = {
    **STAND, 'thigh.L': (68, 0, -6), 'shin.L': (-68, 0, 0), 'thigh.R': (-20, 0, 7), 'shin.R': (-44, 0, 0),
    'spine': (8, 0, 0), 'head': (-4, 0, 0), 'bow': (-8, 0, 0), 'tail': (-14, 0, 0),
}


def idle(arm):
    new_action(arm, 'Idle')
    pose_key(arm, 0, STAND, -0.015)
    pose_key(arm, 24, {**STAND, 'spine': (6, 0, 1), 'head': (2, 0, -2), 'bow': (43, 0, 0), 'cape': (2, 0, 0), 'tail': (-7, 0, 1)}, -0.024)
    pose_key(arm, 48, STAND, -0.015)


def shoot(arm):
    """瞄準（遊戲 44 格）：前三分之一就舉平，之後穩穩定住，最後往前一沉；放箭（18 格）：弩身往上彈、上身後仰再收回"""
    new_action(arm, 'Aim')
    pose_key(arm, 0, STAND, -0.015)
    pose_key(arm, 6, {**AIM, 'bow': (-14, 0, 0)}, -0.18)
    pose_key(arm, 9, AIM, -0.2)
    pose_key(arm, 18, AIM, -0.203)
    pose_key(arm, 22, {**AIM, 'spine': (12, 0, 0), 'bow': (-12, 0, 0)}, -0.21)
    new_action(arm, 'Shoot')
    pose_key(arm, 0, AIM, -0.2)
    pose_key(arm, 1, {**AIM, 'spine': (-8, 0, 0), 'head': (4, 0, 0), 'bow': (-24, 0, 0), 'cape': (-14, 0, 0), 'tail': (10, 0, 0)}, -0.19, -3)
    pose_key(arm, 4, {**AIM, 'spine': (-2, 0, 0), 'bow': (-14, 0, 0), 'cape': (6, 0, 0)}, -0.18, -1)
    pose_key(arm, 9, STAND, -0.015)


def dead(arm):
    """往後軟倒、弩脫力下垂（墨散溶解同時進行）"""
    new_action(arm, 'Dead')
    pose_key(arm, 0, {**AIM, 'spine': (-20, 0, 0), 'head': (-24, 0, 0), 'bow': (-40, 0, 10)}, -0.16, -8)
    pose_key(arm, 5, {**STAND, 'thigh.L': (52, 0, 0), 'shin.L': (-96, 0, 0), 'thigh.R': (40, 0, 0), 'shin.R': (-92, 0, 0), 'spine': (-14, 0, 6), 'head': (18, 0, 10), 'bow': (48, 0, 12)}, -0.26, -10)
    pose_key(arm, 12, {**STAND, 'thigh.L': (74, 0, 0), 'shin.L': (-128, 0, 0), 'thigh.R': (62, 0, 0), 'shin.R': (-126, 0, 0), 'spine': (42, 0, 8), 'head': (30, 0, 12), 'bow': (72, 0, 14)}, -0.42, 0)


def build_archer_actions(arm):
    bpy.context.view_layer.objects.active = arm
    idle(arm)
    shoot(arm)
    dead(arm)
    arm.animation_data.action = None
