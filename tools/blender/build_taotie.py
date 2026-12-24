"""產生魔王饕餮模型 assets/models/taotie.glb。用法（專案根目錄）：npm run model:taotie

依設定圖：青銅獸面盔與水牛角、火喉巨口；人形上身（胸甲、帶眼肩甲、刺護腕、獸面腰牌與裙甲），
後接四足獸軀（背脊甲片、臀側雲雷紋盾、長尾上翹）。約 4 頭身，比小怪更寬、更重。
頭在 taotie_head.py、甲冑在 taotie_armor.py，這裡負責骨架、血肉與組裝。
"""
import math
import os
import sys

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from creature_kit import Kit, build_rig, chain_weight, export, mirrored, mottled, reset_pose, smooth  # noqa: E402
from taotie_actions import build_taotie_actions  # noqa: E402
from taotie_armor import build_armor  # noqa: E402
from taotie_head import build_head  # noqa: E402
from taotie_rig import BONES, LEGS, TAIL, arm_points  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'assets', 'models', 'taotie.glb')
SIDES = ((1, 'L'), (-1, 'R'))
FLESH = mottled('#4a3527', '#291c14', 6, 0.75)
CLAW = ('#6e5a34', '#d8c088')


def torso(kit):
    def weight(p):
        k = smooth(1.12, 1.36, p.z)
        h = smooth(1.0, 1.12, p.z)
        return {'pelvis': 1 - h, 'waist': h * (1 - k), 'chest': h * k}
    kit.loft(weight, [(0, -0.25, 0.78, 0.2, 0.16), (0, -0.25, 0.95, 0.26, 0.19), (0, -0.25, 1.1, 0.24, 0.175), (0, -0.25, 1.28, 0.31, 0.2),
                      (0, -0.25, 1.47, 0.39, 0.22), (0, -0.25, 1.6, 0.34, 0.19), (0, -0.28, 1.72, 0.17, 0.15)], FLESH, 24, 2.4, 3)
    for r in range(3):  # 腹肌
        for s, _ in SIDES:
            kit.blob('waist', (0.064 * s, -0.4 - 0.008 * r, 1.08 + r * 0.082), (0.07, 0.04, 0.048), FLESH, 10, 7)
    for s, _ in SIDES:
        kit.blob('waist', (0.18 * s, -0.34, 1.17), (0.06, 0.07, 0.13), FLESH, 9, 6)
    kit.tube('neck', [(0, -0.26, 1.6), (0, -0.35, 1.84)], [0.2, 0.17], FLESH, 14, 1)


def beast(kit):
    def weight(p):
        k = smooth(0.05, 0.6, p.y)
        return {'pelvis': 1 - k, 'rump': k}
    kit.loft(weight, [(0, -0.2, 0.88, 0.19, 0.17), (0, 0.05, 0.88, 0.225, 0.215), (0, 0.32, 0.9, 0.235, 0.22), (0, 0.6, 0.93, 0.24, 0.225),
                      (0, 0.82, 0.92, 0.2, 0.2), (0, 0.96, 0.93, 0.13, 0.13)], FLESH, 22, 2.3, 3, axis='y')
    bones = ['tail%d' % (i + 1) for i in range(len(TAIL) - 1)]
    kit.tube(chain_weight(TAIL, bones), TAIL, [0.15, 0.14, 0.125, 0.11, 0.095, 0.08, 0.062, 0.045, 0.02], FLESH, 12, 3)


def arm(kit, s, side):
    S, E, W, H = arm_points(s)
    up, fore, hand, grip = ('%s.%s' % (n, side) for n in ('upperarm', 'forearm', 'hand', 'grip'))
    kit.tube(up, [S, S.lerp(E, 0.35), S.lerp(E, 0.7), E], [0.13, 0.145, 0.125, 0.1], FLESH, 13, 3)
    kit.blob(up, S.lerp(E, 0.5) + Vector((0, -0.06, 0)), (0.085, 0.08, 0.12), FLESH, 10, 7)
    kit.blob(fore, E, (0.105, 0.105, 0.1), FLESH, 10, 7)
    kit.tube(fore, [E, E.lerp(W, 0.35), W], [0.1, 0.125, 0.08], FLESH, 13, 3)
    kit.blob(hand, W.lerp(H, 0.55), (0.082, 0.11, 0.115), FLESH, 13, 9)
    for k in range(5):
        thumb = k == 4
        y = (k - 1.5) * 0.058 if not thumb else -0.09
        a = H + Vector((0.012 * s, y, 0.0)) if not thumb else W.lerp(H, 0.5) + Vector((-0.045 * s, -0.08, 0))
        b = a + (Vector((0.018 * s, y * 0.25, -0.085)) if not thumb else Vector((-0.035 * s, -0.05, -0.06)))
        c = b + (Vector((-0.045 * s, -0.012, -0.065)) if not thumb else Vector((0.01 * s, -0.02, -0.06)))
        kit.tube(hand, [a, b], [0.039, 0.036], FLESH, 8, 1)
        kit.blob(grip, b, (0.04, 0.04, 0.04), FLESH, 8, 5)
        kit.tube(grip, [b, c], [0.036, 0.031], FLESH, 8, 1)
        kit.tube(grip, [c, c + Vector((-0.03 * s, -0.004, -0.045)), c + Vector((-0.075 * s, -0.012, -0.075))], [0.031, 0.022, 0], CLAW, 7, 3)


def leg(kit, name, s, side):
    hip, knee, ankle = (Vector((p[0] * s, p[1], p[2])) for p in LEGS[name])
    th, sh, ft = ('%s%s.%s' % (n, name, side) for n in ('thigh', 'shin', 'foot'))
    front = name == 'F'
    r = (0.165, 0.17, 0.115) if front else (0.17, 0.165, 0.1)
    kit.tube(th, [hip + Vector((0, 0, 0.05)), hip.lerp(knee, 0.4), knee], r, FLESH, 14, 4)
    kit.blob(sh, knee, (0.112, 0.112, 0.1), FLESH, 11, 7)
    kit.tube(sh, [knee, knee.lerp(ankle, 0.35), ankle], [0.105, 0.112, 0.08], FLESH, 13, 3)
    kit.blob(ft, ankle + Vector((0, -0.055, -0.06)), (0.115, 0.15, 0.085), FLESH, 13, 8)
    for k in range(4):
        x = (k - 1.5) * 0.06
        a = ankle + Vector((x, -0.13, -0.075))
        b = a + Vector((x * 0.45, -0.085 + abs(k - 1.5) * 0.02, -0.022))
        kit.tube(ft, [a, a.lerp(b, 0.5) + Vector((0, 0, 0.018)), b], [0.04, 0.043, 0.037], FLESH, 8, 2)
        kit.tube(ft, [b, b + Vector((x * 0.15, -0.045, 0.01)), b + Vector((x * 0.2, -0.105, -0.032))], [0.034, 0.026, 0], CLAW, 7, 3)
    kit.tube(ft, [ankle + Vector((0, 0.05, -0.05)), ankle + Vector((0, 0.12, -0.1))], [0.035, 0], CLAW, 6, 1)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30
    kit = Kit({'Paint': '#ffffff', 'Eye': '#ff9a10', 'Maw': '#ff5a0a'})
    torso(kit)
    beast(kit)
    for s, side in SIDES:
        arm(kit, s, side)
        leg(kit, 'F', s, side)
        leg(kit, 'H', s, side)
    build_armor(kit)
    build_head(kit)
    rig = build_rig(mirrored(BONES))
    kit.build(rig)
    build_taotie_actions(rig)
    reset_pose(rig)
    export(OUT)
    print('匯出完成：', OUT, os.path.getsize(OUT), 'bytes')


main()
