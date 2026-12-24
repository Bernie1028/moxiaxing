"""走路與跑步：依人體步態的關節角度曲線產生（不是憑感覺擺姿勢）。

一條腿的完整步態週期以「該腳觸地＝0」起算，下表是髖、膝、踝的矢狀面角度（度）：
  髖：屈曲為正（大腿往前抬）；膝：屈曲為正（腳跟往臀部收）；踝：背屈為正（腳尖往上）。
另一條腿相差半個週期；手臂與「對側腿」同步擺動，手肘維持約 90 度（跑）。

跑步是「全力衝刺」而不是慢跑，數值取自短跑的角度區間再略為誇張（角色小、一秒跨兩個循環，不誇張就像快走）：
  支撐期只佔 34%，兩次支撐之間各有 16% 騰空；觸地髖屈曲約 38°、膝屈曲約 22°；支撐中期膝 45° 吸收衝擊；
  離地時髖伸展約 28°、腳尖用力蹬直；擺動期膝屈曲峰值約 120°（腳跟收到臀部）；大腿前抬峰值約 78°；
  軀幹前傾約 32°；手臂大幅前後擺、骨盆與胸廓反向扭轉。
  身體高度由支撐腳推算（腳一定踩在地面），騰空時再加一段拋物線。
走路：支撐期約 60%、觸地髖屈曲約 25°、離地伸展約 10°、擺動膝屈曲峰值約 60°、雙腳無騰空。
"""
import math

# (週期位置, 髖, 膝, 踝)
RUN_LEG = [
    (0.00, 38, 22, 2), (0.12, 20, 45, 18), (0.22, 0, 36, 12), (0.34, -28, 16, -35),
    (0.46, -12, 85, -20), (0.58, 25, 120, -5), (0.70, 62, 106, 5), (0.80, 78, 70, 8), (0.91, 60, 34, 6), (1.00, 38, 22, 2),
]
WALK_LEG = [
    (0.00, 25, 5, 0), (0.12, 22, 18, -5), (0.30, 8, 8, 8), (0.50, -10, 8, 10), (0.62, -8, 38, -15),
    (0.73, 15, 60, -5), (0.85, 28, 35, 2), (0.94, 27, 10, 0), (1.00, 25, 5, 0),
]
SAMPLES = {'Run': 20, 'Walk': 12}  # 每個循環取樣的關鍵格數（Bezier 補間會把中間平順接起來）


def curve(table, phase):
    """查表並線性內插：回傳 (髖, 膝, 踝)"""
    phase %= 1.0
    for (p0, *a), (p1, *b) in zip(table, table[1:]):
        if p0 <= phase <= p1:
            k = (phase - p0) / (p1 - p0)
            return [x + (y - x) * k for x, y in zip(a, b)]
    return list(table[0][1:])


# 腿長（取自 hero_rig.py）：大腿、小腿、腳踝到腳尖
THIGH, SHIN, FOOT = 0.221, 0.256, 0.11


def leg_drop(table, phase):
    """髖關節到這隻腳最低點（腳踝或腳尖）的垂直距離"""
    h, k, a = (math.radians(v) for v in curve(table, phase))
    toe = max(0.0, -FOOT * math.sin(h - k + a))
    return THIGH * math.cos(h) + SHIN * math.cos(h - k) + toe


def run_height(phase, cfg):
    """跑步時身體的高度：支撐期由踩地的腳撐著，騰空期從離地到觸地之間走拋物線"""
    step = phase % 0.5  # 左右腳各半個循環
    rest = THIGH + SHIN
    if step <= cfg['stance']:
        return leg_drop(RUN_LEG, step) - rest
    k = (step - cfg['stance']) / (0.5 - cfg['stance'])
    off = leg_drop(RUN_LEG, cfg['stance'])
    land = leg_drop(RUN_LEG, 0.0)
    return off + (land - off) * k + 4 * k * (1 - k) * cfg['hop'] - rest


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
        'thigh.L': (hl, 0, 0), 'shin.L': (-kl, 0, 0), 'foot.L': (al, 0, 0),
        'thigh.R': (hr, 0, 0), 'shin.R': (-kr, 0, 0), 'foot.R': (ar, 0, 0),
        'upperarm.L': (arm_l, 0, -10), 'forearm.L': (-(elbow + max(0, arm_l) * 0.35), 0, 0),
        'upperarm.R': (arm_r, 0, 10), 'forearm.R': (-(elbow + max(0, arm_r) * 0.35), 0, 0),
        'hips': (0, twist, 0), 'spine': (cfg['lean'], -twist * 1.6, 0), 'head': (-cfg['lean'] * 0.7, twist * 0.7, 0),
    }
    if 'hop' in cfg:
        return pose, run_height(phase, cfg)
    # 走路的重心高度：兩腳各自的支撐中期最低、騰空中段最高（半個週期一次起伏）
    bob = -math.cos(2 * math.pi * 2 * (phase - cfg['low'])) * cfg['bob']
    return pose, bob


RUN = {'hip_mid': 25, 'arm_gain': 1.2, 'elbow': 92, 'twist': 12, 'lean': 32, 'stance': 0.34, 'hop': 0.07}
WALK = {'hip_mid': 8, 'arm_gain': 0.6, 'elbow': 18, 'twist': 5, 'lean': 4, 'low': 0.0, 'bob': 0.015}


def build_gait(arm, new_action, pose_key):
    for name, table, cfg, length in (('Run', RUN_LEG, RUN, 20), ('Walk', WALK_LEG, WALK, 32)):
        new_action(arm, name)
        for i in range(SAMPLES[name] + 1):
            phase = i / SAMPLES[name]
            pose, bob = gait_pose(table, phase, cfg)
            pose_key(arm, round(phase * length), pose, bob)
