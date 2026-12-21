"""走路與跑步：依人體步態的關節角度曲線產生（不是憑感覺擺姿勢）。

一條腿的完整步態週期以「該腳觸地＝0」起算，下表是髖、膝、踝的矢狀面角度（度）：
  髖：屈曲為正（大腿往前抬）；膝：屈曲為正（腳跟往臀部收）；踝：背屈為正（腳尖往上）。
另一條腿相差半個週期；手臂與「對側腿」同步擺動，手肘維持約 90 度（跑）。

跑步數值參考跑步生物力學的實測區間：
  支撐期約佔 38%；觸地時髖屈曲約 30°、膝屈曲約 15°；支撐中期膝屈曲 40～45° 吸收衝擊；
  離地時髖伸展約 15°、膝約 20°；擺動期膝屈曲峰值 90° 以上（腳跟收向臀部）；
  擺動後段大腿前抬峰值約 60°；軀幹前傾約 10°；骨盆與胸廓反向扭轉；
  重心在支撐中期最低、騰空期最高。
走路：支撐期約 60%、觸地髖屈曲約 25°、離地伸展約 10°、擺動膝屈曲峰值約 60°、雙腳無騰空。
"""
import math

# (週期位置, 髖, 膝, 踝)
RUN_LEG = [
    (0.00, 30, 15, 0), (0.12, 18, 43, 15), (0.25, 2, 32, 8), (0.38, -15, 22, -25),
    (0.50, 2, 75, -10), (0.62, 32, 108, 0), (0.75, 52, 92, 5), (0.85, 60, 55, 5), (0.94, 42, 25, 0), (1.00, 30, 15, 0),
]
WALK_LEG = [
    (0.00, 25, 5, 0), (0.12, 22, 18, -5), (0.30, 8, 8, 8), (0.50, -10, 8, 10), (0.62, -8, 38, -15),
    (0.73, 15, 60, -5), (0.85, 28, 35, 2), (0.94, 27, 10, 0), (1.00, 25, 5, 0),
]
SAMPLES = 12  # 每個循環取樣的關鍵格數（Bezier 補間會把中間平順接起來）


def curve(table, phase):
    """查表並線性內插：回傳 (髖, 膝, 踝)"""
    phase %= 1.0
    for (p0, *a), (p1, *b) in zip(table, table[1:]):
        if p0 <= phase <= p1:
            k = (phase - p0) / (p1 - p0)
            return [x + (y - x) * k for x, y in zip(a, b)]
    return list(table[0][1:])


def gait_pose(table, phase, cfg):
    """某個週期位置的全身姿勢與身體高度"""
    hl, kl, al = curve(table, phase)
    hr, kr, ar = curve(table, phase + 0.5)
    # 手臂與對側腿同步：左臂跟右腿一起往前
    arm_l = (hr - cfg['hip_mid']) * cfg['arm_gain']
    arm_r = (hl - cfg['hip_mid']) * cfg['arm_gain']
    elbow = cfg['elbow']
    twist = math.cos(2 * math.pi * (phase - 0.85)) * cfg['twist']  # 左腿在前時骨盆左側在前
    pose = {
        # 腳踝不另外轉：腳掌網格綁在小腿上，轉腳骨會讓鞋底和腳分離（踝角度保留在表中供日後細分腳掌時使用）
        'thigh.L': (hl, 0, 0), 'shin.L': (-kl, 0, 0),
        'thigh.R': (hr, 0, 0), 'shin.R': (-kr, 0, 0),
        'upperarm.L': (arm_l, 0, -10), 'forearm.L': (-(elbow + max(0, arm_l) * 0.35), 0, 0),
        'upperarm.R': (arm_r, 0, 10), 'forearm.R': (-(elbow + max(0, arm_r) * 0.35), 0, 0),
        'hips': (0, twist, 0), 'spine': (cfg['lean'], -twist * 1.6, 0), 'head': (-cfg['lean'] * 0.8, twist * 0.7, 0),
    }
    # 重心高度：兩腳各自的支撐中期最低、騰空中段最高（半個週期一次起伏）
    bob = -math.cos(2 * math.pi * 2 * (phase - cfg['low'])) * cfg['bob']
    return pose, bob


RUN = {'hip_mid': 30, 'arm_gain': 1.25, 'elbow': 88, 'twist': 7, 'lean': 11, 'low': 0.12, 'bob': 0.035}
WALK = {'hip_mid': 8, 'arm_gain': 0.6, 'elbow': 18, 'twist': 5, 'lean': 4, 'low': 0.0, 'bob': 0.015}


def build_gait(arm, new_action, pose_key):
    for name, table, cfg, length in (('Run', RUN_LEG, RUN, 20), ('Walk', WALK_LEG, WALK, 32)):
        new_action(arm, name)
        for i in range(SAMPLES + 1):
            phase = i / SAMPLES
            pose, bob = gait_pose(table, phase, cfg)
            pose_key(arm, round(phase * length), pose, bob)
