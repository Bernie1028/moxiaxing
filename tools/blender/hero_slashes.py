"""連斬的第二、三刀動作（第一刀在 hero_actions.py 的 attack）。角度慣例同 hero_actions.py。

遊戲依出招格數對時間軸（每格動畫 = 遊戲 2 格）：
  第二刀「反手橫斬」：第 1 格收刀到左腰、第 2～4 格由左往右橫掃，靠腰與胸的扭轉帶動手臂。
  第三刀「躍步重劈」：第 1～3 格騰身舉刀過頭、第 4～7 格全身下劈，第 9 格後停住、慢慢收勢。
"""

LUNGE = {'thigh.L': (55, 0, -6), 'shin.L': (-45, 0, 0), 'foot.L': (5, 0, 0),
         'thigh.R': (-38, 0, 6), 'shin.R': (-10, 0, 0), 'foot.R': (25, 0, 0)}


def backhand(arm, new_action, pose_key):
    new_action(arm, 'Attack2')
    # 換右腳在前：和第一刀左右交錯，連起來才有步伐感
    step = {'thigh.R': (45, 0, 6), 'shin.R': (-42, 0, 0), 'thigh.L': (-32, 0, -6), 'shin.L': (-14, 0, 0), 'foot.L': (22, 0, 0)}
    coil = {**step, 'hips': (0, -14, 0), 'spine': (14, -38, 0), 'head': (-6, 34, 0),
            'upperarm.R': (58, 0, -52), 'forearm.R': (-55, 0, 0), 'hand.R': (-50, 0, 0),
            'upperarm.L': (20, 0, -20), 'forearm.L': (-50, 0, 0)}
    sweep = {**step, 'hips': (0, 10, 0), 'spine': (12, 24, 0), 'head': (-6, -22, 0),
             'upperarm.R': (78, 0, 22), 'forearm.R': (-8, 0, 0), 'hand.R': (-72, 0, 0),
             'upperarm.L': (-30, 0, -48), 'forearm.L': (-30, 0, 0)}
    follow = {**sweep, 'hips': (0, 16, 0), 'spine': (10, 42, 0), 'head': (-4, -38, 0), 'upperarm.R': (68, 0, 58)}
    settle = {**step, 'hips': (0, 8, 0), 'spine': (10, 16, 0), 'head': (-6, -14, 0),
              'upperarm.R': (30, 0, 34), 'forearm.R': (-30, 0, 0), 'hand.R': (-55, 0, 0),
              'upperarm.L': (0, 0, -20), 'forearm.L': (-25, 0, 0)}
    pose_key(arm, 0, coil, -0.05)
    pose_key(arm, 1, coil, -0.06)
    pose_key(arm, 3, sweep, -0.07)
    pose_key(arm, 5, follow, -0.07)
    pose_key(arm, 8, settle, -0.05)
    pose_key(arm, 10, settle, -0.04)


def heavy(arm, new_action, pose_key):
    new_action(arm, 'Attack3')
    gather = {'thigh.L': (50, 0, -6), 'shin.L': (-75, 0, 0), 'thigh.R': (20, 0, 6), 'shin.R': (-60, 0, 0), 'foot.R': (25, 0, 0),
              'upperarm.R': (70, 0, -10), 'forearm.R': (-80, 0, 0), 'upperarm.L': (65, 0, 24), 'forearm.L': (-85, 0, 0),
              'spine': (18, 8, 0), 'head': (-14, -6, 0)}
    leap = {'thigh.L': (75, 0, -6), 'shin.L': (-95, 0, 0), 'foot.L': (10, 0, 0),
            'thigh.R': (-30, 0, 6), 'shin.R': (-55, 0, 0), 'foot.R': (35, 0, 0),
            'upperarm.R': (172, 0, -18), 'forearm.R': (-55, 0, 0), 'hand.R': (25, 0, 0),
            'upperarm.L': (165, 0, 28), 'forearm.L': (-65, 0, 0),
            'spine': (-18, 8, 0), 'head': (14, -6, 0)}
    deep = {'thigh.L': (78, 0, -8), 'shin.L': (-76, 0, 0), 'foot.L': (0, 0, 0),
            'thigh.R': (-46, 0, 8), 'shin.R': (-18, 0, 0), 'foot.R': (38, 0, 0)}
    slam = {**deep, 'upperarm.R': (70, 0, -12), 'forearm.R': (-6, 0, 0), 'hand.R': (-62, 0, 0),
            'upperarm.L': (62, 0, 22), 'forearm.L': (-18, 0, 0), 'spine': (32, -8, 0), 'head': (-26, 6, 0)}
    hold = {**slam, 'upperarm.R': (64, 0, -10), 'spine': (35, -8, 0), 'head': (-28, 6, 0)}
    rise = {**LUNGE, 'upperarm.R': (30, 0, 12), 'forearm.R': (-30, 0, 0), 'hand.R': (-55, 0, 0),
            'upperarm.L': (5, 0, -12), 'forearm.L': (-25, 0, 0), 'spine': (14, -6, 0), 'head': (-10, 4, 0)}
    pose_key(arm, 0, gather, -0.1)
    pose_key(arm, 2, leap, 0.14)
    pose_key(arm, 3, leap, 0.16)
    pose_key(arm, 5, slam, -0.16)
    pose_key(arm, 6, hold, -0.18)
    pose_key(arm, 11, hold, -0.17)
    pose_key(arm, 16, rise, -0.05)


def build_slashes(arm, new_action, pose_key):
    backhand(arm, new_action, pose_key)
    heavy(arm, new_action, pose_key)
