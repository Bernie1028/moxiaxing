"""連斬的第二、三刀與三個絕技的動作（第一刀在 hero_actions.py 的 attack）。角度慣例同 hero_actions.py。

遊戲依出招格數對時間軸（每格動畫 = 遊戲 2 格）：
  第二刀「反手橫斬」：第 1 格收刀到左腰、第 2～4 格由左往右橫掃，靠腰與胸的扭轉帶動手臂。
  第三刀「躍步重劈」：第 1～3 格騰身舉刀過頭、第 4～7 格全身下劈，第 9 格後停住、慢慢收勢。
  絕技（js/arts.js）：衝刺斬 11 格、反擊 16 格、墨斬 29 格。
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


def dash(arm, new_action, pose_key):
    """衝刺斬：第 0～5 格壓低身體、刀往前平伸穿過去，第 6～8 格拖刀滑停"""
    new_action(arm, 'AttackDash')
    legs = {'thigh.L': (92, 0, -6), 'shin.L': (-82, 0, 0), 'foot.L': (5, 0, 0),
            'thigh.R': (-62, 0, 6), 'shin.R': (-14, 0, 0), 'foot.R': (45, 0, 0)}
    pierce = {**legs, 'spine': (52, -22, 0), 'head': (-46, 18, 0), 'hips': (0, -10, 0),
              'upperarm.R': (118, 0, -8), 'forearm.R': (-6, 0, 0), 'hand.R': (-88, 0, 0),
              'upperarm.L': (-62, 0, -30), 'forearm.L': (-18, 0, 0)}
    sweep = {**legs, 'spine': (40, 30, 0), 'head': (-36, -24, 0), 'hips': (0, 12, 0),
             'upperarm.R': (62, 0, 70), 'forearm.R': (-10, 0, 0), 'hand.R': (-70, 0, 0),
             'upperarm.L': (-40, 0, -46), 'forearm.L': (-30, 0, 0)}
    brake = {**LUNGE, 'spine': (18, 22, 0), 'head': (-14, -18, 0),
             'upperarm.R': (24, 0, 56), 'forearm.R': (-20, 0, 0), 'hand.R': (-50, 0, 0),
             'upperarm.L': (-10, 0, -30), 'forearm.L': (-30, 0, 0)}
    pose_key(arm, 0, pierce, -0.16)
    pose_key(arm, 3, pierce, -0.17)
    pose_key(arm, 5, sweep, -0.17)
    pose_key(arm, 8, brake, -0.08)
    pose_key(arm, 11, brake, -0.05)


def riposte(arm, new_action, pose_key):
    """反擊：第 0～1 格沉身收刀，第 2～6 格由下往上大撩，刀舉過頭定住"""
    new_action(arm, 'AttackRiposte')
    crouch = {'thigh.L': (74, 0, -8), 'shin.L': (-88, 0, 0), 'foot.L': (12, 0, 0),
              'thigh.R': (-20, 0, 8), 'shin.R': (-62, 0, 0), 'foot.R': (30, 0, 0)}
    coil = {**crouch, 'hips': (0, 14, 0), 'spine': (34, 34, 0), 'head': (-26, -30, 0),
            'upperarm.R': (-34, 0, 24), 'forearm.R': (-20, 0, 0), 'hand.R': (30, 0, 0),
            'upperarm.L': (40, 0, 10), 'forearm.L': (-60, 0, 0)}
    rise = {**LUNGE, 'hips': (0, -10, 0), 'spine': (-10, -24, 0), 'head': (4, 18, 0),
            'upperarm.R': (112, 0, -6), 'forearm.R': (-4, 0, 0), 'hand.R': (-50, 0, 0),
            'upperarm.L': (-44, 0, -40), 'forearm.L': (-20, 0, 0)}
    top = {**rise, 'spine': (-20, -30, 0), 'head': (12, 22, 0), 'upperarm.R': (134, 0, 4), 'hand.R': (-34, 0, 0)}
    settle = {**LUNGE, 'spine': (10, -8, 0), 'head': (-8, 6, 0), 'upperarm.R': (34, 0, 20), 'forearm.R': (-30, 0, 0),
              'hand.R': (-55, 0, 0), 'upperarm.L': (0, 0, -14), 'forearm.L': (-25, 0, 0)}
    pose_key(arm, 0, coil, -0.16)
    pose_key(arm, 1, coil, -0.18)
    pose_key(arm, 3, rise, -0.02)
    pose_key(arm, 5, top, 0.03)
    pose_key(arm, 9, top, 0.02)
    pose_key(arm, 16, settle, -0.05)


def burst(arm, new_action, pose_key):
    """墨斬：第 0～9 格沉身、雙手橫刀在腰後蓄勢，第 10～15 格大開展橫掃，停住後收勢"""
    new_action(arm, 'AttackBurst')
    wide = {'thigh.L': (62, 0, -20), 'shin.L': (-78, 0, 0), 'foot.L': (10, 0, 0),
            'thigh.R': (-34, 0, 20), 'shin.R': (-40, 0, 0), 'foot.R': (30, 0, 0)}
    gather = {**wide, 'hips': (0, 18, 0), 'spine': (26, 44, 0), 'head': (-20, -40, 0),
              'upperarm.R': (-26, 0, 44), 'forearm.R': (-24, 0, 0), 'hand.R': (34, 0, 0),
              'upperarm.L': (56, 0, 26), 'forearm.L': (-88, 0, 0)}
    deep = {**gather, 'spine': (34, 52, 0), 'head': (-28, -46, 0)}
    sweep = {**wide, 'hips': (0, -16, 0), 'spine': (6, -46, 0), 'head': (-2, 40, 0),
             'upperarm.R': (92, 0, -38), 'forearm.R': (-6, 0, 0), 'hand.R': (-76, 0, 0),
             'upperarm.L': (-20, 0, -78), 'forearm.L': (-12, 0, 0)}
    hold = {**sweep, 'spine': (10, -54, 0), 'head': (-6, 46, 0), 'upperarm.R': (84, 0, -48)}
    settle = {**LUNGE, 'spine': (10, -8, 0), 'head': (-8, 6, 0), 'upperarm.R': (28, 0, 20), 'forearm.R': (-30, 0, 0),
              'hand.R': (-55, 0, 0), 'upperarm.L': (0, 0, -16), 'forearm.L': (-25, 0, 0)}
    pose_key(arm, 0, gather, -0.12)
    pose_key(arm, 9, deep, -0.24)
    pose_key(arm, 11, sweep, -0.12)
    pose_key(arm, 13, hold, -0.13)
    pose_key(arm, 20, hold, -0.12)
    pose_key(arm, 29, settle, -0.05)


def build_slashes(arm, new_action, pose_key):
    for build in (backhand, heavy, dash, riposte, burst):
        build(arm, new_action, pose_key)
