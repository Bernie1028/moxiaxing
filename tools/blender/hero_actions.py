"""主角動作：以關鍵影格（30 fps）寫成 Blender action，匯出成 glTF 動畫片段。
角度單位為度，(x, y, z) 為骨頭本地的尤拉角；x 正值讓骨頭往角色前方（-Y）擺。
"""
import math

import bpy

NEUTRAL_ARM = {'upperarm.L': (0, 0, -8), 'upperarm.R': (0, 0, 8)}


def pose_key(arm, frame, pose, root_z=0.0, root_rx=0.0):
    for pb in arm.pose.bones:
        rot = pose.get(pb.name, NEUTRAL_ARM.get(pb.name, (0, 0, 0)))
        pb.rotation_euler = [math.radians(a) for a in rot]
        pb.keyframe_insert('rotation_euler', frame=frame, group=pb.name)
    root = arm.pose.bones['root']
    root.location = (0, root_z, 0)  # 骨頭本地 Y 沿骨頭方向，即世界的上下
    root.keyframe_insert('location', frame=frame, group='root')
    root.rotation_euler = (math.radians(root_rx), 0, 0)
    root.keyframe_insert('rotation_euler', frame=frame, group='root')


def mirror(pose):
    """左右互換（擺動方向相同）"""
    out = {}
    for name, rot in pose.items():
        if name.endswith('.L'):
            out[name[:-2] + '.R'] = rot
        elif name.endswith('.R'):
            out[name[:-2] + '.L'] = rot
        else:
            out[name] = rot
    return out


def gait(thigh, shin_front, shin_back, arm_swing, forearm, lean):
    stride = {
        'thigh.L': (thigh, 0, 0), 'shin.L': (shin_front, 0, 0),
        'thigh.R': (-thigh, 0, 0), 'shin.R': (shin_back, 0, 0),
        'upperarm.L': (-arm_swing, 0, -10), 'forearm.L': (forearm, 0, 0),
        'upperarm.R': (arm_swing, 0, 10), 'forearm.R': (forearm, 0, 0),
        'spine': (lean, 0, 0), 'head': (-lean * 0.6, 0, 0),
    }
    passing = {
        'thigh.L': (0, 0, 0), 'shin.L': (shin_back * 0.6, 0, 0),
        'thigh.R': (0, 0, 0), 'shin.R': (shin_front, 0, 0),
        'spine': (lean, 0, 0), 'head': (-lean * 0.6, 0, 0),
        'forearm.L': (forearm, 0, 0), 'forearm.R': (forearm, 0, 0),
    }
    return stride, passing


def new_action(arm, name):
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    arm.animation_data_create()
    arm.animation_data.action = act
    return act


def loop_cycle(arm, name, length, stride, passing, bob):
    new_action(arm, name)
    q = length // 4
    pose_key(arm, 0, stride, 0)
    pose_key(arm, q, passing, bob)
    pose_key(arm, 2 * q, mirror(stride), 0)
    pose_key(arm, 3 * q, mirror(passing), bob)
    pose_key(arm, length, stride, 0)


def build_actions(arm):
    bpy.context.view_layer.objects.active = arm
    # 待機：呼吸起伏
    new_action(arm, 'Idle')
    calm = {'spine': (3, 0, 0), 'upperarm.L': (4, 0, -10), 'upperarm.R': (6, 0, 12), 'forearm.R': (-12, 0, 0)}
    breathe = {'spine': (6, 0, 0), 'head': (-3, 0, 0), 'upperarm.L': (2, 0, -12), 'upperarm.R': (4, 0, 14), 'forearm.R': (-14, 0, 0)}
    pose_key(arm, 0, calm, 0)
    pose_key(arm, 20, breathe, -0.008)
    pose_key(arm, 40, calm, 0)
    # 走、跑
    loop_cycle(arm, 'Walk', 24, *gait(26, -8, -28, 18, -15, 6), 0.02)
    loop_cycle(arm, 'Run', 16, *gait(48, -18, -75, 42, -55, 16), 0.04)
    # 跳（上升）、落下：單格姿勢
    new_action(arm, 'Jump')
    jump = {'thigh.L': (75, 0, 0), 'shin.L': (-95, 0, 0), 'thigh.R': (15, 0, 0), 'shin.R': (-35, 0, 0),
            'upperarm.L': (-35, 0, -35), 'upperarm.R': (40, 0, 30), 'forearm.R': (-30, 0, 0), 'spine': (8, 0, 0)}
    pose_key(arm, 0, jump)
    pose_key(arm, 4, jump)
    new_action(arm, 'Fall')
    fall = {'thigh.L': (25, 0, 0), 'shin.L': (-25, 0, 0), 'thigh.R': (-12, 0, 0), 'shin.R': (-10, 0, 0),
            'upperarm.L': (-20, 0, -45), 'upperarm.R': (10, 0, 45), 'spine': (-4, 0, 0)}
    pose_key(arm, 0, fall)
    pose_key(arm, 4, fall)
    # 斬：舉刀（0～3）→ 斬下（3～6）→ 收招（6～10）；遊戲裡依出招格數直接對時間
    new_action(arm, 'Attack')
    stance = {'thigh.L': (30, 0, 0), 'shin.L': (-20, 0, 0), 'thigh.R': (-25, 0, 0), 'shin.R': (-15, 0, 0)}
    wind = {**stance, 'upperarm.R': (-150, 0, 20), 'forearm.R': (-40, 0, 0), 'upperarm.L': (25, 0, -30), 'spine': (-6, 0, 22)}
    cut = {**stance, 'upperarm.R': (75, 0, 10), 'forearm.R': (-5, 0, 0), 'upperarm.L': (-20, 0, -25), 'spine': (18, 0, -28), 'head': (-8, 0, 10)}
    rec = {**stance, 'upperarm.R': (30, 0, 15), 'forearm.R': (-20, 0, 0), 'spine': (8, 0, -10)}
    pose_key(arm, 0, wind)
    pose_key(arm, 3, wind)
    pose_key(arm, 6, cut, -0.03)
    pose_key(arm, 10, rec)
    # 受傷：上身後仰、雙手張開
    new_action(arm, 'Hurt')
    hurt = {'spine': (-22, 0, 0), 'head': (-15, 0, 0), 'upperarm.L': (-45, 0, -40), 'upperarm.R': (-45, 0, 40),
            'thigh.L': (15, 0, 0), 'shin.L': (-20, 0, 0)}
    pose_key(arm, 0, hurt)
    pose_key(arm, 4, hurt)
    # 倒地：往後仰倒
    new_action(arm, 'Dead')
    pose_key(arm, 0, hurt)
    pose_key(arm, 10, {**hurt, 'spine': (-30, 0, 0)}, -0.15, -40)
    pose_key(arm, 22, {**hurt, 'spine': (-10, 0, 0), 'thigh.L': (40, 0, 0)}, -0.5, -85)
    arm.animation_data.action = None
