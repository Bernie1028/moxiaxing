"""主角動作：以關鍵影格（30 fps，Bezier 曲線補間）寫成 Blender action，匯出成 glTF 動畫片段。

角度單位為度，(x, y, z) 為骨頭本地尤拉角：
  x：往角色前方（-Y）擺（腿往前抬、手往前揮、上身前傾為正）
  y：繞骨頭本身旋轉（軀幹、頭的左右扭轉）
  z：往側面擺（手臂外展、上身側彎）
走與跑依人體步態的關節角度曲線產生（hero_gait.py）；斬擊依劍道劈擊的上揮／下劈分解；
待機是重心左右移動的備戰站姿。
"""
import math

import bpy

from hero_gait import build_gait
from hero_slashes import build_slashes

ARM_OUT = {'upperarm.L': (0, 0, -6), 'upperarm.R': (0, 0, 6)}


# 全身骨頭的滾轉已在 hero_rig.py 對齊（本地 Z 朝前），所有骨頭 x 正值都是往前擺。
# 唯一例外是撰寫習慣：前臂以「負值＝手肘彎曲」撰寫（和小腿「負值＝膝蓋彎曲」對稱），
# 但手肘解剖上是往前彎、膝蓋往後彎，所以寫入時前臂要反號
ELBOW = {'forearm.L', 'forearm.R'}


def pose_key(arm, frame, pose, root_z=0.0, root_rx=0.0):
    for pb in arm.pose.bones:
        x, y, z = pose.get(pb.name, ARM_OUT.get(pb.name, (0, 0, 0)))
        if pb.name in ELBOW:
            x = -x
        pb.rotation_euler = [math.radians(a) for a in (x, y, z)]
        pb.keyframe_insert('rotation_euler', frame=frame, group=pb.name)
    root = arm.pose.bones['root']
    root.location = (0, root_z, 0)  # 骨頭本地 Y 沿骨頭方向，即世界的上下
    root.keyframe_insert('location', frame=frame, group='root')
    root.rotation_euler = (math.radians(root_rx), 0, 0)
    root.keyframe_insert('rotation_euler', frame=frame, group='root')


def new_action(arm, name):
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    arm.animation_data_create()
    arm.animation_data.action = act
    return act


def idle(arm):
    """備戰站姿：雙腳前後開立、膝微彎，重心左右緩慢移動、呼吸起伏，右手垂在刀側"""
    new_action(arm, 'Idle')
    base = {
        'thigh.L': (14, 0, -4), 'shin.L': (-16, 0, 0), 'foot.L': (2, 0, 0),
        'thigh.R': (-8, 0, 5), 'shin.R': (-12, 0, 0), 'foot.R': (12, 0, 0),
        'upperarm.L': (8, 0, -14), 'forearm.L': (-22, 0, 0),
        'upperarm.R': (4, 0, 12), 'forearm.R': (-14, 0, 0),
        'hips': (0, 8, 0), 'spine': (4, -10, 0), 'head': (-2, 6, 0),
    }
    shift = {**base, 'hips': (0, 8, 3), 'spine': (6, -11, -2), 'head': (-4, 5, 1),
             'upperarm.L': (10, 0, -16), 'upperarm.R': (2, 0, 14), 'forearm.L': (-26, 0, 0)}
    pose_key(arm, 0, base, -0.015)
    pose_key(arm, 24, shift, -0.024)
    pose_key(arm, 48, base, -0.015)


def airborne(arm):
    new_action(arm, 'Jump')
    jump = {'thigh.L': (80, 0, -6), 'shin.L': (-110, 0, 0), 'foot.L': (20, 0, 0),
            'thigh.R': (20, 0, 6), 'shin.R': (-60, 0, 0), 'foot.R': (30, 0, 0),
            'upperarm.L': (-50, 0, -40), 'forearm.L': (-30, 0, 0),
            'upperarm.R': (55, 0, 35), 'forearm.R': (-45, 0, 0),
            'hips': (0, 10, 0), 'spine': (12, -12, 0), 'head': (-10, 6, 0)}
    pose_key(arm, 0, jump)
    pose_key(arm, 6, {**jump, 'thigh.L': (85, 0, -6), 'spine': (14, -12, 0)})
    new_action(arm, 'Fall')
    fall = {'thigh.L': (30, 0, -8), 'shin.L': (-35, 0, 0), 'foot.L': (-10, 0, 0),
            'thigh.R': (-15, 0, 8), 'shin.R': (-25, 0, 0),
            'upperarm.L': (-25, 0, -60), 'forearm.L': (-25, 0, 0),
            'upperarm.R': (20, 0, 60), 'forearm.R': (-30, 0, 0),
            'spine': (-6, 0, 0), 'head': (8, 0, 0)}
    pose_key(arm, 0, fall)
    pose_key(arm, 6, {**fall, 'upperarm.L': (-30, 0, -66), 'upperarm.R': (24, 0, 66)})


def attack(arm):
    """斬（依劍道正面劈擊的分解）：雙手持刀。
    上揮：肩、肘屈曲，雙手舉刀過頭，重心後移；下劈：肩、肘、手腕依序伸直，前腳踏出、上身前傾，
    手腕在最後一刻下壓讓刀尖停在前下方；最後收勢。
    遊戲裡依出招格數對時間軸：第 1～3 格上揮、第 4～10 格判定（下劈＋過衝）、之後收勢。"""
    new_action(arm, 'Attack')
    feet = {'thigh.L': (25, 0, -6), 'shin.L': (-25, 0, 0), 'thigh.R': (-20, 0, 6), 'shin.R': (-15, 0, 0), 'foot.R': (10, 0, 0)}
    # 上揮：雙臂往前上方舉過頭（肩屈曲約 160°、肘彎），刀身往後倒在肩後
    raise_ = {**feet, 'upperarm.R': (160, 0, -18), 'forearm.R': (-60, 0, 0), 'hand.R': (15, 0, 0),
              'upperarm.L': (155, 0, 28), 'forearm.L': (-70, 0, 0),
              'hips': (0, 4, 0), 'spine': (-6, 6, 0), 'head': (6, -4, 0)}
    lunge = {'thigh.L': (55, 0, -6), 'shin.L': (-45, 0, 0), 'foot.L': (5, 0, 0),
             'thigh.R': (-38, 0, 6), 'shin.R': (-10, 0, 0), 'foot.R': (25, 0, 0)}
    # 下劈：雙臂伸直落到前方略低於水平，手腕下壓讓刀尖指向前下方
    cut = {**lunge, 'upperarm.R': (60, 0, -12), 'forearm.R': (-10, 0, 0), 'hand.R': (-75, 0, 0),
           'upperarm.L': (50, 0, 22), 'forearm.L': (-25, 0, 0),
           'hips': (0, -4, 0), 'spine': (22, -6, 0), 'head': (-16, 4, 0)}
    follow = {**cut, 'upperarm.R': (52, 0, -8), 'hand.R': (-85, 0, 0), 'upperarm.L': (48, 0, 18), 'spine': (26, -8, 0)}
    settle = {**lunge, 'thigh.L': (40, 0, -6), 'upperarm.R': (30, 0, 12), 'forearm.R': (-30, 0, 0), 'hand.R': (-55, 0, 0),
              'upperarm.L': (0, 0, -12), 'forearm.L': (-25, 0, 0), 'spine': (12, -6, 0), 'head': (-8, 4, 0)}
    pose_key(arm, 0, {**feet, 'upperarm.R': (40, 0, 0), 'forearm.R': (-60, 0, 0), 'hand.R': (-30, 0, 0), 'upperarm.L': (30, 0, 15), 'forearm.L': (-60, 0, 0)}, -0.02)
    pose_key(arm, 2, raise_, -0.01)
    pose_key(arm, 3, raise_, -0.015)
    pose_key(arm, 5, cut, -0.07)
    pose_key(arm, 6, follow, -0.08)
    pose_key(arm, 8, settle, -0.05)
    pose_key(arm, 10, settle, -0.035)


def hurt_and_dead(arm):
    new_action(arm, 'Hurt')
    hit = {'spine': (-25, 10, 0), 'head': (-20, -8, 0), 'hips': (0, -5, 0),
           'upperarm.L': (-50, 0, -50), 'forearm.L': (-40, 0, 0), 'upperarm.R': (-45, 0, 50), 'forearm.R': (-35, 0, 0),
           'thigh.L': (20, 0, 0), 'shin.L': (-30, 0, 0), 'thigh.R': (-10, 0, 0)}
    pose_key(arm, 0, {**hit, 'spine': (-15, 6, 0)})
    pose_key(arm, 2, hit)
    pose_key(arm, 6, {**hit, 'spine': (-20, 8, 0)})
    new_action(arm, 'Dead')
    pose_key(arm, 0, hit)
    pose_key(arm, 6, {**hit, 'spine': (-10, 0, 0), 'thigh.L': (10, 0, 0), 'shin.L': (-60, 0, 0)}, -0.08, -10)
    pose_key(arm, 14, {**hit, 'spine': (-30, 0, 0), 'upperarm.L': (-90, 0, -60)}, -0.3, -55)
    pose_key(arm, 22, {**hit, 'spine': (-5, 0, 0), 'thigh.L': (45, 0, 0), 'upperarm.L': (-120, 0, -70)}, -0.55, -88)
    pose_key(arm, 26, {**hit, 'spine': (-8, 0, 0), 'thigh.L': (40, 0, 0), 'upperarm.L': (-115, 0, -70)}, -0.53, -86)


def build_actions(arm):
    bpy.context.view_layer.objects.active = arm
    idle(arm)
    build_gait(arm, new_action, pose_key)
    airborne(arm)
    attack(arm)
    build_slashes(arm, new_action, pose_key)
    hurt_and_dead(arm)
    arm.animation_data.action = None
